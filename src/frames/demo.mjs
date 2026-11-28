import {schedule} from './clock.mjs';
import {width,height} from './limits.mjs';
import {demoPixel} from './demo-scene.mjs';
export function demo(interval) {
  const duration = 16;
  const frames = schedule(duration, interval).map(time => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) data.set([...demoPixel(time,x,y),255],(y*width+x)*4);
    }
    return {time,width,height,data,box:{x:0,y:0,width,height}};
  });
  return {frames,duration};
}
