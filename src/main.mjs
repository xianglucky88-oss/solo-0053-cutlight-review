import {demo} from './frames/demo.mjs';
import {sweep} from './frames/sweep.mjs';
import {sampleVideo} from './frames/video.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {unfoldView} from './screen/unfold-view.mjs';
import {download} from './output/download.mjs';
const ids = 'local demo sweep interval threshold minimum artworkWidth scrub json sheet unfoldPng status thresholdValue minimumValue timebar strip frame readout name graph unfold';
const ui = Object.fromEntries(ids.split(' ').map(id => [id,document.getElementById(id)]));
let source;
let result;
let file;
let mode = 'demo';
let current;
let pending;
let currentUnfold;
function scrub(index) { if (current) preview(ui,result,current,index); }
function select(id) {
  current = result.segments[id-1];
  timeline(ui.timebar,result,id,select);
  strip(ui.strip,result,id,select);
  scrub(current.representative);
  currentUnfold = unfoldView(ui.unfold,result,current,index => {
    select(current.id);
    scrub(index);
  });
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
function applyArtworkWidth(data) {
  const fullWidth = Number(ui.artworkWidth.value);
  if (Number.isFinite(fullWidth) && fullWidth > 0) {
    data.frames.forEach(frame => { frame.artworkWidth = fullWidth; });
  }
  return data;
}
async function load(nextFile, kind = mode) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  mode = kind;
  ui.status.textContent = '正在读取画面…';
  try {
    const data = nextFile ? await sampleVideo(nextFile,interval,(done,total) => {
      if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
    },job.signal) : kind === 'sweep' ? sweep(interval) : demo(interval);
    if (pending !== job) return;
    source = characterize(applyArtworkWidth(data));
    file = nextFile;
    result = undefined;
    ui.name.textContent = file?.name || (kind === 'sweep' ? '固定画稿横向扫拍 · 内置演示' : '四色光感 · 内置演示');
    ui.status.textContent = `已读取 ${source.frames.length} 帧，配准 ${source.registrations.filter(link => link.joined).length} 处相邻画面`;
    ui.json.disabled = ui.sheet.disabled = ui.unfoldPng.disabled = false;
    retune();
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}
actions(ui,{
  load,
  resample:() => load(file ?? null,mode),
  retune,
  scrub,
  result:() => result,
});
ui.unfoldPng.addEventListener('click',() => {
  if (!currentUnfold?.canvas) {
    ui.status.textContent = '该镜段未生成展开图。';
    return;
  }
  currentUnfold.canvas.toBlob(blob => {
    if (blob) download(blob,`cutlight-unfold-segment-${current.id}.png`);
    else ui.status.textContent = '展开图无法编码。';
  });
});
ui.artworkWidth.addEventListener('change',() => { if (source) load(file ?? null,mode); });
load(null,'demo');
