import {waitFor} from './wait.mjs';
export async function seek(video, time, signal) {
  if (signal.aborted) throw new DOMException('已取消', 'AbortError');
  if (!video.seeking && video.readyState >= 2 && Math.abs(video.currentTime-time) < 0.001) return;
  await waitFor(video, 'seeked', () => !video.seeking && video.readyState >= 2 && Math.abs(video.currentTime-time) < .06,
    () => { video.currentTime = time; }, signal);
}
