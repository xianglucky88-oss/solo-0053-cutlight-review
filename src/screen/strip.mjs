import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function strip(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden','true');
    paint(canvas,result.frames[part.representative]);
    button.type = 'button';
    button.setAttribute('aria-pressed',String(selected === part.id));
    const range = `${timecode(part.start)}${part.wrap ? '→' : '–'}${timecode(part.end)}`;
    button.append(canvas,node('strong',`镜段 ${part.id}${part.wrap ? ' · 跨接缝' : ''}`),node('small',range));
    button.addEventListener('click', () => { select(part.id); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
