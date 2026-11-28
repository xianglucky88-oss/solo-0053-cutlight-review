const colors = [[22,132,161],[228,150,75],[38,47,100],[164,227,175]];
export function scenePixel(scene, x, y, time) {
  const [r,g,b] = colors[scene];
  const light = scene % 2 === 0 ? x < 18 + 9 * scene : y > 31 - 5 * scene;
  const detail = x > 45 + time % 8 && x < 58 + time % 8 && y > 24 && y < 36;
  const factor = detail ? 1.28 : light ? .55 : 1;
  return [r,g,b].map(value => Math.round(Math.min(255, value * factor)));
}
function tint(scene, x, y, time) {
  if (scene === 1) return {color:[0,0,0],alpha:0};
  const level = scene === 0 ? 250 : scene === 2 ? 5 : 96;
  const wave = Math.round(Math.sin((x+y)/9+time)*4);
  return {color:[level+wave,level+wave,level+wave+2],alpha:255};
}
export function transparentPixel(scene, x, y, time) {
  const band = y >= 24 && y < 36 && x >= 18 && x < 78;
  if (band) return {color:[255,80,40],alpha:128};
  return tint(scene,x,y,time);
}
