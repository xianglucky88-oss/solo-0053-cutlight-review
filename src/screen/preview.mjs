import {paintSegment, frameWindow} from '../output/view.mjs';
import {timecode} from '../output/timecode.mjs';

export function preview(ui, result, part, index, track) {
  const frame = result.frames[index];
  paintSegment(ui.frame, result, {...part, representative:index}, track);
  if (track === 'demo') {
    ui.hint.textContent = part.blank ? '演示 · 小窗已撤下（空段）' : '演示 · 只显示该时刻的小窗画面';
  } else {
    ui.hint.textContent = frameWindow(result, frame) ? '现场 · 虚线为被小窗挡住的位置' : '现场';
  }
  const cut = part.score === null ? (part.start === 0 ? ' · 片头' : '') : ` · 切点 ${Math.round(part.score * 100)}%`;
  const flags = part.blank ? ' · 空段' : '';
  ui.readout.textContent = `镜段 ${part.id} · ${timecode(frame.time)}${cut}${flags}`;
  ui.scrub.min = part.from;
  ui.scrub.max = Math.max(part.from, part.to - 1);
  ui.scrub.value = index;
  ui.scrub.disabled = part.from >= part.to - 1;
}
