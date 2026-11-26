import {schedule} from './clock.mjs';
import {width,height} from './limits.mjs';
import {scenePixel} from './demo-scene.mjs';
export function demo(interval) {
  const duration = 16;
  const frames = schedule(duration, interval).map(time => {
    const scene = time < 4 ? 0 : time < 8.5 ? 1 : time < 12 ? 2 : 3;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) data.set([...scenePixel(scene,x,y,time),255],(y*width+x)*4);
    }
    return {time,width,height,data,box:{x:0,y:0,width,height}};
  });
  return {frames,duration};
}
