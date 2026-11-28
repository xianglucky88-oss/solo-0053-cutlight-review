export function fieldGraph(canvas, result, threshold) {
  const size = {width:720, height:112};
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#282a29';
  context.fillRect(0,0,size.width,size.height);
  const y = score => size.height - 8 - score*(size.height - 16);
  const x = time => time/result.duration*(size.width-2)+1;
  context.strokeStyle = '#d0a66a';
  context.setLineDash([4,5]);
  context.beginPath();
  context.moveTo(0,y(threshold));
  context.lineTo(size.width,y(threshold));
  context.stroke();
  context.setLineDash([]);
  for (const signal of result.signals) {
    const firstTime = result.fields[2 * signal.frame].time;
    const secondTime = result.fields[2 * signal.frame + 1].time;
    context.fillStyle = '#879a8d';
    context.fillRect(x(firstTime)-1,y(signal.first),2,y(0)-y(signal.first));
    context.fillStyle = '#6a8a9a';
    context.fillRect(x(secondTime)-1,y(signal.second),2,y(0)-y(signal.second));
  }
  for (const point of result.points) {
    context.fillStyle = point.certain === false ? '#d06a5a' : '#e3b776';
    context.fillRect(x(point.time)-1,6,2,size.height-14);
  }
}
