import {arc} from './circle.mjs';
export function representative(frames, from, to, start, end) {
  const midpoint = (start+end)/2;
  let best = from;
  for (let index = from+1; index < to; index++) {
    if (Math.abs(frames[index].time-midpoint) < Math.abs(frames[best].time-midpoint)) best = index;
  }
  return best;
}
export function circular(frames, order, start, span, duration) {
  const midpoint = span/2;
  let best = order[0];
  let closest = Infinity;
  for (const index of order) {
    const distance = Math.abs(arc(start,frames[index].time,duration)-midpoint);
    if (distance < closest-1e-9) { best = index; closest = distance; }
  }
  return best;
}
