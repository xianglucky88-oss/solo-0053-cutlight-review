const colors = [[22,132,161],[228,150,75],[38,47,100],[164,227,175]];
export function scenePixel(scene, x, y, time) {
  const [r,g,b] = colors[scene];
  const light = scene % 2 === 0 ? x < 18 + 9 * scene : y > 31 - 5 * scene;
  const detail = x > 45 + time % 8 && x < 58 + time % 8 && y > 24 && y < 36;
  const factor = detail ? 1.28 : light ? .55 : 1;
  return [r,g,b].map(value => Math.round(Math.min(255, value * factor)));
}
