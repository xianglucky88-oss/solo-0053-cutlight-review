import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';
import {paint} from '../output/paint.mjs';
import {frameTime, frameCount, quantizeTime, frameIndexAt} from '../frames/frame-grid.mjs';

export function review(ui, hooks) {
  let reader = null;
  let index = 0;
  let active = false;
  let seeking = false;
  let frameCallback = 0;

  function paintDemo(time) {
    return reader.read(time).then(frame => { if (active) paint(ui.reviewCanvas, frame); });
  }

  function sync() {
    if (!active || !reader) return;
    const rate = reader.frameRate;
    const total = frameCount(reader.duration, rate);
    index = Math.min(total - 1, Math.max(0, index));
    const time = frameTime(index, rate);
    ui.reviewIndex.textContent = `第 ${index + 1} / ${total} 帧`;
    ui.reviewTime.textContent = `${timecode(time)}${index === 0 ? ' · 片头' : index === total - 1 ? ' · 片尾' : ''}`;
    ui.reviewPrev.disabled = index === 0;
    ui.reviewNext.disabled = index === total - 1;
    ui.reviewConfirm.disabled = index === 0 || index === total - 1;
    if (reader.kind === 'demo') {
      paintDemo(time);
    } else {
      const video = reader.element;
      if (Math.abs(video.currentTime - time) > 0.001) {
        seeking = true;
        video.currentTime = time;
      }
    }
  }

  async function open(nextReader, initialTime) {
    reader = nextReader;
    active = true;
    seeking = false;
    ui.reviewPanel.hidden = false;
    const useVideo = reader.kind === 'video';
    ui.reviewCanvas.hidden = useVideo;
    index = frameIndexAt(quantizeTime(initialTime ?? 0, reader.duration, reader.frameRate), reader.frameRate);
    if (useVideo) {
      ui.reviewView.append(reader.element);
      reader.element.controls = false;
      reader.element.style.width = '100%';
      const onFrame = (_event, metadata) => {
        if (!active) return;
        // seek 落点未稳定前不回写，避免旧 mediaTime 把步进的帧序号拉回去。
        if (!seeking) index = frameIndexAt(metadata.mediaTime, reader.frameRate);
        else if (Math.abs(metadata.mediaTime - frameTime(index, reader.frameRate)) < 0.5 / reader.frameRate) seeking = false;
        sync();
        frameCallback = reader.element.requestVideoFrameCallback(onFrame);
      };
      frameCallback = reader.element.requestVideoFrameCallback(onFrame);
    } else {
      await paintDemo(frameTime(index, reader.frameRate));
    }
    sync();
  }

  function close() {
    active = false;
    if (reader?.kind === 'video' && reader.element.cancelVideoFrameCallback) {
      try { reader.element.cancelVideoFrameCallback(frameCallback); } catch { /* 回调已结束 */ }
    }
    ui.reviewPanel.hidden = true;
    if (reader?.kind === 'video' && reader.element.parentElement === ui.reviewView) {
      ui.reviewView.removeChild(reader.element);
    }
    reader = null;
  }

  ui.reviewPrev.addEventListener('click', () => { index -= 1; sync(); });
  ui.reviewNext.addEventListener('click', () => { index += 1; sync(); });
  ui.reviewClose.addEventListener('click', () => { hooks.onClose?.(); close(); });
  ui.reviewConfirm.addEventListener('click', () => {
    if (!reader) return;
    hooks.onConfirm?.(frameTime(index, reader.frameRate), reader);
  });
  return {
    open,
    close,
    get active() { return active; },
    get time() { return reader ? frameTime(index, reader.frameRate) : null; },
  };
}

// 人工确认清单与候选裁决清单的小工具。
export function verdictLabel(verdict) {
  switch (verdict.status) {
    case 'accepted': return '入选自动切点';
    case 'manual': return `人工点 ${timecode(verdict.blocker.time)} 抑制`;
    case 'spacing': return `与 ${timecode(verdict.blocker.time)} 间距不足`;
    case 'threshold': return '低于阈值';
    case 'edge': return '不满足片头片尾间距';
    default: return verdict.status;
  }
}

export function manualRow(time, onOpen, onUndo) {
  const row = node('div');
  row.className = 'manual-row';
  const label = node('span', `硬切 ${timecode(time)}`);
  const open = node('button', '核看');
  open.type = 'button';
  open.addEventListener('click', () => onOpen(time));
  const undo = node('button', '撤销');
  undo.type = 'button';
  undo.addEventListener('click', () => onUndo(time));
  row.append(label, open, undo);
  return row;
}
