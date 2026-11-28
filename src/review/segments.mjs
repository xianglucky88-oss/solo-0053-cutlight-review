export function reviewSegments(positions, boundaries, fps) {
  const edges = [{position:0, kind:'片头', score:null}, ...boundaries, {position:positions.length}];
  return edges.slice(0,-1).map((edge, index) => {
    const from = edge.position;
    const to = edges[index+1].position;
    return {id:index+1, from, to, start:from/fps, end:to/fps, kind:edge.kind, score:edge.score ?? null,
      representative:Math.floor((from+to)/2)};
  });
}
