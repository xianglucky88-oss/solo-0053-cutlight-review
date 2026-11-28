import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
import {labels} from '../frames/backdrop.mjs';
export function timeline(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button',`镜段 ${part.id}`);
    button.type = 'button';
    button.style.flexGrow = part.end - part.start;
    const evidence = result.transparent && part.evidence.length ? ` · 证据 ${part.evidence.map(name => labels[name]).join('、')}` : '';
    button.title = `${timecode(part.start)}–${timecode(part.end)}${evidence}`;
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
