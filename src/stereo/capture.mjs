import {fps} from './constants.mjs';
import {maxBytes} from '../frames/limits.mjs';
import {waitFor} from '../frames/wait.mjs';

// 逐帧抓取立体短片。优先用 requestVideoFrameCallback 按呈现帧序取帧，
// 漏掉的文件帧再用精确 seek 补齐；不支持 RVFC 时全程逐帧 seek。
// 时间线以左眼为准，文件帧号即抓取序号（内部从 0 起，界面从 1 起显示）。
export async function readStereoVideo(file, progress, signal) {
  if (file.size > maxBytes) throw new Error('视频文件超过 180 MB。');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await waitFor(video, 'loadeddata', () => video.readyState >= 2, () => { video.src = url; }, signal);
    if (!video.videoWidth || !video.videoHeight) throw new Error('视频没有图像轨。');
    if (video.videoWidth % 2 !== 0) throw new Error('左右并排立体片的宽度须为偶数。');
    const count = Math.max(1, Math.round(video.duration * fps));
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d', {willReadFrequently: true});
    const grab = index => {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      return {index, width: canvas.width, height: canvas.height, data: image.data};
    };
    const frames = new Array(count).fill(null);
    if (typeof video.requestVideoFrameCallback === 'function') {
      await streamFrames(video, count, frames, grab, progress, signal);
    }
    await fillMissing(video, count, frames, grab, progress, signal);
    return {frames, duration: frames.length / fps};
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

function streamFrames(video, count, frames, grab, progress, signal) {
  return new Promise((resolve, reject) => {
    let done = 0;
    const onAbort = () => {
      video.pause();
      reject(new DOMException('已取消', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, {once: true});
    const callback = (_, metadata) => {
      if (signal.aborted) return;
      const index = Math.round(metadata.mediaTime * fps);
      if (index >= 0 && index < count && frames[index] === null) {
        frames[index] = grab(index);
        done++;
        progress(done, count);
      }
      if (index >= count - 1 || video.ended) {
        signal.removeEventListener('abort', onAbort);
        video.pause();
        resolve();
      } else {
        video.requestVideoFrameCallback(callback);
      }
    };
    video.requestVideoFrameCallback(callback);
    video.play().catch(error => {
      signal.removeEventListener('abort', onAbort);
      reject(error);
    });
  });
}

async function fillMissing(video, count, frames, grab, progress, signal) {
  let captured = frames.filter(Boolean).length;
  for (let index = 0; index < count; index++) {
    if (frames[index]) continue;
    if (signal.aborted) throw new DOMException('已取消', 'AbortError');
    await seekTo(video, (index + 0.5) / fps, signal);
    frames[index] = grab(index);
    captured++;
    progress(captured, count);
  }
}

function seekTo(video, time, signal) {
  return new Promise((resolve, reject) => {
    if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - time) < 0.001) return resolve();
    const onReady = () => {
      if (video.readyState >= 2 && Math.abs(video.currentTime - time) < 0.6 / fps) {
        video.removeEventListener('seeked', onReady);
        resolve();
      }
    };
    const onAbort = () => {
      video.removeEventListener('seeked', onReady);
      reject(new DOMException('已取消', 'AbortError'));
    };
    video.addEventListener('seeked', onReady);
    signal.addEventListener('abort', onAbort, {once: true});
    video.currentTime = time;
  });
}
