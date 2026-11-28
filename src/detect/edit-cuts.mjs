const byIndex = (a, b) => a.index - b.index;
export function addBoundary(points, hardCuts, fields, index) {
  if (!Number.isInteger(index) || index <= 0 || index >= fields.length) return null;
  if (hardCuts.some(cut => cut.index === index)) return null;
  return {
    points:[...points,{index, time:fields[index].time, score:null, certain:true, manual:true}].sort(byIndex),
    hardCuts:[...hardCuts,{index, certain:true, manual:true}].sort(byIndex)
  };
}
export function mergeBoundary(points, index) {
  return points.filter(point => point.index !== index);
}
export function deleteBoundary(points, hardCuts, index) {
  return {
    points:points.filter(point => point.index !== index),
    hardCuts:hardCuts.filter(cut => cut.index !== index)
  };
}
export function nudgeBoundary(points, hardCuts, fields, from, delta) {
  const to = from + delta;
  if (!Number.isInteger(to) || to <= 0 || to >= fields.length) return null;
  if (hardCuts.some(cut => cut.index === to)) return null;
  if (!points.some(point => point.index === from)) return null;
  return {
    points:points.map(point => point.index === from ? {...point, index:to, time:fields[to].time, certain:true, manual:true} : point).sort(byIndex),
    hardCuts:hardCuts.map(cut => cut.index === from ? {...cut, index:to, certain:true, manual:true} : cut).sort(byIndex)
  };
}
