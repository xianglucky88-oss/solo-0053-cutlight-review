import {compare, commonMask, sceneFeatures, windowFeatures} from './regions.mjs';
import {select, validate} from './selection.mjs';
import {representative} from './representative.mjs';
import {mapRect} from '../frames/rect.mjs';
import {windowAt} from '../frames/editsheet.mjs';

const epsilon = 1e-9;
// 两侧共同露出的现场须超过画面框的一半，才足以判断镜头是否连续。
export const share = .5;
// 结构比较至少需要这么多两侧都有效覆盖的空间格。
export const leastCells = 4;

export function windowRect(frame, sheet) {
  const rect = windowAt(sheet, frame.time);
  return rect ? mapRect(rect, sheet.width, sheet.height, frame.box) : null;
}

function nearest(frames, from, to, start, end) {
  if (to <= from) return Math.max(0, Math.min(frames.length - 1, from));
  return representative(frames, from, to, start, end);
}

// 现场证据：只比较同一原画位置上两边都露出的像素；共同露出不足时标为待核。
function sceneEvidence(source) {
  const {frames, sheet} = source;
  const rects = frames.map(frame => windowRect(frame, sheet));
  const candidates = [];
  const pending = [];
  for (let i = 1; i < frames.length; i++) {
    const first = frames[i - 1];
    const second = frames[i];
    const area = second.box.width * second.box.height;
    const common = commonMask(first, rects[i - 1], second, rects[i], 1);
    const ratio = area ? common.pixels / area : 0;
    const base = {index:i, time:second.time, ratio, pixels:common.pixels};
    const before = ratio > share + epsilon ? sceneFeatures(first, common.mask) : null;
    const after = before ? sceneFeatures(second, common.mask) : null;
    if (!before || !after || !common.pixels) {
      pending.push({index:i, time:second.time, ratio, pixels:common.pixels,
        reason:`共同露出的现场只占画面框的 ${Math.round(ratio * 100)}%`});
      candidates.push({...base, score:null, distribution:null, structure:null, sufficient:false});
      continue;
    }
    const result = compare(before, after);
    if (result.shared < leastCells) {
      pending.push({index:i, time:second.time, ratio, pixels:common.pixels,
        reason:'共同露出的现场不足以形成可比较的空间格'});
      candidates.push({...base, score:null, distribution:null, structure:null, sufficient:false, shared:result.shared});
      continue;
    }
    candidates.push({...base, ...result, sufficient:true});
  }
  return {candidates, pending};
}

// 演示出现区间：以首张状态改变的样本为界，末次出现收束到实际片尾。
function presenceRuns(frames, sheet, duration) {
  const present = frames.map(frame => Boolean(windowAt(sheet, frame.time)));
  const runs = [];
  for (let i = 0; i < frames.length;) {
    if (!present[i]) { i++; continue; }
    let j = i + 1;
    while (j < frames.length && present[j]) j++;
    runs.push({from:i, to:j, start:frames[i].time, end:j < frames.length ? frames[j].time : duration});
    i = j;
  }
  return {present, runs};
}

// 演示证据：只看小窗自身，网格按小窗局部坐标，搬动不改变取样位置。
function demoEvidence(source, runs) {
  const {frames, sheet} = source;
  return runs.map(run => {
    const candidates = [];
    for (let i = run.from + 1; i < run.to; i++) {
      const beforeRect = windowRect(frames[i - 1], sheet);
      const afterRect = windowRect(frames[i], sheet);
      if (!beforeRect || !afterRect) continue;
      const before = windowFeatures(frames[i - 1], beforeRect);
      const after = windowFeatures(frames[i], afterRect);
      if (!before.pixels || !after.pixels) continue;
      candidates.push({index:i, time:frames[i].time, ...compare(before, after), sufficient:true});
    }
    return {...run, candidates};
  });
}

// 一次性整理画面证据；调阈值时只重跑筛选，不重新读像素。
export function characterizeTracks(source) {
  if (!source.sheet) throw new Error('缺少剪辑单，无法区分现场与演示。');
  if (!source.frames?.length) throw new Error('没有可用的采样帧。');
  const scene = sceneEvidence(source);
  const {present, runs} = presenceRuns(source.frames, source.sheet, source.duration);
  const demo = demoEvidence(source, runs);
  return {...source, sceneCandidates:scene.candidates, scenePending:scene.pending, demoRuns:demo, present};
}

