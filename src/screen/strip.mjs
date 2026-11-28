import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {pictureOf} from '../output/picture.mjs';
import {timecode} from '../output/timecode.mjs';
export function strip(target, result, selected, select) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden','true');
    paint(canvas,pictureOf(result,part.representative));
    button.type = 'button';
    button.setAttribute('aria-pressed',String(selected === part.id));
    button.append(canvas,node('strong',`镜段 ${part.id}`),node('small',`${timecode(part.start)}–${timecode(part.end)}`));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
