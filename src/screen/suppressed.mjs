import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
import {labels} from '../frames/backdrop.mjs';
export function suppressed(target, result) {
  const rejected = result?.transparent ? result.rejected : [];
  target.hidden = rejected.length === 0;
  target.replaceChildren(...rejected.map(point => {
    const seen = result.transparent ? ` · 底色证据 ${point.evidence.map(name => labels[name]).join('、') || '无'}` : '';
    const conflicts = point.blockedBy.map(time => timecode(time)).join('、');
    return node('p',`候选 ${timecode(point.time)} · 得分 ${Math.round(point.score*100)}%${seen} · 与入选切点 ${conflicts} 冲突，同留会使镜段短于最短镜段`);
  }));
}
