import {children, elementId, readVint, textValue, uintValue} from './ebml.mjs';

// 解封装本地 WebM：仅接受单视频轨、固定画幅、CodecId 为 VP8 的逐行画面。
export function demuxWebm(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const root = Array.from(children(view, 0, view.byteLength));
  const segment = root.find(element => element.id === elementId.segment);
  if (!segment) throw new Error('文件缺少 WebM Segment，不是受支持的 VP8 WebM。');
  const segmentEnd = segment.dataEnd;
  let track;
  const blocks = [];
  for (const part of children(view, segment.dataStart, segmentEnd)) {
    if (part.id === elementId.tracks) {
      for (const entry of children(view, part.dataStart, part.dataEnd)) {
        if (entry.id !== elementId.trackEntry) continue;
        const parsed = parseTrack(view, entry.dataStart, entry.dataEnd);
        if (parsed) {
          if (track) throw new Error('当前复核只支持单视频轨的 WebM。');
          track = parsed;
        }
      }
    } else if (part.id === elementId.cluster) {
      collectCluster(view, part.dataStart, part.dataEnd, blocks);
    }
  }
  if (!track) throw new Error('WebM 中没有 VP8 视频轨。');
  if (!blocks.length) throw new Error('WebM 视频轨没有可解码的帧。');
  return {track, blocks};
}

function parseTrack(view, start, end) {
  const entry = {number:null, codec:null, width:null, height:null};
  for (const element of children(view, start, end)) {
    if (element.id === elementId.trackNumber) entry.number = uintValue(view, element.dataStart, element.dataEnd);
    else if (element.id === elementId.codecId) entry.codec = textValue(view, element.dataStart, element.dataEnd);
    else if (element.id === elementId.video) {
      for (const pixel of children(view, element.dataStart, element.dataEnd)) {
        if (pixel.id === elementId.pixelWidth) entry.width = uintValue(view, pixel.dataStart, pixel.dataEnd);
        else if (pixel.id === elementId.pixelHeight) entry.height = uintValue(view, pixel.dataStart, pixel.dataEnd);
      }
    }
  }
  if (entry.codec !== 'V_VP8' || !entry.width || !entry.height) return null;
  return entry;
}

function collectCluster(view, start, end, blocks) {
  let clusterTime = 0;
  for (const element of children(view, start, end)) {
    if (element.id === elementId.timestamp) {
      clusterTime = uintValue(view, element.dataStart, element.dataEnd);
    } else if (element.id === elementId.simpleBlock || element.id === elementId.block) {
      const block = parseBlock(view, element.dataStart, element.dataEnd, clusterTime);
      if (block) blocks.push(block);
    }
  }
}

function parseBlock(view, start, end, clusterTime) {
  const trackPart = readVint(view, start);
  const trackNumber = trackPart.value;
  let offset = start + trackPart.length;
  const relative = view.getInt16(offset);
  offset += 2;
  const flags = view.getUint8(offset);
  offset += 1;
  const lacing = (flags >> 1) & 0x03;
  if (lacing !== 0) throw new Error('当前复核只接受无分块（lacing=0）的 WebM 帧块。');
  return {trackNumber, time: (clusterTime + relative) / 1000, key:(flags & 0x80) !== 0, dataStart:offset, dataEnd:end};
}
