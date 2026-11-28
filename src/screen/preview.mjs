import {paint} from '../output/paint.mjs';
import {timecode} from '../output/timecode.mjs';
import {labels} from '../frames/backdrop.mjs';
export function preview(ui,result,part,index,backdrop) {
  const frame = result.transparent ? result.views[backdrop][index] : result.views.plain[index];
  paint(ui.frame,frame);
  const cut = part.score === null ? ' · 片头' : ` · 切点 ${Math.round(part.score*100)}%`;
  const background = result.transparent ? ` · ${labels[backdrop]}` : '';
  const evidence = result.transparent && part.evidence.length ? ` · 证据 ${part.evidence.map(name => labels[name]).join('、')}` : '';
  ui.readout.textContent = `镜段 ${part.id} · ${timecode(frame.time)}${background}${cut}${evidence}`;
  ui.scrub.min = part.from;
  ui.scrub.max = part.to-1;
  ui.scrub.value = index;
  ui.scrub.disabled = part.from === part.to-1;
}
