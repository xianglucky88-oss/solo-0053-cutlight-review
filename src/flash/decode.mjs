import {inspect} from './inspect.mjs';
import {nominalDeltaMs, adjacencyGaps, unverifiedSpans} from './gaps.mjs';
import {reviewFrames} from './review.mjs';
import {fit} from '../frames/fit.mjs';
import {width, height} from '../frames/limits.mjs';

export function flashSupported() {
  return typeof globalThis.VideoDecoder === 'function' &&
    typeof globalThis.EncodedVideoChunk === 'function';
}

function yieldToEvents() {
  return new Promise(resolve => setTimeout(resolve, 0));
}

// 浏览器端逐帧解码：WebCodecs 解出全部 VP8 帧，时间戳与缺口逐帧可查。
export async function decodeAndReview(file, progress, signal) {
  if (!flashSupported()) throw new Error('当前浏览器不支持 WebCodecs，短闪复核未核验。');
  const buffer = await file.arrayBuffer();
  if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
  const container = inspect(buffer);
  if (!container.blocks.length) throw new Error('视频轨没有可解码的数据块，短闪复核未核验。');

  const support = await VideoDecoder.isConfigSupported({codec: 'vp8', codedWidth: container.width, codedHeight: container.height});
  if (!support.supported) throw new Error('浏览器无法解码此 VP8 视频，短闪复核未核验。');

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  const box = fit(container.width, container.height, width, height);
  const outputs = new Map();
  const errors = [];
  const decoder = new VideoDecoder({
    output(frame) {
      if (frame.codedWidth !== container.width || frame.codedHeight !== container.height) {
        errors.push(new Error('视频中途改变画幅，短闪复核拒绝。'));
        frame.close();
        return;
      }
      context.fillStyle = '#000';
      context.fillRect(0, 0, width, height);
      context.drawImage(frame, box.x, box.y, box.width, box.height);
      const ptsMs = Math.round(frame.timestamp / 1000);
      outputs.set(ptsMs, {
        time: ptsMs / 1000,
        width,
        height,
        data: context.getImageData(0, 0, width, height).data,
        box: {...box}
      });
      frame.close();
    },
    error(error) { errors.push(error); }
  });
  decoder.configure(support.config ?? {codec: 'vp8', codedWidth: container.width, codedHeight: container.height});

  try {
    const total = container.blocks.length;
    for (let index = 0; index < total; index++) {
      if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
      const block = container.blocks[index];
      const chunk = new EncodedVideoChunk({
        type: block.keyframe ? 'key' : 'delta',
        timestamp: block.ptsMs * 1000,
        data: container.bytes.subarray(block.dataStart, block.dataEnd)
      });
      decoder.decode(chunk);
      if (decoder.decodeQueueSize > 8) {
        while (decoder.decodeQueueSize > 0) {
          if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
          await yieldToEvents();
        }
      }
      progress?.(index + 1, total);
    }
    if (signal?.aborted) throw new DOMException('已取消', 'AbortError');
    await decoder.flush();
  } finally {
    decoder.reset();
  }
  if (errors.length) throw new Error(`VP8 解码异常（${errors[0].message}），短闪复核未核验。`);

  // 以容器块时间戳为准核验完整性：容器自身的时间戳缺口，加上解码未输出的块。
  const blockTimes = container.blocks.map(block => Math.round(block.ptsMs));
  const nominal = nominalDeltaMs(blockTimes);
  const containerGaps = adjacencyGaps(blockTimes, nominal);
  // 丢块映射到保留帧序列中的相邻下标，供保留序列的缺口判定使用。
  const retainedHints = new Set();
  let retained = 0;
  for (const pts of blockTimes) {
    if (outputs.has(pts)) { retained++; continue; }
    if (retained > 0) retainedHints.add(retained - 1);
    retainedHints.add(retained);
  }
  const frameTimes = blockTimes.filter(pts => outputs.has(pts));
  const frames = frameTimes.map(pts => outputs.get(pts));
  if (frames.length < 3) throw new Error('可解码帧不足三帧，无法核验短闪。');
  const decodeGaps = adjacencyGaps(frameTimes, nominal, retainedHints);
  const spans = unverifiedSpans([...containerGaps, ...decodeGaps])
    .map(span => ({...span, reason: '帧时间戳缺口或解码丢帧，两侧不得拼接为一次短闪'}));
  const report = reviewFrames(frames, spans);
  return {
    frames,
    flashes: report.flashes,
    groups: report.groups,
    unverified: report.unverified,
    nominalDeltaMs: nominal,
    width: container.width,
    height: container.height,
    blockCount: container.blocks.length,
    decodedCount: frames.length
  };
}
