import {offsetOptions, status, pendingReason} from './constants.mjs';
import {pairMarks} from './pairing.mjs';

function evaluateOffset(shot, frames, offset) {
  const support = [];
  const boundary = [];
  const conflicts = [];
  for (let leftIndex = shot.from; leftIndex < shot.to; leftIndex++) {
    const rightIndex = leftIndex + offset;
    const outOfRange = rightIndex < 0 || rightIndex >= frames.length;
    const rightMissing = outOfRange || frames[rightIndex].rightMissing;
    const entry = {
      leftFrame: leftIndex,
      rightFrame: rightMissing ? null : rightIndex,
      offset
    };
    const leftFrame = frames[leftIndex].left;
    if (rightMissing) {
      entry.status = status.pending;
      entry.reason = pendingReason.missingRight;
      entry.pairs = [];
      conflicts.push(entry);
      continue;
    }
    const pairs = pairMarks(leftFrame, frames[rightIndex].right);
    entry.pairs = pairs;
    const confirmed = pairs.filter(pair => pair.status === status.confirmed);
    if (confirmed.length) {
      entry.status = status.confirmed;
      entry.crossesBoundary = rightIndex < shot.from || rightIndex >= shot.to;
      // 偏移能否确立只看本镜内的校准画面；跨界配对留待偏移确认后做帧级回查。
      if (entry.crossesBoundary) boundary.push(entry);
      else support.push(entry);
    } else if (pairs.length) {
      // 有标记但无法确认同点：本帧不支持该偏移，但不构成反证
      // （板号不同、标板不全或运动错位都可能导致配不上）。
      entry.status = status.pending;
      entry.reason = pendingReason.unmatched;
    } else {
      // 本帧没有可用校准画面，既不支持也不反证。
      entry.status = status.pending;
      entry.reason = pendingReason.noEvidence;
    }
  }
  return {offset, support, boundary, conflicts};
}

// 偏移无法确认时，逐帧保留同步候选下的核对现场，镜级统一标为待核。
function pendingEntries(shot, frames, reason) {
  const entries = new Map();
  for (let leftIndex = shot.from; leftIndex < shot.to; leftIndex++) {
    const rightIndex = leftIndex;
    const missing = rightIndex >= frames.length || frames[rightIndex].rightMissing;
    const entry = {leftFrame: leftIndex, rightFrame: missing ? null : rightIndex, offset: null};
    if (missing) {
      entry.status = status.pending;
      entry.reason = pendingReason.missingRight;
      entry.pairs = [];
    } else {
      // 保留同步候选下的核对现场；镜级未确认时帧级一律待核。
      entry.pairs = pairMarks(frames[leftIndex].left, frames[rightIndex].right);
      entry.status = status.pending;
      entry.reason = reason;
    }
    entries.set(leftIndex, entry);
  }
  return entries;
}

// 镜内偏移只能由本镜可见校准画面唯一支持，近邻镜段的结论不参与。
export function evaluateShot(shot, frames) {
  const evaluations = offsetOptions.map(offset => evaluateOffset(shot, frames, offset));
  // 有本镜校准画面支持的偏移才是候选；右帧缺失只让相应帧待核，不否决整条偏移。
  const supported = evaluations.filter(option => option.support.length > 0);
  const entries = new Map();
  if (supported.length === 1) {
    const chosen = supported[0];
    for (const entry of chosen.support) entries.set(entry.leftFrame, entry);
    // 跨界配对在偏移确立后纳入帧级回查（确属本镜的同刻画面）。
    for (const entry of chosen.boundary) if (!entries.has(entry.leftFrame)) entries.set(entry.leftFrame, entry);
    for (const option of chosen.conflicts) if (!entries.has(option.leftFrame)) entries.set(option.leftFrame, option);
    for (let leftIndex = shot.from; leftIndex < shot.to; leftIndex++) {
      if (!entries.has(leftIndex)) {
        const rightIndex = leftIndex + chosen.offset;
        const missing = rightIndex < 0 || rightIndex >= frames.length || frames[rightIndex].rightMissing;
        entries.set(leftIndex, {
          leftFrame: leftIndex,
          rightFrame: missing ? null : rightIndex,
          offset: chosen.offset,
          status: status.pending,
          reason: missing ? pendingReason.missingRight : pendingReason.noEvidence,
          pairs: []
        });
      }
    }
    return {
      shotId: shot.id,
      status: status.confirmed,
      offset: chosen.offset,
      supportFrames: chosen.support.map(entry => entry.leftFrame),
      boundaryFrames: chosen.boundary.map(entry => entry.leftFrame),
      entries
    };
  }
  const reason = supported.length > 1 ? pendingReason.ambiguous : pendingReason.noEvidence;
  return {
    shotId: shot.id,
    status: status.pending,
    offset: null,
    reason,
    supportFrames: [],
    boundaryFrames: [],
    entries: pendingEntries(shot, frames, reason)
  };
}
