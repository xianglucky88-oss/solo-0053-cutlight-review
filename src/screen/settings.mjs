export function settings(ui) {
  const threshold = Number(ui.threshold.value);
  const minimum = Number(ui.minimum.value);
  ui.thresholdValue.textContent = `${Math.round(threshold*100)}%`;
  ui.minimumValue.textContent = `${minimum.toFixed(1)} 秒`;
  return {threshold,minimum};
}
