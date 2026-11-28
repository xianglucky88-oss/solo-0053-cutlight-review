import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {locate} from './detect/segments.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum loop scrub back next json sheet status thresholdValue minimumValue timebar strip frame readout name graph'.split(' ').map(id => [id,document.getElementById(id)]));
let source;
let result;
let file;
let current;
let pending;
function position(part,index) {
  const found = part.order.indexOf(index);
  return found < 0 ? 0 : found;
}
function scrub(index) { if (current) preview(ui,result,current,index); }
function step(delta) {
  if (!current) return;
  const at = Math.min(current.order.length-1,Math.max(0,Number(ui.scrub.value)+delta));
  preview(ui,result,current,at);
}
function select(id, at) {
  current = result.segments[id-1];
  timeline(ui.timebar,result,id,select);
  strip(ui.strip,result,id,select);
  preview(ui,result,current,at ?? position(current,current.representative));
}
function retune() {
  const {threshold,minimum} = settings(ui);
  if (!source) return;
  const loop = Boolean(ui.loop?.checked);
  const time = current ? result.frames[current.order[Number(ui.scrub.value) || 0]]?.time ?? 0 : null;
  result = analyze(source,threshold,minimum,loop);
  graph(ui.graph,result,threshold);
  if (time === null) {
    const first = result.segments[0];
    select(first.id,position(first,first.representative));
    return;
  }
  const part = locate(result.segments,time,result.duration);
  const near = part.order.reduce((best,index) => Math.abs(result.frames[index].time-time) < Math.abs(result.frames[best].time-time) ? index : best,part.order[0]);
  select(part.id,position(part,near));
}
async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  try {
    const data = nextFile ? await sampleVideo(nextFile,interval,(done,total) => {
      if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
    },job.signal) : demo(interval);
    if (pending !== job) return;
    source = characterize(data);
    file = nextFile;
    result = undefined;
    current = undefined;
    ui.name.textContent = file?.name || '四色光感 · 内置演示';
    ui.status.textContent = `已读取 ${source.frames.length} 帧`;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,step,result:() => result});
load(null);
