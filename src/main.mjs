import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {suppressed} from './screen/suppressed.mjs';
const ids = 'local demo alpha interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph backdropBlack backdropWhite suppressed suppressedSection'.split(' ');
const ui = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
let source;
let result;
let file;
let variant;
let current;
let backdrop = 'black';
let pending;
function scrub(index) { if (current) preview(ui,result,current,index,backdrop); }
function select(id) {
  current = result.segments[id-1];
  timeline(ui.timebar,result,id,select);
  strip(ui.strip,result,id,select,backdrop);
  scrub(current.representative);
}
function paintBackdrop() {
  const enabled = Boolean(result?.transparent);
  ui.backdropBlack.disabled = ui.backdropWhite.disabled = !enabled;
  ui.backdropBlack.setAttribute('aria-pressed',String(enabled && backdrop === 'black'));
  ui.backdropWhite.setAttribute('aria-pressed',String(enabled && backdrop === 'white'));
}
function retune() {
  const {threshold,minimum} = settings(ui);
  if (!source) return;
  const time = result?.frames[Number(ui.scrub.value)]?.time ?? 0;
  result = analyze(source,threshold,minimum);
  graph(ui.graph,result,threshold);
  ui.suppressedSection.hidden = !(result.transparent && result.rejected.length);
  suppressed(ui.suppressed,result);
  paintBackdrop();
  const part = result.segments.find(segment => time >= segment.start && time < segment.end) || result.segments[0];
  select(part.id);
}
function backdropSwitch(next) {
  if (!result?.transparent || !current || next === backdrop) return;
  const index = Number(ui.scrub.value);
  backdrop = next;
  paintBackdrop();
  select(current.id);
  scrub(index);
}
async function load(nextFile, options) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  try {
    const data = nextFile ? await sampleVideo(nextFile,interval,(done,total) => {
      if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
    },job.signal) : demo(interval,options ?? variant);
    if (pending !== job) return;
    source = characterize(data);
    file = nextFile;
    if (!nextFile) variant = options ?? variant;
    result = undefined;
    backdrop = 'black';
    ui.name.textContent = file?.name || (source.transparent ? '透明动效 · 内置演示' : '四色光感 · 内置演示');
    ui.status.textContent = `已读取 ${source.frames.length} 帧${source.transparent ? ' · 双底色判定' : ''}`;
    ui.json.disabled = ui.sheet.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
actions(ui,{load,resample:() => load(file ?? null),retune,scrub,backdrop:backdropSwitch,result:() => result,demo:transparent => load(null,{transparent})});
load(null);
