import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {reviewPanel} from './screen/review-panel.mjs';
import {decodeFrames} from './media/vp8.mjs';
import {parseWav} from './media/wav.mjs';
import {review} from './review/review.mjs';
import {paint} from './output/paint.mjs';
import {timecode} from './output/timecode.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph reviewVideo reviewAudio reviewRun reviewPlayer reviewStatus reviewResult'.split(' ').map(id => [id,document.getElementById(id)]));
let source;
let result;
let file;
let current;
let pending;
let reviewJob;
let reviewVideoFile;
let reviewAudioFile;
let reviewOriginals;
let reviewAudio;
let reviewResult;
let audioUrl;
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
  rerunReview();
}
async function load(nextFile) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  resetReview();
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
function resetReview() {
  reviewJob?.abort();
  reviewJob = undefined;
  reviewVideoFile = undefined;
  reviewAudioFile = undefined;
  reviewOriginals = undefined;
  reviewAudio = undefined;
  reviewResult = undefined;
  ui.reviewVideo.value = '';
  ui.reviewAudio.value = '';
  ui.reviewRun.disabled = true;
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = undefined;
  ui.reviewPlayer.removeAttribute('src');
  ui.reviewPlayer.load();
  ui.reviewStatus.textContent = '';
  reviewPanel(ui.reviewResult, undefined);
}
function armReview() {
  ui.reviewRun.disabled = !(reviewVideoFile && reviewAudio && source);
}
async function runReview() {
  reviewJob?.abort();
  const job = new AbortController();
  reviewJob = job;
  reviewResult = undefined;
  reviewPanel(ui.reviewResult, undefined);
  try {
    ui.reviewStatus.textContent = '正在解码成片原帧…';
    const videoBytes = new Uint8Array(await reviewVideoFile.arrayBuffer());
    if (reviewJob !== job) return;
    const decoded = await decodeFrames(videoBytes,(done,total) => {
      if (reviewJob === job) ui.reviewStatus.textContent = `已解码原帧 ${done} / ${total}`;
    },job.signal);
    if (reviewJob !== job) return;
    reviewOriginals = decoded.frames;
    if (reviewAudio.duration + 0.05 < result.duration) {
      throw new Error(`伴音须从节目零点覆盖全片：伴音 ${reviewAudio.duration.toFixed(2)} 秒，成片 ${result.duration.toFixed(2)} 秒。`);
    }
    reviewResult = buildReview();
    if (reviewJob !== job) return;
    ui.reviewStatus.textContent = `复核完成：${reviewResult.pairs.length} 对配对，${reviewResult.pending.length} 个待核粗切点。`;
    reviewPanel(ui.reviewResult, reviewResult, jumpTo);
  } catch (error) {
    if (reviewJob === job && error.name !== 'AbortError') ui.reviewStatus.textContent = error.message;
  }
}
function buildReview() {
  const {threshold} = settings(ui);
  return review({
    points:result.points,
    threshold,
    sampled:result.frames,
    originals:reviewOriginals,
    audio:reviewAudio,
    duration:result.duration
  });
}
function rerunReview() {
  if (!reviewVideoFile || !reviewAudio || !source) return;
  if (!reviewOriginals) { runReview(); return; }
  reviewResult = buildReview();
  ui.reviewStatus.textContent = `已按新粗切复核：${reviewResult.pairs.length} 对配对，${reviewResult.pending.length} 个待核粗切点。`;
  reviewPanel(ui.reviewResult, reviewResult, jumpTo);
}
function jumpTo(target) {
  if (target.picture !== undefined) showOriginal(target.picture);
  if (target.sound !== undefined) {
    ui.reviewPlayer.currentTime = target.sound;
    ui.reviewPlayer.play().catch(() => {});
  }
}
function showOriginal(time) {
  const frame = reviewOriginals.reduce((best,frame) => Math.abs(frame.time - time) < Math.abs(best.time - time) ? frame : best, reviewOriginals[0]);
  paint(ui.frame, frame);
  ui.readout.textContent = `终审接点 · 实际显示时刻 ${timecode(frame.time)}`;
}
ui.reviewVideo.addEventListener('change', event => {
  const chosen = event.target.files[0];
  ui.reviewVideo.value = '';
  if (!chosen) return;
  reviewVideoFile = chosen;
  reviewOriginals = undefined;
  reviewResult = undefined;
  reviewPanel(ui.reviewResult, undefined);
  ui.reviewStatus.textContent = `已选成片：${chosen.name}`;
  armReview();
});
ui.reviewAudio.addEventListener('change', async event => {
  const chosen = event.target.files[0];
  ui.reviewAudio.value = '';
  if (!chosen) return;
  try {
    reviewAudio = parseWav(new Uint8Array(await chosen.arrayBuffer()));
    reviewAudioFile = chosen;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(chosen);
    ui.reviewPlayer.src = audioUrl;
    reviewResult = undefined;
    reviewPanel(ui.reviewResult, undefined);
    ui.reviewStatus.textContent = `已选伴音：${chosen.name}`;
    armReview();
  } catch (error) {
    reviewAudioFile = undefined;
    reviewAudio = undefined;
    ui.reviewStatus.textContent = error.message;
    armReview();
  }
});
ui.reviewRun.addEventListener('click', runReview);
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result});
load(null);
