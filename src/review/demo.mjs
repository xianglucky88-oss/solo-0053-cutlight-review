import {width, height} from '../frames/limits.mjs';
import {scenePixel} from '../frames/demo-scene.mjs';
// 终审演示：同一条短片的送审版与返修版。返修只做删短与插入，顺序与播放速度不变。
// 场景 1（暖橙）出现两次，用于验证重复镜头靠前后文确认同一次出场；
// 场景 4、5 只在返修版出现（插入）；场景 2 的末段在返修版加了局部遮挡，构成弱匹配的不确定对应。
const insertedColors = new Map([[4,[200,70,150]],[5,[190,60,60]],[7,[235,235,235]]]);
function pixel(scene, x, y, time, overlay) {
  if (scene < 4) return scenePixel(scene, x, y, time, overlay);
  return [...insertedColors.get(scene)];
}
function makeFrame(scene, time, overlay) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([...pixel(scene, x, y, time, overlay),255], (y*width+x)*4);
  }
  return {time, width, height, data, box:{x:0,y:0,width,height}};
}
function shots(list) {
  const frames = [];
  for (const [scene, start, count, interval, overlay] of list) {
    for (let k = 0; k < count; k++) frames.push(makeFrame(scene, start + k*interval, overlay));
  }
  return frames;
}
const interval = 0.5;
const weakOverlay = {x0:0, x1:Math.round(width*0.3), y0:Math.round(height*0.2), y1:Math.round(height*0.8), color:[238,238,238]};
export function reviewDemo() {
  const submitted = shots([
    [0, 0, 8, interval],
    [1, 4, 8, interval],
    [2, 8, 8, interval],
    [3, 12, 4, interval],
    [1, 14, 4, interval],   // 场景 1 第二次出场
    [2, 16, 2, interval],   // 与返修版带遮挡的同一镜头对应（弱匹配）
    [7, 17, 2, interval],
  ]);
  const revised = shots([
    [0, 0, 8, interval],
    [4, 4, 4, interval],          // 返修插入：送审版没有
    [1, 6, 8, interval],
    [2, 10, 8, interval],
    [3, 14, 2, interval],         // 场景 3 删短：4 帧 -> 2 帧
    [1, 15, 4, interval],         // 场景 1 第二次出场
    [2, 17, 2, interval, weakOverlay], // 同一镜头但加了遮挡，弱匹配
    [5, 18, 2, interval],         // 返修插入：送审版没有
    [7, 19, 2, interval],
  ]);
  return {
    interval,
    left: {name:'送审版 · 终审演示', frames:submitted, duration:submitted.at(-1).time + interval},
    right: {name:'返修版 · 终审演示', frames:revised, duration:revised.at(-1).time + interval},
  };
}
