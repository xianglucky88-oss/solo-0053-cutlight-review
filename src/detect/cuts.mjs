export function decide(candidates, duration, threshold, minimum) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1 || !Number.isFinite(minimum) || minimum <= 0 || minimum > 10) {
    throw new Error('切点阈值或最短镜段无效。');
  }
  if (duration < minimum) return {points:[],rejected:[]};
  const eligible = candidates.filter(point => point.score >= threshold && point.time >= minimum && duration - point.time >= minimum);
  eligible.sort((a,b) => b.score-a.score || a.time-b.time);
  const accepted = [];
  for (const peak of eligible) {
    if (accepted.every(point => Math.abs(point.time-peak.time) >= minimum)) accepted.push(peak);
  }
  accepted.sort((a,b) => a.time-b.time);
  const rejected = eligible.filter(peak => !accepted.includes(peak)).map(peak => ({
    ...peak,
    blockedBy:accepted.filter(point => Math.abs(point.time-peak.time) < minimum).map(point => point.time)
  }));
  return {points:accepted,rejected};
}
export function cuts(candidates, duration, threshold, minimum) {
  return decide(candidates, duration, threshold, minimum).points;
}
