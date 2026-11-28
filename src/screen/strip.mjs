import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
import {labels} from '../frames/backdrop.mjs';
export function strip(target, result, selected, select, backdrop) {
  target.replaceChildren(...result.segments.map(part => {
    const button = node('button');
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden','true');
    paint(canvas,result.transparent ? result.views[backdrop][part.representative] : result.views.plain[part.representative]);
    button.type = 'button';
    button.setAttribute('aria-pressed',String(selected === part.id));
    const marks = result.transparent && part.score !== null ? ` · 证据 ${part.evidence.map(name => labels[name]).join('、')}` : '';
    button.append(canvas,node('strong',`镜段 ${part.id}`),node('small',`${timecode(part.start)}–${timecode(part.end)}${marks}`));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
