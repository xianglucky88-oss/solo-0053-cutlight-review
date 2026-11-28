import {paint} from './paint.mjs';
import {timecode} from './timecode.mjs';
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
    paint(tile,result.frames[part.representative]);
    context.drawImage(tile,x,y,208,117);
    context.fillStyle = part.kind === 'manual' ? '#f2bc7b' : '#f7f5ea';
    context.fillText(`${part.id}  ${timecode(part.start)}–${timecode(part.end)}${part.short ? '  ⚠过短' : ''}${part.sampled ? '' : '  段内帧'}`,x,y+137);
  }
  return canvas;
}
