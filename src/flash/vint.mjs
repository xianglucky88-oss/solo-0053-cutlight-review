// EBML 可变长整数与基础标量读取，纯函数便于离线核验。
export function readVint(bytes, offset) {
  if (offset >= bytes.length) throw new Error('EBML 数据被截断。');
  const first = bytes[offset];
  let length = 1;
  while (length <= 8 && (first & (0x80 >> (length - 1))) === 0) length++;
  if (length > 8 || offset + length > bytes.length) throw new Error('EBML 变长整数无效。');
  let value = first & (0xff >>> length);
  for (let index = 1; index < length; index++) value = value * 256 + bytes[offset + index];
  const allOnes = 2 ** (7 * length) - 1;
  return {value: value === allOnes ? null : value, length};
}

// EBML 元素标识同样是变长编码，但保留标志位本身作为 ID 的一部分。
export function readElementId(bytes, offset) {
  if (offset >= bytes.length) throw new Error('EBML 数据被截断。');
  const first = bytes[offset];
  let length = 1;
  while (length <= 8 && (first & (0x80 >> (length - 1))) === 0) length++;
  if (length > 8 || offset + length > bytes.length) throw new Error('EBML 元素标识无效。');
  let value = 0;
  for (let index = 0; index < length; index++) value = value * 256 + bytes[offset + index];
  return {value, length};
}

export function vintLength(value) {
  if (!Number.isInteger(value) || value < 0) throw new Error('变长整数须为非负整数。');
  let length = 1;
  while (value > 2 ** (7 * length) - 2 && length < 8) length++;
  return length;
}

export function writeVint(bytes, value, fixedLength) {
  const length = fixedLength ?? vintLength(value);
  if (value >= 2 ** (7 * length) - 1) throw new Error('变长整数容纳不下该值。');
  let payload = value;
  const out = new Array(length);
  for (let index = length - 1; index > 0; index--) {
    out[index] = payload & 0xff;
    payload = Math.floor(payload / 256);
  }
  out[0] = payload | (0x80 >> (length - 1));
  bytes.push(...out);
  return length;
}

export function readUint(bytes, offset, length) {
  let value = 0;
  for (let index = 0; index < length; index++) value = value * 256 + bytes[offset + index];
  return value;
}

export function readSigned(bytes, offset, length) {
  let value = readUint(bytes, offset, length);
  const top = bytes[offset] & 0x80;
  if (top) value -= 2 ** (8 * length);
  return value;
}

export function readFloat(bytes, offset, length) {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, length);
  if (length === 4) return view.getFloat32(0);
  if (length === 8) return view.getFloat64(0);
  return 0;
}

export function readString(bytes, offset, length) {
  let end = offset + length;
  while (end > offset && bytes[end - 1] === 0) end--;
  return TextDecoder.prototype.decode.call(new TextDecoder('utf-8'), bytes.subarray(offset, end));
}
