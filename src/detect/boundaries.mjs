export function boundaries(candidates, registrations, duration, threshold, minimum) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1 || !Number.isFinite(minimum) || minimum <= 0 || minimum > 10) {
    throw new Error('切点阈值或最短镜段无效。');
  }
  const byIndex = new Map(registrations.map(link => [link.index,link]));
  const peaks = candidates.filter(point => point.score >= threshold && point.time >= minimum && duration-point.time >= minimum);
  peaks.sort((a,b) => b.score-a.score || a.time-b.time);
  const accepted = [];
  for (const peak of peaks) {
    if (accepted.every(point => Math.abs(point.time-peak.time) >= minimum)) accepted.push(peak);
  }
  const rough = new Map(accepted.map(point => [point.index,point]));
  const merged = [];
  const hard = [];
  for (const cut of accepted) {
    const link = byIndex.get(cut.index);
    if (link?.joined) merged.push({...cut,offset:link.delta,score:link.score});
    else hard.push(cut);
  }
  return {points:hard.sort((a,b) => a.time-b.time),merged,registrations};
}
