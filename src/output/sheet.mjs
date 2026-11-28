import {paint} from './paint.mjs';
import {timecode} from './timecode.mjs';
// 联络图按时间线排列：稳定镜段给代表帧，叠化给前后两镜代表帧的对照格。
export function sheet(result) {
  const canvas = document.createElement('canvas');
  const tile = document.createElement('canvas');
  const columns = 4;
  const cells = [];
  for (const item of result.items) {
    if (item.kind === 'stable') {
      cells.push({kind:'stable', label:`镜${item.id}  ${timecode(item.start)}–${timecode(item.end)}`, frame:result.frames[item.representative]});
    } else {
      const left = result.segments.find(part => part.id === item.leftSegment);
      const right = result.segments.find(part => part.id === item.rightSegment);
      cells.push({kind:'dissolve', label:`叠化 ${timecode(item.start)}–${timecode(item.end)}`,
        before:result.frames[left.representative], after:result.frames[right.representative]});
    }
  }
  canvas.width = 912;
  canvas.height = Math.ceil(cells.length/columns)*150+10;
  const context = canvas.getContext('2d');
  context.fillStyle = '#18201d';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.font = '14px monospace';
  cells.forEach((cell,order) => {
    const x = 14 + order%columns*225;
    const y = 10 + Math.floor(order/columns)*150;
    if (cell.kind === 'stable') {
      paint(tile,cell.frame);
      context.drawImage(tile,x,y,208,117);
    } else {
      paint(tile,cell.before);
      context.drawImage(tile,x,y,101,117);
      paint(tile,cell.after);
      context.drawImage(tile,x+107,y,101,117);
      context.fillStyle = '#e3b776';
      context.fillText('⇢',x+101,y+64);
    }
    context.fillStyle = cell.kind === 'dissolve' ? '#e3b776' : '#f7f5ea';
    context.fillText(cell.label,x,y+137);
  });
  return canvas;
}
