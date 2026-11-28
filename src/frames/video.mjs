import {maxBytes} from './limits.mjs';
import {waitFor} from './wait.mjs';
import {seek} from './seek.mjs';
import {surface} from './surface.mjs';
import {planGrid, inGrid} from './grid.mjs';

// intervalRef.interval 可在取样途中被改写：每取一帧前都按当前档位重排计划，
// 已缓存且仍在当前档位上的画面接着用，只补取当前档位缺失的时刻。
export async function sampleVideo(file, intervalRef, cache, progress, signal) {
  if (file.size > maxBytes) throw new Error('视频文件超过 180 MB。');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await waitFor(video, 'loadeddata', () => video.readyState >= 2, () => { video.src = url; }, signal);
    if (!video.videoWidth || !video.videoHeight) throw new Error('视频没有图像轨。');
    const read = surface(video);
    for (;;) {
      if (signal.aborted) throw new DOMException('已取消', 'AbortError');
      const interval = intervalRef.interval;
      const plan = planGrid(cache, video.duration, interval);
      progress(plan.wanted.length - plan.missing.length, plan.wanted.length);
      if (!plan.missing.length) {
        return {frames:plan.frames, duration:video.duration, interval};
      }
      const time = plan.missing[0];
      await seek(video, time, signal);
      // 迟到的画面只有仍在当前档位上才计入；每次改档都会在此被重新甄别。
      if (inGrid(time, intervalRef.interval)) {
        cache.frames.push({...read(time), identityKey:cache.identityKey});
      }
    }
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
