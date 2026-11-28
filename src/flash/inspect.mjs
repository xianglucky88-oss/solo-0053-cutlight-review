import {ids, masters} from './ebml-elements.mjs';
import {readVint, readElementId, readUint, readSigned, readFloat, readString} from './vint.mjs';

// 逐元素遍历一个 EBML master 载荷。onElement 返回 true 表示该元素已自行接管载荷。
function walk(bytes, bodyStart, bodyEnd, onElement) {
  let offset = bodyStart;
  while (offset < bodyEnd) {
    const head = readElementId(bytes, offset);
    const id = head.value;
    offset += head.length;
    const size = readVint(bytes, offset);
    offset += size.length;
    if (size.value === null) throw new Error('未知长度的 EBML 元素不受支持。');
    const start = offset;
    const end = start + size.value;
    if (end > bodyEnd) throw new Error('EBML 元素越界。');
    const handled = onElement(id, start, end);
    if (masters.has(id) && handled !== true) walk(bytes, start, end, onElement);
    offset = end;
  }
}

function readBlock(bytes, start, end) {
  const track = readVint(bytes, start);
  let cursor = start + track.length;
  const timecode = readSigned(bytes, cursor, 2);
  cursor += 2;
  const flags = bytes[cursor];
  const lacing = (flags >> 1) & 0x03;
  const keyframe = (flags & 0x80) === 0x80;
  return {trackNumber: track.value, timecode, lacing, keyframe, dataStart: cursor + 1, dataEnd: end};
}

// BlockGroup 内的 Block 没有关键帧标志位，按 VP8 分区起始码 0x9d012a 判定。
function isVp8Keyframe(bytes, start, end) {
  return end - start >= 3 && bytes[start] === 0x9d && bytes[start + 1] === 0x01 && bytes[start + 2] === 0x2a;
}

