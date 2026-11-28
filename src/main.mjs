import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {handover} from './screen/handover.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph exportPack importPack report'.split(' ').map(id => [id,document.getElementById(id)]));
let source;
let result;
let file;
let current;
let pending;
function scrub(index) { if (current) preview(ui,result,current,index); }
function select(id) {
  current = result.segments[id-1];
  timeline(ui.timebar,result,id,select);
  strip(ui.strip,result,id,select);
  scrub(current.representative);
}
function retune() {
  const {threshold,minimum} = settings(ui);
  if (!source) return;
  const time = result?.frames[Number(ui.scrub.value)]?.time ?? 0;
  result = analyze(source,threshold,minimum);
  graph(ui.graph,result,threshold);
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
}
async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.interval.disabled = false;
  ui.status.textContent = '正在读取画面…';
  try {
    const data = nextFile ? await sampleVideo(nextFile,interval,(done,total) => {
      if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
    },job.signal) : demo(interval);
    if (pending !== job) return;
    source = characterize(data);
    file = nextFile;
    result = undefined;
    ui.name.textContent = file?.name || '四色光感 · 内置演示';
    ui.status.textContent = `已读取 ${source.frames.length} 帧`;
    ui.json.disabled = ui.sheet.disabled = ui.exportPack.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
function snapshot() {
  const {threshold,minimum} = settings(ui);
  const frameIndex = Number(ui.scrub.value);
  return {
    sourceName: ui.name.textContent,
    frames: source.frames,
    duration: source.duration,
    interval: Number(ui.interval.value),
    threshold,
    minimum,
    view: {frameIndex: Number.isFinite(frameIndex) ? frameIndex : 0,
      time: source.frames[frameIndex]?.time ?? 0}
  };
}
function restore(restored) {
  const {metadata, frames} = restored;
  source = characterize({frames, duration:metadata.duration});
  file = undefined;
  ui.interval.value = String(metadata.interval);
  ui.interval.disabled = true;
  ui.threshold.value = String(metadata.settings.threshold);
  ui.minimum.value = String(metadata.settings.minimum);
  ui.name.textContent = `${metadata.source.name || '交接恢复的审片'} · 离线交接`;
  ui.json.disabled = ui.sheet.disabled = ui.exportPack.disabled = false;
  result = analyze(source, metadata.settings.threshold, metadata.settings.minimum);
  graph(ui.graph, result, metadata.settings.threshold);
  const wanted = metadata.view?.frameIndex;
  const frameIndex = Number.isInteger(wanted) && wanted >= 0 && wanted < frames.length ? wanted : 0;
  const part = result.segments.find(segment => frameIndex >= segment.from && frameIndex < segment.to) || result.segments[0];
  select(part.id);
  if (frameIndex !== current.representative) scrub(frameIndex);
}
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result});
handover(ui,{result:() => result,snapshot,restore});
load(null);
