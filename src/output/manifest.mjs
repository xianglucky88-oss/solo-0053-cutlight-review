import {timecode} from './timecode.mjs';

function conflictOf(point) {
  if (!point.conflict) return null;
  return {time:point.conflict.time, kind:point.conflict.kind, timecode:timecode(point.conflict.time)};
}

// 单轨镜段清单（无剪辑单的整片粗切，与旧版结构一致）。
export function manifest(result) {
  if (!result.view) {
    return {version:1, duration:result.duration, samples:result.frames.length, segments:result.segments.map(segment => ({
      start:segment.start, end:segment.end, representative:result.frames[segment.representative].time, score:segment.score
    }))};
  }
  const track = result.view;
  const name = result.trackName ?? 'scene';
  return {
    version:2,
    track:name,
    duration:result.duration,
    samples:result.frames.length,
    threshold:result.threshold,
    minimum:result.minimum,
    segments:track.segments.map(segment => ({
      start:segment.start,
      end:segment.end,
      representative:result.frames[segment.representative].time,
      score:segment.score,
      blank:Boolean(segment.blank)
    })),
    rejected:(track.rejected ?? []).map(point => ({
      time:point.time, score:point.score, conflict:conflictOf(point)
    })),
    pending:(track.pending ?? []).map(point => ({time:point.time, reason:point.reason})),
    intervals:track.intervals ?? undefined
  };
}

// 两路合并清单，一次导出可回查现场与演示。
export function manifestAll(result) {
  if (!result.scene || !result.demo) return manifest(result);
  const pick = name => ({
    segments:result[name].segments.map(segment => ({
      start:segment.start, end:segment.end,
      representative:result.frames[segment.representative].time,
      score:segment.score, blank:Boolean(segment.blank)
    })),
    rejected:(result[name].rejected ?? []).map(point => ({time:point.time, score:point.score, conflict:conflictOf(point)})),
    pending:(result[name].pending ?? []).map(point => ({time:point.time, reason:point.reason})),
    intervals:result[name].intervals ?? null
  });
  return {
    version:2,
    duration:result.duration,
    samples:result.frames.length,
    threshold:result.threshold,
    minimum:result.minimum,
    scene:pick('scene'),
    demo:pick('demo')
  };
}
