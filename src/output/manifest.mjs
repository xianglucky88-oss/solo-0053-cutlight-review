export function manifest(result) {
  if (result.mode === 'field') return fieldManifest(result);
  return {version:1,duration:result.duration,samples:result.frames.length,segments:result.segments.map(segment => ({
    start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score
  }))};
}
function fieldManifest(result) {
  const timeOf = index => result.fields[index].time;
  const uncertain = {certain:false, note:'无法确认场级切点'};
  return {
    version:2,
    mode:'field',
    fps:25,
    fieldOrder:result.order,
    duration:result.duration,
    fields:result.fields.length,
    cuts:result.hardCuts.map(cut => ({time:timeOf(cut.index), ...(cut.certain === false ? uncertain : {})})),
    segments:result.segments.map(segment => ({
      start:segment.start,
      end:segment.end,
      representative:timeOf(segment.representative),
      score:segment.score,
      ...(segment.certain === false ? uncertain : {})
    }))
  };
}
