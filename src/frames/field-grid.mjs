import {maxDuration} from './limits.mjs';
export const fps = 25;
export const frameDuration = 1 / fps;
export const fieldDuration = frameDuration / 2;
export const orders = ['odd-first','even-first'];
export function frameCountFor(duration) {
  if (!Number.isFinite(duration) || duration < 0.5 || duration > maxDuration) throw new Error('片长须在 0.5 至 90 秒之间。');
  return Math.max(1, Math.ceil(duration * fps - 1e-6));
}
export function buildFields(frameCount, order) {
  const firstParity = order === 'even-first' ? 1 : 0;
  return Array.from({length:frameCount * 2},(_, index) => ({
    index,
    time:index * fieldDuration,
    frame:index >> 1,
    parity:(index & 1) === 0 ? firstParity : 1 - firstParity
  }));
}
