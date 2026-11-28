import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
import {statuses} from '../detect/handoff.mjs';

const labels = {confirmed:'已确定',pending:'暂定',open:'未结束'};

export function timeline(target, result, handed, readThrough, selected, select) {
  const marks = statuses(result, handed);
  const parts = result.segments.map((part, index) => {
    const status = marks[index];
    const button = node('button');
    const reach = part.open ? Math.max(readThrough - part.start, 0.001) : part.end - part.start;
    button.type = 'button';
    button.className = `segment ${status}`;
    button.style.flexGrow = String(Math.max(reach, 0.001));
    button.title = `${timecode(part.start)}–${part.open ? '未结束' : timecode(part.end)} · ${labels[status]}`;
    button.setAttribute('aria-pressed', String(selected === part.id));
    button.append(node('span',`镜段 ${part.id}`),node('small',labels[status]));
    button.addEventListener('click', () => { select(part.id,true); target.children[part.id-1]?.focus(); });
    return button;
  });
  if (!handed.complete) {
    const pending = node('span',`未读取 ${timecode(readThrough)} 起`);
    pending.className = 'unread';
    pending.style.flexGrow = String(Math.max(result.duration - readThrough, 0.001));
    pending.title = `尚未取得画面：${timecode(readThrough)}–${timecode(result.duration)}`;
    parts.push(pending);
  }
  target.replaceChildren(...parts);
}
