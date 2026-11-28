import {openVideo, sampleReader} from './reader.mjs';

// 粗采样工作流入口：打开本地视频后按所选间隔取图。
export async function sampleVideo(file, interval, progress, signal) {
  const reader = await openVideo(file, signal);
  try {
    const frames = await sampleReader(reader, interval, progress, signal);
    return {frames, duration:reader.duration, frameRate:reader.frameRate, reader};
  } catch (error) {
    if (signal.aborted) reader.close();
    throw error;
  }
}
