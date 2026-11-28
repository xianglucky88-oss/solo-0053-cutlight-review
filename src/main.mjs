import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {reading, extend, finish, analyzeReading, readThrough} from './detect/reading.mjs';
import {handoff} from './detect/handoff.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {timecode} from './output/timecode.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status handoff thresholdValue minimumValue timebar strip frame readout name graph'.split(' ').map(id => [id,document.getElementById(id)]));
let state;
let result;
let handed;
let file;
let current;
let selectedIndex;
let pending;

function describe() {
  if (state.done) {
    ui.handoff.textContent = `整片已读完 · 共 ${handed.count} 段 · 可核看与下载全片`;
  } else if (handed.count) {
    ui.handoff.textContent = `已开放交接 0–${timecode(handed.boundary)} · ${handed.count} 段 · 后半片仍在读取`;
  } else {
    ui.handoff.textContent = '尚未开放交接 · 尚未读到的画面可能改判开头';
  }
}

function choose() {
  const index = selectedIndex !== undefined && selectedIndex < result.frames.length ? selectedIndex : 0;
  const time = result.frames[index]?.time ?? 0;
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[result.segments.length-1];
  return {part,index:Math.min(index,result.frames.length-1)};
}

function refresh() {
  if (!state || !state.frames.length) return;
  const {threshold,minimum} = settings(ui);
  result = analyzeReading(state,threshold,minimum);
  handed = handoff(state,threshold,minimum);
  const through = readThrough(state);
  graph(ui.graph,result,threshold,through,state.done);
  ui.status.textContent = state.done
    ? `已读取 ${result.frames.length} 帧 · 整片已读完`
    : `已读取 ${result.frames.length} / ${state.total} 帧 · 尚未读取 ${Math.max(state.total-result.frames.length,0)} 帧`;
  describe();
  ui.json.disabled = ui.sheet.disabled = !handed.count;
  const {part,index} = choose();
  current = part;
  selectedIndex = index;
  timeline(ui.timebar,result,handed,through,part.id,select);
  strip(ui.strip,result,handed,part.id,select);
  scrub(index);
}

function select(id) {
  current = result.segments[id-1];
  selectedIndex = current.representative;
  timeline(ui.timebar,result,handed,readThrough(state),id,select);
  strip(ui.strip,result,handed,id,select);
  scrub(selectedIndex);
}

function scrub(index) {
  if (!current || !result.frames[index]) return;
  selectedIndex = index;
  preview(ui,result,current,index);
}

function retune() {
  if (state) refresh();
}

function absorb(frame) {
  extend(state,[frame]);
  refresh();
}

const pause = () => new Promise(resolve => setTimeout(resolve, 16));

async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  ui.handoff.textContent = '';
  state = undefined; result = undefined; handed = undefined; current = undefined; selectedIndex = undefined;
  ui.json.disabled = ui.sheet.disabled = true;
  try {
    if (nextFile) {
      await sampleVideo(nextFile,interval,{
        start:duration => { if (pending === job) { state = reading(duration,interval); ui.name.textContent = nextFile.name; } },
        frame:frame => { if (pending === job && state) absorb(frame); }
      },job.signal);
      if (pending !== job) return;
    } else {
      const data = demo(interval);
      state = reading(data.duration,interval);
      for (const frame of data.frames) {
        if (pending !== job) return;
        absorb(frame);
        await pause();
      }
      if (pending !== job) return;
    }
    finish(state);
    file = nextFile ?? null;
    ui.name.textContent = file?.name || '四色光感 · 内置演示';
    refresh();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}

actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result,handoff:() => handed});
load(null);
