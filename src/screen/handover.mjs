import {buildHandover} from '../handover/export.mjs';
import {readHandover} from '../handover/import.mjs';
import {download} from '../output/download.mjs';

// 交接导出/导入的界面接线。控制器负责真正的会话切换，本模块只收集与呈现结果。
export function handover(ui, controller) {
  ui.exportPack.addEventListener('click', async () => {
    if (!controller.result()) return;
    ui.exportPack.disabled = true;
    try {
      ui.report.replaceChildren();
      ui.status.textContent = '正在生成交接附件…';
      const pack = await buildHandover(controller.snapshot());
      for (const file of pack.files) {
        download(new Blob([file.bytes], {type:'application/octet-stream'}), file.name);
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      ui.status.textContent = `已导出 ${pack.files.length} 份附件（批次 ${pack.exportId.slice(0, 8)}…），任取 3 份即可恢复。`;
    } catch (error) {
      ui.status.textContent = error.message;
    } finally {
      ui.exportPack.disabled = false;
    }
  });

  ui.importPack.addEventListener('change', async () => {
    const files = Array.from(ui.importPack.files || []);
    ui.importPack.value = '';
    if (!files.length) return;
    ui.status.textContent = '正在核验交接附件…';
    const outcome = await readHandover(files);
    showReport(ui, outcome);
    if (!outcome.ok) {
      ui.status.textContent = '附件无法恢复审片，当前打开的素材和设置继续可用。';
      return;
    }
    try {
      controller.restore(outcome.snapshot);
      ui.status.textContent = `已从 ${outcome.exportId.slice(0, 8)}… 批次恢复审片：${outcome.snapshot.frames.length} 张画面，全部设置与看片位置已还原。`;
    } catch (error) {
      ui.status.textContent = `恢复失败：${error.message} 当前打开的素材和设置继续可用。`;
    }
  });
}

function showReport(ui, outcome) {
  ui.report.replaceChildren(...outcome.notices.map((message, index) => {
    const item = document.createElement('li');
    item.textContent = message;
    item.dataset.tone = outcome.ok ? 'info' : (index === outcome.notices.length - 1 ? 'error' : 'warn');
    return item;
  }));
}
