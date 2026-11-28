import {workWidth, workHeight} from './constants.mjs';

// 合成演示的单眼画面生成器。校准板为暗色矩形，四角是亮角标，
// 板号是四个等距小格：实心记 1、空心框记 0。
export const demoWidth = workWidth;
export const demoHeight = workHeight;
export const boardW = 56;
export const boardH = 40;
const mark = 4;
const glyphSize = 3;
const glyphGap = 2;

const backgrounds = [
  [36, 72, 140],
  [168, 58, 48],
  [36, 128, 72],
  [168, 124, 36]
];

function fillRect(data, width, x0, y0, w, h, color) {
  const startX = Math.max(0, Math.round(x0));
  const startY = Math.max(0, Math.round(y0));
  const x1 = Math.min(width, Math.round(x0 + w));
  const y1 = Math.min(workHeight, Math.round(y0 + h));
  for (let y = startY; y < y1; y++) {
    for (let x = startX; x < x1; x++) data.set(color, (y * width + x) * 4);
  }
}

function drawGlyph(data, width, x, y, value) {
  const pitch = glyphSize + glyphGap;
  for (let cell = 0; cell < 4; cell++) {
    const solid = ((value >> (3 - cell)) & 1) === 1;
    const cx = x + cell * pitch;
    if (solid) {
      fillRect(data, width, cx, y, glyphSize, glyphSize, [238, 232, 214]);
    } else {
      fillRect(data, width, cx, y, glyphSize, 1, [238, 232, 214]);
      fillRect(data, width, cx, y + glyphSize - 1, glyphSize, 1, [238, 232, 214]);
      fillRect(data, width, cx, y, 1, glyphSize, [238, 232, 214]);
      fillRect(data, width, cx + glyphSize - 1, y, 1, glyphSize, [238, 232, 214]);
    }
  }
}

function drawBoard(data, width, board) {
  const {x, y, id, corners = {}, glyph = true} = board;
  fillRect(data, width, x, y, boardW, boardH, [18, 18, 20]);
  const spots = {
    topLeft: [x + 4, y + 4],
    topRight: [x + boardW - 4 - mark, y + 4],
    bottomLeft: [x + 4, y + boardH - 4 - mark],
    bottomRight: [x + boardW - 4 - mark, y + boardH - 4 - mark]
  };
  for (const [role, [cx, cy]] of Object.entries(spots)) {
    if (corners[role] === false) continue;
    fillRect(data, width, cx, cy, mark, mark, [240, 236, 220]);
  }
  if (glyph && id !== null) {
    const pitch = glyphSize + glyphGap;
    drawGlyph(data, width, x + (boardW - (4 * glyphSize + 3 * glyphGap)) / 2, y + boardH / 2 - glyphSize / 2, id);
  }
}

// 中调遮挡块：既不是亮角标也不是暗板体，用来制造“标板不全”。
function drawOccluders(data, width, occluders) {
  for (const block of occluders) {
    fillRect(data, width, block.x, block.y, block.w, block.h, [108, 104, 96]);
  }
}

// 描述一条镜段：板中心随拍摄时刻移动、板号、视差、镜内偏移等。
// frameIndex 用于确定镜内局部时刻；同刻两眼传入相同 frameIndex，板位即严格相同。
export function renderEye(spec, frameIndex, eye) {
  const data = new Uint8ClampedArray(demoWidth * demoHeight * 4);
  const [bgR, bgG, bgB] = backgrounds[spec.scene % backgrounds.length];
  for (let i = 0; i < data.length; i += 4) data.set([bgR, bgG, bgB, 255], i);
  for (const board of spec.boards) {
    const localIndex = frameIndex - spec.from;
    // 单向匀速运动：板在安全区内沿固定方向移动，不折返，
    // 任意相邻时刻的板位严格不等，错位一帧必然落在高度/横坐标容差之外；
    // 同刻两眼板位除水平视差外严格相同。
    const centerX = board.static ? board.x0 : board.x0 + localIndex * board.vx;
    const y = board.static ? board.y0 : board.y0 + localIndex * board.vy;
    const parallax = board.parallax;
    const x = centerX - boardW / 2 - (eye === 'right' ? parallax : 0);
    drawBoard(data, demoWidth, {
      x: Math.round(x),
      y: Math.round(y),
      id: board.id,
      corners: board.corners,
      glyph: board.glyph
    });
  }
  drawOccluders(data, demoWidth, spec.occluders ?? []);
  return {width: demoWidth, height: demoHeight, data};
}

// 渲染一只眼在某拍摄时刻的半幅；captureMoment 与左眼当前时刻一致即得到同刻画面。
export function renderHalf(spec, captureMoment, eye) {
  return renderEye(spec, captureMoment, eye);
}

export function renderFull(spec, frameIndex) {
  const left = renderEye(spec, frameIndex, 'left');
  const right = renderEye(spec, frameIndex, 'right');
  const width = demoWidth * 2;
  const data = new Uint8ClampedArray(width * demoHeight * 4);
  for (let y = 0; y < demoHeight; y++) {
    data.set(left.data.subarray(y * demoWidth * 4, (y + 1) * demoWidth * 4), y * width * 4);
    data.set(right.data.subarray(y * demoWidth * 4, (y + 1) * demoWidth * 4), (y * width + demoWidth) * 4);
  }
  return {width, height: demoHeight, data};
}
