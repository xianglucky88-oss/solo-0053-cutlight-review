import {renderUnfold,supplierAt} from '../output/unfold-image.mjs';
import {timecode} from '../output/timecode.mjs';
export function unfoldView(target, result, part, onLocate) {
  target.replaceChildren();
  if (!part.unfold) {
    const note = document.createElement('p');
    note.className = 'unfold-caption';
    note.textContent = `镜段 ${part.id} 内相邻画面缺少可靠共同细节，保留粗切与普通代表帧，不跨段拼图。`;
    target.append(note);
    return null;
  }
  const {canvas,plan} = renderUnfold(result.frames,part.from,part.to,result.registrations);
  canvas.className = 'unfold-canvas';
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',`镜段 ${part.id} 画稿展开图，透明格为未拍到的位置`);
  const caption = document.createElement('p');
  caption.className = 'unfold-caption';
  const blank = plan.artworkWidth-plan.covered.reduce((n,v)=>n+v,0);
  caption.textContent = `按画稿实际位置展开 · 宽 ${plan.artworkWidth} 像素 · 已拍 ${plan.artworkWidth-blank} · 留空 ${blank} · 点击画面位置回查供图样本`;
  canvas.addEventListener('click',event => {
    const rect = canvas.getBoundingClientRect();
    const column = Math.floor((event.clientX-rect.left)/rect.width*plan.artworkWidth);
    const hit = supplierAt(plan,column);
    if (!hit || hit.blank) {
      caption.textContent = `第 ${column} 列未拍到样本，留空。`;
      return;
    }
    const frame = result.frames[hit.index];
    caption.textContent = `第 ${column} 列由 ${timecode(frame.time)} 的采样帧供图（镜段内第 ${hit.index-part.from+1} 张）。`;
    onLocate(hit.index);
  });
  target.append(caption,canvas);
  return {canvas,plan};
}
