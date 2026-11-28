// 离区间中点最近的采样帧，同距取较早者；避开异常帧（如单帧闪白）与混合画面。
export function representative(frames, from, to, start, end, avoid = new Set()) {
  const midpoint = (start+end)/2;
  let best = -1;
  for (let index = from; index < to; index++) {
    if (avoid.has(index)) continue;
    if (best === -1 || Math.abs(frames[index].time-midpoint) < Math.abs(frames[best].time-midpoint)) best = index;
  }
  if (best !== -1) return best;
  let fallback = from;
  for (let index = from+1; index < to; index++) {
    if (Math.abs(frames[index].time-midpoint) < Math.abs(frames[fallback].time-midpoint)) fallback = index;
  }
  return fallback;
}
