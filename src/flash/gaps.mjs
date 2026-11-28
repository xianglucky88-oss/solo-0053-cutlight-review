// 时间戳序列的完整性核验：找出名义帧间隔的缺口，缺口两侧不得拼成一次短闪。
export function nominalDeltaMs(timesMs) {
  const deltas = [];
  for (let index = 1; index < timesMs.length; index++) {
    const delta = timesMs[index] - timesMs[index - 1];
    if (delta > 0) deltas.push(delta);
  }
  if (!deltas.length) return null;
  const counts = new Map();
  for (const delta of deltas) {
    const key = Math.round(delta);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = deltas[0];
  let bestCount = 0;
  for (const [delta, count] of counts) {
    if (count > bestCount) { best = delta; bestCount = count; }
  }
  return best;
}

// 返回每个非完好相邻关系：from/to 为帧下标，缺口覆盖这两帧本身。
export function adjacencyGaps(timesMs, nominalMs, droppedHints = new Set()) {
  const gaps = [];
  if (!nominalMs || nominalMs <= 0) return gaps;
  for (let index = 1; index < timesMs.length; index++) {
    const delta = timesMs[index] - timesMs[index - 1];
    const missing = Math.round(delta / nominalMs);
    const irregular = Math.abs(delta - nominalMs) > nominalMs * 0.35 || missing >= 2;
    if (irregular || droppedHints.has(index - 1) || droppedHints.has(index)) {
      gaps.push({from: index - 1, to: index, deltaMs: delta, missing: Math.max(1, missing - 1)});
    }
  }
  return gaps;
}

// 把缺口下标合并为互不重叠的未核验区间（帧下标区间，含端点）。
export function unverifiedSpans(gaps) {
  const spans = [];
  for (const gap of gaps) {
    const last = spans.at(-1);
    if (last && gap.from <= last.to + 1) last.to = Math.max(last.to, gap.to);
    else spans.push({from: gap.from, to: gap.to});
  }
  return spans;
}
