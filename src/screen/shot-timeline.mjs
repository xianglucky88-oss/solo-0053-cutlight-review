import {node} from './dom.mjs';
import {status} from '../stereo/constants.mjs';

// 镜段时间线：每镜一个按钮，标注确认/待核与镜内偏移。
export function shotTimeline(target, model, selected, select) {
  target.replaceChildren(...model.shots.map(shot => {
    const result = model.results.find(part => part.shotId === shot.id);
    const button = node('button');
    button.type = 'button';
    button.classList.add(result.status);
    button.setAttribute('aria-pressed', String(selected === shot.id));
    const offset = result.offset === null ? '待核' : result.offset === 0 ? '同步' : (result.offset > 0 ? `早${result.offset}` : `晚${Math.abs(result.offset)}`);
    button.append(node('strong', `镜 ${shot.id}`), node('small', offset));
    button.title = `帧 ${shot.from + 1}–${shot.to} · ${result.status === status.confirmed ? '已确认' : '待核'}`;
    button.addEventListener('click', () => { select(shot.id); target.children[shot.id - 1]?.focus(); });
    return button;
  }));
}
