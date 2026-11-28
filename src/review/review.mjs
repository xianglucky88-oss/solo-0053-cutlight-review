import {features} from '../detect/features.mjs';
import {distance} from '../detect/distance.mjs';
import {reviewSegments} from './segments.mjs';
export function characterizeReview(data, positions) {
  const signatures = new Map();
  for (const [number, frame] of data.frames) signatures.set(number, features(frame));
  return {...data, positions, signatures, mode:'review'};
}
export function analyzeReview(source, threshold, minimum) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1 || !Number.isFinite(minimum) || minimum <= 0 || minimum > 10) {
    throw new Error('切点阈值或最短镜段无效。');
  }
  const {positions, signatures, fps} = source;
  const scans = [];
  const found = [];
  for (let index = 0; index + 1 < positions.length; index++) {
    const current = positions[index].source;
    const next = positions[index+1].source;
    if (current === next) continue;
    const position = index + 1;
    const time = position / fps;
    if (Math.abs(next-current) !== 1) {
      found.push({position, time, kind:'跳接', score:null});
      continue;
    }
    const a = Math.min(current, next);
    const b = Math.max(current, next);
    const score = distance(signatures.get(a), signatures.get(b)).score;
    scans.push({position, time, score});
    if (score < threshold) continue;
    const verified = [a-2, a-1, b+1, b+2].every(number => signatures.has(number))
      && distance(signatures.get(a-1), signatures.get(b+1)).score >= threshold
      && distance(signatures.get(a-2), signatures.get(b+2)).score >= threshold;
    found.push({position, time, kind:verified ? '硬切' : '待核', score});
  }
  const boundaries = filterPending(found, positions.length, Math.round(minimum*fps));
  return {...source, duration:positions.length/fps, scans, boundaries, segments:reviewSegments(positions, boundaries, fps)};
}
function filterPending(found, total, minFrames) {
  const anchors = found.filter(boundary => boundary.kind !== '待核');
  const pending = found.filter(boundary => boundary.kind === '待核')
    .sort((first, second) => second.score-first.score || first.position-second.position);
  const kept = [];
  for (const point of pending) {
    if (point.position < minFrames || total-point.position < minFrames) continue;
    if ([...anchors, ...kept].every(boundary => Math.abs(boundary.position-point.position) >= minFrames)) kept.push(point);
  }
  return [...anchors, ...kept].sort((first, second) => first.position-second.position);
}
