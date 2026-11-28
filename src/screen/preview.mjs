import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function preview(ui,result,part,index) {
  const frame = result.frames[index];
  paint(ui.frame,frame);
  const ending = part.open ? ' · 未结束' : '';
  ui.readout.textContent = `镜段 ${part.id} · ${timecode(frame.time)}${part.score === null ? ' · 片头' : ` · 切点 ${Math.round(part.score*100)}%`}${ending}`;
  ui.scrub.min = part.from;
  ui.scrub.max = Math.max(part.from, part.to-1);
  ui.scrub.value = index;
  ui.scrub.disabled = part.from === part.to-1;
}
