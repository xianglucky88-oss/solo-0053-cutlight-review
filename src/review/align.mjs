import {signatures, score} from './signature.mjs';
// 返修只涉及删短或插入，播放顺序不变，因此用单调序列对齐（Needleman–Wunsch）。
// 单帧距离分不清的重复镜头，借助前后文的单调路径与粗切镜段身份确认同一次出场。
export const gapCost = 0.45; // 异场景最小变化远低于此值，留空比硬配更划算
export const matchLimit = 0.3; // 超过该距离视为画面已对不上
export const uncertainFloor = 0.12; // 弱匹配：疑似同镜头但改动明显
export const ambiguousBand = 0.03; // 判定“另有近似候选”的容差
function buildMatrix(left, right) {
  const n = left.length;
  const m = right.length;
  const dp = Array.from({length:n+1}, () => new Float64Array(m+1));
  const back = Array.from({length:n+1}, () => new Uint8Array(m+1)); // 1 配对 2 左侧留空 3 右侧留空
  for (let i = 1; i <= n; i++) { dp[i][0] = i*gapCost; back[i][0] = 2; }
  for (let j = 1; j <= m; j++) { dp[0][j] = j*gapCost; back[0][j] = 3; }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diag = dp[i-1][j-1] + score(left[i-1], right[j-1]);
      const up = dp[i-1][j] + gapCost;
      const side = dp[i][j-1] + gapCost;
      if (diag <= up && diag <= side) { dp[i][j] = diag; back[i][j] = 1; }
      else if (up <= side) { dp[i][j] = up; back[i][j] = 2; }
      else { dp[i][j] = side; back[i][j] = 3; }
    }
  }
  return {dp, back};
}
function trace(back, left, right) {
  const steps = [];
  let i = left.length;
  let j = right.length;
  while (i > 0 || j > 0) {
    const mark = back[i][j];
    if (mark === 1) {
      const a = i-1;
      const b = j-1;
      steps.push({type:'pair', a, b, score:score(left[a], right[b])});
      i--; j--;
    } else if (mark === 2) {
      steps.push({type:'leftSolo', a:i-1});
      i--;
    } else {
      steps.push({type:'rightSolo', b:j-1});
      j--;
    }
  }
  return steps.reverse();
}
function segmentOf(segments, index) {
  return segments.find(part => index >= part.from && index < part.to)?.id ?? 0;
}
// 把连续配对切成联动段，留空处天然断开。每段是否“有把握”看是否含唯一锚点。
function runsOf(steps) {
  const runs = [];
  let current = [];
  const flush = () => { if (current.length) { runs.push(current); current = []; } };
  for (const step of steps) {
    if (step.type === 'pair') current.push(step);
    else flush();
  }
  flush();
  return runs;
}
export function align(leftFrames, rightFrames, leftSegments, rightSegments) {
  const left = signatures(leftFrames);
  const right = signatures(rightFrames);
  const {back} = buildMatrix(left, right);
  const steps = trace(back, left, right);
  const runs = runsOf(steps);
  const runIndex = new Map();
  runs.forEach((run, id) => run.forEach(step => runIndex.set(`${step.a}_${step.b}`, id)));
  const pairState = new Map();
  // 逐段先算“是否有近似的异出场候选”，无弱匹配且无对手的锚点才能定锚
  const anchored = runs.map(run => run.some(step => {
    if (step.score >= uncertainFloor) return false;
    const own = segmentOf(rightSegments, step.b);
    for (let q = 0; q < right.length; q++) {
      if (q === step.b || segmentOf(rightSegments, q) === own) continue;
      if (score(left[step.a], right[q]) <= step.score + ambiguousBand) return false;
    }
    return true;
  }));
  for (const step of steps) {
    if (step.type !== 'pair') { step.state = 'solo'; continue; }
    let state = 'linked';
    if (step.score >= matchLimit) state = 'unmatched'; // 位置对上了但画面已不是同一镜头
    else if (step.score >= uncertainFloor) state = 'uncertain'; // 弱匹配，疑似但需人工确认
    else if (!anchored[runIndex.get(`${step.a}_${step.b}`)]) state = 'uncertain'; // 多个出场仍分不清
    step.state = state;
    pairState.set(`${step.a}_${step.b}`, state);
  }
  // 每帧记录对侧位置与状态；只在一版出现的画面标 solo 并暂停联动。
  const leftMap = new Array(leftFrames.length).fill(null);
  const rightMap = new Array(rightFrames.length).fill(null);
  for (const step of steps) {
    if (step.type === 'pair') {
      const state = pairState.get(`${step.a}_${step.b}`);
      leftMap[step.a] = {side:'right', index:step.b, time:rightFrames[step.b].time, score:step.score, state};
      rightMap[step.b] = {side:'left', index:step.a, time:leftFrames[step.a].time, score:step.score, state};
    } else if (step.type === 'leftSolo') {
      leftMap[step.a] = {side:'right', index:null, time:null, score:null, state:'solo'};
    } else {
      rightMap[step.b] = {side:'left', index:null, time:null, score:null, state:'solo'};
    }
  }
  const pairCount = [...pairState.values()].filter(state => state === 'linked').length;
  const uncertainCount = [...pairState.values()].filter(state => state === 'uncertain').length;
  const unmatchedCount = [...pairState.values()].filter(state => state === 'unmatched').length;
  return {steps, runs, leftMap, rightMap, stats:{
    linked:pairCount, uncertain:uncertainCount, unmatched:unmatchedCount,
    leftSolo:leftMap.filter(item => item?.state === 'solo').length,
    rightSolo:rightMap.filter(item => item?.state === 'solo').length,
  }};
}
