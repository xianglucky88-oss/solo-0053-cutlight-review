import {cuts} from './cuts.mjs';

/** 与 cuts 相同的名次：高分优先，同分取较早。 */
export function rank(a, b) {
  return a.score === b.score ? a.time - b.time : b.score - a.score;
}

export function eligible(candidates, threshold, duration, minimum) {
  return candidates.filter(point => point.score >= threshold && point.time >= minimum && duration - point.time >= minimum);
}

/** 仍未读取、但一旦得分够高就可能被采纳的最早候选时间；没有则返回 null。 */
export function futureTime(state, minimum) {
  if (state.done) return null;
  for (let index = state.frames.length; index < state.total; index++) {
    const time = index * state.interval;
    if (time >= minimum && state.duration - time >= minimum) return time;
  }
  return null;
}

/**
 * 逐个判断已读候选的最终去留是否会变。
 * 按 cuts 的名次顺序推进，每个点只会被名次更前的点约束：
 * - 已采纳的点要永久成立，需要未读画面够不着它（相隔至少最短镜段），
 *   且所有名次更前、可能争位的点都已被永久排除；
 * - 被排除的点要永久排除，需要有一个名次更前且永久成立的切点挡住它。
 * 未读画面可能改写某个点的名次，因此它挡住的点也随之由“永久排除”退回“未定”，
 * 这样后续切点间接改判前面多个切点的情况会被完整覆盖。
 */
function permanence(order, accepted, future, minimum) {
  const permanent = new Map();
  const settled = new Map();
  for (let index = 0; index < order.length; index++) {
    const point = order[index];
    const nearer = [];
    for (let earlier = 0; earlier < index; earlier++) {
      if (Math.abs(order[earlier].time - point.time) < minimum) nearer.push(order[earlier]);
    }
    if (accepted.has(point)) {
      const untouched = future === null || point.time + minimum <= future;
      permanent.set(point, untouched && nearer.every(other => settled.get(other)));
    } else {
      settled.set(point, nearer.some(other => permanent.get(other)));
    }
  }
  return {permanent, settled};
}

/**
 * 已读画面能锁定的连续开头。
 * count 是可交接的镜段数（含片头段），boundary 是最后一个交接镜段的终点。
 * 未封口的末段永远不会进入交接；读完后整片都算确定。
 */
export function handoff(state, threshold, minimum) {
  const accepted = cuts(state.candidates, state.duration, threshold, minimum);
  const timeline = [...accepted].sort((a, b) => a.time - b.time);
  if (state.done) return {accepted:timeline, count:timeline.length + 1, boundary:state.duration, future:null, complete:true};
  const order = eligible(state.candidates, threshold, state.duration, minimum).sort(rank);
  const future = futureTime(state, minimum);
  const {permanent, settled} = permanence(order, new Set(accepted), future, minimum);
  let count = 0;
  let boundary = 0;
  for (let index = 0; index < timeline.length; index++) {
    const point = timeline[index];
    if (!permanent.get(point)) break;
    const limit = point.time;
    // 开头之内不能再有“随时可能冒出来”的已读候选，否则该段仍可能被改判。
    const sealed = order.every(other => other.time > limit || permanent.get(other) || settled.get(other));
    if (!sealed) break;
    count = index + 1;
    boundary = limit;
  }
  return {accepted:timeline, count, boundary, future, complete:false};
}

/** confirmed / pending / open：已确定封口、还会改判、尚未封口的末段。 */
export function statuses(result, handoff) {
  return result.segments.map((part, index) => index < handoff.count ? 'confirmed' : part.open ? 'open' : 'pending');
}
