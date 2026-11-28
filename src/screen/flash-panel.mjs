import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
import {paintEvidence, paintMaskedFrame} from '../output/evidence.mjs';

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

// 短闪复核面板：结果列表、密集分组、未核验范围与三联帧核看。
export function flashPanel(ui, state) {
  const {mode, report, message} = state;
  ui.flashList.replaceChildren();
  ui.denseList.replaceChildren();
  ui.unverifiedList.replaceChildren();
  ui.flashViewer.hidden = mode !== 'ready' || !report;
  ui.flashReport.disabled = mode !== 'ready' || !report;

  if (mode === 'idle') {
    ui.flashStatus.textContent = message ?? '尚未加载可复核视频。';
    return;
  }
  if (mode === 'working') {
    ui.flashStatus.textContent = message ?? '正在逐帧解码复核…';
    return;
  }
  if (mode === 'error') {
    ui.flashStatus.textContent = message ?? '短闪复核未核验。';
    return;
  }

  ui.flashStatus.textContent = `已逐帧核验 ${report.decodedCount} / ${report.blockCount} 个数据块` +
    (report.nominalDeltaMs ? `，名义帧间隔 ${report.nominalDeltaMs} ms` : '') +
    `；核实短闪 ${report.flashes.length} 次，未核验范围 ${report.unverified.length} 段。`;

  for (const flash of report.flashes) {
    const item = node('li');
    const button = node('button');
    button.type = 'button';
    button.className = 'flashItem';
    button.setAttribute('aria-pressed', String(state.selectedId === flash.id));
    const badge = flash.dense ? node('span', `密集短闪 · 组 ${flash.groupId}`) : node('span', '已核实');
    badge.className = flash.dense ? 'badge dense' : 'badge';
    const lines = [
      node('strong', `#${flash.id} 亮帧 ${timecode(flash.brightTime)}`),
      node('small', `亮起前 ${timecode(flash.preTime)} · 回落 ${timecode(flash.postTime)}（${flash.spanMs} ms）`),
      node('small', `证据占画幅 ${percent(flash.areaRatio)} · 亮度增益 +${flash.gainBefore.toFixed(2)} / +${flash.gainAfter.toFixed(2)}（门槛 0.25）`),
      node('small', flash.dense ? `密集窗口计入：#${flash.windowMemberIds.join('、#')}` : '回落前不足一秒内不足三次')
    ];
    button.append(badge, ...lines);
    button.addEventListener('click', () => state.onSelect(flash.id));
    item.append(button);
    ui.flashList.append(item);
  }
  if (!report.flashes.length) ui.flashList.append(node('li', '未发现符合口径的单帧局部短闪。'));

  for (const group of report.groups) {
    const row = node('div');
    row.className = 'denseRow';
    row.append(node('strong', `密集组 ${group.id}：回落 ${timecode(group.fromFallbackTime)}–${timecode(group.toFallbackTime)}`));
    const links = node('div');
    for (const memberId of group.memberIds) {
      const member = report.flashes.find(flash => flash.id === memberId);
      const link = node('button', `#${memberId} ${timecode(member.brightTime)}`);
      link.type = 'button';
      link.addEventListener('click', () => state.onSelect(memberId));
      links.append(link);
    }
    row.append(links);
    ui.denseList.append(row);
  }
  if (!report.groups.length) ui.denseList.append(node('p', '无密集短闪。'));

  for (const span of report.unverified) {
    ui.unverifiedList.append(node('li',
      `${timecode(span.fromTime)}–${timecode(span.toTime)}：${span.reason}，缺口两侧不拼接为短闪。`));
  }
  if (!report.unverified.length) ui.unverifiedList.append(node('li', '时间戳连续、无解码丢帧，全部相邻帧均参与核验。'));
}

function frameCard(title, frame, mask) {
  const card = node('div');
  card.className = 'frameCard';
  const canvas = node('canvas');
  if (mask) paintEvidence(canvas, frame, mask);
  else paintMaskedFrame(canvas, frame);
  card.append(node('span', title), canvas);
  return card;
}

// 三联帧：亮前原帧 / 当前核看帧（在亮帧时叠加证据范围）/ 回落原帧。
export function renderViewer(ui, report, flash, viewIndex) {
  const frame = report.frames[viewIndex];
  const isBright = viewIndex === flash.brightIndex;
  const centerTitle = isBright
    ? `亮帧 ${timecode(flash.brightTime)}（证据范围）`
    : `核看帧 ${timecode(frame.time)}（亮前/回落原帧，无证据叠加）`;
  ui.triple.replaceChildren(
    frameCard(`亮起前一帧 ${timecode(flash.preTime)}`, report.frames[flash.preIndex]),
    frameCard(centerTitle, frame, isBright ? flash.mask : null),
    frameCard(`回落帧 ${timecode(flash.postTime)}`, report.frames[flash.postIndex])
  );
  ui.flashPrev.disabled = viewIndex <= flash.preIndex;
  ui.flashNext.disabled = viewIndex >= flash.postIndex;
  ui.flashReadout.textContent = isBright
    ? `停在亮帧 ${timecode(frame.time)} · 橙色为计入面积的证据范围，补边不计入`
    : `对照帧 ${timecode(frame.time)} · 第 ${viewIndex - flash.preIndex + 1} / 3 帧`;
}
