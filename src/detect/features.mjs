import {luma} from './luma.mjs';
const bins = 16;
const cells = 24;

// 像素特征。默认取画面框全域；可用 rect 指定局部网格（小窗按自身坐标取样），
// 用 mask 指定参与统计的像素（现场只在两侧共同露出的位置取证）。
export function features(frame, options = {}) {
  const histogram = new Float64Array(bins);
  const sums = new Float64Array(cells);
  const counts = new Uint32Array(cells);
  const totals = new Uint32Array(cells);
  const box = frame.box;
  const grid = options.rect ?? box;
  const mask = options.mask;
  if (!grid || grid.width <= 0 || grid.height <= 0) {
    return {histogram, cells:sums, counts, totals, eligible:new Array(cells).fill(false), pixels:0};
  }
  const left = Math.max(box.x, Math.floor(grid.x));
  const top = Math.max(box.y, Math.floor(grid.y));
  const right = Math.min(box.x + box.width, Math.ceil(grid.x + grid.width));
  const bottom = Math.min(box.y + box.height, Math.ceil(grid.y + grid.height));
  let pixels = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const u = (x + .5 - grid.x) / grid.width;
      const v = (y + .5 - grid.y) / grid.height;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const cell = Math.min(3, Math.floor(v * 4)) * 6 + Math.min(5, Math.floor(u * 6));
      const offset = (y * frame.width + x) * 4;
      totals[cell]++;
      if (mask && !mask[y * frame.width + x]) continue;
      const value = luma(frame.data[offset], frame.data[offset + 1], frame.data[offset + 2]);
      histogram[Math.min(bins - 1, Math.floor(value * bins))]++;
      sums[cell] += value;
      counts[cell]++;
      pixels++;
    }
  }
  if (pixels) for (let i = 0; i < bins; i++) histogram[i] /= pixels;
  for (let i = 0; i < cells; i++) if (counts[i]) sums[i] /= counts[i];
  const eligible = [];
  for (let i = 0; i < cells; i++) eligible.push(counts[i] > 0 && (!totals[i] || counts[i] / totals[i] >= .5));
  return {histogram, cells:sums, counts, totals, eligible, pixels};
}
