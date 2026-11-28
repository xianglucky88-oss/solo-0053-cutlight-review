export function fieldCandidates(source, threshold) {
  const candidates = [];
  let secondFired = false;
  for (const signal of source.signals) {
    const firstFires = signal.first >= threshold;
    const secondFires = signal.second >= threshold;
    const frame = signal.frame;
    if (firstFires && secondFires) {
      candidates.push({index:2 * frame, time:source.fields[2 * frame].time, score:Math.min(signal.first,signal.second), certain:true});
    } else if (secondFires) {
      candidates.push({index:2 * frame + 1, time:source.fields[2 * frame + 1].time, score:signal.second, certain:true});
    } else if (firstFires && !secondFired) {
      candidates.push({index:2 * frame, time:source.fields[2 * frame].time, score:signal.first, certain:false});
    }
    secondFired = secondFires;
  }
  return candidates;
}
