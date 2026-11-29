import {interview, interviewSheet} from './frames/interview.mjs';
import {demo} from './frames/demo.mjs';
import {sampleVideo} from './frames/video.mjs';
import {normalizeSheet} from './frames/editsheet.mjs';
import {characterize, analyze} from './detect/analyze.mjs';
import {characterizeTracks, analyzeTracks} from './detect/tracks.mjs';
import {actions} from './screen/actions.mjs';
import {settings} from './screen/settings.mjs';
import {timeline} from './screen/timeline.mjs';
import {strip} from './screen/strip.mjs';
import {preview} from './screen/preview.mjs';
import {graph} from './screen/graph.mjs';
import {timecode} from './output/timecode.mjs';

const ui = Object.fromEntries(('local sheetFile demo palette interval track threshold minimum scrub json sheet status ' +
  'thresholdValue minimumValue timebar strip frame readout name graph report hint').split(' ').map(id => [id, document.getElementById(id)]));

// mode: 'sheet' 按剪辑单分现场/演示两路；'plain' 无剪辑单时整片当现场粗切。
let mode = 'sheet';
let file;
let base;
// 内置合成访谈自带剪辑单；外部片源需另选剪辑单，切换片源时丢弃上一次的剪辑单。
let sheetSource = null;
let builtinSheet = false;
let source;
let result;
let pending;
const current = {scene:null, demo:null};

function trackName() { return mode === 'sheet' && ui.track.value === 'demo' ? 'demo' : 'scene'; }

function show() {
  if (!result) return null;
  const name = trackName();
  return {...result, view:result[name], trackName:name};
}

function scrub(index) {
  const shown = show();
  if (!shown || !current[shown.trackName]) return;
  preview(ui, shown, current[shown.trackName], index, shown.trackName);
}

function select(id) {
  const shown = show();
  if (!shown) return;
  const part = shown.view.segments[id - 1] ?? shown.view.segments[0];
  current[shown.trackName] = part;
  timeline(ui.timebar, shown, part.id, select);
  strip(ui.strip, shown, part.id, select);
  scrub(part.representative);
}

function describe(conflict) {
  return conflict.kind === 'cut'
    ? `切点 ${timecode(conflict.time)}`
    : conflict.kind === 'start' ? `段首 ${timecode(conflict.time)}` : `段尾 ${timecode(conflict.time)}`;
}

function report() {
  const shown = show();
  if (!shown) { ui.report.textContent = ''; return; }
  const rows = [];
  for (const point of shown.view.rejected ?? []) {
    rows.push(`候选 ${timecode(point.time)}（${Math.round(point.score * 100)}%）已达阈值，因与本路${describe(point.conflict)}间距不足未入选`);
  }
  for (const point of shown.view.pending ?? []) rows.push(`待核 ${timecode(point.time)}：${point.reason}`);
  ui.report.textContent = rows.length ? rows.join('；') : '没有因间距落选的候选或待核时刻。';
}

function retune() {
  const {threshold, minimum} = settings(ui);
  if (!source) return;
  try {
    const anchor = result?.frames[Number(ui.scrub.value)]?.time ?? 0;
    if (mode === 'sheet') {
      result = analyzeTracks(source, threshold, minimum);
    } else {
      const parts = analyze(source, threshold, minimum);
      result = {
        ...source, threshold, minimum,
        scene:{candidates:source.candidates, points:parts.points, rejected:[], pending:[],
          segments:parts.segments.map(segment => ({...segment, blank:false})), intervals:null},
        demo:null
      };
    }
    const shown = show();
    graph(ui.graph, shown, threshold, shown.trackName);
    const part = shown.view.segments.find(segment => anchor >= segment.start && anchor < segment.end) || shown.view.segments[0];
    select(part.id);
    report();
  } catch (error) {
    ui.status.textContent = error.message;
  }
}

