import {width,height} from './limits.mjs';
import {scenePixel} from './demo-scene.mjs';
import {frameTime, frameCount} from './frame-grid.mjs';

export const demoDuration = 16;
export const demoFrameRate = 24;

function frameAt(time, rate = demoFrameRate) {
  const data = new Uint8ClampedArray(width * height * 4);
  const scene = time < 4 ? 0 : time < 8.5 ? 1 : time < 12 ? 2 : 3;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set([...scenePixel(scene, x, y, time), 255], (y * width + x) * 4);
    }
  }
  return {time, width, height, data, box:{x:0, y:0, width, height}};
}

// 粗采样工作流：按所选间隔生成样本，起点为零、不读片尾空帧。
export function demo(interval) {
  const rate = demoFrameRate;
  const times = Array.from({length:Math.ceil(demoDuration / interval)}, (_, index) => index * interval);
  return {
    frames:times.map(time => frameAt(time, rate)),
    duration:demoDuration,
    frameRate:rate,
    reader:{kind:'demo', frameRate:rate, duration:demoDuration},
  };
}

// 逐帧核看与无样本段取图：演示源按 24fps 合成任意呈现帧。
export function demoReader() {
  const rate = demoFrameRate;
  return {
    kind:'demo',
    frameRate:rate,
    duration:demoDuration,
    count:() => frameCount(demoDuration, rate),
    timeOf:index => frameTime(index, rate),
    async read(time) {
      return frameAt(time, rate);
    },
  };
}
