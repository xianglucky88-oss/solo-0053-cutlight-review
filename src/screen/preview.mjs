import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function preview(ui,result,part,position) {
  const frame = result.frames[part.order[position]];
  paint(ui.frame,frame);
  const label = part.score === null ? ' · 片头' : ` · 切点 ${Math.round(part.score*100)}%`;
  const seam = part.wrap ? ' · 跨接缝' : '';
  ui.readout.textContent = `镜段 ${part.id} · ${timecode(frame.time)}${label}${seam}`;
  ui.scrub.min = 0;
  ui.scrub.max = part.order.length-1;
  ui.scrub.value = position;
  ui.scrub.disabled = part.order.length === 1;
  ui.back.disabled = position <= 0;
  ui.next.disabled = position >= part.order.length-1;
}
