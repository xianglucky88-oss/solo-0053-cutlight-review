import {luma} from '../detect/luma.mjs';

// 工作台亮度口径下的单帧局部短闪核验。纯像素逻辑，可在 Node 中离线复跑。
export const REGION_GAIN = 0.25;            // 闪亮区域整体亮度至少高出的量
export const PIXEL_GAIN = 0.03;             // 单像素算作亮起的亮度差（压住 VP8 编解码噪声）
export const SAME_CONTENT_DIFF = 0.05;      // 亮前帧与回落帧同像素亮度差异上限
export const SAME_CONTENT_CORR = 0.85;      // 亮帧与两侧原画面的亮度相关性下限
export const MIN_AREA_RATIO = 0.25;         // 证据范围至少占原画幅（排除补边）的四分之一
export const MAX_TRIPLE_SECONDS = 0.1;      // 亮起前帧到回落帧至多 100 毫秒
export const DENSE_WINDOW_SECONDS = 1;      // 密集短闪的回看窗口：不足一秒

function blockedCenters(frames, spans) {
  const blocked = new Uint8Array(frames.length);
  for (const span of spans) {
    for (let index = Math.max(0, span.from - 1); index <= Math.min(frames.length - 1, span.to + 1); index++) {
      blocked[index] = 1;
    }
  }
  return blocked;
}

function lumaPlane(frame) {
  const plane = new Float32Array(frame.width * frame.height);
  const {data} = frame;
  for (let index = 0; index < plane.length; index++) {
    const offset = index * 4;
    plane[index] = luma(data[offset], data[offset + 1], data[offset + 2]);
  }
  return plane;
}

