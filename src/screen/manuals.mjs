import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
import {verdictLabel, manualRow} from './review.mjs';

// 人工硬切清单：撤销一处后由主流程按剩余确认重算，全部撤销回到纯自动粗切。
export function renderManuals(target, manuals, hooks) {
  target.replaceChildren();
  if (manuals.length === 0) {
    target.append(node('p', '暂无人工确认；打开逐帧核看可把新镜头首帧记为硬切。'));
    return;
  }
  for (const time of manuals) target.append(manualRow(time, () => hooks.open(time), () => hooks.undo(time)));
  const clear = node('button', '全部撤销');
  clear.type = 'button';
  clear.addEventListener('click', hooks.clear);
  target.append(clear);
}

// 候选裁决：每个自动候选为何入选或被谁抑制，全部可回查。
export function renderVerdicts(target, result, hooks) {
  target.replaceChildren();
  const rows = [...result.verdicts].sort((a, b) => a.time - b.time);
  for (const verdict of rows) {
    const row = node('div');
    row.className = `verdict verdict-${verdict.status}`;
    const label = node('span', `${timecode(verdict.time)} · ${Math.round(verdict.score * 100)}% · ${verdictLabel(verdict)}`);
    const open = node('button', '核看');
    open.type = 'button';
    open.addEventListener('click', () => hooks.open(verdict.time));
    row.append(label, open);
    target.append(row);
  }
}
