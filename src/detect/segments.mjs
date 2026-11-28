import {representative} from './representative.mjs';
export function segments(frames, duration, cuts) {
  const edges = [{index:0,time:0,score:null,evidence:[]},...cuts,{index:frames.length,time:duration,score:null,evidence:[]}];
  return edges.slice(0,-1).map((edge,i) => {
    const next = edges[i+1];
    return {id:i+1,start:edge.time,end:next.time,from:edge.index,to:next.index,score:edge.score,evidence:edge.evidence ?? [],
      representative:representative(frames,edge.index,next.index,edge.time,next.time)};
  });
}
