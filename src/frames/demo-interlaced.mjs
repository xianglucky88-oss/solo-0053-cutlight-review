import {width, height} from './limits.mjs';
import {frameDuration} from './field-grid.mjs';
function scene(field, x, y) {
  if (field < 101) {
    const block = 4 + field % 80;
    if (y >= 20 && y < 30 && x >= block && x < block + 14) return [235,225,200];
    return [24,48,96];
  }
  if (field < 250) {
    const square = 76 - (field - 101) % 60;
    if (y >= 38 && y < 46 && x >= square && x < square + 8) return [210,120,60];
    if (y % 6 === 0) return [198,208,186];
    return [44,54,46];
  }
  const dot = 10 + (field - 250) % 70;
  if (y >= 10 && y < 16 && x >= dot && x < dot + 6) return [220,200,150];
  return x < 48 ? [116,106,88] : [26,30,28];
}
export function demoInterlaced() {
  const frameCount = 200;
  const box = {x:0, y:0, width, height};
  const fieldWidth = width;
  const fieldHeight = height / 2;
  const frames = [];
  for (let index = 0; index < frameCount; index++) {
    const fields = [0,1].map(parity => {
      const data = new Uint8ClampedArray(fieldWidth * fieldHeight * 4);
      const field = 2 * index + parity;
      for (let row = 0; row < fieldHeight; row++) {
        const y = 2 * row + parity;
        for (let x = 0; x < fieldWidth; x++) {
          const [r,g,b] = scene(field,x,y);
          data.set([r,g,b,255],(row * fieldWidth + x) * 4);
        }
      }
      return {data, width:fieldWidth, height:fieldHeight};
    });
    frames.push({time:index * frameDuration, width, height, box, fields});
  }
  return {frames, duration:frameCount * frameDuration};
}
