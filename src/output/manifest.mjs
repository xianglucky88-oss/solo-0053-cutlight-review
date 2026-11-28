export function manifest(result) {
  return {
    version:2,
    duration:result.duration,
    samples:result.frames.filter(frame => frame.sampled !== false).length,
    manualCuts:result.manuals ?? [],
    implicated:result.implicated ?? [],
    segments:result.segments.map(segment => ({
      start:segment.start,
      end:segment.end,
      representative:result.frames[segment.representative]?.time ?? segment.representativeTime,
      score:segment.score,
      boundary:segment.kind,
      short:segment.short,
      sampled:segment.sampled,
    })),
  };
}
