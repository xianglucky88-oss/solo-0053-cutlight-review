export function manifest(result) {
  return {version:1,duration:result.duration,samples:result.frames.length,
    mergedCuts:(result.merged ?? []).map(cut => ({time:cut.time,offset:cut.offset,match:cut.score})),
    segments:result.segments.map(segment => ({
      start:segment.start,end:segment.end,representative:result.frames[segment.representative].time,score:segment.score,
      unfold:segment.unfold ? {
        artworkWidth:segment.unfold.artworkWidth,
        reachedWidth:segment.unfold.reachedWidth,
        blankColumns:segment.unfold.covered.reduce((columns,covered,column) => {
          if (!covered) columns.push(column);
          return columns;
        },[]),
        suppliers:segment.unfold.origins.map(item => ({
          time:result.frames[item.index].time,origin:item.origin,
          columns:segment.unfold.suppliers.reduce((count,supplier) => count+(supplier === item.index),0),
        })),
      } : {stitchable:false},
    }))};
}
