// GF(256) 有限域运算，本原多项式 x^8+x^4+x^3+x^2+1（0x11d），生成元 2。
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
let value = 1;
for (let i = 0; i < 255; i++) {
  EXP[i] = value;
  LOG[value] = i;
  value <<= 1;
  if (value & 0x100) value ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

export function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

export function gfInverse(a) {
  if (a === 0) throw new Error('零没有逆元。');
  return EXP[255 - LOG[a]];
}

// 范德蒙矩阵 V[i][j] = beta_i^j，beta_i 互不相同，任取 k 行都可逆。
export function vandermonde(rows, columns) {
  const matrix = [];
  for (let i = 0; i < rows; i++) {
    const row = new Uint8Array(columns);
    const beta = EXP[i];
    let power = 1;
    for (let j = 0; j < columns; j++) {
      row[j] = power;
      power = gfMul(power, beta);
    }
    matrix.push(row);
  }
  return matrix;
}

// 高斯-若尔当消元求 GF(256) 上的逆矩阵。
export function invert(matrix) {
  const n = matrix.length;
  const left = matrix.map(row => Array.from(row));
  const right = Array.from({length:n}, (_, row) => Array.from({length:n}, (_, column) => row === column ? 1 : 0));
  for (let column = 0; column < n; column++) {
    let pivot = column;
    while (pivot < n && left[pivot][column] === 0) pivot++;
    if (pivot === n) throw new Error('编码矩阵不可逆。');
    if (pivot !== column) {
      [left[pivot], left[column]] = [left[column], left[pivot]];
      [right[pivot], right[column]] = [right[column], right[pivot]];
    }
    const divisor = gfInverse(left[column][column]);
    for (let j = 0; j < n; j++) {
      left[column][j] = gfMul(left[column][j], divisor);
      right[column][j] = gfMul(right[column][j], divisor);
    }
    for (let row = 0; row < n; row++) {
      if (row === column || left[row][column] === 0) continue;
      const factor = left[row][column];
      for (let j = 0; j < n; j++) {
        left[row][j] ^= gfMul(factor, left[column][j]);
        right[row][j] ^= gfMul(factor, right[column][j]);
      }
    }
  }
  return right;
}
