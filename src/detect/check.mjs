import {owning} from './marks.mjs';
import {verify} from './verify.mjs';

export {capacity, insert, remove, owning, trim} from './marks.mjs';

// 每段选一组原有样本做本段核查；没有可核的核查号时沿用代表帧。
export function check(frames, segment, marks) {
  const {items, shots} = verify(frames, segment, owning(marks,segment));
  return {
    marks:items.map(item => ({id:item.mark.id, label:item.mark.label, frame:item.mark.frame, rect:item.mark.rect,
      verified:item.spots.size - 1})),
    shots,
    representative:shots.length ? null : segment.representative,
  };
}
