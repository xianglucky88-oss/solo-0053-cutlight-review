export function distance(a,b) {
  const mean = (first, second) => first.reduce((total,value,index) => total + Math.abs(value-second[index]),0);
  const distribution = mean(a.histogram,b.histogram)/2;
  const structure = mean(a.cells,b.cells)/a.cells.length;
  return {distribution,structure,score:.72*distribution+.28*structure};
}
