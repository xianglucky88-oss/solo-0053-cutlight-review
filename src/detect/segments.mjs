import {representative} from './representative.mjs';
// 用硬切与叠化边界有序切分稳定镜段；转场时长不计入任何一侧，后一镜第一张稳定画面归新镜段。
export function buildTimeline(frames, duration, hard, dissolves, anomalies) {
  const avoid = new Set(anomalies);
  for (const item of dissolves) for (let k = item.from; k < item.to; k++) avoid.add(k);
  const hardByIndex = new Map(hard.map(point => [point.index,point]));
  const boundaries = new Map();
  const note = (index,type,time = frames[index].time) => {
    if (!boundaries.has(index)) boundaries.set(index,{index,time,open:false,close:false});
    boundaries.get(index)[type] = true;
  };
  note(0,'open');
  for (const point of hard) { note(point.index,'close'); note(point.index,'open'); }
  for (const item of dissolves) { note(item.from,'close'); note(item.to,'open'); }
  note(frames.length,'close',duration);
  const ordered = [...boundaries.values()].sort((a,b) => a.index-b.index);
  const segments = [];
  const items = [];
  let segmentId = 0;
  for (let position = 0; position < ordered.length-1; position++) {
    const edge = ordered[position];
    if (!edge.open) continue;
    const next = ordered.slice(position+1).find(candidate => candidate.close);
    if (!next) break;
    segmentId++;
    const cutPoint = hardByIndex.get(edge.index);
    const segment = {
      id:segmentId, kind:'stable',
      start:edge.time, end:next.time, from:edge.index, to:next.index,
      score:edge.index === 0 ? null : cutPoint?.score ?? null,
      representative:representative(frames,edge.index,next.index,edge.time,next.time,avoid),
    };
    segments.push(segment);
    items.push(segment);
    const bridge = dissolves.find(item => item.from === next.index);
    if (bridge) items.push({
      id:`T${segmentId}`, kind:'dissolve',
      start:frames[bridge.from].time, end:frames[bridge.to].time,
      from:bridge.from, to:bridge.to, anchorA:bridge.anchorA, anchorB:bridge.anchorB,
      leftSegment:segmentId, rightSegment:segmentId+1,
    });
  }
  return {segments, items, dissolves:dissolves.map(item => ({
    start:frames[item.from].time, end:frames[item.to].time, from:item.from, to:item.to,
    anchorA:item.anchorA, anchorB:item.anchorB,
  }))};
}
