import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph'.split(' ').map(id => [id,document.getElementById(id)]));
let source;
let result;
let file;
let current;
let pending;
function findItem(key) {
  return result.items.find(item => item.id === key);
}
function scrub(index) { if (current) preview(ui,result,current,index); }
function select(key) {
  current = findItem(key);
  timeline(ui.timebar,result,key,select);
  strip(ui.strip,result,key,select);
  const startFrame = current.kind === 'dissolve' ? current.from : current.representative;
  scrub(startFrame);
}
function keyAt(time) {
  const hit = result.items.find(item => time >= item.start && time < item.end) ?? result.items[0];
  return hit.id;
}
function retune() {
  const {threshold,minimum} = settings(ui);
  if (!source) return;
  const time = result?.frames[Number(ui.scrub.value)]?.time ?? 0;
  result = analyze(source,threshold,minimum);
  graph(ui.graph,result,threshold);
  select(keyAt(time));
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
    ui.name.textContent = file?.name || '叠化闪白 · 内置演示';
    ui.status.textContent = `已读取 ${source.frames.length} 帧`;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result});
load(null);
