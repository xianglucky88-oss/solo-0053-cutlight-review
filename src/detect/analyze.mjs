import {candidates} from './candidates.mjs';
import {cuts} from './cuts.mjs';
import {segments} from './segments.mjs';
import {fieldSignals} from './field-signals.mjs';
import {fieldCandidates} from './field-candidates.mjs';
import {fieldSegments} from './field-segments.mjs';
import {buildFields} from '../frames/field-grid.mjs';
export function characterize(source) {
  return {...source, candidates:candidates(source.frames)};
}
export function analyze(source, threshold, minimum) {
  const points = cuts(source.candidates,source.duration,threshold,minimum);
  return {...source, points, segments:segments(source.frames,source.duration,points)};
}
export function characterizeField(raw, order) {
  return {...raw, mode:'field', order, fields:buildFields(raw.frames.length,order), signals:fieldSignals(raw.frames,order)};
}
export function analyzeField(source, threshold, minimum) {
  const found = fieldCandidates(source,threshold);
  const points = cuts(found,source.duration,threshold,minimum);
  const hardCuts = points.map(point => ({index:point.index, certain:point.certain, manual:false}));
  return applyCuts(source,points,hardCuts,found);
}
export function applyCuts(source, points, hardCuts, found) {
  const orderedPoints = [...points].sort((a,b) => a.index - b.index);
  const orderedCuts = [...hardCuts].sort((a,b) => a.index - b.index);
  return {...source, candidates:found ?? source.candidates, points:orderedPoints, hardCuts:orderedCuts,
    segments:fieldSegments(source.fields,source.duration,orderedPoints)};
}
