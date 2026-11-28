import {representative, circular} from './representative.mjs';
import {arc, holds} from './circle.mjs';
const between = (from, to) => Array.from({length:Math.max(0,to-from)}, (_,offset) => from+offset);
function linear(id, edge, next, frames) {
  return {id,start:edge.time,end:next.time,span:next.time-edge.time,from:edge.index,to:next.index,score:edge.score,
    wrap:false,order:between(edge.index,next.index),
    representative:representative(frames,edge.index,next.index,edge.time,next.time)};
}
function round(id, edge, next, frames, duration) {
  const order = [...between(edge.index,frames.length),...between(0,next.index)];
  const span = arc(edge.time,next.time,duration);
  return {id,start:edge.time,end:next.time,span,from:edge.index,to:next.index,score:edge.score,wrap:true,order,
    representative:circular(frames,order,edge.time,span,duration)};
}
function ring(id, edge, frames, duration) {
  const order = [...between(edge.index,frames.length),...between(0,edge.index)];
  return {id,start:edge.time,end:edge.time,span:duration,from:edge.index,to:edge.index,score:edge.score,wrap:true,order,
    representative:circular(frames,order,edge.time,duration,duration)};
}
export function segments(frames, duration, cuts, loop = false) {
  if (!loop) {
    const edges = [{index:0,time:0,score:null},...cuts,{index:frames.length,time:duration,score:null}];
    return edges.slice(0,-1).map((edge,i) => linear(i+1,edge,edges[i+1],frames));
  }
  if (!cuts.length) return [linear(1,{index:0,time:0,score:null},{index:frames.length,time:duration},frames)];
  if (cuts[0].time === 0) {
    const edges = [...cuts,{index:frames.length,time:duration,score:null}];
    return edges.slice(0,-1).map((edge,i) => linear(i+1,edge,edges[i+1],frames));
  }
  if (cuts.length === 1) return [ring(1,cuts[0],frames,duration)];
  const parts = [];
  for (let i = 0; i < cuts.length-1; i++) parts.push(linear(i+1,cuts[i],cuts[i+1],frames));
  parts.push(round(parts.length+1,cuts.at(-1),cuts[0],frames,duration));
  return parts;
}
export function locate(segments, time, duration) {
  return segments.find(segment => holds(segment.start,segment.end,time,duration,segment.wrap)) ?? segments[0];
}
