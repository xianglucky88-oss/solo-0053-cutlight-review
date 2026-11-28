// 剪辑师的核查号：原帧上的整像素选框。核查号归属包含原帧的镜段，
// 每镜最多八个，编号全片唯一，重切镜段后也不会重号。
let sequence = 0;

export const capacity = 8;

export function owning(marks, segment) {
  return marks.filter(mark => mark.frame >= segment.from && mark.frame < segment.to);
}

export function insert(marks, segment, mark) {
  const label = String(mark.label ?? '').trim();
  if (!label) throw new Error('先给一个核查号。');
  const own = owning(marks,segment);
  if (own.length >= capacity) throw new Error('每镜最多八个核查号。');
  if (marks.some(existing => existing.label === label)) throw new Error(`核查号 ${label} 已被使用。`);
  return [...marks, {...mark, label, id:++sequence}];
}

export function remove(marks, mark) {
  return marks.filter(existing => existing !== mark);
}

// 重切镜段后可能把两段并成一段：段内按采样时刻保留较早的八个，
// 其余退回；全片编号始终唯一，所以重号不会发生。
export function trim(marks, segments) {
  const keep = new Set();
  const dropped = [];
  for (const segment of segments) {
    const own = owning(marks,segment).sort((a,b) => a.frame-b.frame || a.id-b.id);
    own.slice(0,capacity).forEach(mark => keep.add(mark));
    own.slice(capacity).forEach(mark => dropped.push(mark));
  }
  return {marks:marks.filter(mark => keep.has(mark)), dropped};
}
