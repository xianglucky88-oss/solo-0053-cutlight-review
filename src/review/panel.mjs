import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
import {node} from './dom.mjs';
import {filmstrip} from './filmstrip.mjs';
import {segmentAt} from './pane.mjs';
const stateText = {
  linked: '联动',
  uncertain: '存疑 · 暂停联动',
  unmatched: '画面不符 · 暂停联动',
  solo: '仅本版出现',
};
function readout(pane, link) {
  const frame = pane.frames[pane.current];
  const part = segmentAt(pane, pane.current);
  const lines = [`镜段 ${part.id} · 本侧 ${timecode(frame.time)}`];
  if (link?.state === 'linked') {
    const delta = frame.time - link.time;
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
    lines.push(`对侧 ${timecode(link.time)} · 时差 ${sign}${Math.abs(delta).toFixed(2)} 秒`);
  } else if (link) {
    lines.push(stateText[link.state]);
  }
  return lines.join('　');
}
export function panel(target, pane, mapping, options) {
  const {onSeek, onSegment, onSetStart, onSetEnd, onClearRange, onJumpPiece, onTune, isMaster, rangeView} = options;
  target.replaceChildren();
  const head = node('div');
  head.className = 'panel-head';
  const title = node('strong', pane.name);
  const badge = node('span', isMaster ? '主视图' : '从动视图');
  badge.className = isMaster ? 'badge badge-master' : 'badge badge-slave';
  head.append(title, badge);
  const caption = node('div');
  caption.className = 'panel-readout';
  caption.textContent = readout(pane, mapping[pane.current]);
  const canvas = node('canvas');
  canvas.className = 'panel-frame';
  canvas.setAttribute('aria-label', `${pane.label}当前帧`);
  paint(canvas, pane.frames[pane.current]);
  // 粗切镜段条：按本版自己的时码与粗切结果
  const segBar = node('div');
  segBar.className = 'panel-segments';
  for (const part of pane.result.segments) {
    const button = node('button', `${part.id}`);
    button.type = 'button';
    button.style.flexGrow = part.end - part.start;
    button.title = `镜段 ${part.id} · ${timecode(part.start)}–${timecode(part.end)}`;
    if (segmentAt(pane, pane.current).id === part.id) button.setAttribute('aria-pressed', 'true');
    button.addEventListener('click', () => onSegment(part.id));
    segBar.append(button);
  }
  // 每侧独立的粗切参数：按本版自己的粗切结果分段，分镜边界允许与对侧不同
  const tune = node('div');
  tune.className = 'panel-tune';
  const thresholdLabel = node('label', `切点阈值 ${Math.round(pane.threshold*100)}%`);
  const threshold = node('input');
  threshold.type = 'range'; threshold.min = '0.05'; threshold.max = '1'; threshold.step = '0.01';
  threshold.value = String(pane.threshold);
  threshold.addEventListener('input', () => options.onTune({threshold:Number(threshold.value)}));
  const minimumLabel = node('label', `最短镜段 ${pane.minimum.toFixed(1)} 秒`);
  const minimum = node('input');
  minimum.type = 'range'; minimum.min = '0.5'; minimum.max = '5'; minimum.step = '0.5';
  minimum.value = String(pane.minimum);
  minimum.addEventListener('input', () => options.onTune({minimum:Number(minimum.value)}));
  thresholdLabel.append(threshold);
  minimumLabel.append(minimum);
  tune.append(thresholdLabel, minimumLabel);
  // 圈定控件：先把当前帧设为起点，再设终点，得到一段连续范围
  const tools = node('div');
  tools.className = 'panel-tools';
  const startButton = node('button', pane.range ? `重设起点（${timecode(pane.frames[pane.range.from].time)}）` : '设圈选起点');
  startButton.type = 'button';
  startButton.addEventListener('click', onSetStart);
  const endButton = node('button', '设圈选终点');
  endButton.type = 'button';
  endButton.disabled = !pane.range;
  endButton.addEventListener('click', onSetEnd);
  const clearButton = node('button', '清除圈选');
  clearButton.type = 'button';
  clearButton.disabled = !pane.range;
  clearButton.addEventListener('click', onClearRange);
  tools.append(startButton, endButton, clearButton);
  if (pane.range) {
    tools.append(node('span', `已圈 ${timecode(pane.frames[pane.range.from].time)}–${timecode(pane.frames[pane.range.to-1].time)}`));
  }
  // 对侧映射片段：被新增画面隔开的对应范围分开列出，可跳回；删除/存疑保留状态标记
  const mappingBox = node('div');
  mappingBox.className = 'panel-mapping';
  if (rangeView) {
    const heading = node('h3', `对侧对应（源 ${timecode(rangeView.home.start)}–${timecode(rangeView.home.end)}）`);
    mappingBox.append(heading);
    if (!rangeView.pieces.length) {
      mappingBox.append(node('p', '该范围在对侧没有可确认的对应画面。'));
    }
    for (const piece of rangeView.pieces) {
      if (piece.kind === 'range') {
        const chip = node('button', `对应范围 ${timecode(piece.start)}–${timecode(piece.end)}`);
        chip.type = 'button';
        chip.className = 'chip chip-range';
        chip.addEventListener('click', () => onJumpPiece(piece.from));
        mappingBox.append(chip);
      } else if (piece.kind === 'insert') {
        mappingBox.append(node('span', `对侧新增 ${piece.indices.length} 帧（隔开对应范围）`));
      } else {
        mappingBox.append(node('span', `已删/存疑 ${piece.indices.length} 帧 · 原位置保留`));
      }
    }
  }
  const stripHost = node('div');
  filmstrip(stripHost, pane, mapping, {
    onSeek, current:pane.current, range:pane.range, oppositePieces:rangeView?.pieces,
  });
  target.append(head, caption, canvas, segBar, tune, tools, mappingBox, stripHost);
}
