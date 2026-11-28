import {backdrops, composite, transparent} from '../frames/backdrop.mjs';
import {candidates} from './candidates.mjs';
import {decide} from './cuts.mjs';
import {segments} from './segments.mjs';
function combine(tracks) {
  const names = Object.keys(tracks);
  return tracks[names[0]].map((point,index) => {
    const details = {};
    let score = point.score;
    for (const name of names) {
      const entry = tracks[name][index];
      details[name] = {distribution:entry.distribution,structure:entry.structure,score:entry.score};
      score = Math.max(score,entry.score);
    }
    return {index:point.index,time:point.time,score,details};
  });
}
function evidence(point, threshold) {
  return Object.entries(point.details ?? {}).filter(([,detail]) => detail.score >= threshold).map(([name]) => name);
}
export function characterize(source) {
  const alpha = transparent(source.frames);
  const views = {};
  const tracks = {};
  if (alpha) {
    for (const backdrop of backdrops) {
      const frames = source.frames.map(frame => composite(frame,backdrop));
      views[backdrop] = frames;
      tracks[backdrop] = candidates(frames);
    }
  } else {
    const frames = source.frames.map(frame => {
      const data = Uint8ClampedArray.from(frame.data);
      for (let index = 3; index < data.length; index += 4) data[index] = 255;
      return {...frame,data};
    });
    views.plain = frames;
    tracks.plain = candidates(frames);
  }
  return {...source,transparent:alpha,views,candidates:combine(tracks)};
}
export function analyze(source, threshold, minimum) {
  const {points,rejected} = decide(source.candidates,source.duration,threshold,minimum);
  const cutList = points.map(point => ({...point,evidence:evidence(point,threshold)}));
  const rejectedList = rejected.map(point => ({...point,evidence:evidence(point,threshold)}));
  return {...source,points:cutList,rejected:rejectedList,segments:segments(source.frames,source.duration,cutList)};
}
