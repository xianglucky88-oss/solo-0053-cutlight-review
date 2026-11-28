import {representative} from './representative.mjs';

function lowerBound(frames, time) {
  let low = 0;
  let high = frames.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (frames[middle].time < time) low = middle + 1;
    else high = middle;
  }
  return low;
}

// 切点上的帧归后段：段内粗样本取 start <= t < end，因此后段首个样本可能正好落在切点时间。
export function segments(frames, duration, cuts, minimum) {
  const edges = [{time:0, score:null, kind:'head'}, ...cuts, {time:duration, score:null, kind:'tail'}];
  return edges.slice(0, -1).map((edge, id) => {
    const next = edges[id + 1];
    const from = lowerBound(frames, edge.time);
    const to = lowerBound(frames, next.time);
    const hasSamples = from < to;
    const segment = {
      id:id + 1,
      start:edge.time,
      end:next.time,
      from,
      to,
      sampled:hasSamples,
      score:edge.score,
      kind:edge.kind,
      short:next.time - edge.time < minimum,
      representative:null,
    };
    if (hasSamples) {
      segment.representative = representative(frames, from, to, edge.time, next.time);
      segment.representativeTime = frames[segment.representative].time;
    } else {
      // 段内没有粗样本：用段中点时间，由画面阅读器取真实段内画面。
      segment.representativeTime = (edge.time + next.time) / 2;
    }
    return segment;
  });
}
