import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
import {statuses} from '../detect/handoff.mjs';

const labels = {confirmed:'已确定',pending:'暂定',open:'未结束'};

export function strip(target, result, handed, selected, select) {
  const marks = statuses(result, handed);
  target.replaceChildren(...result.segments.map((part, index) => {
    const status = marks[index];
    const button = node('button');
    button.className = `segment ${status}`;
    const canvas = node('canvas');
    canvas.setAttribute('aria-hidden','true');
    paint(canvas,result.frames[part.representative]);
    button.type = 'button';
    button.setAttribute('aria-pressed',String(selected === part.id));
    const range = part.open ? `${timecode(part.start)}–未结束` : `${timecode(part.start)}–${timecode(part.end)}`;
    button.append(canvas,node('strong',`镜段 ${part.id}`),node('small',range),node('small',labels[status]));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  }));
}
