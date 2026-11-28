export function graph(canvas,result,threshold) {
  const size = {width:720,height:112};
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#282a29';
  context.fillRect(0,0,size.width,size.height);
  const y = score => size.height - 8 - score*(size.height - 16);
  const x = time => time/result.duration*(size.width-2)+1;
  // 叠化区段底色
  context.fillStyle = 'rgba(227,183,118,0.18)';
  for (const dissolve of result.dissolves) {
    context.fillRect(x(dissolve.start),8,x(dissolve.end)-x(dissolve.start),size.height-16);
  }
  // 混合下限
  context.strokeStyle = '#879a8d';
  context.setLineDash([2,4]);
  context.beginPath();
  context.moveTo(0,y(result.floor));
  context.lineTo(size.width,y(result.floor));
  context.stroke();
  // 硬切阈值
  context.strokeStyle = '#d0a66a';
  context.setLineDash([4,5]);
  context.beginPath();
  context.moveTo(0,y(threshold));
  context.lineTo(size.width,y(threshold));
  context.stroke();
  context.setLineDash([]);
  context.fillStyle = '#879a8d';
  for (const point of result.candidates) context.fillRect(x(point.time)-1,y(point.score),2,y(0)-y(point.score));
  context.fillStyle = '#e3b776';
  for (const point of result.points) context.fillRect(x(point.time)-2,y(point.score),4,y(0)-y(point.score));
}
