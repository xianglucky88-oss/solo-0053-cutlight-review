import {createWorkbench} from './workbench.mjs';
import {renderBench} from './screen/render.mjs';
import {settings} from './screen/settings.mjs';
import {preview} from './screen/preview.mjs';
import {actions} from './screen/actions.mjs';
import {download} from './output/download.mjs';
import {manifest} from './output/manifest.mjs';
import {sheet} from './output/sheet.mjs';

const ui = Object.fromEntries('local demo interval threshold minimum scrub json sheet status thresholdValue minimumValue timebar strip frame readout name graph'.split(' ').map(id => [id,document.getElementById(id)]));
const chosen = {id:1, key:''};

const bench = createWorkbench(() => settings(ui));
const paint = () => renderBench(ui, bench, chosen);
bench.bind(paint);

function retune() {
  const result = bench.retune();
  if (result) renderBench(ui, bench, chosen, true);
}
function scrub(index) {
  const result = bench.result();
  if (result) preview(ui, result, result.segments[chosen.id-1], index);
}

actions(ui, {
  load: file => bench.openSelection(file),
  resample: () => bench.changeInterval(Number(ui.interval.value)),
  retune,
  scrub,
  result: () => bench.result()
});

ui.json.addEventListener('click', () => {
  const result = bench.result();
  if (result) download(new Blob([JSON.stringify(manifest(result), null, 2)], {type:'application/json'}), 'cutlight-segments.json');
});
ui.sheet.addEventListener('click', () => {
  const result = bench.result();
  if (!result) return;
  sheet(result).toBlob(blob => {
    if (blob) download(blob, 'cutlight-contact.png');
    else ui.status.textContent = '联络图无法编码。';
  });
});

// 内置演示作为首次明确选片加载，后续改档或另选都走同一套后台编排。
bench.openSelection(null);
