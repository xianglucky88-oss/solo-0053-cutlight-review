import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';

export function preview(ui, result, part, index) {
  const frame = result.frames[index] ?? result.frames[part.representative];
  if (!frame) {
    ui.readout.textContent = `镜段 ${part.id} · 正在取段内真实帧…`;
    return;
  }
  paint(ui.frame, frame);
  const cut = part.kind === 'manual' ? ' · 人工硬切' : part.score === null ? (part.id === 1 ? ' · 片头' : ' · 片尾') : ` · 切点 ${Math.round(part.score * 100)}%`;
  ui.readout.textContent = `镜段 ${part.id} · ${timecode(frame.time)}${cut}${part.short ? ' · ⚠镜段短于最短设置' : ''}${part.sampled ? '' : ' · 段内真实帧'}`;
  if (part.sampled) {
    ui.scrub.min = part.from;
    ui.scrub.max = part.to - 1;
    ui.scrub.value = index;
    ui.scrub.disabled = part.from === part.to - 1;
  } else {
    ui.scrub.min = part.representative;
    ui.scrub.max = part.representative;
    ui.scrub.value = part.representative;
    ui.scrub.disabled = true;
  }
}
