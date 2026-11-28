import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
export function timeline(target, result, selected, select) {
  target.replaceChildren(...result.items.map(item => {
    const button = node('button', item.kind === 'dissolve' ? `叠化 ${item.id}` : `镜段 ${item.id}`);
    button.type = 'button';
    button.className = item.kind === 'dissolve' ? 'dissolve' : 'stable';
    button.style.flexGrow = item.end - item.start;
    button.title = item.kind === 'dissolve'
      ? `叠化 ${timecode(item.start)}–${timecode(item.end)}，镜${item.leftSegment} → 镜${item.rightSegment}`
      : `${timecode(item.start)}–${timecode(item.end)}`;
    const key = item.kind === 'dissolve' ? item.id : item.id;
    button.setAttribute('aria-pressed', String(selected === key));
    button.addEventListener('click', () => { select(key,true); button.focus(); });
    return button;
  }));
}
