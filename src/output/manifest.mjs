export function manifest(result, handoff) {
  const segments = handoff ? result.segments.slice(0,handoff.count) : result.segments;
  const document = {version:1,duration:result.duration,samples:result.frames.length,segments:segments.map(segment => ({
    start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score
  }))};
  if (handoff && !handoff.complete) document.handoff = {segments:segments.length,through:handoff.boundary};
  return document;
}
