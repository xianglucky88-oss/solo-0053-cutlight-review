import {paint} from './paint.mjs';
import {timecode} from './timecode.mjs';
export function sheet(result, handoff) {
  const parts = handoff ? result.segments.slice(0,handoff.count) : result.segments;
  const partial = Boolean(handoff && !handoff.complete);
  const canvas = document.createElement('canvas');
  const tile = document.createElement('canvas');
  const columns = 4;
  const rows = Math.max(1,Math.ceil(parts.length/columns));
  canvas.width = 912;
  canvas.height = rows*150+10+(partial ? 26 : 0);
  const context = canvas.getContext('2d');
  context.fillStyle = '#18201d';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.font = '14px monospace';
  for (const part of parts) {
    const x = 14 + (part.id-1)%columns*225;
    const y = 10 + Math.floor((part.id-1)/columns)*150;
    paint(tile,result.frames[part.representative]);
    context.drawImage(tile,x,y,208,117);
    context.fillStyle = '#f7f5ea';
    context.fillText(`${part.id}  ${timecode(part.start)}–${timecode(part.end)}`,x,y+137);
  }
  if (partial) {
    context.fillStyle = '#e3b776';
    context.fillText(`交接到 ${timecode(handoff.boundary)} · ${parts.length} 段`,14,rows*150+30);
  }
  return canvas;
}
