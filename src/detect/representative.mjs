export function representative(frames, from, to, start, end) {
  const midpoint = (start+end)/2;
  let best = from;
  for (let index = from+1; index < to; index++) {
    if (Math.abs(frames[index].time-midpoint) < Math.abs(frames[best].time-midpoint)) best = index;
  }
  return best;
}
