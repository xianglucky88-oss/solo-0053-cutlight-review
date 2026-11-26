import {intervals, maxDuration} from './limits.mjs';
export function schedule(duration, interval) {
  if (!Number.isFinite(duration) || duration < 0.5 || duration > maxDuration) throw new Error('片长须在 0.5 至 90 秒之间。');
  if (!intervals.includes(interval)) throw new Error('采样间隔无效。');
  return Array.from({length:Math.ceil(duration / interval)}, (_, index) => index * interval);
}
