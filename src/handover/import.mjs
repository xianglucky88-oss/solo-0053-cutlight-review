import {REQUIRED_SHARDS, reconstruct} from './codec.mjs';
import {readAttachment, sha256, SNAPSHOT_MAGIC} from './container.mjs';
import {openSnapshot} from './snapshot.mjs';

// 输入若干 File/Blob（顺序任意、可重复、可来自不同批次），输出恢复结果或问题清单。
// 当前打开的素材与设置由调用方持有：本函数不修改任何既有会话状态。
export async function readHandover(attachments) {
  const notices = [];
  const batches = new Map();
  for (const attachment of attachments) {
    const name = attachment.name || '未命名附件';
    let bytes;
    try {
      bytes = new Uint8Array(await attachment.arrayBuffer());
    } catch {
      notices.push(`${name} 无法读取，已跳过。`);
      continue;
    }
    const parsed = await readAttachment(bytes, name);
    if (!parsed.ok) {
      notices.push(parsed.reason);
      continue;
    }
    const {header} = parsed;
    if (!batches.has(header.exportId)) batches.set(header.exportId, {header, shards:new Map()});
    const batch = batches.get(header.exportId);
    if (batch.shards.has(header.shard)) {
      notices.push(`第 ${header.shard + 1} 份（${name}）与已选附件重复，已忽略，不能当作另一份使用。`);
      continue;
    }
    batch.shards.set(header.shard, {index:header.shard, data:parsed.data, name, header});
  }

  if (batches.size === 0) {
    return {ok:false, notices:notices.length ? notices : ['没有可识别的交接附件。']};
  }
  if (batches.size > 1) {
    const summary = [...batches.values()]
      .map(batch => `批次 ${batch.header.exportId.slice(0, 8)}… 有 ${batch.shards.size} 份`)
      .join('；');
    notices.push(`附件来自 ${batches.size} 次不同的导出（${summary}）。同一批附件才能恢复，请只保留同一次导出的附件。`);
    return {ok:false, notices};
  }

  const batch = batches.values().next().value;
  const {header} = batch;
  const shards = [...batch.shards.values()];
  const stable = ['shardCount','required','payloadLength','payloadHash'];
  if (shards.some(shard => stable.some(key => shard.header[key] !== header[key]))) {
    notices.push('同批附件的导出信息不一致，附件可能被篡改，恢复中止。');
    return {ok:false, notices};
  }
  if (shards.some(shard => shard.data.byteLength !== shards[0].data.byteLength)) {
    notices.push('同批附件的分片长度不一致，附件可能已损坏，恢复中止。');
    return {ok:false, notices};
  }
  if (shards.length < REQUIRED_SHARDS) {
    notices.push(`本批有效附件只有 ${shards.length} 份，恢复至少需要 ${REQUIRED_SHARDS} 份，当前资料无法恢复全部画面和设置。`);
    return {ok:false, notices};
  }

  let payload;
  try {
    payload = reconstruct(shards, header.payloadLength);
  } catch (error) {
    notices.push(`重建失败：${error.message}`);
    return {ok:false, notices};
  }
  if (await sha256(payload) !== header.payloadHash) {
    notices.push('重建后的内容与导出记录的摘要不一致，附件可能已损坏，恢复中止。');
    return {ok:false, notices};
  }

  // reconstruct 给出的是快照容器中魔数与长度之后的载荷，补回容器头再交给快照解析。
  const container = new Uint8Array(SNAPSHOT_MAGIC.length + 4 + payload.byteLength);
  container.set(SNAPSHOT_MAGIC, 0);
  new DataView(container.buffer).setUint32(SNAPSHOT_MAGIC.length, payload.byteLength, true);
  container.set(payload, SNAPSHOT_MAGIC.length + 4);

  let snapshot;
  try {
    snapshot = openSnapshot(container);
  } catch (error) {
    notices.push(error.message);
    return {ok:false, notices};
  }

  const present = new Set(batch.shards.keys());
  const absent = [];
  for (let index = 0; index < header.shardCount; index++) {
    if (!present.has(index)) absent.push(`第 ${index + 1} 份`);
  }
  if (absent.length) notices.push(`已用 ${batch.shards.size} 份附件完整恢复；缺少 ${absent.join('、')}，不影响内容。`);
  return {ok:true, notices, exportId:header.exportId, snapshot, header};
}
