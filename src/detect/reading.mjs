import {features} from './features.mjs';
import {distance} from './distance.mjs';
import {cuts} from './cuts.mjs';
import {representative} from './representative.mjs';
import {characterize, analyze} from './analyze.mjs';
import {intervals} from '../frames/limits.mjs';

/** 逐帧推进的读片状态：帧、特征和候选按固定档位陆续累积。 */
export function reading(duration, interval) {
  if (!Number.isFinite(duration) || duration < 0.5 || !intervals.includes(interval)) throw new Error('片长或采样间隔无效。');
  return {duration,interval,total:Math.ceil(duration/interval),frames:[],signatures:[],candidates:[],done:false};
}

export function extend(state, frames) {
  for (const frame of frames) {
    const signature = features(frame);
    if (state.frames.length) {
      state.candidates.push({index:state.frames.length,time:frame.time,...distance(state.signatures[state.signatures.length-1],signature)});
    }
    state.frames.push(frame);
    state.signatures.push(signature);
  }
  return state;
}

export function finish(state) {
  state.done = true;
  return state;
}

/** 已读的最后一帧时间；尚未读到画面时为零。 */
export function readThrough(state) {
  return state.frames.length ? state.frames[state.frames.length-1].time : 0;
}

/**
 * 用当前已读画面给出暂定分镜。末段尚未封口时标 open，其终点按整片时长预留；
 * 端点和代表帧沿用与整片分析相同的规则。
 * 读完后直接走原有的整片分析，确保切点、画面和片尾覆盖与一次性分析完全一致。
 */
export function analyzeReading(state, threshold, minimum) {
  if (state.done) return analyze(characterize({frames:state.frames,duration:state.duration}),threshold,minimum);
  const points = cuts(state.candidates,state.duration,threshold,minimum);
  const edges = [{index:0,time:0,score:null},...points,{index:state.frames.length,time:state.duration}];
  const last = edges.length-2;
  const segments = edges.slice(0,-1).map((edge,index) => {
    const next = edges[index+1];
    const segment = {id:index+1,start:edge.time,end:next.time,from:edge.index,to:next.index,score:edge.score,
      representative:representative(state.frames,edge.index,next.index,edge.time,next.time)};
    if (index===last) segment.open = true;
    return segment;
  });
  return {duration:state.duration,frames:state.frames,candidates:state.candidates,points,segments};
}
