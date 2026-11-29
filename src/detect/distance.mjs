export function distance(a, b) {
  let distribution = 0;
  for (let i = 0; i < a.histogram.length; i++) distribution += Math.abs(a.histogram[i] - b.histogram[i]);
  distribution /= 2;
  // 只比较两侧都有效覆盖的空间格；小窗搬动导致的边界格不计入。
  let structure = 0;
  let shared = 0;
  for (let i = 0; i < a.cells.length; i++) {
    if (a.eligible && a.eligible[i] === false) continue;
    if (b.eligible && b.eligible[i] === false) continue;
    structure += Math.abs(a.cells[i] - b.cells[i]);
    shared++;
  }
  if (shared) structure /= shared;
  return {distribution, structure, shared, score:.72 * distribution + .28 * structure};
}
