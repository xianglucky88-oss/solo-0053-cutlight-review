import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';

// 本镜核查号清单：所框原帧的采样时刻、选框大小、其他帧能核到它的张数。
export function list(target,result,part,marks,review,onRemove) {
  const entries = new Map((review?.marks ?? []).map(mark => [mark.id,mark]));
  target.replaceChildren(...marks.map(mark => {
    const entry = entries.get(mark.id);
    const row = node('li');
    const button = node('button','移除');
    button.type = 'button';
    button.setAttribute('aria-label',`移除核查号 ${mark.label}`);
    button.addEventListener('click',() => onRemove(mark));
    const status = entry && entry.verified > 0 ? `${entry.verified} 张同段样本可核到`
      : '其他帧无唯一对应，仅原帧作证';
    row.append(node('strong',mark.label),
      node('span',`原帧 ${timecode(result.frames[mark.frame].time)} · ${mark.rect.width}×${mark.rect.height}`),
      node('span',status),button);
    return row;
  }));
}
