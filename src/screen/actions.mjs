export function actions(ui, controller) {
  ui.local.addEventListener('change', () => {
    const source = ui.local.files[0];
    ui.local.value = '';
    if (source) controller.load(source);
  });
  ui.demo.addEventListener('click', () => controller.load(null));
  ui.interval.addEventListener('change', controller.resample);
  ui.threshold.addEventListener('input', controller.retune);
  ui.minimum.addEventListener('input', controller.retune);
  ui.scrub.addEventListener('input', () => controller.scrub(Number(ui.scrub.value)));
}
