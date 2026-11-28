export function manifest(result) {
  return {version:2,duration:result.duration,samples:result.frames.length,segments:result.segments.map(segment => {
    const review = segment.review;
    const output = {start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score};
    if (review) {
      output.marks = review.marks.map(mark => ({label:mark.label,sample:result.frames[mark.frame].time,
        rect:{...mark.rect},verified:mark.verified}));
      output.sheets = review.shots.map(shot => ({sample:shot.time,
        covers:shot.marks.map(item => ({label:item.label,at:{x:item.x,y:item.y,width:item.width,height:item.height}}))}));
    }
    return output;
  })};
}
