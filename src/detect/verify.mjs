// 段内核查：手工框选的原帧以所框的位置作证；对在取样像素上只作整像素平移的图案，
// 同镜段其他帧须在有效画幅里恰有一处与选框的 RGB 像素完全一致，才可作该项证据。
// 没有对应、或有多处一样的帧都不计。
import {within, sightings} from './region.mjs';
import {cover} from './cover.mjs';

export function verdict(frames, segment, mark) {
  const source = frames[mark.frame];
  if (!source) return {valid:false, reason:'找不到所框原帧。', spots:new Map()};
  if (!within(source.box, mark.rect)) return {valid:false, reason:'选框不在有效画幅内。', spots:new Map()};
  if (mark.frame < segment.from || mark.frame >= segment.to) return {valid:false, reason:'选框不在本镜段内。', spots:new Map()};
  const spots = new Map([[mark.frame, {x:mark.rect.x, y:mark.rect.y, own:true}]]);
  for (let index = segment.from; index < segment.to; index++) {
    if (index === mark.frame) continue;
    const found = sightings(source, mark.rect, frames[index]);
    if (found.length === 1) spots.set(index, found[0]);
  }
  return {valid:true, spots};
}

export function verify(frames, segment, marks) {
  const items = marks.map(mark => ({mark, ...verdict(frames, segment, mark)})).filter(item => item.valid);
  return {items, shots:cover(frames, items)};
}
