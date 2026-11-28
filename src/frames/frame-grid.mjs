// 逐帧核看的帧时钟：固定帧率下每帧的呈现时刻与帧序号。
export const frameRateOf = rate => Number.isFinite(rate) && rate > 0 ? rate : 30;

export function frameCount(duration, frameRate) {
  return Math.max(1, Math.round(duration * frameRateOf(frameRate)));
}

export function frameTime(index, frameRate) {
  return index / frameRateOf(frameRate);
}

// 把任意时间吸附到它所在的呈现帧起点（该帧实际开始呈现的时刻）。
export function quantizeTime(time, duration, frameRate) {
  const rate = frameRateOf(frameRate);
  const last = frameCount(duration, rate) - 1;
  const index = Math.min(last, Math.max(0, Math.round(time * rate)));
  return frameTime(index, rate);
}

export function frameIndexAt(time, frameRate) {
  return Math.max(0, Math.round(time * frameRateOf(frameRate)));
}
