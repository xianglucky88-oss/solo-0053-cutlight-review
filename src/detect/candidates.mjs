import {features} from './features.mjs';
import {distance} from './distance.mjs';
// 相邻采样帧的变化曲线；优先复用 characterize 预算的 signatures，否则就地计算。
export function candidates(frames, signatures = frames.map(features)) {
  return frames.slice(1).map((frame,i) => ({index:i+1,time:frame.time,...distance(signatures[i],signatures[i+1])}));
}
