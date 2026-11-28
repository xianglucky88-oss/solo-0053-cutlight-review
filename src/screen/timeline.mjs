import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
export function timeline(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button',`镜段 ${part.id}${part.wrap ? ' · 跨接缝' : ''}`);
    button.type = 'button';
    button.style.flexGrow = part.span ?? part.end - part.start;
    button.title = `${timecode(part.start)}${part.wrap ? '→' : '–'}${timecode(part.end)}`;
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.addEventListener('click', () => { select(part.id); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
