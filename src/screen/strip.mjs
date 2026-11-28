import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function strip(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const review = result.mode === 'review';
    const button = node('button');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden','true');
    paint(canvas,review ? result.frames.get(result.positions[part.representative].source) : result.frames[part.representative]);
    button.type = 'button';
    if (part.kind) button.dataset.kind = part.kind;
    button.setAttribute('aria-pressed',String(selected === part.id));
    button.append(canvas,node('strong',`镜段 ${part.id}`),node('small',review
      ? `位置 ${part.representative} · 源帧 ${result.positions[part.representative].source}`
      : `${timecode(part.start)}–${timecode(part.end)}`));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
