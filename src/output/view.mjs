import {paint} from './paint.mjs';
import {windowAt} from '../frames/editsheet.mjs';
import {mapRect} from '../frames/rect.mjs';

// 该样本时刻的小窗在采样画布上的矩形（没有小窗时为 null）。
export function frameWindow(result, frame) {
  if (!result.sheet) return null;
  const raw = windowAt(result.sheet, frame.time);
  return raw ? mapRect(raw, result.sheet.width, result.sheet.height, frame.box) : null;
}

function blank(canvas, frame, text) {
  canvas.width = frame?.width || 96;
  canvas.height = frame?.height || 54;
  const context = canvas.getContext('2d');
  context.fillStyle = '#202420';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#6f7b6f';
  context.font = '11px monospace';
  context.textAlign = 'center';
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  context.textAlign = 'start';
}

// 现场画面：铺满整幅，被小窗挡住的位置画上遮罩，绝不把窗里的画面当作现场。
function scene(canvas, frame, rect) {
  paint(canvas, frame);
  if (!rect) return;
  const context = canvas.getContext('2d');
  // frameWindow 已映射到采样画布坐标（含补边偏移），这里不再重复减去 box。
  const x = rect.x;
  const y = rect.y;
  context.save();
  context.fillStyle = '#101613';
  context.fillRect(x, y, rect.width, rect.height);
  context.strokeStyle = '#e3b776';
  context.setLineDash([4,3]);
  context.lineWidth = 1;
  context.strokeRect(x + .5, y + .5, Math.max(1, rect.width - 1), Math.max(1, rect.height - 1));
  context.setLineDash([]);
  // 斜线底纹进一步说明这里不是现场原画面。
  context.save();
  context.beginPath();
  context.rect(x, y, rect.width, rect.height);
  context.clip();
  context.strokeStyle = '#3c4a40';
  context.setLineDash([]);
  context.lineWidth = 1;
  for (let offset = -rect.height; offset < rect.width; offset += 6) {
    context.beginPath();
    context.moveTo(x + offset, y);
    context.lineTo(x + offset + rect.height, y + rect.height);
    context.stroke();
  }
  context.restore();
  context.fillStyle = '#e3b776';
  context.font = '9px monospace';
  context.fillText('被挡', x + 4, y + 12);
  context.restore();
}

// 演示画面：只裁出该时刻的小窗本身，搬动后仍按窗内坐标显示。
function windowView(canvas, frame, rect) {
  if (!rect) { blank(canvas, frame, '空段'); return; }
  const full = document.createElement('canvas');
  paint(full, frame);
  const sx = Math.max(0, Math.floor(rect.x));
  const sy = Math.max(0, Math.floor(rect.y));
  const sw = Math.max(1, Math.min(frame.width - sx, Math.round(rect.width)));
  const sh = Math.max(1, Math.min(frame.height - sy, Math.round(rect.height)));
  canvas.width = sw;
  canvas.height = sh;
  canvas.getContext('2d').drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
}

// 按轨道规则画出一个镜段的代表画面。
export function paintSegment(canvas, result, part, track) {
  const frame = result.frames[part.representative];
  if (track === 'demo') {
    if (part.blank) { blank(canvas, frame, '空段'); return false; }
    const rect = frameWindow(result, frame);
    if (!rect) { blank(canvas, frame, '空段'); return false; }
    windowView(canvas, frame, rect);
    return true;
  }
  scene(canvas, frame, frameWindow(result, frame));
  return true;
}
