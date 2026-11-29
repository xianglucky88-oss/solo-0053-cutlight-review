export function rectArea(rect) {
  return rect ? Math.max(0, rect.width) * Math.max(0, rect.height) : 0;
}

export function intersect(a, b) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return right > x && bottom > y ? {x, y, width:right - x, height:bottom - y} : null;
}

export function union(rects) {
  const items = rects.filter(Boolean);
  if (!items.length) return null;
  const x = Math.min(...items.map(rect => rect.x));
  const y = Math.min(...items.map(rect => rect.y));
  const right = Math.max(...items.map(rect => rect.x + rect.width));
  const bottom = Math.max(...items.map(rect => rect.y + rect.height));
  return {x, y, width:right - x, height:bottom - y};
}

// 多个矩形并集面积（用于计算两侧共同露出的现场面积）。
export function unionArea(rects) {
  const items = rects.filter(rect => rect && rect.width > 0 && rect.height > 0);
  if (!items.length) return 0;
  const edges = [...new Set(items.flatMap(rect => [rect.x, rect.x + rect.width]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < edges.length - 1; i++) {
    const left = edges[i];
    const right = edges[i + 1];
    if (right <= left) continue;
    const spans = items
      .filter(rect => rect.x <= left && rect.x + rect.width >= right)
      .map(rect => [rect.y, rect.y + rect.height])
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let top = -Infinity;
    let bottom = -Infinity;
    for (const [start, end] of spans) {
      if (start > bottom) { covered += bottom - top; top = start; bottom = end; }
      else if (end > bottom) bottom = end;
    }
    if (bottom > top) covered += bottom - top;
    area += covered * (right - left);
  }
  return area;
}

export function clamp(rect, width, height) {
  if (!rect) return null;
  const x = Math.max(0, Math.min(width, rect.x));
  const y = Math.max(0, Math.min(height, rect.y));
  return {x, y, width:Math.max(0, Math.min(width - x, rect.width)), height:Math.max(0, Math.min(height - y, rect.height))};
}

// 把原画幅像素矩形映射到采样画布（box 为有效画面区域）。
export function mapRect(rect, sourceWidth, sourceHeight, box) {
  if (!rect || !sourceWidth || !sourceHeight) return null;
  const scaleX = box.width / sourceWidth;
  const scaleY = box.height / sourceHeight;
  return {
    x:box.x + rect.x * scaleX,
    y:box.y + rect.y * scaleY,
    width:rect.width * scaleX,
    height:rect.height * scaleY
  };
}

// 像素中心点是否落在矩形内。
export function coversPixel(rect, x, y) {
  return Boolean(rect) && x + .5 >= rect.x && x + .5 < rect.x + rect.width && y + .5 >= rect.y && y + .5 < rect.y + rect.height;
}
