import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {sampleFrames} from './frames/grab.mjs';
import {fps} from './frames/limits.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {parseEdl} from './review/edl.mjs';
import {positions, needed} from './review/timeline.mjs';
import {characterizeReview, analyzeReview} from './review/review.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
const ui = Object.fromEntries('local demo edl single interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph'.split(' ').map(id => [id,document.getElementById(id)]));
let mode = 'single';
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
  const index = Number(ui.scrub.value);
  const time = mode === 'review' ? index/fps : result?.frames[index]?.time ?? 0;
  result = mode === 'review' ? analyzeReview(source,threshold,minimum) : analyze(source,threshold,minimum);
  graph(ui.graph,result,threshold);
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
}
async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  mode = 'single';
  ui.interval.disabled = false;
  ui.single.hidden = true;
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
    ui.name.textContent = file?.name || '四色光感 · 内置演示';
    ui.status.textContent = `已读取 ${source.frames.length} 帧`;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
async function loadEdl(edlFile) {
  if (!file) {
    ui.status.textContent = '请先打开固定 24 帧每秒的本地原片，再打开试剪单。';
    return;
  }
  let entries;
  try {
    entries = parseEdl(await edlFile.text());
  } catch (error) {
    ui.status.textContent = error.message;
    return;
  }
  pending?.abort();
  const job = new AbortController();
  pending = job;
  ui.status.textContent = '正在按试剪单取帧…';
  try {
    const cuts = positions(entries);
    const data = await sampleFrames(file,needed(cuts),fps,(done,total) => {
      if (pending === job) ui.status.textContent = `已取源帧 ${done} / ${total}`;
    },job.signal);
    if (pending !== job) return;
    source = characterizeReview(data,cuts);
    mode = 'review';
    result = undefined;
    ui.interval.disabled = true;
    ui.single.hidden = false;
    ui.name.textContent = `${file.name} · 试剪核片`;
    ui.status.textContent = `试剪 ${cuts.length} 帧 · 原片 ${data.totalFrames} 帧`;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
actions(ui,{load,loadEdl,closeReview:() => load(file ?? null),resample:() => load(file ?? null),retune,scrub,result:() => result});
load(null);