function blankSegment(frames, start, end, from, to) {
  return {id:0, start, end, from, to, score:null, blank:true,
    representative:nearest(frames, from, to, start, end)};
}

function contentSegments(frames, edges) {
  return edges.slice(0, -1).map((edge, i) => {
    const next = edges[i + 1];
    return {id:0, start:edge.time, end:next.time, from:edge.index, to:next.index,
      score:edge.score, blank:false,
      representative:nearest(frames, edge.index, next.index, edge.time, next.time)};
  });
}

export function analyzeTracks(source, threshold, minimum) {
  validate(threshold, minimum);
  if (!Array.isArray(source.sceneCandidates) || !Array.isArray(source.demoRuns)) {
    throw new Error('请先整理画面证据。');
  }
  const {frames, duration} = source;

  const sceneSelection = select(source.sceneCandidates, threshold, minimum, 0, duration);
  const sceneEdges = [
    {index:0, time:0, score:null},
    ...sceneSelection.accepted.map(point => ({index:point.index, time:point.time, score:point.score})),
    {index:frames.length, time:duration, score:null}
  ];
  const scene = {
    candidates:source.sceneCandidates,
    pending:source.scenePending,
    points:sceneSelection.accepted,
    rejected:sceneSelection.rejected,
    segments:contentSegments(frames, sceneEdges)
  };

  const runs = source.demoRuns.map(run => {
    const selection = select(run.candidates, threshold, minimum, run.start, run.end);
    return {...run, points:selection.accepted, rejected:selection.rejected};
  });
  const segments = [];
  let cursor = {time:0, index:0};
  for (const run of runs) {
    if (run.start > cursor.time + epsilon) segments.push(blankSegment(frames, cursor.time, run.start, cursor.index, run.from));
    const edges = [
      {index:run.from, time:run.start, score:null},
      ...run.points.map(point => ({index:point.index, time:point.time, score:point.score})),
      {index:run.to, time:run.end, score:null}
    ];
    segments.push(...contentSegments(frames, edges));
    cursor = {time:run.end, index:run.to};
  }
  if (cursor.time < duration - epsilon) segments.push(blankSegment(frames, cursor.time, duration, cursor.index, frames.length));
  if (!segments.length) segments.push(blankSegment(frames, 0, duration, 0, frames.length));
  segments.forEach((segment, i) => { segment.id = i + 1; });

  const demo = {
    intervals:runs.map(run => ({start:run.start, end:run.end, from:run.from, to:run.to})),
    candidates:runs.flatMap(run => run.candidates),
    points:runs.flatMap(run => run.points.map(point => ({...point, run:{start:run.start, end:run.end}}))),
    rejected:runs.flatMap(run => run.rejected.map(point => ({...point, run:{start:run.start, end:run.end}}))),
    runs,
    segments
  };

  return {...source, threshold, minimum, scene, demo};
}

// 按原片时刻在两路里定位：返回段、段内最近的实际样本、以及该时刻的小窗矩形。
export function locate(result, trackName, time) {
  const segments = result[trackName].segments;
  let low = 0;
  let high = segments.length - 1;
  let segment = segments[segments.length - 1];
  while (low <= high) {
    const middle = (low + high) >> 1;
    const part = segments[middle];
    if (time < part.start - epsilon) high = middle - 1;
    else if (middle < segments.length - 1 && time >= part.end - epsilon) low = middle + 1;
    else { segment = part; break; }
  }
  const frames = result.frames;
  let index = Math.max(0, Math.min(frames.length - 1, segment.from));
  let best = Infinity;
  for (let i = segment.from; i < Math.min(segment.to, frames.length); i++) {
    const gap = Math.abs(frames[i].time - time);
    if (gap < best) { best = gap; index = i; }
  }
  return {track:trackName, segment, index, frame:frames[index],
    window:trackName === 'demo' ? windowRect(frames[index], result.sheet) : null};
}
