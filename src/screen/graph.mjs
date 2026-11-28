export function graph(canvas, result, threshold) {
  const size = {width:720, height:112};
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#282a29';
  context.fillRect(0, 0, size.width, size.height);
  const y = score => size.height - 8 - score * (size.height - 16);
  const x = time => time / result.duration * (size.width - 2) + 1;

  // 受牵连的重判范围。
  context.fillStyle = 'rgba(242,188,123,.10)';
  for (const zone of result.implicated ?? []) {
    context.fillRect(x(zone.from), 0, Math.max(2, x(zone.to) - x(zone.from)), size.height);
  }

  context.strokeStyle = '#d0a66a';
  context.setLineDash([4, 5]);
  context.beginPath();
  context.moveTo(0, y(threshold));
  context.lineTo(size.width, y(threshold));
  context.stroke();
  context.setLineDash([]);

  const statusColor = {
    accepted:'#e3b776',
    spacing:'#7d7465',
    manual:'#9fc7e8',
    threshold:'#5a625c',
    edge:'#6a5a52',
  };
  for (const verdict of result.verdicts ?? []) {
    context.fillStyle = statusColor[verdict.status] ?? '#879a8d';
    const width = verdict.status === 'accepted' ? 4 : 2;
    context.fillRect(x(verdict.time) - width / 2, y(verdict.score), width, y(0) - y(verdict.score));
  }

  // 人工硬切：贯穿顶部的金色标记。
  context.fillStyle = '#f2bc7b';
  for (const point of result.points) {
    if (point.kind !== 'manual') continue;
    context.beginPath();
    context.moveTo(x(point.time), 0);
    context.lineTo(x(point.time) - 5, 11);
    context.lineTo(x(point.time) + 5, 11);
    context.closePath();
    context.fill();
  }
}
