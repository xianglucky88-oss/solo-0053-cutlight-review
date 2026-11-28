import {node} from './dom.mjs';
import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function strip(target, result, selected, select) {
  target.replaceChildren(...result.items.map(item => {
    const button = node('button');
    button.type = 'button';
    button.className = item.kind === 'dissolve' ? 'dissolve' : 'stable';
    const key = item.kind === 'dissolve' ? item.id : item.id;
    button.setAttribute('aria-pressed',String(selected === key));
    if (item.kind === 'stable') {
      const canvas = node('canvas');
      canvas.setAttribute('aria-hidden','true');
      paint(canvas,result.frames[item.representative]);
      button.append(canvas,node('strong',`镜段 ${item.id}`),node('small',`${timecode(item.start)}–${timecode(item.end)}`));
    } else {
      const wrap = node('div');
      wrap.className = 'pair';
      for (const segmentId of [item.leftSegment,item.rightSegment]) {
        const part = result.segments.find(segment => segment.id === segmentId);
        const canvas = node('canvas');
        canvas.setAttribute('aria-hidden','true');
        paint(canvas,result.frames[part.representative]);
        wrap.append(canvas);
      }
      button.append(wrap,node('strong',`叠化 ${item.id}`),node('small',`${timecode(item.start)}–${timecode(item.end)}`));
    }
    button.addEventListener('click', () => { select(key,true); button.focus(); });
    return button;
  }));
}
