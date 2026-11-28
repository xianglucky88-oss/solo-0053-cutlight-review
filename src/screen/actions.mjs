import {download} from '../output/download.mjs';
import {manifest} from '../output/manifest.mjs';
import {sheet} from '../output/sheet.mjs';
export function actions(ui,controller) {
  ui.local.addEventListener('change', () => {
    const source = ui.local.files[0];
    ui.local.value = '';
    if (source) controller.load(source);
  });
  ui.demo.addEventListener('click', () => controller.load(null));
  ui.mode.addEventListener('change', controller.resample);
  ui.interval.addEventListener('change', controller.resample);
  ui.order.addEventListener('change', controller.reorder);
  ui.threshold.addEventListener('input',controller.retune);
  ui.minimum.addEventListener('input',controller.retune);
  ui.scrub.addEventListener('input',() => controller.scrub(Number(ui.scrub.value)));
  ui.prevField.addEventListener('click',() => controller.stepField(-1));
  ui.nextField.addEventListener('click',() => controller.stepField(1));
  ui.cutHere.addEventListener('click',controller.cutHere);
  ui.mergePrev.addEventListener('click',controller.mergePrev);
  ui.deleteCut.addEventListener('click',controller.deleteCut);
  ui.cutEarlier.addEventListener('click',() => controller.nudgeCut(-1));
  ui.cutLater.addEventListener('click',() => controller.nudgeCut(1));
  ui.recalc.addEventListener('click',controller.recalc);
  ui.json.addEventListener('click', () => {
    const result = controller.result();
    const name = result.mode === 'field' ? 'cutlight-field-segments.json' : 'cutlight-segments.json';
    download(new Blob([JSON.stringify(manifest(result),null,2)],{type:'application/json'}),name);
  });
  ui.sheet.addEventListener('click', () => {
    const result = controller.result();
    sheet(result).toBlob(blob => {
      if (blob) download(blob,result.mode === 'field' ? 'cutlight-field-contact.png' : 'cutlight-contact.png');
      else ui.status.textContent = '联络图无法编码。';
    });
  });
}
