import {maxBytes} from './limits.mjs';
import {schedule} from './clock.mjs';
import {waitFor} from './wait.mjs';
import {seek} from './seek.mjs';
import {surface} from './surface.mjs';
export async function sampleVideo(file, interval, progress, signal) {
  if (file.size > maxBytes) throw new Error('视频文件超过 180 MB。');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await waitFor(video, 'loadeddata', () => video.readyState >= 2, () => { video.src = url; }, signal);
    const times = schedule(video.duration, interval);
    if (!video.videoWidth || !video.videoHeight) throw new Error('视频没有图像轨。');
    const read = surface(video);
    const frames = [];
    for (const time of times) {
      await seek(video,time,signal);
      frames.push(read(time));
      progress(frames.length, times.length);
    }
    return {frames, duration:video.duration, sourceWidth:video.videoWidth, sourceHeight:video.videoHeight};
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
