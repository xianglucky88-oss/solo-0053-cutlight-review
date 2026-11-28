// 演示时间线：0–4 镜0（硬切）4–6 镜1（叠化 6–9）9–12.5 镜2，其中 11.0 一帧闪白；12.5 硬切–16 镜3
const colors = [[22,132,161],[64,64,110],[0,64,160],[164,227,175]];
const dissolveStart = 6;
const dissolveEnd = 9;
const flashTime = 11;
const lastCut = 12.5;
const flashStrength = 0.03;
function scenePixel(scene, x, y, time) {
  const [r,g,b] = colors[scene];
  const light = scene % 2 === 0 ? x < 18 + 9 * scene : y > 31 - 5 * scene;
  const detail = x > 45 + time % 8 && x < 58 + time % 8 && y > 24 && y < 36;
  const factor = detail ? 1.28 : light ? .55 : 1;
  return [r,g,b].map(value => Math.round(Math.min(255, value * factor)));
}
function blendPixel(first, second, alpha, x, y) {
  return first(x,y).map((value,index) => Math.round(value*(1-alpha)+second(x,y)[index]*alpha));
}
function flashPixel(base, x, y) {
  return base(x,y).map(value => Math.round(value+(255-value)*flashStrength));
}
export function demoPixel(time, x, y) {
  if (time < 4) return scenePixel(0,x,y,time);
  if (time < dissolveStart) return scenePixel(1,x,y,time);
  if (time < dissolveEnd) {
    const alpha = 0.12+0.76*(time-dissolveStart)/(dissolveEnd-dissolveStart);
    return blendPixel((px,py)=>scenePixel(1,px,py,dissolveStart),(px,py)=>scenePixel(2,px,py,dissolveEnd),alpha,x,y);
  }
  const base = (px,py)=>scenePixel(2,px,py,time);
  if (time === flashTime) return flashPixel(base,x,y);
  if (time < lastCut) return base(x,y);
  return scenePixel(3,x,y,time);
}
