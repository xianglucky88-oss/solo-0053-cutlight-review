import {paintSegment} from './view.mjs';
import {timecode} from './timecode.mjs';

// 联络图：每段一张代表画面；演示轨只画小窗本身，现场轨标出被挡位置。
export function sheet(result) {
  const canvas = document.createElement('canvas');
  const tile = document.createElement('canvas');
  const columns = 4;
  const segments = result.view?.segments ?? [];
  const track = result.trackName ?? 'scene';
  canvas.width = 912;
  canvas.height = Math.ceil(segments.length / columns) * 150 + 10;
  const context = canvas.getContext('2d');
  context.fillStyle = '#18201d';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = '14px monospace';
  for (const part of segments) {
    const x = 14 + (part.id - 1) % columns * 225;
    const y = 10 + Math.floor((part.id - 1) / columns) * 150;
    paintSegment(tile, result, part, track);
    context.drawImage(tile, x, y, 208, 117);
    context.fillStyle = '#f7f5ea';
    const label = part.blank ? `${part.id}  空段  ${timecode(part.start)}–${timecode(part.end)}`
      : `${part.id}  ${timecode(part.start)}–${timecode(part.end)}`;
    context.fillText(label, x, y + 137);
  }
  return canvas;
}
