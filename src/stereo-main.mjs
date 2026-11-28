import {stereoDemo} from './stereo/demo.mjs';
import {readStereoVideo} from './stereo/capture.mjs';
import {analyzeStereo} from './stereo/pipeline.mjs';
import {stereoReport} from './stereo/report.mjs';
import {shotTimeline} from './screen/shot-timeline.mjs';
import {review} from './screen/review.mjs';
import {download} from './output/download.mjs';
import {status} from './stereo/constants.mjs';

const ids = 'local demo threshold minimum thresholdValue minimumValue status json shotTimeline shotTitle shotStatus scrub leftCanvas rightCanvas rightMissing leftMeta rightMeta frameStatus pairTable'.split(' ');
const ui = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));

let raw;
let model;
let currentShot = 1;
let currentFrame = 0;
let pending;

function retune() {
  if (!raw) return;
  const threshold = Number(ui.threshold.value);
  const minimum = Number(ui.minimum.value);
  ui.thresholdValue.textContent = `${Math.round(threshold * 100)}%`;
  ui.minimumValue.textContent = `${minimum.toFixed(2)} 秒`;
  model = analyzeStereo(raw.frames, {threshold, minimum});
  if (!model.shots.some(shot => shot.id === currentShot)) currentShot = 1;
  const shot = model.shots.find(part => part.id === currentShot) ?? model.shots[0];
  currentFrame = Math.max(shot.from, Math.min(shot.to - 1, currentFrame));
  render();
}

function selectShot(id) {
  currentShot = id;
  const shot = model.shots.find(part => part.id === id);
  currentFrame = shot.from;
  render();
}

function scrubTo(value) {
  currentFrame = Number(value);
  render();
}

function render() {
  if (!model) return;
  shotTimeline(ui.shotTimeline, model, currentShot, selectShot);
  review(ui, model, currentShot, currentFrame);
  const confirmed = model.results.filter(result => result.status === status.confirmed).length;
  ui.status.textContent = `共 ${model.shots.length} 镜 · 已确认 ${confirmed} · 待核 ${model.shots.length - confirmed} · ${model.frames.length} 帧 @ ${model.fps} fps`;
}

async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  ui.status.textContent = nextFile ? '正在逐帧读取立体画面…' : '正在生成内置演示…';
  try {
    raw = nextFile
      ? await readStereoVideo(nextFile, (done, total) => {
          if (pending === job) ui.status.textContent = `已读取 ${done} / ${total} 帧`;
        }, job.signal)
      : stereoDemo();
    if (pending !== job) return;
    currentShot = 1;
    currentFrame = 0;
    ui.json.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}

ui.local.addEventListener('change', () => {
  const selected = ui.local.files[0];
  ui.local.value = '';
  if (selected) load(selected);
});
ui.demo.addEventListener('click', () => load(null));
ui.threshold.addEventListener('input', retune);
ui.minimum.addEventListener('input', retune);
ui.scrub.addEventListener('input', () => scrubTo(ui.scrub.value));
ui.json.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(stereoReport(model), null, 2)], {type: 'application/json'});
  download(blob, 'stereo-calibration.json');
});

load(null);
