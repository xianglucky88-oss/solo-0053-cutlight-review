// 附件容器：魔数 + JSON 头长度 + UTF-8 JSON 头 + 原始分片字节。
// 头部的哈希清单让每份附件都能独立校验，损坏可具名指出。
export const ATTACHMENT_MAGIC = new TextEncoder().encode('CLH1');
export const SNAPSHOT_MAGIC = new TextEncoder().encode('CLS1');

export async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
}

export function buildAttachment(header, shard) {
  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const buffer = new Uint8Array(ATTACHMENT_MAGIC.length + 4 + headerBytes.length + shard.byteLength);
  let offset = 0;
  buffer.set(ATTACHMENT_MAGIC, offset);
  offset += ATTACHMENT_MAGIC.length;
  new DataView(buffer.buffer).setUint32(offset, headerBytes.length, true);
  offset += 4;
  buffer.set(headerBytes, offset);
  offset += headerBytes.length;
  buffer.set(shard, offset);
  return buffer;
}

export async function readAttachment(bytes, name) {
  const fail = reason => ({ok:false, name, reason});
  if (bytes.byteLength < ATTACHMENT_MAGIC.length + 4) return fail(`附件（${name}）不是工作台交接附件。`);
  for (let i = 0; i < ATTACHMENT_MAGIC.length; i++) {
    if (bytes[i] !== ATTACHMENT_MAGIC[i]) return fail(`附件（${name}）不是工作台交接附件。`);
  }
  const headerLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(ATTACHMENT_MAGIC.length, true);
  const headerStart = ATTACHMENT_MAGIC.length + 4;
  if (!headerLength || headerStart + headerLength > bytes.byteLength) return fail(`附件（${name}）头部不完整，文件已损坏。`);
  let header;
  try {
    header = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(headerStart, headerStart + headerLength)));
  } catch {
    return fail(`附件（${name}）头部无法解析，文件已损坏。`);
  }
  const required = ['exportId','shard','shardCount','required','payloadLength','payloadHash','shardHash'];
  if (!required.every(key => key in header)) return fail(`附件（${name}）头部字段缺失，文件已损坏。`);
  if (!Number.isInteger(header.shard) || header.shard < 0 || header.shard >= header.shardCount) return fail(`附件（${name}）片号无效，文件已损坏。`);
  const data = bytes.subarray(headerStart + headerLength);
  const actualHash = await sha256(data);
  if (actualHash !== header.shardHash) return fail(`第 ${header.shard + 1} 份（${name}）校验未通过，文件已损坏。`);
  return {ok:true, name, header, data};
}
