import {representative} from './representative.mjs';
import {unfold} from './unfold.mjs';
function safeUnfold(frames, from, to, registrations) {
  try {
    return unfold(frames,from,to,registrations,frames[from].artworkWidth ?? null);
  } catch {
    return null;
  }
}
export function segments(frames, duration, cuts, registrations) {
  const edges = [{index:0,time:0,score:null},...cuts,{index:frames.length,time:duration}];
  return edges.slice(0,-1).map((edge,i) => {
    const next = edges[i+1];
    const from = edge.index,to = next.index;
    return {id:i+1,start:edge.time,end:next.time,from,to,score:edge.score,
      representative:representative(frames,from,to,edge.time,next.time),
      unfold:safeUnfold(frames,from,to,registrations)};
  });
}
