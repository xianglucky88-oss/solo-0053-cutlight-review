import {cuts} from './cuts.mjs';
// 叠化判定：混合帧对两端稳定锚点的变化都达到混合下限，两端锚点之间达到硬切阈值，
// 混合画面连续不少于两张，两侧稳定区间各自够到最短镜段，窗口内不允许硬切级跳变。
export function transitions(source, threshold, minimum) {
  const hard = cuts(source.candidates,source.duration,threshold,minimum);
  const {frames,candidates,matrix,duration} = source;
  const count = frames.length;
  const interval = count > 1 ? frames[1].time-frames[0].time : 0;
  const floor = Math.max(.05,Math.min(.25,threshold*.3));
  const maxMixed = Math.max(3,Math.round(8/Math.max(interval,.01)));
  const stepScore = index => candidates[index-1]?.score ?? 0;
  const longEnough = seconds => seconds+1e-9 >= minimum;
  const regions = [];
  let edge = 0;
  for (const point of hard) { regions.push([edge,point.index]); edge = point.index; }
  regions.push([edge,count]);
  const dissolves = [];
  const mixed = new Set();
  for (const [r0,r1] of regions) {
    let u = r0+1;
    while (u < r1-1) {
      let accepted = null;
      const limit = Math.min(r1,u+maxMixed);
      for (let v = u+2; v <= limit; v++) {
        const a = u-1, b = v;
        if (matrix.at(a,b) < threshold) continue;
        let chain = true;
        for (let k = u; k < v; k++) {
          if (matrix.at(a,k) < floor || matrix.at(k,b) < floor) { chain = false; break; }
        }
        if (!chain) continue;
        if (Math.max(...Array.from({length:v-u},(_,k)=>stepScore(u+k))) >= threshold) continue;
        if (Math.min(...Array.from({length:v-u},(_,k)=>stepScore(u+k))) >= floor) continue;
        if (a > r0 && stepScore(a) >= floor) continue;
        if (b+1 < r1 && stepScore(b+1) >= floor) continue;
        const left = frames[u].time-frames[r0].time;
        const rightEnd = r1 < count ? frames[r1].time : duration;
        if (!longEnough(left) || !longEnough(rightEnd-frames[v].time)) continue;
        accepted = {from:u,to:v,anchorA:a,anchorB:b};
        break;
      }
      if (accepted) {
        dissolves.push(accepted);
        for (let k = accepted.from; k < accepted.to; k++) mixed.add(k);
        u = accepted.to;
      } else u++;
    }
  }
  const anomalies = [];
  const hardIndex = new Set(hard.map(point => point.index));
  for (let k = 1; k < count-1; k++) {
    if (mixed.has(k) || hardIndex.has(k)) continue;
    if (stepScore(k) >= floor && stepScore(k+1) >= floor && matrix.at(k-1,k+1) < floor) anomalies.push(k);
  }
  return {hard,dissolves,anomalies,floor};
}
