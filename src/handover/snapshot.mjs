import {SNAPSHOT_MAGIC} from './container.mjs';

// 快照 = 魔数 + 元数据长度 + JSON 元数据 + 全部帧的 RGBA 像素拼接。
// 候选切点由像素在恢复端确定性重算，所以快照只需保存原始帧与参数。
export function buildSnapshot({sourceName, frames, duration, interval, threshold, minimum, view}) {
  const frameWidth = frames[0]?.width;
  const frameHeight = frames[0]?.height;
  if (!frameWidth || !frameHeight) throw new Error('没有可导出的画面。');
  const pixelSize = frameWidth * frameHeight * 4;
  if (frames.some(frame => frame.data.byteLength !== pixelSize || frame.width !== frameWidth || frame.height !== frameHeight)) {
    throw new Error('画面尺寸不一致，无法导出。');
  }
  const metadata = {
    version: 1,
    source: {name:sourceName ?? '', offline:true},
    duration,
    interval,
    settings: {threshold, minimum},
    view,
    frameWidth,
    frameHeight,
    frames: frames.map(frame => ({time:frame.time, box:frame.box}))
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(metadata));
  const pixelBytes = new Uint8Array(pixelSize * frames.length);
  frames.forEach((frame, index) => pixelBytes.set(frame.data, index * pixelSize));
  const payload = new Uint8Array(4 + jsonBytes.length + pixelBytes.length);
  new DataView(payload.buffer).setUint32(0, jsonBytes.length, true);
  payload.set(jsonBytes, 4);
  payload.set(pixelBytes, 4 + jsonBytes.length);

  const container = new Uint8Array(SNAPSHOT_MAGIC.length + 4 + payload.length);
  let offset = 0;
  container.set(SNAPSHOT_MAGIC, offset);
  offset += SNAPSHOT_MAGIC.length;
  new DataView(container.buffer).setUint32(offset, payload.length, true);
  offset += 4;
  container.set(payload, offset);
  return container;
}

export function openSnapshot(bytes) {
  if (bytes.byteLength < SNAPSHOT_MAGIC.length + 8) throw new Error('恢复的快照不完整。');
  for (let i = 0; i < SNAPSHOT_MAGIC.length; i++) {
    if (bytes[i] !== SNAPSHOT_MAGIC[i]) throw new Error('快照格式无法识别。');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const payloadLength = view.getUint32(SNAPSHOT_MAGIC.length, true);
  const payloadStart = SNAPSHOT_MAGIC.length + 4;
  if (payloadStart + payloadLength !== bytes.byteLength) throw new Error('快照长度不匹配，恢复失败。');
  const jsonLength = view.getUint32(payloadStart, true);
  if (jsonLength === 0 || 4 + jsonLength > payloadLength) throw new Error('快照元数据不完整，恢复失败。');
  let metadata;
  try {
    metadata = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(payloadStart + 4, payloadStart + 4 + jsonLength)));
  } catch {
    throw new Error('快照元数据无法解析，恢复失败。');
  }
  validateMetadata(metadata);
  const {frameWidth, frameHeight, frames} = metadata;
  const pixelSize = frameWidth * frameHeight * 4;
  const pixelStart = payloadStart + 4 + jsonLength;
  if (payloadLength - 4 - jsonLength !== frames.length * pixelSize) throw new Error('快照像素区长度不匹配，恢复失败。');
  const restored = frames.map((entry, index) => ({
    time: entry.time,
    width: frameWidth,
    height: frameHeight,
    box: entry.box,
    data: new Uint8ClampedArray(bytes.slice(pixelStart + index * pixelSize, pixelStart + (index + 1) * pixelSize))
  }));
  return {metadata, frames: restored};
}

function validateMetadata(metadata) {
  const problems = [];
  if (!metadata || metadata.version !== 1) problems.push('版本');
  if (!Number.isFinite(metadata?.duration) || metadata.duration <= 0) problems.push('片长');
  if (![0.25, 0.5, 1].includes(metadata?.interval)) problems.push('采样间隔');
  const settings = metadata?.settings;
  if (!settings || !Number.isFinite(settings.threshold) || settings.threshold <= 0 || settings.threshold > 1) problems.push('切点阈值');
  if (!settings || !Number.isFinite(settings.minimum) || settings.minimum <= 0 || settings.minimum > 10) problems.push('最短镜段');
  if (!Array.isArray(metadata?.frames) || metadata.frames.length === 0) problems.push('画面');
  if (!Number.isInteger(metadata?.frameWidth) || !Number.isInteger(metadata?.frameHeight)) problems.push('画幅');
  if (metadata.frames?.some(frame => !frame.box || !Number.isFinite(frame.time))) problems.push('画面标注');
  if (problems.length) throw new Error(`快照字段无效：${problems.join('、')}。`);
}
