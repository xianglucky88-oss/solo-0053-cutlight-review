export function positions(entries) {
  const list = [];
  entries.forEach((entry, index) => {
    for (let offset = 0; offset < entry.length; offset++) {
      const source = entry.direction === 'freeze' ? entry.start
        : entry.direction === 'reverse' ? entry.start - offset
        : entry.start + offset;
      if (source < 0) throw new Error(`试剪单第 ${index+1} 条倒放越过原片开头。`);
      list.push({source, entry:index, offset});
    }
  });
  return list;
}
export function needed(positions) {
  const used = new Set();
  const context = new Set();
  for (const position of positions) used.add(position.source);
  for (let index = 0; index + 1 < positions.length; index++) {
    const current = positions[index].source;
    const next = positions[index+1].source;
    if (Math.abs(next-current) !== 1) continue;
    const a = Math.min(current, next);
    const b = Math.max(current, next);
    for (const frame of [a-2, a-1, b+1, b+2]) if (!used.has(frame)) context.add(frame);
  }
  const sort = set => [...set].sort((first, second) => first-second);
  return {used:sort(used), context:sort(context)};
}
