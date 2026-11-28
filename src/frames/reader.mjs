import {schedule} from './clock.mjs';
import {maxBytes} from './limits.mjs';
import {waitFor} from './wait.mjs';
import {seek} from './seek.mjs';
import {surface} from './surface.mjs';
import {frameRateOf} from './frame-grid.mjs';

// 打开本地视频并长期持有解码元素：粗采样与逐帧核看共用同一个 video。
export async function openVideo(file, signal) {
  if (file.size > maxBytes) throw new Error('视频文件超过 180 MB。');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await waitFor(video, 'loadeddata', () => video.readyState >= 2, () => { video.src = url; }, signal);
    if (!video.videoWidth || !video.videoHeight) throw new Error('视频没有图像轨。');
    const frameRate = await estimateFrameRate(video);
    const read = surface(video);
    const reader = {
      kind:'video',
      element:video,
      frameRate,
      duration:video.duration,
      // 逐帧核看与补帧用长期持有的活信号；采样流程的取消由 sampleReader 的 signal 负责。
      async read(time) {
        await seek(video, time);
        return read(time);
      },
      close() {
        video.pause();
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
      },
    };
    return reader;
  } catch (error) {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
    throw error;
  }
}

// 粗采样：按所选间隔逐点取图，起点为零、不读片尾空帧。
export async function sampleReader(reader, interval, progress, signal) {
  const times = schedule(reader.duration, interval);
  const frames = [];
  for (const time of times) {
    if (signal.aborted) throw new DOMException('已取消', 'AbortError');
    frames.push(await reader.read(time));
    progress(frames.length, times.length);
  }
  return frames;
}

// requestVideoFrameCallback 给出的 mediaTime 差值即逐帧间隔；不支持时退回 30fps。
function estimateFrameRate(video) {
  return new Promise(resolve => {
    if (!('requestVideoFrameCallback' in HTMLVideoElement.prototype)) return resolve(30);
    const samples = [];
    let timer;
    const done = rate => {
      video.pause();
      clearTimeout(timer);
      resolve(frameRateOf(rate));
    };
    const onFrame = (_now, metadata) => {
      samples.push(metadata.mediaTime);
      if (samples.length >= 4) {
        const deltas = samples.slice(1).map((time, index) => time - samples[index]).filter(value => value > 0);
        const average = deltas.reduce((total, value) => total + value, 0) / deltas.length;
        return done(average > 0 ? 1 / average : 30);
      }
      video.requestVideoFrameCallback(onFrame);
    };
    timer = setTimeout(() => done(30), 2500);
    video.addEventListener('ended', () => done(30), {once:true});
    video.play().then(() => video.requestVideoFrameCallback(onFrame)).catch(() => done(30));
  });
}
