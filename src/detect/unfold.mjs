export function unfold(frames, from, to, registrations, artworkFullWidth = null) {
  const {width,height} = frames[from].box;
  const links = new Map(registrations.map(link => [link.index,link]));
  const anchor = frames[from].originOffset ?? 0;
  const origins = [anchor];
  for (let index = from+1; index < to; index++) {
    const link = links.get(index);
    if (!link || !link.joined) throw new Error('镜段内存在未配准的采样帧，无法展开。');
    origins.push(origins[origins.length-1]+link.delta);
  }
  const reachedWidth = Math.max(...origins)+width;
  const artworkWidth = artworkFullWidth === null ? reachedWidth
    : Math.max(reachedWidth,Math.round(artworkFullWidth));
  const center = (width-1)/2;
  const suppliers = new Int32Array(artworkWidth).fill(-1);
  const covered = new Uint8Array(artworkWidth);
  for (let column = 0; column < artworkWidth; column++) {
    let chosen = -1;
    let chosenDistance = Infinity;
    for (let order = 0; order < origins.length; order++) {
      const index = from+order;
      const local = column-origins[order];
      if (local < 0 || local >= width) continue;
      const distance = Math.abs(local-center);
      if (distance < chosenDistance) {
        chosenDistance = distance;
        chosen = index;
      }
    }
    if (chosen >= 0) {
      suppliers[column] = chosen;
      covered[column] = 1;
    }
  }
  return {from,to,width,height,artworkWidth,reachedWidth,suppliers,covered,
    origins:origins.map((value,order) => ({index:from+order,origin:value}))};
}
