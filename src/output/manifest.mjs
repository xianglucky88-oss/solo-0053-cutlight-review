export function manifest(result) {
  if (result.mode === 'review') return {version:1, mode:'review', fps:result.fps, duration:result.duration, frames:result.positions.length,
    segments:result.segments.map(segment => ({
      start:segment.start, end:segment.end, from:segment.from, to:segment.to, kind:segment.kind, score:segment.score,
      representative:{position:segment.representative, source:result.positions[segment.representative].source, time:segment.representative/result.fps}
    }))};
  return {version:1,duration:result.duration,samples:result.frames.length,segments:result.segments.map(segment => ({
    start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score
  }))};
}
