import {download} from '../output/download.mjs';
import {exportManifest} from '../output/actions-json.mjs';
import {sheet as contactSheet} from '../output/sheet.mjs';

export function actions(ui,controller) {
  ui.local.addEventListener('change', () => {
    const source = ui.local.files[0];
    ui.local.value = '';
    if (source) controller.load(source);
  });
  ui.sheetFile.addEventListener('change', () => {
    const source = ui.sheetFile.files[0];
    ui.sheetFile.value = '';
    if (source) controller.sheet(source);
  });
  ui.demo.addEventListener('click', () => controller.load('interview'));
  ui.palette.addEventListener('click', () => controller.load('palette'));
  ui.interval.addEventListener('change', controller.resample);
  ui.track.addEventListener('change', () => controller.track(ui.track.value));
  ui.threshold.addEventListener('input',controller.retune);
  ui.minimum.addEventListener('input',controller.retune);
  ui.scrub.addEventListener('input',() => controller.scrub(Number(ui.scrub.value)));
  ui.goTime.addEventListener('click', () => controller.seek(Number(ui.seekTime.value)));
  ui.json.addEventListener('click', () => download(new Blob([JSON.stringify(exportManifest(controller),null,2)],{type:'application/json'}),'cutlight-segments.json'));
  ui.sheet.addEventListener('click', () => {
    contactSheet(controller.result()).toBlob(blob => {
      if (blob) download(blob,'cutlight-contact.png');
      else ui.status.textContent = '联络图无法编码。';
    });
  });
}
