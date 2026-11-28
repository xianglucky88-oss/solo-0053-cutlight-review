import {luma} from '../detect/luma.mjs';
const motionThreshold = 0.10;
export function restoreField(result, fieldIndex) {
  const field = result.fields[fieldIndex];
  const frame = result.frames[field.frame];
  const parity = field.parity;
  const cuts = new Set(result.hardCuts.map(cut => cut.index));
  const mixed = cuts.has(2 * field.frame + 1);
  const prev = field.frame > 0 && !cuts.has(fieldIndex - 1) && !cuts.has(fieldIndex) ? result.frames[field.frame - 1].fields[parity] : null;
  const next = field.frame < result.frames.length - 1 && !cuts.has(fieldIndex + 1) && !cuts.has(fieldIndex + 2) ? result.frames[field.frame + 1].fields[parity] : null;
  return restore(frame,parity,{mixed, prev, next});
}
export function restore(frame, parity, {mixed, prev, next}) {
  const current = frame.fields[parity];
  const sibling = frame.fields[1 - parity];
  const fieldWidth = current.width;
  const fieldHeight = current.height;
  const {box} = frame;
  const data = new Uint8ClampedArray(frame.width * frame.height * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const lumaAt = (image, row, column) => {
    const offset = (row * image.width + column) * 4;
    return luma(image.data[offset],image.data[offset + 1],image.data[offset + 2]);
  };
  const moveAt = (row, column) => {
    let move = -1;
    if (prev) move = Math.max(move, Math.abs(lumaAt(current,row,column) - lumaAt(prev,row,column)));
    if (next) move = Math.max(move, Math.abs(lumaAt(current,row,column) - lumaAt(next,row,column)));
    return move;
  };
  for (let row = 0; row < fieldHeight; row++) {
    const y = box.y + 2 * row + parity;
    for (let column = 0; column < fieldWidth; column++) {
      const from = (row * fieldWidth + column) * 4;
      const to = (y * frame.width + box.x + column) * 4;
      data[to] = current.data[from];
      data[to + 1] = current.data[from + 1];
      data[to + 2] = current.data[from + 2];
    }
  }
  for (let row = 0; row < fieldHeight; row++) {
    const y = box.y + 2 * row + (1 - parity);
    const up = Math.max(0, parity === 0 ? row : row - 1);
    const down = Math.min(fieldHeight - 1, parity === 0 ? row + 1 : row);
    for (let column = 0; column < fieldWidth; column++) {
      const to = (y * frame.width + box.x + column) * 4;
      const move = Math.max(moveAt(up,column), moveAt(down,column));
      if (mixed || move < 0 || move > motionThreshold) {
        for (const channel of [0,1,2]) {
          data[to + channel] = (current.data[(up * fieldWidth + column) * 4 + channel] + current.data[(down * fieldWidth + column) * 4 + channel]) / 2;
        }
      } else {
        const from = (row * fieldWidth + column) * 4;
        data[to] = sibling.data[from];
        data[to + 1] = sibling.data[from + 1];
        data[to + 2] = sibling.data[from + 2];
      }
    }
  }
  return {data, width:frame.width, height:frame.height};
}
