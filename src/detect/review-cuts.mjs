// 人工硬切与自动候选的合并：人工点固定不移，仅在受牵连的冲突连通域内重判。
import {cuts as autoCuts} from './cuts.mjs';

const compare = (a, b) => b.score - a.score || a.time - b.time;

function normalizeManuals(manuals, duration) {
  const times = [];
  for (const item of manuals ?? []) {
    const time = typeof item === 'number' ? item : item?.time;
    if (Number.isFinite(time) && time > 0 && time < duration && !times.some(value => Math.abs(value - time) < 1e-9)) {
      times.push(time);
    }
  }
  return times.sort((a, b) => a - b);
}

// 与 cuts.mjs 相同的贪心：高分优先，已入选点 minimum 之内的候选落选并记录抑制者。
// 入参元素带 pos（在候选数组中的位置），blockers 以 pos 为键。
function greedy(eligibles, minimum, fixed = []) {
  const accepted = fixed.map(point => ({...point}));
  const blockers = new Map();
  for (const candidate of [...eligibles].sort(compare)) {
    const blocker = accepted.find(point => Math.abs(point.time - candidate.time) < minimum);
    if (blocker) blockers.set(candidate.pos, {time:blocker.time, kind:blocker.kind});
    else accepted.push({pos:candidate.pos, index:candidate.index, time:candidate.time, score:candidate.score, kind:'auto'});
  }
  return {accepted, blockers};
}

const nearestManual = (time, manuals) => manuals.reduce((best, manual) => {
  const distance = Math.abs(manual - time);
  if (!best || distance < best.distance || distance === best.distance && manual < best.time) {
    return {time:manual, distance};
  }
  return best;
}, null);

const makeVerdict = (candidate, status, blocker) =>
  ({index:candidate.index, time:candidate.time, score:candidate.score, status, blocker});

export function mergeCuts(candidates, duration, threshold, minimum, rawManuals) {
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1 || !Number.isFinite(minimum) || minimum <= 0 || minimum > 10) {
    throw new Error('切点阈值或最短镜段无效。');
  }
  const manuals = normalizeManuals(rawManuals, duration);
  const verdicts = candidates.map(candidate => {
    if (candidate.score < threshold) return makeVerdict(candidate, 'threshold', null);
    if (candidate.time < minimum || duration - candidate.time < minimum) return makeVerdict(candidate, 'edge', null);
    return null;
  });
  const eligible = candidates
    .map((candidate, pos) => ({...candidate, pos}))
    .filter(candidate => verdicts[candidate.pos] === null);

  // 纯自动结果：直接沿用 cuts.mjs，保证无人工确认时与基线完全一致。
  const baselinePoints = autoCuts(candidates, duration, threshold, minimum);
  const baselineAccepted = new Set(baselinePoints.map(point => point.index));
  const baseline = greedy(eligible, minimum);

  if (manuals.length === 0) {
    for (const candidate of eligible) {
      const blocked = baseline.blockers.get(candidate.pos);
      verdicts[candidate.pos] = makeVerdict(candidate, blocked ? 'spacing' : 'accepted', blocked ?? null);
    }
    const points = baselinePoints.map(point => ({time:point.time, kind:'auto', score:point.score}))
      .sort((a, b) => a.time - b.time);
    return {points, auto:points, verdicts, implicated:[]};
  }

  // 冲突图：距离小于 minimum 的节点相连；人工点与自动候选同图，连通域即受牵连范围。
  const manualNodes = manuals.map(time => ({manual:true, time}));
  const candidateNodes = eligible.map(candidate => ({manual:false, time:candidate.time, candidate}));
  const nodes = [...manualNodes, ...candidateNodes];
  const adjacency = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (Math.abs(nodes[i].time - nodes[j].time) < minimum) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }

  const visited = new Set();
  const reached = new Set();
  const implicated = [];
  for (let start = 0; start < manualNodes.length; start++) {
    if (visited.has(start)) continue;
    const stack = [start];
    const component = [];
    let from = Infinity;
    let to = -Infinity;
    while (stack.length) {
      const pos = stack.pop();
      if (visited.has(pos)) continue;
      visited.add(pos);
      component.push(nodes[pos]);
      from = Math.min(from, nodes[pos].time);
      to = Math.max(to, nodes[pos].time);
      for (const next of adjacency[pos]) if (!visited.has(next)) stack.push(next);
    }
    implicated.push({from, to});
    for (const node of component) {
      if (!node.manual) reached.add(node.candidate.pos);
    }
  }
  implicated.sort((a, b) => a.from - b.from);

  for (const candidate of eligible) {
    if (!reached.has(candidate.pos)) {
      const blocked = baseline.blockers.get(candidate.pos);
      verdicts[candidate.pos] = makeVerdict(candidate,
        baselineAccepted.has(candidate.index) ? 'accepted' : 'spacing', blocked ?? null);
      continue;
    }
    const nearest = nearestManual(candidate.time, manuals);
    if (nearest.distance < minimum) {
      verdicts[candidate.pos] = makeVerdict(candidate, 'manual', {time:nearest.time, kind:'manual'});
    }
  }

  // 连通域内去掉被人工点抑制的候选后，按原贪心规则重判；人工点作为固定点参与间距。
  const rejudge = eligible.filter(candidate => reached.has(candidate.pos)
    && nearestManual(candidate.time, manuals).distance >= minimum);
  const rerun = greedy(rejudge, minimum, manuals.map(time => ({time, kind:'manual'})));
  for (const candidate of rejudge) {
    const blocked = rerun.blockers.get(candidate.pos);
    verdicts[candidate.pos] = makeVerdict(candidate, blocked ? 'spacing' : 'accepted', blocked ?? null);
  }

  const autoPoints = eligible.filter(candidate => verdicts[candidate.pos].status === 'accepted')
    .map(candidate => ({time:candidate.time, kind:'auto', score:candidate.score}))
    .sort((a, b) => a.time - b.time);
  const points = [...manuals.map(time => ({time, kind:'manual', score:null})), ...autoPoints]
    .sort((a, b) => a.time - b.time);
  return {points, auto:autoPoints, verdicts, implicated};
}
