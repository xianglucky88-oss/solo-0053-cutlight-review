import {paint} from './paint.mjs';
import {timecode} from './timecode.mjs';
import {labels} from '../frames/backdrop.mjs';
export function sheet(result) {
  const canvas = document.createElement('canvas');
  const tile = document.createElement('canvas');
  const columns = 4;
  canvas.width = 912;
  canvas.height = Math.ceil(result.segments.length/columns)*150+10;
  const context = canvas.getContext('2d');
  context.fillStyle = '#18201d';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.font = '14px monospace';
  for (const part of result.segments) {
    const x = 14 + (part.id-1)%columns*225;
    const y = 10 + Math.floor((part.id-1)/columns)*150;
    const frame = result.frames[part.representative];
    context.fillStyle = '#f7f5ea';
    if (result.transparent) {
      const size = 100;
      for (const [slot,backdrop] of ['black','white'].entries()) {
        paint(tile,result.views[backdrop][part.representative]);
        context.drawImage(tile,x+slot*(size+4),y,size,56);
        context.fillStyle = '#e3b776';
        context.font = '12px monospace';
        context.fillText(`${labels[backdrop]} ${timecode(frame.time)}`,x+slot*(size+4),y+70);
        context.fillStyle = '#f7f5ea';
        context.font = '14px monospace';
      }
      context.fillText(`镜段 ${part.id}  ${timecode(part.start)}–${timecode(part.end)}`,x,y+90);
      context.fillText(`代表帧 ${timecode(frame.time)}`,x,y+108);
    } else {
      paint(tile,result.views.plain[part.representative]);
      context.drawImage(tile,x,y,208,117);
      context.fillText(`${part.id}  ${timecode(part.start)}–${timecode(part.end)}`,x,y+137);
    }
  }
  return canvas;
}
