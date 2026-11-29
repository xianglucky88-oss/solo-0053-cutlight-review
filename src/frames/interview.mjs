const width = 96;
const height = 54;
// 小窗恰好占原画幅四分之一，始终同样大小，整个位于画面内。
const windowWidth = 48;
const windowHeight = 27;

// 小窗自身的静态画面（与时刻无关，搬动不会改变窗内内容）。
const windowColors = [
  [240,214,90], [64,150,214], [214,96,140], [120,214,150], [180,120,60], [70,90,220], [200,200,200]
];

function windowPixel(scene, u, v) {
  const [r,g,b] = windowColors[scene];
  const bar = Math.floor(u * 6) % 2 === 0 ? 1 : .62;
  const spot = (u > .3 && u < .7 && v > .3 && v < .7) ? 1.35 : 1;
  return [r,g,b].map(value => Math.round(Math.min(255, value * bar * spot)));
}

// 现场铺满固定画幅，换镜时整幅调色板变化。
function scenePixel(scene, x, y, time) {
  const palette = [[22,132,161],[228,150,75],[38,47,100],[164,227,175]];
  const [r,g,b] = palette[scene];
  const light = scene % 2 === 0 ? x < 18 + 9 * scene : y > 31 - 5 * scene;
  const detail = x > 45 + time % 8 && x < 58 + time % 8 && y > 24 && y < 36;
  const factor = detail ? 1.28 : light ? .55 : 1;
  return [r,g,b].map(value => Math.round(Math.min(255, value * factor)));
}

export const interviewDuration = 16;

const A = {x:0, y:0, width:windowWidth, height:windowHeight};
const B = {x:48, y:27, width:windowWidth, height:windowHeight};
const C = {x:48, y:0, width:windowWidth, height:windowHeight};
const D = {x:0, y:27, width:windowWidth, height:windowHeight};
const E = {x:0, y:0, width:windowWidth, height:windowHeight};

// 剪辑单：按原片时刻记录小窗是否出现及其原画幅像素矩形；null 表示撤下。
// 2.0 出现；3.0 从左上搬到右下（搬动本身不产生切点）；5.5 撤下；
// 7.0 重现；12.0 撤下；13.0 一次只够一张样本的重现；14.0 撤下；
// 15.0 末次出现，一直显示到片尾。
export const interviewSheet = {
  width,
  height,
  entries:[
    {time:0, rect:null},
    {time:2.0, rect:A},
    {time:3.0, rect:B},
    {time:5.5, rect:null},
    {time:7.0, rect:C},
    {time:12.0, rect:null},
    {time:13.0, rect:D},
    {time:14.0, rect:null},
    {time:15.0, rect:E}
  ]
};

// 每次连续出现内的小窗内容；内容只在小窗自身坐标里取样。
const contentPlan = [
  {from:2.0, to:4.0, scene:0},
  {from:4.0, to:5.5, scene:1},
  {from:7.0, to:9.0, scene:2},
  {from:9.0, to:10.0, scene:3},
  {from:10.0, to:12.0, scene:4},
  {from:13.0, to:14.0, scene:5},
  {from:15.0, to:16.0, scene:6}
];

function contentScene(time) {
  const part = contentPlan.find(item => time >= item.from && time < item.to);
  return part ? part.scene : 0;
}

function rectAt(time) {
  let found = null;
  for (const entry of interviewSheet.entries) if (entry.time <= time + 1e-9) found = entry;
  return found?.rect ?? null;
}

// 采样帧：现场铺满整幅，再在剪辑单矩形处贴上完全不透明的小窗。
export function interview(interval) {
  const count = Math.ceil(interviewDuration / interval);
  const frames = Array.from({length:count}, (_, index) => {
    const time = index * interval;
    const scene = time < 4 ? 0 : time < 8.5 ? 1 : time < 12 ? 2 : 3;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) data.set([...scenePixel(scene, x, y, time), 255], (y * width + x) * 4);
    }
    const rect = rectAt(time);
    if (rect) {
      const windowScene = contentScene(time);
      for (let y = rect.y; y < rect.y + rect.height; y++) {
        for (let x = rect.x; x < rect.x + rect.width; x++) {
          const u = (x + .5 - rect.x) / rect.width;
          const v = (y + .5 - rect.y) / rect.height;
          data.set([...windowPixel(windowScene, u, v), 255], (y * width + x) * 4);
        }
      }
    }
    return {time, width, height, data, box:{x:0, y:0, width, height}, window:rect};
  });
  return {frames, duration:interviewDuration, sourceWidth:width, sourceHeight:height};
}
