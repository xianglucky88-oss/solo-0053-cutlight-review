// 在样本画布上圈出核查号的实际落点，标号放在框外，避开图案本身。
export function annotate(canvas, frame, marks) {
  const scale = canvas.width/frame.width;
  const context = canvas.getContext('2d');
  context.font = `${Math.max(9,Math.round(scale*7))}px system-ui,sans-serif`;
  context.lineWidth = Math.max(1,Math.round(scale));
  for (const mark of marks) {
    const x = mark.x*scale, y = mark.y*scale;
    const w = mark.width*scale, h = mark.height*scale;
    context.strokeStyle = '#ffd48a';
    context.strokeRect(x,y,w,h);
    const label = mark.label;
    const chip = context.measureText(label).width+4;
    const tall = Math.max(11,Math.round(scale*7))+3;
    const above = y-tall >= 0;
    const left = Math.min(x,Math.max(0,canvas.width-chip));
    const top = above ? y-tall : Math.min(canvas.height-tall,y+h);
    context.fillStyle = 'rgba(24,32,29,.88)';
    context.fillRect(left,top,chip,tall);
    context.fillStyle = '#ffd48a';
    context.fillText(label,left+2,top+tall-3);
  }
}
