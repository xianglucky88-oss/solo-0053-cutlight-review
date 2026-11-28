import {candidates, seam} from './candidates.mjs';
import {cuts} from './cuts.mjs';
import {segments} from './segments.mjs';
export function characterize(source, loop = false) {
  return {...source, loop, candidates:candidates(source.frames, loop)};
}
export function analyze(source, threshold, minimum, loop = false) {
  const known = source.candidates ?? candidates(source.frames, loop);
  const base = known.filter(point => !point.seam);
  const junction = loop ? known.find(point => point.seam) ?? seam(source.frames) : null;
  const pool = junction ? [junction,...base] : base;
  const points = cuts(pool,source.duration,threshold,minimum,loop);
  return {...source, loop, candidates:pool, points, segments:segments(source.frames,source.duration,points,loop)};
}
