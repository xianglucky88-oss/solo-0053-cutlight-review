import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function strip(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const frame = result.frames[part.representative];
    if (frame) paint(canvas, frame);
    else canvas.setAttribute('aria-label', '段内帧读取中');
    button.type = 'button';
    if (part.short) button.classList.add('short');
    if (part.kind === 'manual') button.classList.add('manual-edge');
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.append(
      canvas,
      node('strong', `镜段 ${part.id}${part.kind === 'manual' ? ' ✱' : ''}${part.short ? ' ⚠' : ''}`),
      node('small', `${timecode(part.start)}–${timecode(part.end)}${part.sampled ? '' : ' · 段内帧'}`),
    );
    button.addEventListener('click', () => { select(part.id, true); target.children[part.id - 1]?.focus(); });
    return button;
  }));
}
