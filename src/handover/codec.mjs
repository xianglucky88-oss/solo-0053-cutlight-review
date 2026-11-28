import {gfMul, vandermonde, invert} from './gf256.mjs';

// 5 份附件、任意 3 份可恢复：3 个数据片 + 2 个校验片。
export const SHARD_COUNT = 5;
export const REQUIRED_SHARDS = 3;

const generator = vandermonde(SHARD_COUNT, REQUIRED_SHARDS);

// 将载荷零填充到 REQUIRED_SHARDS 的整倍数后按字节切片，全部 SHARD_COUNT 片
// 都由范德蒙矩阵编码：任取 REQUIRED_SHARDS 片即可求逆重建。
export function encodeShards(payload) {
  const remainder = payload.byteLength % REQUIRED_SHARDS;
  const paddedLength = remainder === 0 ? payload.byteLength : payload.byteLength + REQUIRED_SHARDS - remainder;
  const shardLength = paddedLength / REQUIRED_SHARDS;
  const bytes = new Uint8Array(paddedLength);
  bytes.set(payload);
  const pieces = Array.from({length:REQUIRED_SHARDS}, (_, column) =>
    bytes.subarray(column * shardLength, (column + 1) * shardLength));
  const shards = Array.from({length:SHARD_COUNT}, () => new Uint8Array(shardLength));
  for (let row = 0; row < SHARD_COUNT; row++) {
    const target = shards[row];
    const coefficients = generator[row];
    for (let column = 0; column < REQUIRED_SHARDS; column++) {
      const factor = coefficients[column];
      if (factor === 0) continue;
      const piece = pieces[column];
      for (let offset = 0; offset < shardLength; offset++) {
        target[offset] ^= gfMul(piece[offset], factor);
      }
    }
  }
  return shards;
}

// 从至少 REQUIRED_SHARDS 份有效附件重建原始载荷。
export function reconstruct(available, payloadLength) {
  if (available.length < REQUIRED_SHARDS) throw new Error('有效附件不足，无法恢复。');
  const present = available.slice(0, REQUIRED_SHARDS);
  const shardLength = present[0].data.byteLength;
  if (present.some(shard => shard.data.byteLength !== shardLength)) throw new Error('附件长度不一致。');
  const subMatrix = present.map(shard => generator[shard.index]);
  const inverse = invert(subMatrix);
  const recovered = Array.from({length:REQUIRED_SHARDS}, () => new Uint8Array(shardLength));
  for (let row = 0; row < REQUIRED_SHARDS; row++) {
    const target = recovered[row];
    for (let source = 0; source < REQUIRED_SHARDS; source++) {
      const factor = inverse[row][source];
      if (factor === 0) continue;
      const piece = present[source].data;
      for (let offset = 0; offset < shardLength; offset++) {
        target[offset] ^= gfMul(piece[offset], factor);
      }
    }
  }
  const merged = new Uint8Array(shardLength * REQUIRED_SHARDS);
  recovered.forEach((shard, index) => merged.set(shard, index * shardLength));
  return merged.subarray(0, payloadLength);
}
