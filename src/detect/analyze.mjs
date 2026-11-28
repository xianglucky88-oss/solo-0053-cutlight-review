import {candidates} from './candidates.mjs';
import {mergeCuts} from './review-cuts.mjs';
import {segments} from './segments.mjs';
export function characterize(source) {
  return {...source, candidates:candidates(source.frames)};
}
// manuals 为人工确认硬切时间数组；为空时结果与纯自动粗切完全一致。
export function analyze(source, threshold, minimum, manuals = []) {
  const merged = mergeCuts(source.candidates, source.duration, threshold, minimum, manuals);
  return {
    ...source,
    threshold,
    minimum,
    manuals:merged.points.filter(point => point.kind === 'manual').map(point => point.time),
    points:merged.points,
    auto:merged.auto,
    verdicts:merged.verdicts,
    implicated:merged.implicated,
    segments:segments(source.frames, source.duration, merged.points, minimum),
  };
}
