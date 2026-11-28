import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {reviewApp} from './review/review.mjs';
const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph tabCut tabReview cutView reviewView reviewInterval reviewDemo reviewLeft reviewRight reviewStatus reviewLeftPanel reviewRightPanel'.split(' ').map(id => [id,document.getElementById(id)]));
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
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,result:() => result});
load(null);

// 终审对比：送审版与返修版并排，任一版可当主视图并按各自时码联动拉片
const review = reviewApp({left:ui.reviewLeftPanel,right:ui.reviewRightPanel},ui);
function switchMode(mode) {
  const isReview = mode === 'review';
  ui.tabCut.setAttribute('aria-pressed', String(!isReview));
  ui.tabReview.setAttribute('aria-pressed', String(isReview));
  ui.cutView.hidden = isReview;
  ui.reviewView.hidden = !isReview;
}
ui.tabCut.addEventListener('click',() => switchMode('cut'));
ui.tabReview.addEventListener('click',() => switchMode('review'));
ui.reviewDemo.addEventListener('click',() => review.loadDemo(Number(ui.reviewInterval.value)));
ui.reviewLeft.addEventListener('change',() => {
  const chosen = ui.reviewLeft.files[0];
  ui.reviewLeft.value = '';
  if (chosen) review.loadVideo('left',chosen,Number(ui.reviewInterval.value));
});
ui.reviewRight.addEventListener('change',() => {
  const chosen = ui.reviewRight.files[0];
  ui.reviewRight.value = '';
  if (chosen) review.loadVideo('right',chosen,Number(ui.reviewInterval.value));
});
if (!review.state.left) review.loadDemo(Number(ui.reviewInterval.value));
