const epsilon = 1e-9;

export function validate(threshold, minimum) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1 || !Number.isFinite(minimum) || minimum <= 0 || minimum > 10) {
    throw new Error('切点阈值或最短镜段无效。');
  }
}

function report(candidate, conflict) {
  return {index:candidate.index, time:candidate.time, score:candidate.score,
    distribution:candidate.distribution, structure:candidate.structure, conflict};
}

// 在区间 [start,end] 内按高分优先挑切点。
// 已达阈值却因端点长度或相邻间距未入选的候选，记录本路与之冲突的边界。
export function select(candidates, threshold, minimum, start, end) {
  const eligible = candidates.filter(candidate => candidate.sufficient !== false
    && candidate.score >= threshold);
  const passing = [];
  const rejected = [];
  for (const candidate of eligible) {
    if (candidate.time <= start + epsilon || candidate.time >= end - epsilon) continue;
    if (candidate.time - start < minimum - epsilon) {
      rejected.push(report(candidate, {time:start, kind:'start'}));
    } else if (end - candidate.time < minimum - epsilon) {
      rejected.push(report(candidate, {time:end, kind:'end'}));
    } else passing.push(candidate);
  }
  passing.sort((a,b) => b.score - a.score || a.time - b.time);
  const accepted = [];
  for (const candidate of passing) {
    const near = accepted.filter(point => Math.abs(point.time - candidate.time) < minimum - epsilon);
    if (!near.length) { accepted.push(candidate); continue; }
    near.sort((a,b) => Math.abs(a.time - candidate.time) - Math.abs(b.time - candidate.time) || a.time - b.time);
    rejected.push(report(candidate, {time:near[0].time, kind:'cut'}));
  }
  accepted.sort((a,b) => a.time - b.time);
  rejected.sort((a,b) => a.time - b.time || b.score - a.score);
  return {accepted, rejected};
}
