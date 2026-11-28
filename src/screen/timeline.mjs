import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
export function timeline(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button',`镜段 ${part.id}`);
    button.type = 'button';
    button.style.flexGrow = part.end - part.start;
    button.title = `${timecode(part.start)}–${timecode(part.end)}${part.kind ? ` · ${part.kind}` : ''}`;
    if (part.kind) button.dataset.kind = part.kind;
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
