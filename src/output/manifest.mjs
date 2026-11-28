export function manifest(result) {
  const segments = result.segments.map(segment => {
    const entry = {start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score};
    if (result.transparent && segment.score !== null) entry.evidence = [...segment.evidence];
    return entry;
  });
  const base = {version:1,duration:result.duration,samples:result.frames.length,segments};
  if (!result.transparent) return base;
  const cuts = result.points.map(point => ({time:point.time,score:point.score,evidence:[...point.evidence]}));
  const suppressed = result.rejected.map(point => ({
    time:point.time,score:point.score,evidence:[...point.evidence],conflicts:point.blockedBy
  }));
  return {version:1,transparent:true,backdrops:['black','white'],...base,cuts,suppressed};
}
