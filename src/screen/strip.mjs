import {node} from './dom.mjs';
import {paintSegment} from '../output/view.mjs';
import {timecode} from '../output/timecode.mjs';

export function strip(target, result, selected, select) {
  const track = result.view;
  target.replaceChildren(...track.segments.map(part => {
    const button = node('button');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    paintSegment(canvas, result, part, result.trackName);
    button.type = 'button';
    button.dataset.id = String(part.id);
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.classList.toggle('blank', part.blank);
    button.append(canvas,
      node('strong', part.blank ? `镜段 ${part.id} · 空段` : `镜段 ${part.id}`),
      node('small', `${timecode(part.start)}–${timecode(part.end)}`));
    button.addEventListener('click', () => { select(part.id, true); target.children[part.id - 1]?.focus(); });
    return button;
  }));
}
