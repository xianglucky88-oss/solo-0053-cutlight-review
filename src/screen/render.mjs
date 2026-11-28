import {graph} from './graph.mjs';
import {timeline} from './timeline.mjs';
import {strip} from './strip.mjs';
import {preview} from './preview.mjs';
import {settings} from './settings.mjs';
import {sameIdentity} from '../frames/identity.mjs';

const intervalLabel = value => `${value} 秒`;
const viewKey = result => result ? `${result.identity.name}\u0000${result.interval}\u0000${result.frames.length}` : '';

// 让剪辑师随时分清：正在核看的是哪条片、哪个间隔；后台又在处理哪条片、准备按哪个间隔交付。
// 后台进度只刷新状态行，不重建胶片条与预览，避免打断对上次完成片的核看。
export function renderBench(ui, bench, chosen, force = false) {
  const {active, view} = bench.state();
  const result = bench.result();

  ui.name.textContent = result
    ? `${result.identity.name} · ${intervalLabel(result.interval)}`
    : '尚未完成任何取样';
  ui.interval.value = String(active?.job?.intervalRef.interval ?? active?.interval ?? ui.interval.value);
  ui.status.textContent = statusLine(active, view);
  ui.json.disabled = ui.sheet.disabled = !result;

  const key = viewKey(result);
  if (!result) {
    if (chosen.key !== key) {
      chosen.key = key;
      ui.graph.getContext('2d').clearRect(0,0,ui.graph.width,ui.graph.height);
      ui.timebar.replaceChildren();
      ui.strip.replaceChildren();
      ui.readout.textContent = '';
      ui.scrub.disabled = true;
    }
    return;
  }
  if (!force && chosen.key === key) return; // 核看片源与档位未变：保留当前逐段核看位置
  chosen.key = key;
  chosen.id = result.segments.some(part => part.id === chosen.id) ? chosen.id : result.segments[0].id;
  graph(ui.graph, result, settings(ui).threshold);
  selectSegment(ui, bench, chosen, chosen.id);
}

function statusLine(active, view) {
  const lines = [];
  if (view) {
    lines.push(`正在核看：${view.identity.name}，采样间隔 ${intervalLabel(view.interval)}，共 ${view.frames.length} 个样本。`);
  } else {
    lines.push('暂无已完成的看片结果。');
  }
  if (!active) return lines.join(' ');
  const same = view && sameIdentity(view.identity, active.identity);
  const target = active.job?.intervalRef.interval ?? active.interval;
  if (active.job) {
    const progress = active.job.progress;
    const count = progress ? `（已采样 ${progress.done} / ${progress.total} 帧）` : '';
    lines.push(`后台处理：${active.identity.name}，准备按 ${intervalLabel(target)} 交付${count}。`);
    if (same && view && target !== view.interval) {
      lines.push(`同一条片改档中：核看仍为 ${intervalLabel(view.interval)} 的结果，新档结果取样完成后再替换。`);
    }
  } else if (active.status === 'failed') {
    lines.push(`本次读取失败：${active.identity.name}（${active.error ?? '视频读取失败'}）。手上的看片结果仍可继续核看。`);
  } else if (active.status === 'done') {
    lines.push(`后台已完成：${active.identity.name}，按 ${intervalLabel(target)} 取样。`);
  }
  return lines.join(' ');
}

export function selectSegment(ui, bench, chosen, id) {
  const result = bench.result();
  if (!result) return;
  const part = result.segments[id-1];
  if (!part) return;
  chosen.id = id;
  timeline(ui.timebar, result, id, next => selectSegment(ui, bench, chosen, next));
  strip(ui.strip, result, id, next => selectSegment(ui, bench, chosen, next));
  preview(ui, result, part, part.representative);
}
