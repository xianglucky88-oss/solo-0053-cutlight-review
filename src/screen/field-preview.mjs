import {paint} from '../output/paint.mjs';
import {pictureOf} from '../output/picture.mjs';
import {timecode} from '../output/timecode.mjs';
export function fieldPreview(ui, result, part, index) {
  const field = result.fields[index];
  paint(ui.frame,pictureOf(result,index));
  const cut = result.points.some(point => point.index === index);
  const parity = field.parity === 0 ? '奇数线场' : '偶数线场';
  const order = index % 2 === 0 ? '先场' : '后场';
  const uncertain = part.certain === false ? ' · 段首切点场级无法确认' : '';
  ui.readout.textContent = `镜段 ${part.id} · 场 ${timecode(field.time)} · 帧 ${field.frame} · ${parity} · ${order}${cut ? ' · 切点' : ''}${uncertain}`;
  ui.scrub.min = 0;
  ui.scrub.max = result.fields.length - 1;
  ui.scrub.value = index;
  ui.scrub.disabled = false;
}
export function syncFieldOps(ui, {result, current, manualLocked}) {
  const index = Number(ui.scrub.value);
  const lead = current && current.id > 1 ? result.points.find(point => point.time === current.start) : null;
  const taken = fieldIndex => result.hardCuts.some(cut => cut.index === fieldIndex);
  ui.cutHere.disabled = index <= 0 || taken(index);
  ui.mergePrev.disabled = !lead;
  ui.deleteCut.disabled = !lead;
  ui.cutEarlier.disabled = !lead || lead.index <= 1 || taken(lead.index - 1);
  ui.cutLater.disabled = !lead || lead.index >= result.fields.length - 1 || taken(lead.index + 1);
  ui.recalc.disabled = !manualLocked;
}
