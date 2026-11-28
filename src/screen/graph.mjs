export function graph(canvas,result,threshold) {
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
  for (const point of result.candidates) {
    if (result.transparent) {
      context.fillStyle = '#6c7a72';
      context.fillRect(x(point.time)-2,y(point.details.black.score),1,y(0)-y(point.details.black.score));
      context.fillStyle = '#b9b3a1';
      context.fillRect(x(point.time)+1,y(point.details.white.score),1,y(0)-y(point.details.white.score));
      context.fillStyle = '#879a8d';
      context.fillRect(x(point.time),y(point.score),1,y(0)-y(point.score));
    } else {
      context.fillStyle = '#879a8d';
      context.fillRect(x(point.time)-1,y(point.score),2,y(0)-y(point.score));
    }
  }
  context.fillStyle = '#e3b776';
  for (const point of result.points) context.fillRect(x(point.time)-2,y(point.score),4,y(0)-y(point.score));
  if (result.transparent) {
    context.font = '12px monospace';
    context.fillStyle = '#6c7a72';
    context.fillText('黑底',size.width-150,16);
    context.fillStyle = '#b9b3a1';
    context.fillText('白底',size.width-96,16);
    context.fillStyle = '#879a8d';
    context.fillText('合并',size.width-44,16);
  }
}
