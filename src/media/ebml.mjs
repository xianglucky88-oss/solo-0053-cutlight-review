// EBML 元素读取，只做单层扫描与按需进入，避免整片复制。
export const elementId = {
  header:0x1a45dfa3,
  segment:0x18538067,
  info:0x1549a966,
  tracks:0x1654ae6b,
  trackEntry:0xae,
  trackNumber:0xd7,
  codecId:0x86,
  video:0xe0,
  pixelWidth:0xb0,
  pixelHeight:0xba,
  cluster:0x1f43b675,
  timestamp:0xe7,
  simpleBlock:0xa3,
  block:0xa1
};

// 读无符号 VINT，返回数值与总字节数。
export function readVint(view, offset) {
  const first = view.getUint8(offset);
  if (first === 0) throw new Error('WebM 的 EBML 长度字段无效。');
  let length = 1;
  while (length <= 8 && !(first & (1 << (8 - length)))) length++;
  if (length > 8) throw new Error('WebM 的 EBML 长度字段超出范围。');
  let value = first & (0xff >> length);
  for (let index = 1; index < length; index++) value = value * 256 + view.getUint8(offset + index);
  return {value, length};
}

// 读一个元素头：ID 按无符号大端整数返回，size 为 -1 表示未知长度（如 Segment/Cluster）。
export function readElement(view, offset) {
  const first = view.getUint8(offset);
  let idWidth = 1;
  while (idWidth <= 4 && !(first & (1 << (8 - idWidth)))) idWidth++;
  if (idWidth > 4 || offset + idWidth >= view.byteLength) throw new Error('WebM 的 EBML 元素头不完整。');
  let id = 0;
  for (let index = 0; index < idWidth; index++) id = id * 256 + view.getUint8(offset + index);
  const sizePart = readVint(view, offset + idWidth);
  const head = idWidth + sizePart.length;
  const unknownMark = Math.pow(2, 7 * sizePart.length) - 1;
  const size = sizePart.value === unknownMark ? -1 : sizePart.value;
  return {id, size, head, start:offset};
}

// 在 [start, end) 内依次枚举直接子元素。
export function* children(view, start, end) {
  let offset = start;
  while (offset < end) {
    const element = readElement(view, offset);
    const dataStart = offset + element.head;
    const dataEnd = element.size < 0 ? end : dataStart + element.size;
    if (dataEnd > end) throw new Error('WebM 元素超出父级范围。');
    yield {id:element.id, dataStart, dataEnd};
    offset = dataEnd;
  }
}

// 读取无符号整数内容。
export function uintValue(view, start, end) {
  let value = 0;
  for (let offset = start; offset < end; offset++) value = value * 256 + view.getUint8(offset);
  return value;
}

// 读取 ASCII/UTF-8 字符串内容。
export function textValue(view, start, end) {
  return new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset + start, end - start));
}