export function inspect(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 4 || readElementId(bytes, 0).value !== ids.Header) {
    throw new Error('不是 EBML/WebM 容器，短闪复核仅支持 VP8 WebM。');
  }
  let docType = '';
  let timecodeScale = 1_000_000;
  let duration = null;
  const tracks = [];
  const blocks = [];

  walk(bytes, 0, bytes.length, (id, start, end) => {
    if (id === ids.DocType) { docType = readString(bytes, start, end - start); return false; }
    if (id === ids.TimecodeScale) { timecodeScale = readUint(bytes, start, end - start); return false; }
    if (id === ids.Duration) {
      const durationLength = end - start;
      if (durationLength === 4 || durationLength === 8) duration = readFloat(bytes, start, durationLength);
      return false;
    }
    if (id !== ids.TrackEntry) return false;
    const track = {};
    walk(bytes, start, end, (childId, childStart, childEnd) => {
      const len = childEnd - childStart;
      switch (childId) {
        case ids.TrackNumber: track.number = readUint(bytes, childStart, len); break;
        case ids.TrackType: track.type = bytes[childStart]; break;
        case ids.CodecID: track.codec = readString(bytes, childStart, len); break;
        case ids.FlagLacing: track.flagLacing = bytes[childStart]; break;
        case ids.Video: {
          track.video = {};
          walk(bytes, childStart, childEnd, (videoId, vStart, vEnd) => {
            const videoLen = vEnd - vStart;
            switch (videoId) {
              case ids.PixelWidth: track.video.width = readUint(bytes, vStart, videoLen); break;
              case ids.PixelHeight: track.video.height = readUint(bytes, vStart, videoLen); break;
              case ids.Interlaced: track.video.interlaced = bytes[vStart]; break;
              case ids.CropBottom: track.video.cropBottom = readUint(bytes, vStart, videoLen); break;
              case ids.CropTop: track.video.cropTop = readUint(bytes, vStart, videoLen); break;
              case ids.CropLeft: track.video.cropLeft = readUint(bytes, vStart, videoLen); break;
              case ids.CropRight: track.video.cropRight = readUint(bytes, vStart, videoLen); break;
              case ids.DisplayWidth: track.video.displayWidth = readUint(bytes, vStart, videoLen); break;
              case ids.DisplayHeight: track.video.displayHeight = readUint(bytes, vStart, videoLen); break;
              default: break;
            }
            return false;
          });
          break;
        }
        default: break;
      }
      return false;
    });
    tracks.push(track);
    return true;
  });

  if (docType !== 'webm') throw new Error('容器不是 WebM，短闪复核仅支持 VP8 WebM。');
  const videoTracks = tracks.filter(track => track.type === 1);
  if (videoTracks.length !== 1) throw new Error('短闪复核仅支持单视频轨。');
  const track = videoTracks[0];
  if (track.codec !== 'V_VP8') throw new Error('短闪复核仅支持 VP8 编码，当前编码为 ' + String(track.codec) + '。');
  if (track.flagLacing === 1) throw new Error('该 WebM 使用了封装分帧（lacing），无法保证逐帧核验。');
  const video = track.video ?? {};
  if (!video.width || !video.height) throw new Error('视频轨缺少画幅信息。');
  if (video.interlaced === 1) throw new Error('隔行扫描视频不支持逐帧短闪复核。');
  const crop = (video.cropTop ?? 0) + (video.cropBottom ?? 0) + (video.cropLeft ?? 0) + (video.cropRight ?? 0);
  if (crop > 0) throw new Error('带裁边声明的视频无法保证画幅一致，拒绝复核。');
  if (video.displayWidth && video.displayHeight &&
      video.displayWidth * video.height !== video.displayHeight * video.width) {
    throw new Error('像素宽高比非 1:1，无法保证画幅不变。');
  }

  // 第二遍：仅在段内收集目标视频轨的数据块及簇时间戳。
  let clusterTimecode = 0;
  walk(bytes, 0, bytes.length, (id, start, end) => {
    if (id === ids.Cluster) {
      walk(bytes, start, end, (childId, childStart, childEnd) => {
        if (childId === ids.Timecode) {
          clusterTimecode = readSigned(bytes, childStart, childEnd - childStart);
          return false;
        }
        if (childId === ids.SimpleBlock) {
          const block = readBlock(bytes, childStart, childEnd);
          if (block.trackNumber === track.number) {
            if (block.lacing !== 0) throw new Error('该 WebM 使用了封装分帧（lacing），无法保证逐帧核验。');
            blocks.push({
              ptsMs: (clusterTimecode + block.timecode) * timecodeScale / 1_000_000,
              keyframe: block.keyframe,
              dataStart: block.dataStart,
              dataEnd: block.dataEnd
            });
          }
          return true;
        }
        if (childId === ids.BlockGroup) {
          walk(bytes, childStart, childEnd, (groupChild, groupStart, groupEnd) => {
            if (groupChild !== ids.Block) return false;
            const block = readBlock(bytes, groupStart, groupEnd);
            if (block.trackNumber === track.number) {
              if (block.lacing !== 0) throw new Error('该 WebM 使用了封装分帧（lacing），无法保证逐帧核验。');
              blocks.push({
                ptsMs: (clusterTimecode + block.timecode) * timecodeScale / 1_000_000,
                keyframe: isVp8Keyframe(bytes, block.dataStart, block.dataEnd),
                dataStart: block.dataStart,
                dataEnd: block.dataEnd
              });
            }
            return true;
          });
          return true;
        }
        return false;
      });
      return true;
    }
    return false;
  });

  blocks.sort((a, b) => a.ptsMs - b.ptsMs);
  const durationSeconds = Number.isFinite(duration) ? duration * timecodeScale / 1e9 : null;
  return {
    bytes,
    timecodeScale,
    duration: durationSeconds,
    width: video.width,
    height: video.height,
    blocks
  };
}
