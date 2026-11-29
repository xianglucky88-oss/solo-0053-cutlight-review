export function graph(canvas,result,threshold,trackName) {
  const name = trackName === 'demo' ? 'demo' : 'scene';
  const track = result[name];
  const size = {width:720,height:112};
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#282a29';
  context.fillRect(0,0,size.width,size.height);
  const y = score => size.height - 8 - Math.max(0, Math.min(1, score))*(size.height - 16);
  const x = time => time/result.duration*(size.width-2)+1;

  // 演示在这些时刻没有小窗，没有内容证据可看。
  if (name === 'demo') {
    context.fillStyle = '#202420';
    for (const run of track.intervals) context.fillRect(x(run.start),0,Math.max(1,x(run.end)-x(run.start)),size.height);
  }

  context.strokeStyle = '#d0a66a';
  context.setLineDash([4,5]);
  context.beginPath();
  context.moveTo(0,y(threshold));
  context.lineTo(size.width,y(threshold));
  context.stroke();
  context.setLineDash([]);

  for (const point of track.candidates) {
    if (point.sufficient === false) {
      context.fillStyle = '#7d6a4a';
      context.fillRect(x(point.time)-1,4,2,size.height-12);
      continue;
    }
    context.fillStyle = '#879a8d';
    context.fillRect(x(point.time)-1,y(point.score),2,y(0)-y(point.score));
  }
  context.strokeStyle = '#c96b5a';
  for (const point of track.rejected ?? []) {
    context.beginPath();
    context.moveTo(x(point.time),y(point.score)-4);
    context.lineTo(x(point.time),y(point.score)+4);
    context.stroke();
  }
  context.fillStyle = '#e3b776';
  for (const point of track.points) context.fillRect(x(point.time)-2,y(point.score),4,y(0)-y(point.score));
}
