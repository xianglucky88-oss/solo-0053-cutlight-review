export function manifest(result) {
  return {
    version:2,
    duration:result.duration,
    samples:result.frames.length,
    segments:result.segments.map(segment => ({
      id:segment.id,
      start:segment.start,
      end:segment.end,
      representative:result.frames[segment.representative].time,
      score:segment.score,
    })),
    dissolves:result.dissolves.map(dissolve => ({
      start:dissolve.start,
      end:dissolve.end,
      fromAnchor:result.frames[dissolve.anchorA].time,
      toAnchor:result.frames[dissolve.anchorB].time,
      leftRepresentative:result.frames[result.segments.find(part => part.end === dissolve.start)?.representative ?? dissolve.anchorA].time,
      rightRepresentative:result.frames[result.segments.find(part => part.start === dissolve.end)?.representative ?? dissolve.anchorB].time,
    })),
    anomalies:result.anomalies.map(index => result.frames[index].time),
  };
}
