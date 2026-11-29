import {manifest, manifestAll} from './manifest.mjs';

// 有剪辑单时导出两路合并清单；无剪辑单时退回单轨清单。
export function exportManifest(controller) {
  const shown = controller.result();
  const full = controller.full();
  return full?.scene && full?.demo ? manifestAll(full) : manifest(shown);
}