function sameBox(a, b) {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

// 在证据掩码上做 4 邻接连通域，返回最大连片（同一片内容）及其像素下标。
function largestComponent(mask, frame, box) {
  const labels = new Int32Array(mask.length);
  let label = 0;
  let best = null;
  for (let row = 0; row < box.height; row++) {
    for (let column = 0; column < box.width; column++) {
      const start = (box.y + row) * frame.width + box.x + column;
      if (!mask[start] || labels[start]) continue;
      label++;
      const pixels = [start];
      labels[start] = label;
      let minX = start % frame.width;
      let maxX = minX;
      let minY = row;
      let maxY = row;
      for (let cursor = 0; cursor < pixels.length; cursor++) {
        const index = pixels[cursor];
        const x = index % frame.width;
        const y = (index - x) / frame.width;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        const neighbors = [index - 1, index + 1, index - frame.width, index + frame.width];
        for (const neighbor of neighbors) {
          if (neighbor < 0 || neighbor >= mask.length || labels[neighbor] || !mask[neighbor]) continue;
          const nx = neighbor % frame.width;
          const ny = (neighbor - nx) / frame.width;
          if (Math.abs(nx - x) + Math.abs(ny - y) !== 1) continue;
          labels[neighbor] = label;
          pixels.push(neighbor);
        }
      }
      if (!best || pixels.length > best.pixels.length) best = {pixels, minX, maxX, minY, maxY};
    }
  }
  return best;
}

function componentStats(component, pre, bright, post) {
  const {pixels} = component;
  let sumP = 0;
  let sumB = 0;
  let sumQ = 0;
  for (const index of pixels) {
    sumP += pre[index];
    sumB += bright[index];
    sumQ += post[index];
  }
  const meanP = sumP / pixels.length;
  const meanB = sumB / pixels.length;
  const meanQ = sumQ / pixels.length;
  let varB = 0;
  let varP = 0;
  let varQ = 0;
  let covBP = 0;
  let covBQ = 0;
  for (const index of pixels) {
    const dB = bright[index] - meanB;
    const dP = pre[index] - meanP;
    const dQ = post[index] - meanQ;
    varB += dB * dB;
    varP += dP * dP;
    varQ += dQ * dQ;
    covBP += dB * dP;
    covBQ += dB * dQ;
  }
  const corrP = varB > 0 && varP > 0 ? covBP / Math.sqrt(varB * varP) : 1;
  const corrQ = varB > 0 && varQ > 0 ? covBQ / Math.sqrt(varB * varQ) : 1;
  return {meanP, meanB, meanQ, correlation: Math.min(corrP, corrQ)};
}

// 密集短闪：任一已核实回落与此前不足一秒内的已核实回落累计达到三次。
function attachDenseGroups(flashes) {
  let start = 0;
  let groupId = 0;
  for (let index = 0; index < flashes.length; index++) {
    while (flashes[index].postTime - flashes[start].postTime >= DENSE_WINDOW_SECONDS) start++;
    flashes[index].windowMemberIds = flashes.slice(start, index + 1).map(flash => flash.id);
    flashes[index].dense = index - start + 1 >= 3;
    if (flashes[index].dense && (index === 0 || !flashes[index - 1].dense)) groupId++;
    if (flashes[index].dense) flashes[index].groupId = groupId;
  }
}function buildGroups(flashes) {
  const groups = [];
  for (const flash of flashes) {
    if (!flash.dense) continue;
    const existing = groups.find(group => group.id === flash.groupId);
    if (existing) {
      if (!existing.memberIds.includes(flash.id)) existing.memberIds.push(flash.id);
      existing.toFallbackTime = flash.postTime;
    } else {
      // 建组时回补本次密集窗口计入的全部已核实短闪，保证逐条可查。
      groups.push({
        id: flash.groupId,
        memberIds: [...flash.windowMemberIds],
        fromFallbackTime: flashes.find(item => item.id === flash.windowMemberIds[0]).postTime,
        toFallbackTime: flash.postTime
      });
    }
  }
  return groups;
}

function describeSpans(frames, spans) {
  return spans.map(span => ({
    fromIndex: span.from,
    toIndex: span.to,
    fromTime: frames[span.from]?.time ?? null,
    toTime: frames[span.to]?.time ?? null,
    reason: span.reason ?? '时间戳缺口或解码丢帧，完整性无法确认'
  }));
}

export function reviewFrames(frames, spans = []) {
  if (frames.length < 3) return {flashes: [], groups: [], unverified: describeSpans(frames, spans)};
  const blocked = blockedCenters(frames, spans);
  const mask = new Uint8Array(frames[0].width * frames[0].height);
  const flashes = [];
  let planePrev = lumaPlane(frames[0]);
  let planeCurrent = lumaPlane(frames[1]);
  for (let center = 1; center < frames.length - 1; center++) {
    const next = center + 1;
    const planeNext = lumaPlane(frames[next]);
    const fPre = frames[center - 1];
    const fBright = frames[center];
    const fPost = frames[next];
    const box = fBright.box;
    const intact = !blocked[center] && sameBox(fPre.box, box) && sameBox(fPost.box, box);
    const withinWindow = fPost.time - fPre.time <= MAX_TRIPLE_SECONDS + 1e-9;
    if (intact && withinWindow) {
      mask.fill(0);
      for (let row = 0; row < box.height; row++) {
        for (let column = 0; column < box.width; column++) {
          const index = (box.y + row) * fBright.width + box.x + column;
          const gainBefore = planeCurrent[index] - planePrev[index];
          const gainAfter = planeCurrent[index] - planeNext[index];
          const settled = Math.abs(planePrev[index] - planeNext[index]);
          if (gainBefore >= PIXEL_GAIN && gainAfter >= PIXEL_GAIN && settled <= SAME_CONTENT_DIFF) {
            mask[index] = 1;
          }
        }
      }
      const component = largestComponent(mask, fBright, box);
      if (component) {
        const stats = componentStats(component, planePrev, planeCurrent, planeNext);
        const gainBefore = stats.meanB - stats.meanP;
        const gainAfter = stats.meanB - stats.meanQ;
        const area = component.pixels.length;
        const areaRatio = area / (box.width * box.height);
        if (areaRatio >= MIN_AREA_RATIO &&
            gainBefore >= REGION_GAIN && gainAfter >= REGION_GAIN &&
            stats.correlation >= SAME_CONTENT_CORR) {
          const componentMask = new Uint8Array(mask.length);
          for (const index of component.pixels) componentMask[index] = 1;
          flashes.push({
            id: flashes.length + 1,
            preIndex: center - 1,
            brightIndex: center,
            postIndex: next,
            preTime: fPre.time,
            brightTime: fBright.time,
            postTime: fPost.time,
            upMs: Math.round((fBright.time - fPre.time) * 1000),
            downMs: Math.round((fPost.time - fBright.time) * 1000),
            spanMs: Math.round((fPost.time - fPre.time) * 1000),
            area,
            areaRatio,
            meanPre: stats.meanP,
            meanBright: stats.meanB,
            meanPost: stats.meanQ,
            gainBefore,
            gainAfter,
            correlation: stats.correlation,
            bbox: {x: component.minX, y: component.minY, width: component.maxX - component.minX + 1, height: component.maxY - component.minY + 1},
            mask: componentMask
          });
        }
      }
    }
    planePrev = planeCurrent;
    planeCurrent = planeNext;
  }
  attachDenseGroups(flashes);
  return {flashes, groups: buildGroups(flashes), unverified: describeSpans(frames, spans)};
}
