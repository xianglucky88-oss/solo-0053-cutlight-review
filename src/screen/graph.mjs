export function graph(canvas,result,threshold,readThrough,complete) {
  const size = {width:720,height:112};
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
  if (!complete) {
    const edge = x(readThrough);
    context.fillStyle = 'rgba(255,255,255,.06)';
    context.fillRect(edge,0,size.width-edge,size.height);
    context.strokeStyle = '#8a8f88';
    context.beginPath();
    context.moveTo(edge,0);
    context.lineTo(edge,size.height);
    context.stroke();
  }
  context.fillStyle = '#879a8d';
  for (const point of result.candidates) context.fillRect(x(point.time)-1,y(point.score),2,y(0)-y(point.score));
  context.fillStyle = '#e3b776';
  for (const point of result.points) context.fillRect(x(point.time)-2,y(point.score),4,y(0)-y(point.score));
}