async function prepareSheet() {
  const sheet = normalizeSheet(sheetSource, base.sourceWidth, base.sourceHeight);
  source = characterizeTracks({...base, sheet});
  mode = 'sheet';
  ui.track.disabled = false;
  ui.status.textContent = `已读取 ${source.frames.length} 帧；小窗出现 ${source.demoRuns.length} 段，现场有 ${source.scenePending.length} 处待核`;
  ui.json.disabled = ui.sheet.disabled = false;
  retune();
}

function preparePlain() {
  source = characterize({...base, sheet:undefined});
  mode = 'plain';
  ui.track.value = 'scene';
  ui.track.disabled = true;
  ui.status.textContent = `已读取 ${source.frames.length} 帧；未配剪辑单，整片按现场粗切`;
  ui.json.disabled = ui.sheet.disabled = false;
  retune();
}

async function load(kind) {
  pending?.abort();
  const job = new AbortController();
  pending = job;
  const interval = Number(ui.interval.value);
  ui.status.textContent = '正在读取画面…';
  try {
    let data;
    if (kind instanceof File) {
      data = await sampleVideo(kind, interval, (done, total) => {
        if (pending === job) ui.status.textContent = `已采样 ${done} / ${total} 帧`;
      }, job.signal);
    } else if (kind === 'palette') {
      data = demo(interval);
    } else {
      data = interview(interval);
    }
    if (pending !== job) return;
    file = kind instanceof File ? kind : null;
    base = data;
    ui.name.textContent = kind instanceof File ? kind.name : kind === 'palette' ? '四色光感 · 内置演示' : '合成访谈 · 内置演示';
    if (kind === 'interview') {
      sheetSource = interviewSheet;
      builtinSheet = true;
      await prepareSheet();
    } else if (kind === 'palette') {
      sheetSource = null;
      builtinSheet = false;
      preparePlain();
    } else if (sheetSource && !builtinSheet) {
      await prepareSheet();
    } else if (sheetSource && builtinSheet) {
      // 换到外部片源时，内置剪辑单不再适用。
      sheetSource = null;
      builtinSheet = false;
      preparePlain();
    } else {
      preparePlain();
    }
  } catch (error) {
    if (pending === job && error.name !== 'AbortError') ui.status.textContent = error.message;
  }
}

async function loadSheet(handle) {
  try {
    const text = await handle.text();
    const probe = normalizeSheet(text, base?.sourceWidth, base?.sourceHeight);
    sheetSource = text;
    builtinSheet = false;
    if (base) await prepareSheet();
    else ui.status.textContent = `剪辑单已读取：${probe.entries.length} 条记录，等待打开片源。`;
  } catch (error) {
    ui.status.textContent = `剪辑单无效：${error.message}`;
  }
}

function seek(time) {
  if (!result || !Number.isFinite(time)) return;
  const shown = show();
  const part = shown.view.segments.find(segment => time >= segment.start && time < segment.end) || shown.view.segments.at(-1);
  current[shown.trackName] = part;
  timeline(ui.timebar, shown, part.id, select);
  strip(ui.strip, shown, part.id, select);
  // 回到该原片时刻在段内最近的实有样本。
  let index = part.from;
  let best = Infinity;
  for (let i = part.from; i < part.to; i++) {
    const gap = Math.abs(result.frames[i].time - time);
    if (gap < best) { best = gap; index = i; }
  }
  preview(ui, shown, part, index, shown.trackName);
}

function switchTrack() {
  if (!result) return;
  const shown = show();
  graph(ui.graph, shown, result.threshold, shown.trackName);
  const part = current[shown.trackName] ?? shown.view.segments[0];
  select(part.id);
  report();
}

actions(ui, {
  load,
  sheet:loadSheet,
  resample:() => load(file ?? (ui.name.textContent.includes('四色') ? 'palette' : 'interview')),
  retune,
  scrub,
  seek,
  track:switchTrack,
  result:() => show(),
  full:() => result
});
load('interview');
