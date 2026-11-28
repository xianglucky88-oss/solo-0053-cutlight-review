import assert from 'node:assert/strict';
import {readVint, writeVint, vintLength, readUint, readSigned, readFloat, readString} from '../src/flash/vint.mjs';
import {ids} from '../src/flash/ebml-elements.mjs';
import {inspect} from '../src/flash/inspect.mjs';
import {nominalDeltaMs, adjacencyGaps, unverifiedSpans} from '../src/flash/gaps.mjs';
import {reviewFrames, REGION_GAIN, MIN_AREA_RATIO, MAX_TRIPLE_SECONDS} from '../src/flash/review.mjs';
import {flashManifest} from '../src/output/flash-manifest.mjs';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

// ---------- VInt ----------
check('VInt 读取与写回', () => {
  for (const value of [0, 1, 126, 128, 16382, 2 ** 21 - 2]) {
    const bytes = [];
    writeVint(bytes, value);
    const read = readVint(Uint8Array.from(bytes), 0);
    assert.equal(read.value, value);
    assert.equal(read.length, bytes.length);
    assert.equal(vintLength(value), bytes.length);
  }
  const all = [0x7f, 0xff]; // 长度 2 的全 1 载荷：未知长度标记
  assert.equal(readVint(Uint8Array.from(all), 0).value, null);
});

check('标量读取', () => {
  assert.equal(readUint(Uint8Array.from([0x01, 0x02]), 0, 2), 0x0102);
  assert.equal(readSigned(Uint8Array.from([0xff, 0xfe]), 0, 2), -2);
  assert.equal(readString(Uint8Array.from([119, 101, 98, 109, 0]), 0, 5), 'webm');
  const floatBytes = new Uint8Array(8);
  new DataView(floatBytes.buffer).setFloat64(0, 16.25);
  assert.equal(readFloat(floatBytes, 0, 8), 16.25);
});

