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
  if (result.mode === 'review') {
    context.fillStyle = '#879a8d';
    for (const scan of result.scans) context.fillRect(x(scan.time)-1,y(scan.score),2,y(0)-y(scan.score));
    for (const boundary of result.boundaries) {
      if (boundary.kind === '跳接') {
        context.fillStyle = '#7ec8b0';
        context.fillRect(x(boundary.time)-1,8,2,size.height-16);
      } else {
        context.fillStyle = boundary.kind === '硬切' ? '#e3b776' : '#d9cf7e';
        context.fillRect(x(boundary.time)-2,y(boundary.score),4,y(0)-y(boundary.score));
      }
    }
    return;
  }
  context.fillStyle = '#879a8d';
  for (const point of result.candidates) context.fillRect(x(point.time)-1,y(point.score),2,y(0)-y(point.score));
  context.fillStyle = '#e3b776';
  for (const point of result.points) context.fillRect(x(point.time)-2,y(point.score),4,y(0)-y(point.score));
}
