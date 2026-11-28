import {components} from './components.mjs';
import {glyphCells, workWidth, workHeight} from './constants.mjs';

const inside = (mark, board) =>
  mark.minX >= board.minX && mark.maxX <= board.maxX &&
  mark.minY >= board.minY && mark.maxY <= board.maxY;

// 角标为实心亮块；字形位可能是实心（1）或只描边的空心框（0）。
function isSolid(mark) {
  return mark.area >= mark.width * mark.height * 0.95;
}

// 一行字号相近、水平等距的小块就是板号字形；取面积最小、成员最多的那一行。
function findGlyph(marks) {
  const candidates = [];
  for (const anchor of marks) {
    const row = marks.filter(mark => Math.abs(mark.cy - anchor.cy) <= Math.max(2, anchor.height * 0.8));
    if (row.length < 2) continue;
    const ordered = [...row].sort((a, b) => a.cx - b.cx);
    const size = ordered.reduce((sum, mark) => sum + mark.width, 0) / ordered.length;
    const pitch = ordered.length > 1
      ? (ordered.at(-1).cx - ordered[0].cx) / (ordered.length - 1)
      : size * 1.7;
    const even = ordered.every((mark, index) =>
      index === 0 || Math.abs((mark.cx - ordered[0].cx) / pitch - index) < 0.35);
    if (even && size <= 8 && pitch >= size * 1.25 && pitch <= size * 3) {
      candidates.push({row: ordered, size, pitch, area: row.reduce((sum, mark) => sum + mark.area, 0)});
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.area - b.area || b.row.length - a.row.length);
  return candidates[0];
}

function decodeGlyph(row) {
  if (row.length !== glyphCells) return null;
  return row.reduce((value, mark, index) => value | (isSolid(mark) ? 1 << (glyphCells - 1 - index) : 0), 0);
}

function cornerRole(mark, board) {
  const top = mark.cy < (board.minY + board.maxY) / 2;
  const left = mark.cx < (board.minX + board.maxX) / 2;
  return (top ? 'top' : 'bottom') + (left ? 'Left' : 'Right');
}

// 识别一只眼单帧内的校准板：板号（可能读不到）与可见角标。
export function detectBoards(frame) {
  const {marks, boards} = components(frame);
  return boards.map(board => {
    const own = marks.filter(mark => inside(mark, board));
    const glyph = findGlyph(own);
    const glyphSet = new Set(glyph ? glyph.row : []);
    const corners = own.filter(mark => !glyphSet.has(mark)).map(mark => ({
      role: cornerRole(mark, board),
      x: mark.cx,
      y: mark.cy,
      solid: isSolid(mark)
    }));
    return {
      id: glyph ? decodeGlyph(glyph.row) : null,
      box: {x: board.minX, y: board.minY, width: board.width, height: board.height},
      corners
    };
  }).filter(board => board.corners.length > 0);
}

// 工作像素换算回半幅原像素，视差与回查都以原像素为准。
export function toOriginal(point, halfWidth, halfHeight) {
  return {
    x: Math.round(point.x / (workWidth - 1) * (halfWidth - 1)),
    y: Math.round(point.y / (workHeight - 1) * (halfHeight - 1))
  };
}
