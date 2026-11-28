import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
import {overlay} from './overlay.mjs';

// 画面显示当前采样帧，并在上层画出有效画幅、已框的核查号和正在拖拽的选框。
export function preview(ui,result,part,index,context={}) {
  const frame = result.frames[index];
  paint(ui.frame,frame);
  const boxes = (context.marks ?? []).filter(mark => mark.frame === index)
    .map(mark => ({label:mark.label,rect:mark.rect}));
  overlay(ui.overlay,frame,boxes,context.pending);
  ui.readout.textContent = `镜段 ${part.id} · ${timecode(frame.time)}${part.score === null ? ' · 片头' : ` · 切点 ${Math.round(part.score*100)}%`}`;
  ui.scrub.min = part.from;
  ui.scrub.max = part.to-1;
  ui.scrub.value = index;
  ui.scrub.disabled = part.from === part.to-1;
}
