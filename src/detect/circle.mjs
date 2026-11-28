export function arc(from, to, duration) {
  const span = (to-from) % duration;
  return span < 0 ? span+duration : span;
}
export function apart(a, b, duration) {
  const forward = arc(a,b,duration);
  return Math.min(forward,duration-forward);
}
export function holds(start, end, time, duration, wrap) {
  if (start === end) return true;
  return wrap ? arc(start,time,duration) < arc(start,end,duration) : time >= start && time < end;
}
