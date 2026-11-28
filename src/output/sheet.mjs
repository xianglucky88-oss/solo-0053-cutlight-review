import {paint} from './paint.mjs';
import {timecode} from './timecode.mjs';
export function sheet(result) {
  const review = result.mode === 'review';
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
    paint(tile,review ? result.frames.get(result.positions[part.representative].source) : result.frames[part.representative]);
    context.drawImage(tile,x,y,208,117);
    context.fillStyle = '#f7f5ea';
    if (review) {
      context.fillText(`${part.id}  ${timecode(part.start)}–${timecode(part.end)}`,x,y+130);
      context.fillText(`位置 ${part.representative} · 源帧 ${result.positions[part.representative].source}${part.kind === '片头' ? '' : ` · ${part.kind}`}`,x,y+146);
    } else {
      context.fillText(`${part.id}  ${timecode(part.start)}–${timecode(part.end)}`,x,y+137);
    }
  }
  return canvas;
}
