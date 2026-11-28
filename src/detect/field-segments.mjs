import {representative} from './representative.mjs';
export function fieldSegments(fields, duration, points) {
  const edges = [{index:0, time:0, score:null, certain:null},...points,{index:fields.length, time:duration}];
  return edges.slice(0,-1).map((edge, i) => {
    const next = edges[i + 1];
    return {id:i + 1, start:edge.time, end:next.time, from:edge.index, to:next.index, score:edge.score, certain:edge.certain,
      representative:representative(fields,edge.index,next.index,edge.time,next.time)};
  });
}
