import {SHARD_COUNT, encodeShards} from './codec.mjs';
import {buildAttachment, sha256} from './container.mjs';
import {buildSnapshot} from './snapshot.mjs';

function newExportId() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

// 一次导出产生同批次的 SHARD_COUNT 个附件，任一附件都可独立校验。
export async function buildHandover(review) {
  const snapshot = buildSnapshot(review);
  const payload = snapshot.subarray(8);
  const payloadHash = await sha256(payload);
  const exportId = newExportId();
  const shards = encodeShards(payload);
  const files = [];
  for (let index = 0; index < SHARD_COUNT; index++) {
    const header = {
      format: 'cutlight-handover',
      version: 1,
      exportId,
      shard: index,
      shardCount: SHARD_COUNT,
      required: 3,
      payloadLength: payload.byteLength,
      payloadHash,
      shardHash: await sha256(shards[index]),
      createdAt: new Date().toISOString()
    };
    const bytes = buildAttachment(header, shards[index]);
    files.push({
      name: `cutlight-handover-${exportId}-${index + 1}of${SHARD_COUNT}.clh`,
      bytes,
      header
    });
  }
  return {exportId, files};
}
