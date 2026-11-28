import {paint} from './paint.mjs';
import {annotate} from './annotate.mjs';
import {timecode} from './timecode.mjs';

// 联络图：用到的每张原有样本占一格。格内标明该样本的采样时刻，
// 以及它覆盖的每个核查号、和该号在这张图上的实际落点。
// 没有可核核查号的段只有代表帧一格，沿用原来的代表帧。
export function sheet(result) {
  const canvas = document.createElement('canvas');
  const tile = document.createElement('canvas');
  const columns = 4;
  const cellWidth = 225, cellHeight = 178;
  const cells = result.segments.flatMap(part => {
    const review = part.review;
    const shots = review?.shots.length ? review.shots
      : [{frame:part.representative,time:result.frames[part.representative].time,marks:[],fallback:true}];
    return shots.map(shot => ({...shot,part}));
  });
  canvas.width = 912;
  canvas.height = Math.ceil(cells.length/columns)*cellHeight+8;
  const context = canvas.getContext('2d');
  context.fillStyle = '#18201d';
  context.fillRect(0,0,canvas.width,canvas.height);
  cells.forEach((cell,index) => {
    const x = 14 + index%columns*cellWidth;
    const y = 8 + Math.floor(index/columns)*cellHeight;
    const frame = result.frames[cell.frame];
    paint(tile,frame);
    annotate(tile,frame,cell.marks);
    context.drawImage(tile,x,y,208,117);
    context.font = '13px monospace';
    context.fillStyle = '#f7f5ea';
    context.fillText(`镜段 ${cell.part.id} · 样本 ${timecode(cell.time)}`,x,y+133);
    context.font = '11px monospace';
    if (cell.fallback) {
      context.fillStyle = '#e3b776';
      context.fillText('无核查号 · 代表帧',x,y+149);
    } else {
      const list = cell.marks.map(mark => `${mark.label}@${mark.x},${mark.y}`).join('  ');
      const lines = [];
      for (let at = 0; at < list.length; at += 28) lines.push(list.slice(at,at+28));
      lines.slice(0,2).forEach((line,row) => {
        context.fillStyle = '#e3b776';
        context.fillText(line,x,y+149+row*13);
      });
    }
  });
  return canvas;
}