// ---------- 最小 WebM 封装器（仅用于容器解析测试，载荷非真实 VP8 不影响结构断言） ----------
function element(id, payload) {
  const idBytes = [];
  let idValue = id;
  const idOctets = [];
  while (idValue > 0) { idOctets.unshift(idValue & 0xff); idValue = Math.floor(idValue / 256); }
  idBytes.push(...idOctets);
  const sizeBytes = [];
  writeVint(sizeBytes, payload.length);
  return Uint8Array.from([...idBytes, ...sizeBytes, ...payload]);
}
function uint(id, value) {
  const octets = [];
  let current = value;
  do { octets.unshift(current & 0xff); current = Math.floor(current / 256); } while (current > 0);
  return element(id, Uint8Array.from(octets));
}
function stringElement(id, text) {
  return element(id, new TextEncoder().encode(text));
}
function floatElement(id, value) {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value);
  return element(id, bytes);
}
function block(trackNumber, relativeMs, keyframe, payloadByte) {
  const head = [];
  writeVint(head, trackNumber);
  const body = [
    ...head,
    (relativeMs >> 8) & 0xff, relativeMs & 0xff,
    keyframe ? 0x80 : 0x00,
    payloadByte
  ];
  return element(ids.SimpleBlock, Uint8Array.from(body));
}
function fakeWebm({ptsMs = [0, 33], codec = 'V_VP8', trackType = 1, lacing = 0, docType = 'webm',
  width = 16, height = 9, interlaced = 0, secondVideoTrack = false} = {}) {
  const header = element(ids.Header, stringElement(ids.DocType, docType));
  const info = element(ids.Info, concat([
    element(ids.TimecodeScale, Uint8Array.from([0x0f, 0x42, 0x40])), // 1_000_000
    floatElement(ids.Duration, ptsMs.at(-1) ?? 0)
  ]));
  const video = element(ids.Video, concat([
    uint(ids.PixelWidth, width), uint(ids.PixelHeight, height),
    element(ids.Interlaced, Uint8Array.from([interlaced]))
  ]));
  const trackEntry = element(ids.TrackEntry, concat([
    uint(ids.TrackNumber, 1), element(ids.TrackType, Uint8Array.from([trackType])),
    stringElement(ids.CodecID, codec), element(ids.FlagLacing, Uint8Array.from([lacing])), video
  ]));
  const tracks = [trackEntry];
  if (secondVideoTrack) {
    const video2 = element(ids.Video, concat([uint(ids.PixelWidth, width), uint(ids.PixelHeight, height)]));
    tracks.push(element(ids.TrackEntry, concat([
      uint(ids.TrackNumber, 2), element(ids.TrackType, Uint8Array.from([1])),
      stringElement(ids.CodecID, codec), video2
    ])));
  }
  const tracksElement = element(ids.Tracks, concat(tracks));
  const clusterBody = [element(ids.Timecode, Uint8Array.from([0]))];
  ptsMs.forEach((pts, index) => clusterBody.push(block(1, pts, index === 0, 0x30 + (index % 8))));
  const cluster = element(ids.Cluster, concat(clusterBody));
  return concat([header, element(ids.Segment, concat([info, tracksElement, cluster]))]);
}
function concat(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

check('inspect 解析 WebM 轨道与逐块时间戳', () => {
  const bytes = fakeWebm({ptsMs: [0, 33, 67, 100]});
  const report = inspect(bytes.buffer);
  assert.equal(report.width, 16);
  assert.equal(report.height, 9);
  assert.deepEqual(report.blocks.map(b => b.ptsMs), [0, 33, 67, 100]);
  assert.equal(report.blocks[0].keyframe, true);
  assert.equal(report.blocks[1].keyframe, false);
});

check('inspect 拒绝非 webm / 非 VP8 / 多视频轨 / lacing / 隔行', () => {
  assert.throws(() => inspect(fakeWebm({docType: 'matroska'}).buffer), /WebM/);
  assert.throws(() => inspect(fakeWebm({codec: 'V_VP9'}).buffer), /VP8/);
  assert.throws(() => inspect(fakeWebm({secondVideoTrack: true}).buffer), /单视频轨/);
  assert.throws(() => inspect(fakeWebm({lacing: 1}).buffer), /lacing/);
  assert.throws(() => inspect(fakeWebm({interlaced: 1}).buffer), /隔行/);
  assert.throws(() => inspect(new Uint8Array([0, 1, 2, 3]).buffer), /EBML/);
});

// ---------- 缺口 ----------
check('时间戳缺口识别与未核验区间合并', () => {
  const nominal = nominalDeltaMs([0, 33, 66, 132, 165]);
  assert.equal(nominal, 33);
  const gaps = adjacencyGaps([0, 33, 66, 132, 165], nominal);
  assert.deepEqual(gaps.map(g => [g.from, g.to]), [[2, 3]]);
  const spans = unverifiedSpans(gaps);
  assert.deepEqual(spans, [{from: 2, to: 3}]);
  const chained = adjacencyGaps([0, 33, 99, 165], nominal);
  assert.deepEqual(unverifiedSpans(chained), [{from: 1, to: 3}]);
});

// ---------- 合成帧 ----------
const W = 96;
const H = 54;
const fullBox = {x: 0, y: 0, width: W, height: H};
function makeFrame(time, pixelFn, box = fullBox) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = pixelFn(x, y);
      const offset = (y * W + x) * 4;
      data.set([r, g, b, 255], offset);
    }
  }
  return {time, width: W, height: H, data, box};
}
// 基础场景：左暗右亮的静态内容，保证亮帧仍与原画面相关。
function basePixel(x, y) {
  const shade = x < 48 ? 60 : 120;
  return [shade, shade, shade];
}
function flashPixel(x, y, region, lift) {
  const [r, g, b] = basePixel(x, y);
  const inside = x >= region.x0 && x <= region.x1 && y >= region.y0 && y <= region.y1;
  const value = Math.min(255, (inside ? r + Math.round(lift * 255) : r));
  return [value, value, value];
}
function flashSequence({times, region, lift = 0.35, box = fullBox} = {}) {
  return times.map((time, index) => makeFrame(time,
    index === 1 ? (x, y) => flashPixel(x, y, region, lift) : basePixel, box));
}

check('核实一次满足口径的单帧局部短闪', () => {
  // 区域 48x27 = 1296 / 5184 = 0.25 整。
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const frames = flashSequence({times: [0, 1 / 30, 2 / 30], region});
  const report = reviewFrames(frames);
  assert.equal(report.flashes.length, 1);
  const flash = report.flashes[0];
  assert.equal(flash.brightTime, 1 / 30);
  assert.equal(flash.preTime, 0);
  assert.equal(flash.postTime, 2 / 30);
  assert.ok(flash.areaRatio >= MIN_AREA_RATIO - 1e-9);
  assert.ok(flash.gainBefore >= REGION_GAIN);
  assert.ok(flash.gainAfter >= REGION_GAIN);
  assert.equal(flash.dense, false);
  assert.equal(report.unverified.length, 0);
});

check('面积不足四分之一不成立', () => {
  const region = {x0: 0, x1: 23, y0: 0, y1: 26}; // 24*27 = 648 < 1296
  const frames = flashSequence({times: [0, 1 / 30, 2 / 30], region});
  assert.equal(reviewFrames(frames).flashes.length, 0);
});

check('整体亮度增益不足 0.25 不成立', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const frames = flashSequence({times: [0, 1 / 30, 2 / 30], region, lift: 0.2});
  assert.equal(reviewFrames(frames).flashes.length, 0);
});

check('亮起前到回落超过 100 毫秒不成立', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const frames = flashSequence({times: [0, 0.06, 0.12], region});
  assert.ok(frames[2].time - frames[0].time > MAX_TRIPLE_SECONDS);
  assert.equal(reviewFrames(frames).flashes.length, 0);
});

