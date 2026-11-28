import {demo, demoReader} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {sampleReader} from './frames/reader.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {enrich} from './detect/enrich.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {review} from './screen/review.mjs';
import {renderManuals, renderVerdicts} from './screen/manuals.mjs';
import {quantizeTime} from './frames/frame-grid.mjs';

const ids = 'local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph reviewOpen reviewPanel reviewView reviewCanvas reviewIndex reviewTime reviewPrev reviewNext reviewConfirm reviewClose manuals verdicts'.split(' ');
const ui = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));

let reader = null;
let source = null;
let result = null;
let view = null;
let file = null;
let current = null;
let selectionTime = 0;
let manuals = [];
let sampleJob = null;
let enrichJob = null;

const panel = review(ui, {
  onConfirm(time) { confirmManual(time); },
  onClose() {},
});

function render() {
  if (!result) return;
  graph(ui.graph, result, result.threshold);
  renderManuals(ui.manuals, manuals, {open:time => openReview(time), undo:undoManual, clear:clearManuals});
  renderVerdicts(ui.verdicts, result, {open:time => openReview(time)});
  const shown = view ?? result;
  const part = shown.segments.find(segment => selectionTime >= segment.start && selectionTime < segment.end)
    || shown.segments.find(segment => current && segment.id === current.id && current.id <= shown.segments.length)
    || shown.segments[0];
  current = part;
  timeline(ui.timebar, shown, part.id, id => select(id));
  strip(ui.strip, shown, part.id, id => select(id));
  preview(ui, shown, part, part.representative);
  const shortCount = shown.segments.filter(segment => segment.short).length;
  if (shortCount) ui.status.textContent = `已保留 ${shortCount} 处短于最短设置的镜段（人工确认不被移走）。`;
}

function select(id) {
  const shown = view ?? result;
  current = shown.segments[id - 1];
  selectionTime = current.start;
  timeline(ui.timebar, shown, id, next => select(next));
  strip(ui.strip, shown, id, next => select(next));
  preview(ui, shown, current, current.representative);
}

function scrub(index) {
  if (current && view) preview(ui, view, current, index);
}

async function refresh(title) {
  const {threshold, minimum} = settings(ui);
  result = analyze(source, threshold, minimum, manuals);
  view = null;
  render();
  ui.status.textContent = title;
  enrichJob?.abort();
  const job = new AbortController();
  enrichJob = job;
  try {
    view = await enrich(result, reader, (done, total) => {
      if (enrichJob === job) ui.status.textContent = `${title} · 补段内帧 ${done}/${total}`;
    }, job.signal);
    if (enrichJob === job) {
      render();
      ui.status.textContent = title;
    }
  } catch (error) {
    if (error.name !== 'AbortError' && enrichJob === job) ui.status.textContent = error.message;
  }
}

async function load(nextFile) {
  sampleJob?.abort();
  enrichJob?.abort();
  panel.close();
  const previous = reader;
  const job = new AbortController();
  sampleJob = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  try {
    const data = nextFile
      ? await sampleVideo(nextFile, interval, (done, total) => { if (sampleJob === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`; }, job.signal)
      : demo(interval);
    if (sampleJob !== job) return;
    if (previous?.kind === 'video' && previous !== data.reader) previous.close();
    reader = data.reader ?? demoReader();
    source = characterize(data);
    file = nextFile;
    manuals = [];
    selectionTime = 0;
    ui.name.textContent = file?.name || '四色光感 · 内置演示';
    ui.reviewOpen.disabled = false;
    ui.json.disabled = ui.sheet.disabled = false;
    await refresh(`已读取 ${source.frames.length} 帧`);
  } catch (error) {
    if (sampleJob === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}

async function resample() {
  if (!reader) return;
  panel.close();
  sampleJob?.abort();
  const job = new AbortController();
  sampleJob = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '重新采样…';
  try {
    const frames = reader.kind === 'video'
      ? await sampleReader(reader, interval, (done, total) => { if (sampleJob === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`; }, job.signal)
      : demo(interval).frames;
    if (sampleJob !== job) return;
    source = characterize({frames, duration:reader.duration, frameRate:reader.frameRate});
    await refresh(`已读取 ${frames.length} 帧`);
  } catch (error) {
    if (sampleJob === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}

function retune() {
  if (!source) return;
  refresh('已按当前设置重判。');
}

function confirmManual(rawTime) {
  const time = quantizeTime(rawTime, reader.duration, reader.frameRate);
  if (!(time > 0 && time < reader.duration)) {
    ui.status.textContent = '片头与片尾本身不是切点。';
    return;
  }
  if (manuals.some(value => Math.abs(value - time) < 1e-9)) {
    ui.status.textContent = '该帧已确认为人工硬切。';
    return;
  }
  manuals = [...manuals, time].sort((a, b) => a - b);
  selectionTime = time;
  panel.close();
  refresh('已记入人工硬切，仅在受牵连范围重判。');
}

function undoManual(time) {
  manuals = manuals.filter(value => Math.abs(value - time) >= 1e-9);
  refresh(manuals.length ? '已撤销一处人工确认，按剩余确认更新。' : '人工确认已全部撤销，恢复同设置纯自动粗切。');
}

function clearManuals() {
  manuals = [];
  refresh('人工确认已全部撤销，恢复同设置纯自动粗切。');
}

function openReview(time) {
  if (!reader) return;
  const initial = time ?? selectionTime ?? 0;
  panel.open(reader, quantizeTime(initial, reader.duration, reader.frameRate));
}

actions(ui, {
  load,
  resample,
  retune,
  scrub,
  openReview,
  result:() => result,
  ensureFrames:async () => {
    if (view) return view;
    enrichJob?.abort();
    const job = new AbortController();
    enrichJob = job;
    view = await enrich(result, reader, () => {}, job.signal);
    render();
    return view;
  },
});
load(null);
