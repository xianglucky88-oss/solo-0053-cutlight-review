import {candidates} from './candidates.mjs';
import {links} from './links.mjs';
import {boundaries} from './boundaries.mjs';
import {segments} from './segments.mjs';
export function characterize(source) {
  return {...source, candidates:candidates(source.frames), registrations:links(source.frames)};
}
export function analyze(source, threshold, minimum) {
  const {points,merged,registrations} = boundaries(
    source.candidates,source.registrations,source.duration,threshold,minimum);
  return {...source, points, merged,
    segments:segments(source.frames,source.duration,points,registrations)};
}
