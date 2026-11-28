import {paint} from '../output/paint.mjs';
import {annotate} from '../output/annotate.mjs';
import {timecode} from '../output/timecode.mjs';
import {node} from './dom.mjs';

// 本镜的核查图：每张原有样本标明采样时刻，圈出它覆盖的核查号及在该图上的实际落点。
export function proofs(target,result,part,review) {
  const shots = review?.shots ?? [];
  if (!shots.length) {
    target.replaceChildren(node('p','没有核查号时联络图沿用代表帧；本镜当前没有可核的核查号。'));
    return;
  }
  target.replaceChildren(...shots.map(shot => {
    const figure = node('figure');
    const canvas = node('canvas');
    const frame = result.frames[shot.frame];
    paint(canvas,frame);
    annotate(canvas,frame,shot.marks);
    const caption = node('figcaption');
    caption.append(node('strong',timecode(shot.time)),node('span',` · 核 ${shot.marks.map(mark => mark.label).join('、')}`));
    figure.append(canvas,caption);
    return figure;
  }));
}
