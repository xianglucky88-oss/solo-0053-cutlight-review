// 每段选一组原有样本：数量最少，且能覆盖本段全部核查号。
// 一张样本可同时核多个号，所以是集合覆盖；同样少的几组把采样时刻排成
// 从早到晚的序列，逐项比较，用较早的一组。
function earlier(times, option, current) {
  if (!current) return true;
  if (option.length !== current.length) return option.length < current.length;
  for (let index = 0; index < option.length; index++) {
    if (times[option[index]] !== times[current[index]]) return times[option[index]] < times[current[index]];
  }
  return false;
}

export function cover(frames, items) {
  if (!items.length) return [];
  const times = frames.map(frame => frame.time);
  const supports = new Map();
  items.forEach((item, index) => {
    for (const frame of item.spots.keys()) supports.set(frame, (supports.get(frame) ?? 0) | (1 << index));
  });
  const candidates = [...supports.keys()].sort((a,b) => times[a]-times[b] || a-b);
  const total = 1 << items.length;
  const states = new Array(total).fill(null);
  states[0] = [];
  for (const frame of candidates) {
    const adds = supports.get(frame);
    // 倒序更新，避免同一张样本在同一次迭代里被重复计入。
    for (let mask = total-1; mask >= 0; mask--) {
      const current = states[mask];
      if (!current) continue;
      const next = mask | adds;
      if (next === mask) continue;
      const option = [...current, frame];
      if (earlier(times, option, states[next])) states[next] = option;
    }
  }
  const chosen = states[total-1];
  if (!chosen) return [];
  return chosen.map(frame => ({
    frame, time:times[frame],
    marks:items.filter(item => item.spots.has(frame)).map(item => {
      const spot = item.spots.get(frame);
      const rect = item.mark.rect;
      return {label:item.mark.label, x:spot.x, y:spot.y, width:rect.width, height:rect.height};
    }),
  }));
}
