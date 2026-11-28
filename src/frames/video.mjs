import {maxBytes} from './limits.mjs';
import {schedule} from './clock.mjs';
import {waitFor} from './wait.mjs';
import {seek} from './seek.mjs';
import {surface} from './surface.mjs';

/**
 * 同一次读片里按采样档位逐帧交付：start 拿到片长后建立读片状态，
 * frame 每取得一个实际样本就回调一次，供调用方即时更新暂定分镜。
 */
export async function sampleVideo(file, interval, handlers, signal) {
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
    handlers.start(video.duration);
    const read = surface(video);
    for (let index = 0; index < times.length; index++) {
      await seek(video,times[index],signal);
      handlers.frame(read(times[index]), index+1, times.length);
    }
    return {duration:video.duration};
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
