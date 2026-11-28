// 为每个镜段准备真实代表帧：有粗样本直接引用，无样本段从原片按段中点取图。
export async function enrich(result, reader, progress, signal = {aborted:false}) {
  const extra = new Map();
  let done = 0;
  for (const segment of result.segments) {
    if (signal.aborted) throw new DOMException('已取消', 'AbortError');
    if (!segment.sampled && !extra.has(segment.representativeTime)) {
      extra.set(segment.representativeTime, await reader.read(segment.representativeTime));
    }
    done += 1;
    progress?.(done, result.segments.length);
  }
  const frames = result.frames.map(frame => ({...frame, sampled:true}));
  for (const frame of extra.values()) frames.push({...frame, sampled:false});
  frames.sort((a, b) => a.time - b.time);
  const indexOf = time => frames.findIndex(frame => Math.abs(frame.time - time) < 1e-9);
  const segments = result.segments.map(segment => {
    const representative = indexOf(segment.representativeTime);
    if (!segment.sampled) return {...segment, representative, from:representative, to:representative + 1};
    // 有样本段：按新数组重新定位 [start, end) 内的粗样本区间。
    let from = frames.findIndex(frame => frame.time >= segment.start - 1e-9);
    let to = frames.findIndex(frame => frame.time >= segment.end - 1e-9);
    if (from < 0) from = frames.length;
    if (to < 0) to = frames.length;
    return {...segment, representative, from, to};
  });
  return {...result, frames, segments};
}
