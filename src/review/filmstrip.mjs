import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
import {node} from './dom.mjs';
// 整条采样帧胶片：每帧可点按定位，按联动状态着色，圈定范围与对侧映射叠加高亮。
const tileWidth = 64;
const tileHeight = 36;
const stateClass = {linked:'is-linked', uncertain:'is-uncertain', unmatched:'is-unmatched', solo:'is-solo'};
export function filmstrip(target, pane, mapping, options) {
  const {onSeek, range, oppositePieces, current} = options;
  const strip = node('div');
  strip.className = 'review-strip';
  const inOppositeRange = new Set();
  for (const piece of oppositePieces ?? []) {
    if (piece.kind !== 'range') continue;
    for (let i = piece.from; i < piece.to; i++) inOppositeRange.add(i);
  }
  pane.frames.forEach((frame, index) => {
    const item = node('button');
    item.type = 'button';
    item.className = 'tile';
    const link = mapping[index];
    item.classList.add(stateClass[link?.state ?? 'solo']);
    if (index === current) item.classList.add('is-current');
    if (range && index >= range.from && index < range.to) item.classList.add('is-circled');
    if (inOppositeRange.has(index)) item.classList.add('is-mapped');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    paint(canvas, frame);
    canvas.style.width = `${tileWidth}px`;
    canvas.style.height = `${tileHeight}px`;
    const caption = node('small', timecode(frame.time));
    item.append(canvas, caption);
    item.title = link?.state === 'linked' ? `对侧时码 ${timecode(link.time)}`
      : link?.state === 'uncertain' ? '对应存疑，已暂停联动'
      : link?.state === 'unmatched' ? '画面不符，无可靠对应'
      : '仅本版出现';
    item.addEventListener('click', () => onSeek(index));
    strip.append(item);
  });
  target.replaceChildren(strip);
}
