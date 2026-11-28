export function manifest(result) {
  return {version:1,duration:result.duration,samples:result.frames.length,...(result.loop ? {loop:true} : {}),segments:result.segments.map(segment => ({
    start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score,
    ...(segment.wrap ? {wrap:true,span:segment.span} : {})
  }))};
}
