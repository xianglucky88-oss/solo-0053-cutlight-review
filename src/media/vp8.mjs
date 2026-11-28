import {demuxWebm} from './webm.mjs';
import {width, height} from '../frames/limits.mjs';
import {fit} from '../frames/fit.mjs';

// 用 WebCodecs 解码全部原帧，保留每帧实际显示时刻；固定画幅，排除补边后缩放到工作画布。
export async function decodeFrames(bytes, progress, signal) {
  if (typeof VideoDecoder === 'undefined') throw new Error('当前浏览器不支持 WebCodecs，无法逐帧复核。');
  const {track, blocks} = demuxWebm(bytes);
  const frames = [];
  const box = fit(track.width, track.height, width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  let fail;
  const failure = new Promise((_, reject) => { fail = reject; });
  const capture = videoFrame => {
    if (videoFrame.codedWidth !== track.width || videoFrame.codedHeight !== track.height) {
      throw new Error('视频轨包含尺寸变化的帧，固定画幅复核无法继续。');
    }
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    context.drawImage(videoFrame, box.x, box.y, box.width, box.height);
    const time = Number(videoFrame.timestamp) / 1_000_000;
    return {time, width, height, data:context.getImageData(0, 0, width, height).data, box};
  };
  const decoder = new VideoDecoder({
    output:frame => { try { frames.push(capture(frame)); } catch (error) { fail(error); } finally { frame.close(); } },
    error:cause => fail(new Error(`VP8 解码失败：${cause.message || cause}`))
  });
  const guard = promise => Promise.race([promise, failure]);
  try {
    decoder.configure({codec:'vp8', codedWidth:track.width, codedHeight:track.height});
    for (let index = 0; index < blocks.length; index++) {
      if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
      const block = blocks[index];
      decoder.decode(new EncodedVideoChunk({
        type:block.key ? 'key' : 'delta',
        timestamp:Math.round(block.time * 1_000_000),
        data:new Uint8Array(bytes.buffer, bytes.byteOffset + block.dataStart, block.dataEnd - block.dataStart)
      }));
      progress?.(index + 1, blocks.length);
      if (decoder.decodeQueueSize > 16) await guard(waitForQueue(decoder, signal));
    }
    await guard(decoder.flush());
  } finally {
    decoder.close();
  }
  if (frames.length !== blocks.length) throw new Error('VP8 原帧不齐全，无法复核硬切。');
  frames.sort((a, b) => a.time - b.time);
  return {frames, track, blockCount:blocks.length};
}

function waitForQueue(decoder, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('已取消', 'AbortError')); return; }
    const onAbort = () => { clearInterval(timer); reject(new DOMException('已取消', 'AbortError')); };
    const timer = setInterval(() => {
      if (decoder.decodeQueueSize <= 4) { clearInterval(timer); signal?.removeEventListener('abort', onAbort); resolve(); }
    }, 4);
    signal?.addEventListener('abort', onAbort, {once:true});
  });
}
