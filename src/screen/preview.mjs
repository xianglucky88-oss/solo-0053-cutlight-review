import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
function describe(result, part, frame) {
  if (part.kind === 'dissolve') {
    return `叠化 ${part.id} · ${timecode(frame.time)} · 镜${part.leftSegment} → 镜${part.rightSegment}`;
  }
  const cut = part.score === null ? '片头' : `硬切 ${Math.round(part.score*100)}%`;
  return `镜段 ${part.id} · ${timecode(frame.time)} · ${cut}`;
}
export function preview(ui,result,part,index) {
  const frame = result.frames[index];
  paint(ui.frame,frame);
  ui.readout.textContent = describe(result,part,frame);
  ui.scrub.min = part.from;
  ui.scrub.max = part.to-1;
  ui.scrub.value = index;
  ui.scrub.disabled = part.from === part.to-1;
}
