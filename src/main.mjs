import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {check, capacity, insert, remove, owning, trim} from './detect/check.mjs';
import {box} from './detect/region.mjs';
import {picker} from './screen/picker.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {proofs} from './screen/proofs.mjs';
import {list} from './screen/marklist.mjs';
import {graph} from './screen/graph.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame overlay readout name graph proofs markForm markLabel markAdd markStatus markList fallback'.split(' ').map(id => [id,document.getElementById(id)]));
let source;
let result;
let file;
let current;
let pending;
let marks = [];
let frame;        // 拖拽中的选区，或拖完待命名的选区
const pick = picker(ui.frame);

function frameIndex() { return Number(ui.scrub.value); }

function score() {
  for (const part of result.segments) part.review = check(result.frames,part,marks);
}

function draw() {
  if (!current) return;
  const own = owning(marks,current);
  preview(ui,result,current,frameIndex(),{marks:own,pending:frame?.rect});
  proofs(ui.proofs,result,current,current.review);
  list(ui.markList,result,current,own,current.review,mark => {
    marks = remove(marks,mark);
    score();
    draw();
  });
  ui.markAdd.disabled = !frame?.rect || own.length >= capacity || frame?.index !== frameIndex();
  ui.fallback.textContent = current.review?.shots.length ? ''
    : own.length ? '本镜的核查号都没有唯一对应，联络图沿用代表帧。' : '本镜没有核查号，联络图沿用代表帧。';
}

function scrub(index) {
  if (!current) return;
  if (frame && frame.index !== index) frame = undefined;
  preview(ui,result,current,index,{marks:owning(marks,current),pending:frame?.rect});
  ui.markAdd.disabled = !frame?.rect || owning(marks,current).length >= capacity;
}

function select(id) {
  current = result.segments[id-1];
  frame = undefined;
  timeline(ui.timebar,result,id,select);
  strip(ui.strip,result,id,select);
  scrub(current.representative);
  draw();
}

function retune() {
  const {threshold,minimum} = settings(ui);
  if (!source) return;
  const time = result?.frames[frameIndex()]?.time ?? 0;
  result = analyze(source,threshold,minimum);
  marks = trim(marks,result.segments).marks;
  score();
  graph(ui.graph,result,threshold);
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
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
    frame = undefined;
    marks = [];
    ui.name.textContent = file?.name || '四色光感 · 内置演示';
    ui.status.textContent = `已读取 ${source.frames.length} 帧`;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}

function commit() {
  const part = current;
  const label = ui.markLabel.value.trim();
  try {
    if (!part) throw new Error('先选一个镜段。');
    if (!frame?.rect) throw new Error('先在有效画幅里拖拽框选图案。');
    if (frame.index !== frameIndex()) throw new Error('选框所在画面已切换，请重新框选。');
    const area = box(result.frames[frame.index],frame.rect);
    if (!area) throw new Error('选框须在有效画幅内，且至少一个像素。');
    marks = insert(marks,part,{label,frame:frame.index,rect:area});
    ui.markLabel.value = '';
    frame = undefined;
    ui.markStatus.textContent = `已加入 ${label}`;
    score();
    draw();
  } catch (error) {
    ui.markStatus.textContent = error.message;
    draw();
  }
}

ui.frame.addEventListener('pointerdown', event => {
  if (!current) return;
  const index = frameIndex();
  pick.start(event,result.frames[index],() => {
    frame = {index, rect:null};
    draw();
  });
});
ui.frame.addEventListener('pointermove', event => {
  if (!frame) return;
  pick.move(event,rect => { frame = {...frame, rect}; draw(); });
});
ui.frame.addEventListener('pointerup', event => {
  if (!frame) return;
  const index = frame.index;
  pick.done(event,rect => {
    const area = box(result.frames[index],rect);
    frame = {index, rect:area};
    ui.markStatus.textContent = area ? '给这个选框一个核查号。' : '选框须在有效画幅内，且至少一个像素。';
    draw();
  });
});
ui.frame.addEventListener('pointercancel', () => { frame = undefined; draw(); });

actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result,commit});
load(null);
