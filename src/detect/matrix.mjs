import {distance} from './distance.mjs';
// 全帧两两变化矩阵，供叠化与孤立异常帧判定查表；n 上限为 90/0.25=360 帧。
export function matrix(signatures) {
  const count = signatures.length;
  const values = new Float64Array(count*count);
  for (let row = 0; row < count; row++) {
    for (let column = row+1; column < count; column++) {
      const score = distance(signatures[row],signatures[column]).score;
      values[row*count+column] = score;
      values[column*count+row] = score;
    }
  }
  return {count, at:(a,b) => values[a*count+b]};
}
