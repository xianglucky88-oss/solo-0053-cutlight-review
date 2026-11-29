import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';

export function timeline(target, result, selected, select) {
  const track = result.view;
  target.replaceChildren(...track.segments.map(part => {
    const button = node('button');
    button.textContent = part.blank ? '空段' : `镜段 ${part.id}`;
    button.type = 'button';
    button.dataset.id = String(part.id);
    button.style.flexGrow = String(Math.max(.25, part.end - part.start));
    button.title = part.blank
      ? `${timecode(part.start)}–${timecode(part.end)}（小窗已撤下）`
      : `${timecode(part.start)}–${timecode(part.end)}`;
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.classList.toggle('blank', part.blank);
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
