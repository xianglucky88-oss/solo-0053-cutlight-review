import {download} from '../output/download.mjs';
import {manifest} from '../output/manifest.mjs';
import {sheet} from '../output/sheet.mjs';
export function actions(ui,controller) {
  ui.local.addEventListener('change', () => {
    const source = ui.local.files[0];
    ui.local.value = '';
    if (source) controller.load(source);
  });
  ui.demo.addEventListener('click', () => controller.demo(false));
  ui.alpha.addEventListener('click', () => controller.demo(true));
  ui.interval.addEventListener('change', controller.resample);
  ui.threshold.addEventListener('input',controller.retune);
  ui.minimum.addEventListener('input',controller.retune);
  ui.scrub.addEventListener('input',() => controller.scrub(Number(ui.scrub.value)));
  ui.backdropBlack.addEventListener('click', () => controller.backdrop('black'));
  ui.backdropWhite.addEventListener('click', () => controller.backdrop('white'));
  ui.json.addEventListener('click', () => download(new Blob([JSON.stringify(manifest(controller.result()),null,2)],{type:'application/json'}),'cutlight-segments.json'));
  ui.sheet.addEventListener('click', () => {
    sheet(controller.result()).toBlob(blob => {
      if (blob) download(blob,'cutlight-contact.png');
      else ui.status.textContent = '联络图无法编码。';
    });
  });
}
