import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
export function preview(ui,result,part,index) {
  let frame, text;
  if (result.mode === 'review') {
    const position = result.positions[index];
    frame = result.frames.get(position.source);
    const kind = part.kind === '片头' ? '片头' : part.score === null ? part.kind : `${part.kind} ${Math.round(part.score*100)}%`;
    text = `镜段 ${part.id} · 位置 ${index}（${timecode(index/result.fps)}）· 源帧 ${position.source} · ${kind}`;
  } else {
    frame = result.frames[index];
    text = `镜段 ${part.id} · ${timecode(frame.time)}${part.score === null ? ' · 片头' : ` · 切点 ${Math.round(part.score*100)}%`}`;
  }
  paint(ui.frame,frame);
  ui.readout.textContent = text;
  ui.scrub.min = part.from;
  ui.scrub.max = part.to-1;
  ui.scrub.value = index;
  ui.scrub.disabled = part.from === part.to-1;
}
