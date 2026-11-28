import {workWidth, workHeight} from './constants.mjs';

// 左右并排半幅拆成两只眼；工作帧统一缩放到固定分辨率，原尺寸单独保留。
export function splitHalf(full, eye) {
  const halfWidth = full.width / 2;
  const sourceX = eye === 'left' ? 0 : halfWidth;
  const data = new Uint8ClampedArray(workWidth * workHeight * 4);
  for (let y = 0; y < workHeight; y++) {
    const sourceY = Math.min(full.height - 1, Math.round(y * full.height / workHeight));
    for (let x = 0; x < workWidth; x++) {
      const sourceXPos = sourceX + Math.min(halfWidth - 1, Math.round(x * halfWidth / workWidth));
      const from = (sourceY * full.width + sourceXPos) * 4;
      data.set(full.data.subarray(from, from + 4), (y * workWidth + x) * 4);
    }
  }
  return {width: workWidth, height: workHeight, data, originalWidth: halfWidth, originalHeight: full.height};
}
