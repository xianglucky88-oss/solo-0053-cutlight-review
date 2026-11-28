import {maxBytes, maxDuration} from './limits.mjs';
import {waitFor} from './wait.mjs';
import {seek} from './seek.mjs';
import {surface} from './surface.mjs';
export async function sampleFrames(file, need, fps, progress, signal) {
  if (file.size > maxBytes) throw new Error('视频文件超过 180 MB。');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await waitFor(video, 'loadeddata', () => video.readyState >= 2, () => { video.src = url; }, signal);
    if (!Number.isFinite(video.duration) || video.duration < 0.5 || video.duration > maxDuration) throw new Error('片长须在 0.5 至 90 秒之间。');
    if (!video.videoWidth || !video.videoHeight) throw new Error('视频没有图像轨。');
    const totalFrames = Math.round(video.duration*fps);
    const over = need.used.filter(number => number >= totalFrames);
    if (over.length) throw new Error(`试剪单用到源帧 ${Math.max(...over)}，原片按 ${fps} 帧每秒共 ${totalFrames} 帧。`);
    const numbers = [...new Set([...need.used, ...need.context.filter(number => number >= 0 && number < totalFrames)])]
      .sort((first, second) => first-second);
    const read = surface(video);
    const frames = new Map();
    for (const number of numbers) {
      await seek(video, (number+0.5)/fps, signal);
      frames.set(number, {...read(number/fps), frame:number});
      progress(frames.size, numbers.length);
    }
    return {frames, totalFrames, duration:video.duration, fps};
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