check('物体移入移出（回落帧与亮前帧内容不一致）不能作证', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const frames = flashSequence({times: [0, 1 / 30, 2 / 30], region});
  // 把回落帧改成另一幅内容，破坏同片一致性。
  const moved = makeFrame(2 / 30, (x, y) => {
    const shade = (x + y) % 2 ? 40 : 200;
    return [shade, shade, shade];
  });
  frames[2] = moved;
  assert.equal(reviewFrames(frames).flashes.length, 0);
});

check('连续两帧亮起不属于单帧短闪', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const frames = [
    makeFrame(0, basePixel),
    makeFrame(1 / 30, (x, y) => flashPixel(x, y, region, 0.35)),
    makeFrame(2 / 30, (x, y) => flashPixel(x, y, region, 0.35)),
    makeFrame(3 / 30, basePixel)
  ];
  assert.equal(reviewFrames(frames).flashes.length, 0);
});

check('补边不计入面积：证据在内框，外框全补边时仍按内框比例判定', () => {
  const box = {x: 8, y: 5, width: 80, height: 44};
  const region = {x0: 8, x1: 47, y0: 5, y1: 26}; // 40*22 = 880, 880/3520 = 0.25
  const frames = flashSequence({times: [0, 1 / 30, 2 / 30], region, box});
  const report = reviewFrames(frames);
  assert.equal(report.flashes.length, 1);
  assert.equal(Math.round(report.flashes[0].areaRatio * 100) / 100, 0.25);
});

check('缺口两侧不拼接为短闪，范围标为未核验', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  // 第 1 帧是亮帧，但它与第 0 帧之间存在缺口，三联被封锁。
  const frames = [
    makeFrame(0, basePixel),
    makeFrame(0.1, (x, y) => flashPixel(x, y, region, 0.35)),
    makeFrame(0.133, basePixel),
    makeFrame(0.166, basePixel)
  ];
  const spans = [{from: 0, to: 1, reason: '测试缺口'}];
  const report = reviewFrames(frames, spans);
  assert.equal(report.flashes.length, 0);
  assert.equal(report.unverified.length, 1);
  assert.equal(report.unverified[0].fromTime, 0);
  assert.equal(report.unverified[0].toTime, 0.1);
});

check('密集短闪：不足一秒内三次回落即标出且成员可查', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  // 三次独立短闪，各三联帧之间留出正常原帧，回落时刻 0.066 / 0.366 / 0.666。
  const events = [
    [0, 1 / 30, 2 / 30],
    [0.3, 0.333, 0.366],
    [0.6, 0.633, 0.666]
  ];
  const filler = [0.133, 0.499];
  const allTimes = [...new Set([...events.flat(), ...filler])].sort((a, b) => a - b);
  const brightTimes = new Set(events.map(event => event[1]));
  const frames = allTimes.map(time => makeFrame(time,
    brightTimes.has(time) ? (x, y) => flashPixel(x, y, region, 0.35) : basePixel));
  const report = reviewFrames(frames);
  assert.equal(report.flashes.length, 3);
  assert.equal(report.flashes[0].dense, false);
  assert.equal(report.flashes[1].dense, false);
  assert.equal(report.flashes[2].dense, true);
  assert.deepEqual(report.flashes[2].windowMemberIds, [1, 2, 3]);
  assert.equal(report.groups.length, 1);
  assert.deepEqual(report.groups[0].memberIds, [1, 2, 3]);
});

check('间隔达到一秒不计入密集窗口', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const events = [
    [0, 1 / 30, 2 / 30],
    [0.3, 0.333, 0.366],
    [1.2, 1.233, 1.266]
  ];
  const filler = [0.133, 0.499];
  const allTimes = [...new Set([...events.flat(), ...filler])].sort((a, b) => a - b);
  const brightTimes = new Set(events.map(event => event[1]));
  const frames = allTimes.map(time => makeFrame(time,
    brightTimes.has(time) ? (x, y) => flashPixel(x, y, region, 0.35) : basePixel));
  const report = reviewFrames(frames);
  assert.equal(report.flashes.length, 3);
  assert.ok(report.flashes.every(flash => !flash.dense));
  assert.equal(report.groups.length, 0);
});

check('报告 JSON 记录源时刻与依据', () => {
  const region = {x0: 24, x1: 71, y0: 13, y1: 39};
  const report = reviewFrames(flashSequence({times: [0, 1 / 30, 2 / 30], region}));
  const manifest = flashManifest(report, 'sample.webm');
  assert.equal(manifest.source, 'sample.webm');
  assert.equal(manifest.verified[0].brightTime, 1 / 30);
  assert.equal(manifest.verified[0].dense, false);
  assert.deepEqual(manifest.unverified, []);
});

console.log(`\n短闪复核 ${passed} 项断言全部通过。`);
