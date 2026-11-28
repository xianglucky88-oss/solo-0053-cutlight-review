import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {flashSupported, decodeAndReview} from './flash/decode.mjs';
import {flashPanel, renderViewer} from './screen/flash-panel.mjs';
import {flashManifest} from './output/flash-manifest.mjs';
import {download} from './output/download.mjs';

const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph flashStatus flashReport flashViewer triple flashPrev flashNext flashReadout flashList denseList unverifiedList'.split(' ').map(id => [id, document.getElementById(id)]));
let source;
let result;
let file;
let current;
let pending;
let flashJob = 0;
let flashAbort = null;
let flashState = {mode: 'idle', report: null, selectedId: null, viewIndex: null};

function scrub(index) { if (current) preview(ui, result, current, index); }
function select(id) {
  current = result.segments[id - 1];
  timeline(ui.timebar, result, id, select);
  strip(ui.strip, result, id, select);
  scrub(current.representative);
}
function retune() {
  const {threshold, minimum} = settings(ui);
  if (!source) return;
  const time = result?.frames[Number(ui.scrub.value)]?.time ?? 0;
  result = analyze(source, threshold, minimum);
  graph(ui.graph, result, threshold);
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
}

function syncFlashPanel() {
  flashPanel(ui, {
    ...flashState,
    onSelect: selectFlash
  });
  if (flashState.mode === 'ready' && flashState.report && flashState.selectedId !== null) {
    const flash = flashState.report.flashes.find(item => item.id === flashState.selectedId);
    if (flash) renderViewer(ui, flashState.report, flash, flashState.viewIndex ?? flash.brightIndex);
  }
}

function selectFlash(id) {
  const flash = flashState.report.flashes.find(item => item.id === id);
  if (!flash) return;
  flashState.selectedId = id;
  flashState.viewIndex = flash.brightIndex;
  syncFlashPanel();
}

function stepFlash(delta) {
  const flash = flashState.report.flashes.find(item => item.id === flashState.selectedId);
  if (!flash) return;
  flashState.viewIndex = Math.max(flash.preIndex, Math.min(flash.postIndex, flashState.viewIndex + delta));
  syncFlashPanel();
}

async function runFlashReview(nextFile) {
  const job = ++flashJob;
  flashAbort?.abort();
  const controller = new AbortController();
  flashAbort = controller;
  flashState = {mode: 'working', report: null, selectedId: null, viewIndex: null,
    message: '正在逐帧解码复核短闪…'};
  syncFlashPanel();
  try {
    const report = await decodeAndReview(nextFile, (done, total) => {
      if (flashJob !== job) return;
      flashState.message = `短闪复核解码中 ${done} / ${total} 帧`;
      ui.flashStatus.textContent = flashState.message;
    }, controller.signal);
    if (flashJob !== job) return;
    flashState = {mode: 'ready', report, selectedId: null, viewIndex: null};
    syncFlashPanel();
  } catch (error) {
    if (flashJob !== job) return;
    if (error.name === 'AbortError') return;
    flashState = {mode: 'error', report: null, selectedId: null, viewIndex: null,
      message: `${error.message}（短闪复核标为未核验，粗切结果不受影响）`};
    syncFlashPanel();
  }
}

async function load(nextFile, options = {}) {
  const keepFlash = options.keepFlash === true;
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  try {
    const data = nextFile ? await sampleVideo(nextFile, interval, (done, total) => {
      if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
    }, job.signal) : demo(interval);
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
    return;
  }
  // 短闪复核独立于粗切采样；换粗采样档位保留原复核结果，不重跑也不改变结论。
  if (keepFlash && flashState.mode !== 'idle') {
    syncFlashPanel();
    return;
  }
  if (nextFile && /\.webm$/i.test(nextFile.name) && flashSupported()) {
    runFlashReview(nextFile);
  } else {
    flashJob++;
    flashState = nextFile
      ? {mode: 'idle', report: null, selectedId: null, viewIndex: null,
        message: flashSupported()
          ? '短闪复核仅支持本地单视频轨、逐行、画幅不变的 VP8 WebM，本文件未核验。'
          : '当前浏览器不支持 WebCodecs，短闪复核未核验。'}
      : {mode: 'idle', report: null, selectedId: null, viewIndex: null,
        message: '内置演示不含逐帧短闪复核，请打开 VP8 WebM 原片。'};
    syncFlashPanel();
  }
}

ui.flashPrev.addEventListener('click', () => stepFlash(-1));
ui.flashNext.addEventListener('click', () => stepFlash(1));
ui.flashReport.addEventListener('click', () => {
  if (!flashState.report) return;
  const payload = flashManifest(flashState.report, file?.name ?? '');
  download(new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'}), 'cutlight-flash-review.json');
});

actions(ui, {load, resample: () => load(file ?? null, {keepFlash: true}), retune, scrub, result: () => result});
load(null);
