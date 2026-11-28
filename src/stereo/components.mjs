import {luma} from '../detect/luma.mjs';
import {brightLuma, darkLuma, minMarkSpan, maxMarkSpan, minBoardSpan, maxBoardSpan} from './constants.mjs';

// 在工作分辨率上做 4 邻域连通域分析，分别收集亮域（角标/字形）与暗域（板体）。
export function components(frame) {
  const {width, height, data} = frame;
  const labels = new Int32Array(width * height);
  const bright = [];
  const dark = [];
  const classify = value => value >= brightLuma ? 1 : value <= darkLuma ? 2 : 0;
  const stack = [];
  for (let start = 0; start < width * height; start++) {
    if (labels[start]) continue;
    const kind = classify(luma(data[start*4], data[start*4+1], data[start*4+2]));
    if (!kind) { labels[start] = -1; continue; }
    const id = (kind === 1 ? bright : dark).length + 1;
    const bucket = kind === 1 ? bright : dark;
    let minX = width, minY = height, maxX = 0, maxY = 0, area = 0, sumX = 0, sumY = 0;
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const index = stack.pop();
      const x = index % width;
      const y = (index - x) / width;
      area++;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const neighbours = [];
      if (x > 0) neighbours.push(index - 1);
      if (x + 1 < width) neighbours.push(index + 1);
      if (y > 0) neighbours.push(index - width);
      if (y + 1 < height) neighbours.push(index + width);
      for (const next of neighbours) {
        if (labels[next]) continue;
        const nextKind = classify(luma(data[next*4], data[next*4+1], data[next*4+2]));
        if (nextKind === kind) {
          labels[next] = id;
          stack.push(next);
        } else {
          labels[next] = nextKind === 0 ? -1 : 0;
        }
      }
    }
    bucket.push({
      minX, minY, maxX, maxY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
      area,
      cx: sumX / area,
      cy: sumY / area
    });
  }
  const shaped = list => list.filter(part =>
    part.width >= minMarkSpan && part.width <= maxMarkSpan &&
    part.height >= minMarkSpan && part.height <= maxMarkSpan &&
    part.area >= part.width * part.height * 0.45);
  return {
    marks: shaped(bright),
    boards: dark.filter(part =>
      part.width >= minBoardSpan && part.width <= maxBoardSpan &&
      part.height >= minBoardSpan && part.height <= maxBoardSpan &&
      part.area >= part.width * part.height * 0.55)
  };
}
