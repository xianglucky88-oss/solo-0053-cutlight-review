import {demo} from './frames/demo.mjs';
import {demoInterlaced} from './frames/demo-interlaced.mjs';
import {sampleVideo} from './frames/video.mjs';
import {sampleFields} from './frames/field-sample.mjs';
import {characterize, analyze, characterizeField, analyzeField, applyCuts} from './detect/analyze.mjs';
import {addBoundary, mergeBoundary, deleteBoundary, nudgeBoundary} from './detect/edit-cuts.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {fieldPreview, syncFieldOps} from './screen/field-preview.mjs';
import {graph} from './screen/graph.mjs';
import {fieldGraph} from './screen/field-graph.mjs';
const ui = Object.fromEntries('local demo interval intervalRow mode order orderRow threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph fieldOps prevField nextField cutHere mergePrev deleteCut cutEarlier cutLater recalc scrubLabel graphHint'.split(' ').map(id => [id,document.getElementById(id)]));
let raw;
let source;
let result;
let file;
let current;
let pending;
let manualLocked = false;
let summary = '';
const fieldMode = () => ui.mode.value === 'field';
function syncMode() {
  const field = fieldMode();
  ui.intervalRow.hidden = field;
  ui.orderRow.hidden = !field;
  ui.fieldOps.hidden = !field;
  ui.graphHint.hidden = !field;
  ui.scrubLabel.textContent = field ? '逐场浏览' : '段内采样帧';
  ui.frame.classList.toggle('pixelated',field);
}
function markSelected(id) {
  for (const bar of [ui.timebar,ui.strip]) {
    [...bar.children].forEach((child,index) => child.setAttribute('aria-pressed',String(index === id - 1)));
  }
}
function refreshStatus(message) {
  if (message) { ui.status.textContent = message; return; }
  const uncertain = result?.mode === 'field' && result.points.some(point => point.certain === false);
  ui.status.textContent = uncertain ? '存在无法确认场级切点的切点（图中红线），请逐场核看。' : summary;
}
function scrub(index) {
  if (!result) return;
  if (result.mode === 'field') {
    const part = result.segments.find(segment => index >= segment.from && index < segment.to) || result.segments.at(-1);
    if (!current || part.id !== current.id) {
      current = part;
      markSelected(part.id);
    }
    fieldPreview(ui,result,current,index);
    syncFieldOps(ui,{result, current, manualLocked});
  } else if (current) preview(ui,result,current,index);
}
function select(id) {
  current = result.segments[id-1];
  timeline(ui.timebar,result,id,select);
  strip(ui.strip,result,id,select);
  scrub(current.representative);
}
function recomputeField() {
  const {threshold,minimum} = settings(ui);
  const time = result?.fields?.[Number(ui.scrub.value)]?.time ?? 0;
  result = analyzeField(source,threshold,minimum);
  fieldGraph(ui.graph,result,threshold);
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
  refreshStatus();
}
function retune() {
  const {threshold,minimum} = settings(ui);
  if (!source) return;
  if (fieldMode()) {
    if (manualLocked) { ui.status.textContent = '已手动调整切点，阈值与最短镜段停用；按「重算自动切点」恢复。'; return; }
    recomputeField();
    return;
  }
  const time = result?.frames[Number(ui.scrub.value)]?.time ?? 0;
  result = analyze(source,threshold,minimum);
  graph(ui.graph,result,threshold);
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
}
function applyEdit(edit,message) {
  if (!edit) return false;
  manualLocked = true;
  result = applyCuts(source,edit.points,edit.hardCuts);
  fieldGraph(ui.graph,result,Number(ui.threshold.value));
  refreshStatus(message);
  return true;
}
function leadCut() {
  return current && current.id > 1 ? result.points.find(point => point.time === current.start) : null;
}
function cutHere() {
  const index = Number(ui.scrub.value);
  if (!applyEdit(addBoundary(result.points,result.hardCuts,result.fields,index),'已在当前场前标记切点。')) return;
  const part = result.segments.find(segment => segment.from === index);
  select(part.id);
  scrub(index);
}
function mergePrev() {
  const lead = leadCut();
  if (!lead) return;
  manualLocked = true;
  result = applyCuts(source,mergeBoundary(result.points,lead.index),result.hardCuts);
  fieldGraph(ui.graph,result,Number(ui.threshold.value));
  refreshStatus('已与上一段合并；原片硬切仍用于逐场复原。');
  const part = result.segments.find(segment => lead.index >= segment.from && lead.index < segment.to);
  select(part.id);
  scrub(lead.index);
}
function deleteCut() {
  const lead = leadCut();
  if (!lead) return;
  if (!applyEdit(deleteBoundary(result.points,result.hardCuts,lead.index),'已删除切点，逐场复原不再避开此处。')) return;
  const part = result.segments.find(segment => lead.index >= segment.from && lead.index < segment.to) || result.segments[0];
  select(part.id);
  scrub(Math.min(lead.index,result.fields.length - 1));
}
function nudgeCut(delta) {
  const lead = leadCut();
  if (!lead) return;
  if (!applyEdit(nudgeBoundary(result.points,result.hardCuts,result.fields,lead.index,delta),`切点已移至第 ${lead.index + delta} 场。`)) return;
  const part = result.segments.find(segment => segment.from === lead.index + delta);
  select(part.id);
  scrub(lead.index + delta);
}
function recalc() {
  manualLocked = false;
  recomputeField();
}
function stepField(delta) {
  if (!result || result.mode !== 'field') return;
  const index = Math.min(result.fields.length - 1,Math.max(0,Number(ui.scrub.value) + delta));
  scrub(index);
}
function reorder() {
  if (!fieldMode() || !raw) return;
  source = characterizeField(raw,ui.order.value);
  manualLocked = false;
  recomputeField();
}
async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const field = fieldMode();
  syncMode();
  ui.status.textContent = '正在读取画面…';
  try {
    if (field) {
      raw = nextFile ? await sampleFields(nextFile,(done,total) => {
        if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
      },job.signal) : demoInterlaced();
      if (pending !== job) return;
      source = characterizeField(raw,ui.order.value);
    } else {
      const interval = Number(ui.interval.value);
      raw = nextFile ? await sampleVideo(nextFile,interval,(done,total) => {
        if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
      },job.signal) : demo(interval);
      if (pending !== job) return;
      source = characterize(raw);
    }
    file = nextFile;
    result = undefined;
    manualLocked = false;
    ui.name.textContent = file?.name || (field ? '隔行演示 · 内置演示' : '四色光感 · 内置演示');
    summary = field ? `已读取 ${source.frames.length} 帧（${source.fields.length} 场）` : `已读取 ${source.frames.length} 帧`;
    ui.status.textContent = summary;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result,stepField,cutHere,mergePrev,deleteCut,nudgeCut,recalc,reorder});
load(null);
