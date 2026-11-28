import {features} from './features.mjs';
import {distance} from './distance.mjs';
export function seam(frames) {
  if (!frames.length) return null;
  return {index:0,time:0,seam:true,...distance(features(frames.at(-1)),features(frames[0]))};
}
export function candidates(frames, loop = false) {
  const signatures = frames.map(features);
  const points = frames.slice(1).map((frame,i) => ({index:i+1,time:frame.time,...distance(signatures[i],signatures[i+1])}));
  if (loop && frames.length) points.unshift({index:0,time:0,seam:true,...distance(signatures.at(-1),signatures[0])});
  return points;
}
