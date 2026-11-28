const directions = new Map([
  ['正放','forward'],['倒放','reverse'],['定格','freeze'],
  ['forward','forward'],['reverse','reverse'],['freeze','freeze'],
]);
export function parseEdl(text) {
  const entries = [];
  String(text).split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) return;
    const fields = line.split(/[\s,]+/).filter(Boolean);
    if (fields.length !== 3) throw new Error(`试剪单第 ${index+1} 行需要 3 个字段：源起帧 走向 持续帧数。`);
    const [startRaw, directionRaw, lengthRaw] = fields;
    const start = Number(startRaw);
    const length = Number(lengthRaw);
    if (!Number.isInteger(start) || start < 0) throw new Error(`试剪单第 ${index+1} 行源起帧无效。`);
    const direction = directions.get(directionRaw) ?? directions.get(directionRaw.toLowerCase());
    if (!direction) throw new Error(`试剪单第 ${index+1} 行走向无效，应为正放、倒放或定格。`);
    if (!Number.isInteger(length) || length < 1) throw new Error(`试剪单第 ${index+1} 行持续帧数无效。`);
    entries.push({start, direction, length});
  });
  if (!entries.length) throw new Error('试剪单没有有效条目。');
  return entries;
}
