import {schedule} from './clock.mjs';
// 当前档位上的取样时刻：起点为零、止于片尾之前。
export function targetTimes(duration, interval) {
  return schedule(duration, interval);
}

// 时刻仍在当前档位上才接着用。档位时刻是间隔的整数倍，按槽位比较以避开浮点误差。
export function slotAt(time, interval) {
  return Math.round(time / interval);
}

export function inGrid(time, interval) {
  const slot = slotAt(time, interval);
  return slot >= 0 && Math.abs(slot * interval - time) < 1e-6;
}

// 同一次选片已取到的画面，按当前档位分类：可接着用的与本档仍缺的时刻。
// 复用须同时满足两个条件：拍自本次选片的实际片源（identityKey 一致），且时刻仍在当前档位上。
export function planGrid(cache, duration, interval) {
  const wanted = targetTimes(duration, interval);
  const reuse = new Map();
  for (const frame of cache.frames) {
    if (frame.identityKey !== cache.identityKey) continue;
    if (frame.time >= duration || !inGrid(frame.time, interval)) continue;
    const slot = slotAt(frame.time, interval);
    if (slot < wanted.length && !reuse.has(slot)) reuse.set(slot, frame);
  }
  const missing = wanted.filter((time, slot) => !reuse.has(slot));
  const frames = wanted.map((time, slot) => reuse.get(slot) ?? null);
  return {wanted, missing, frames, reused:reuse.size};
}
