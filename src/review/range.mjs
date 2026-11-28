// 圈定映射：在任一版圈一段连续帧范围，按对齐路径在对侧拆成若干对应范围。
// 对侧新增（solo）画面把对应范围隔开；被删/无法确认的部分保留原位置与各自状态。
function frameRange(frames, from, to) {
  return {from, to, start:frames[from].time, end:frames[to-1].time};
}
// 沿对齐路径推进，产出对侧有序片段：对应范围、对侧插入分隔、本侧缺口标记交替。
function walk(steps, side, from, to, homeFrames, oppositeFrames) {
  const isLeft = side === 'left';
  const homeIndex = isLeft ? 'a' : 'b';
  const oppositeIndex = isLeft ? 'b' : 'a';
  const homeSoloType = isLeft ? 'leftSolo' : 'rightSolo';
  const oppositeSoloType = isLeft ? 'rightSolo' : 'leftSolo';
  const pieces = [];
  const homeSolo = []; // 只在本版出现的画面，本侧照常可看，不构成对侧片段
  let open = null;
  let gap = [];
  let started = false;
  const closeRange = () => {
    if (open && open.to > open.from) pieces.push({kind:'range', ...frameRange(oppositeFrames, open.from, open.to)});
    open = null;
  };
  const closeGap = () => {
    if (gap.length) { closeRange(); pieces.push({kind:'gap', indices:gap.splice(0)}); }
  };
  const inHome = index => index >= from && index < to;
  for (const step of steps) {
    if (step.type === 'pair') {
      if (!inHome(step[homeIndex])) { if (started) break; continue; }
      started = true;
      if (step.state === 'linked') {
        closeGap();
        const index = step[oppositeIndex];
        if (!open) open = {from:index, to:index+1};
        else open.to = index+1;
      } else {
        gap.push(step[homeIndex]); // 弱匹配/画面不符：保留本侧位置并暂停该段联动
      }
    } else if (step.type === homeSoloType) {
      if (!inHome(step[homeIndex])) { if (started) break; continue; }
      started = true;
      homeSolo.push(step[homeIndex]);
      gap.push(step[homeIndex]); // 对侧无对应：在对侧视图的原位置保留“已删/无对应”状态
    } else if (started && step.type === oppositeSoloType) {
      // 对侧在当前位置新增的画面：把两侧对应的范围隔开，各自仍可跳回核看
      closeGap();
      closeRange();
      const last = pieces.at(-1);
      const index = step[oppositeIndex];
      if (last?.kind === 'insert') last.indices.push(index);
      else pieces.push({kind:'insert', indices:[index]});
    }
  }
  closeGap();
  closeRange();
  return {pieces, homeSolo};
}
export function circleRange(alignment, side, from, to, leftFrames, rightFrames) {
  const isLeft = side === 'left';
  const homeFrames = isLeft ? leftFrames : rightFrames;
  const oppositeFrames = isLeft ? rightFrames : leftFrames;
  const {pieces, homeSolo} = walk(alignment.steps, side, from, to, homeFrames, oppositeFrames);
  return {
    side, from, to,
    home: frameRange(homeFrames, from, to),
    homeSolo,
    pieces,
  };
}
