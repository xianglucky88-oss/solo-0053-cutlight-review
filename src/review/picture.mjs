import {features} from '../detect/features.mjs';
import {distance} from '../detect/distance.mjs';

// 对每个粗切点核查两张采样画面之间实际呈现的全部原帧。
// 帧齐全且恰有一次相邻变化达到切点阈值时，取跳变后第一帧的实际显示时刻作画面接点；其余列为待核。
export function verifyPictures(points, sampled, originals) {
  const signatures = originals.map(features);
  const scores = originals.slice(1).map((frame, index) => ({
    index:index + 1,
    time:frame.time,
    ...distance(signatures[index], signatures[index + 1])
  }));
  return points.map((point, order) => {
    const span = locateSpan(point, sampled, originals);
    if (!span) return {...point, order, status:'pending', reason:'采样画面之间缺少原帧。', changes:[]};
    const changes = scores.filter(change => change.index > span.from && change.index <= span.to);
    if (!span.complete) return {...point, order, status:'pending', reason:'两张采样画面之间原帧不齐全。', changes};
    const hits = changes.filter(change => change.score >= point.threshold);
    if (hits.length !== 1) {
      return {...point, order, status:'pending', reason:hits.length ? `出现 ${hits.length} 次达阈变化。` : '没有变化达到当前切点阈值。', changes};
    }
    const hit = hits[0];
    return {...point, order, status:'confirmed', reason:'帧齐全且恰有一次达阈变化。', changes, contact:{time:originals[hit.index].time, index:hit.index, score:hit.score}};
  });
}

// 找到两张采样画面对应的原帧区间（含两端），并确认中间没有时间缺口。
function locateSpan(point, sampled, originals) {
  const tolerance = framePeriod(originals) / 2;
  const from = nearestFrame(originals, sampled[point.index - 1].time, tolerance);
  const to = nearestFrame(originals, sampled[point.index].time, tolerance);
  if (from < 0 || to < 0 || to <= from) return null;
  const period = framePeriod(originals);
  let complete = true;
  for (let index = from + 1; index <= to; index++) {
    if (Math.abs((originals[index].time - originals[index - 1].time) - period) > period / 2) { complete = false; break; }
  }
  return {from, to, complete};
}

function nearestFrame(originals, time, tolerance) {
  let best = -1;
  let gap = Infinity;
  originals.forEach((frame, index) => {
    const current = Math.abs(frame.time - time);
    if (current < gap) { gap = current; best = index; }
  });
  return gap <= tolerance ? best : -1;
}

function framePeriod(originals) {
  if (originals.length < 2) return Infinity;
  let period = Infinity;
  for (let index = 1; index < originals.length; index++) period = Math.min(period, originals[index].time - originals[index - 1].time);
  return period;
}
