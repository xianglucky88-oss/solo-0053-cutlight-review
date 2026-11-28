const colors = [[22,132,161],[228,150,75],[38,47,100],[164,227,175]];
const glyph = [
  '0000000000',
  '0111111110',
  '0110000000',
  '0110000000',
  '0111111110',
  '0110000000',
  '0110000000',
  '0111111110',
  '0000000000',
];
const plate = [242,238,226];
const ink = [18,20,26];
// 角标只在本场景的均匀底色里整像素平移，且各场景落点互不越界。
const lanes = [[4,6],[4,10,16],[4,10,16,22],[4,14,24]];
const hides = [1.5,6,9.5,13];
const starts = [0,4,8.5,12];

function sceneStart(time) {
  let start = 0;
  for (const value of starts) if (time >= value) start = value;
  return start;
}

export function scenePixel(scene, x, y, time) {
  const [r,g,b] = colors[scene];
  const light = scene % 2 === 0 ? x < 18 + 9 * scene : y > 31 - 5 * scene;
  const detail = x > 45 + time % 8 && x < 58 + time % 8 && y > 24 && y < 36;
  const factor = detail ? 1.28 : light ? .55 : 1;
  const step = Math.round((time - sceneStart(time)) / .5);
  const lane = lanes[scene][step % lanes[scene].length];
  const visible = Math.abs(time - hides[scene]) > 1e-9;
  if (visible && x >= lane && x < lane + glyph[0].length && y >= 4 && y < 4 + glyph.length) {
    return glyph[y-4][x-lane] === '1' ? [...ink] : [...plate];
  }
  return [r,g,b].map(value => Math.round(Math.min(255, value * factor)));
}
