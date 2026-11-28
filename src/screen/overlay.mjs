// 在画面上叠加有效画幅、已框的核查号和正在拖拽的选框。
// 画布按 CSS 缩放，显示与 #frame 一样按 contain 居中。
export function overlay(canvas, frame, boxes, pending) {
  const bounds = canvas.getBoundingClientRect();
  const width = Math.round(bounds.width);
  const height = Math.round(bounds.height);
  if (!width || !height) return;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.clearRect(0,0,width,height);
  const scale = Math.min(width/frame.width, height/frame.height);
  const x0 = (width - frame.width*scale)/2;
  const y0 = (height - frame.height*scale)/2;
  const at = rect => ({x:x0 + rect.x*scale, y:y0 + rect.y*scale, width:rect.width*scale, height:rect.height*scale});
  const area = at(frame.box);
  context.setLineDash([3,3]);
  context.strokeStyle = 'rgba(242,188,123,.75)';
  context.lineWidth = 1;
  context.strokeRect(area.x,area.y,area.width,area.height);
  context.setLineDash([]);
  context.font = '12px system-ui,sans-serif';
  for (const item of boxes) {
    const rect = at(item.rect);
    context.strokeStyle = '#ffd48a';
    context.lineWidth = 2;
    context.strokeRect(rect.x,rect.y,rect.width,rect.height);
    if (item.label) {
      const text = context.measureText(item.label).width;
      context.fillStyle = 'rgba(24,32,29,.85)';
      context.fillRect(rect.x,Math.max(0,rect.y-15),text+6,15);
      context.fillStyle = '#ffd48a';
      context.fillText(item.label,rect.x+3,Math.max(11,rect.y-4));
    }
  }
  if (pending) {
    const rect = at(pending);
    context.setLineDash([5,4]);
    context.strokeStyle = '#8fe3b0';
    context.lineWidth = 2;
    context.strokeRect(rect.x,rect.y,rect.width,rect.height);
    context.setLineDash([]);
  }
}
