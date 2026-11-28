import {node} from './dom.mjs';
import {status} from '../stereo/constants.mjs';

const offsetText = value => value === 0 ? '同步' : value > 0 ? `右眼早 ${value} 帧` : `右眼晚 ${Math.abs(value)} 帧`;
const frameNo = value => value === null || value === undefined ? '—' : `#${value + 1}`;

// 把一只眼的半幅工作帧画到 canvas，并叠加同点标记。
function paintEye(canvas, halfFrame, pairs, side) {
  canvas.width = halfFrame.width;
  canvas.height = halfFrame.height;
  const context = canvas.getContext('2d');
  context.putImageData(new ImageData(halfFrame.data, halfFrame.width, halfFrame.height), 0, 0);
  context.font = 'bold 9px monospace';
  for (const pair of pairs) {
    const point = side === 'left' ? pair.left : pair.right;
    if (!point) continue;
    const confirmed = pair.status === status.confirmed;
    context.strokeStyle = confirmed ? '#7be0a0' : '#e8b04b';
    context.fillStyle = confirmed ? '#7be0a0' : '#e8b04b';
    context.lineWidth = 1;
    context.strokeRect(point.x - 4, point.y - 4, 8, 8);
    context.fillText(confirmed ? String(pair.parallax) : '?', point.x + 5, point.y - 4);
  }
}

function pairTable(target, entry) {
  target.replaceChildren();
  if (!entry.pairs.length) {
    target.append(node('p', entry.reason ?? '本帧无可用校准画面。'));
    return;
  }
  const table = node('table');
  const head = node('tr');
  for (const text of ['角标', '板号', '左眼 x', '右眼 x', '视差(左−右)', '状态']) {
    head.append(node('th', text));
  }
  table.append(head);
  for (const pair of entry.pairs) {
    const row = node('tr');
    row.append(
      node('td', pair.role),
      node('td', pair.boardId === null ? '待核' : String(pair.boardId)),
      node('td', String(pair.left.x)),
      node('td', pair.right ? String(pair.right.x) : '—'),
      node('td', pair.parallax === null ? '—' : String(pair.parallax)),
      node('td', pair.status === status.confirmed ? '同点确认' : '待核')
    );
    table.append(row);
  }
  target.append(table);
}

// 渲染单镜核对面板：左眼逐张翻看，确认后显示同刻右眼原帧及双眼文件帧号。
export function review(ui, model, shotId, leftFrame) {
  const shot = model.shots.find(part => part.id === shotId);
  const result = model.results.find(part => part.shotId === shotId);
  if (!shot || !result) return;
  const index = Math.max(shot.from, Math.min(shot.to - 1, leftFrame));
  const entry = result.entries.get(index);
  const frame = model.frames[index];

  ui.shotTitle.textContent = `镜段 ${shot.id} · ${shot.from + 1}–${shot.to} 帧`;
  ui.shotStatus.textContent = result.status === status.confirmed
    ? `已确认 · ${offsetText(result.offset)}`
    : `待核 · ${result.reason}`;
  ui.shotStatus.className = result.status;

  ui.scrub.min = shot.from;
  ui.scrub.max = shot.to - 1;
  ui.scrub.value = index;

  paintEye(ui.leftCanvas, frame.left.frame, entry.pairs, 'left');
  if (entry.rightFrame !== null && entry.rightFrame !== undefined) {
    const rightFrame = model.frames[entry.rightFrame];
    paintEye(ui.rightCanvas, rightFrame.right.frame, entry.pairs, 'right');
    ui.rightMissing.hidden = true;
    ui.rightCanvas.hidden = false;
  } else {
    ui.rightCanvas.hidden = true;
    ui.rightMissing.hidden = false;
    ui.rightMissing.textContent = '同刻右眼原帧缺失 · 待核';
  }

  // 两眼都能查回各自的文件帧号（从 1 起显示，内部从 0 起）。
  ui.leftMeta.textContent = `左眼文件帧 ${frameNo(index)} · 时刻 ${(index / model.fps).toFixed(2)} s`;
  ui.rightMeta.textContent = entry.rightFrame === null || entry.rightFrame === undefined
    ? '右眼文件帧 —'
    : `右眼文件帧 ${frameNo(entry.rightFrame)} · 时刻 ${(entry.rightFrame / model.fps).toFixed(2)} s`
      + (entry.crossesBoundary ? ' · 跨镜界配回本镜' : '');
  ui.frameStatus.textContent = entry.status === status.confirmed
    ? `同刻确认 · ${offsetText(entry.offset)}`
    : `待核 · ${entry.reason ?? ''}`;
  ui.frameStatus.className = entry.status;

  pairTable(ui.pairTable, entry);
}
