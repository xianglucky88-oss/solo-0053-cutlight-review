import {candidates} from './candidates.mjs';
import {cuts} from './cuts.mjs';
import {segments} from './segments.mjs';
export function characterize(source) {
  return {...source, candidates:candidates(source.frames)};
}
export function analyze(source, threshold, minimum) {
  const points = cuts(source.candidates,source.duration,threshold,minimum);
  return {...source, points, segments:segments(source.frames,source.duration,points)};
}
