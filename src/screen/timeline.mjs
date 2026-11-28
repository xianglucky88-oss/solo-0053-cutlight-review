import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
export function timeline(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button', `镜段 ${part.id}${part.short ? ' ⚠' : ''}${part.kind === 'manual' ? ' ✱' : ''}`);
    button.type = 'button';
    button.style.flexGrow = part.end - part.start;
    button.title = `${timecode(part.start)}–${timecode(part.end)}${part.short ? '（短于最短镜段设置，人工确认保留）' : ''}${part.sampled ? '' : '（段内无粗样本）'}`;
    if (part.short) button.classList.add('short');
    if (part.kind === 'manual') button.classList.add('manual-edge');
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.addEventListener('click', () => { select(part.id, true); target.children[part.id - 1]?.focus(); });
    return button;
  }));
}
