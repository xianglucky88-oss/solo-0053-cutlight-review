import {candidates} from './candidates.mjs';
import {features} from './features.mjs';
import {matrix} from './matrix.mjs';
import {transitions} from './transitions.mjs';
import {buildTimeline} from './segments.mjs';
export function characterize(source) {
  const signatures = source.frames.map(features);
  return {...source, signatures, candidates:candidates(source.frames,signatures), matrix:matrix(signatures)};
}
export function analyze(source, threshold, minimum) {
  const found = transitions(source,threshold,minimum);
  const timeline = buildTimeline(source.frames,source.duration,found.hard,found.dissolves,found.anomalies);
  return {
    ...source,
    threshold, minimum,
    points:found.hard,
    dissolves:timeline.dissolves,
    anomalies:found.anomalies,
    floor:found.floor,
    segments:timeline.segments,
    items:timeline.items,
  };
}
