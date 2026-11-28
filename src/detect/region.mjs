// 选框坐标：换算回取样像素的整像素矩形，且必须落在有效画幅内。
export function box(frame, rect) {
  const area = frame.box;
  if (!Number.isInteger(rect.x) || !Number.isInteger(rect.y) ||
      !Number.isInteger(rect.width) || !Number.isInteger(rect.height) ||
      rect.width < 1 || rect.height < 1) return null;
  if (rect.x < area.x || rect.y < area.y ||
      rect.x + rect.width > area.x + area.width ||
      rect.y + rect.height > area.y + area.height) return null;
  return {x:rect.x, y:rect.y, width:rect.width, height:rect.height};
}

export function within(area, rect) {
  return Boolean(box({box:area},rect));
}

function same(source, rect, target, x, y) {
  for (let row = 0; row < rect.height; row++) {
    let a = ((rect.y + row) * source.width + rect.x) * 4;
    let b = ((y + row) * target.width + x) * 4;
    for (let column = 0; column < rect.width; column++, a += 4, b += 4) {
      if (source.data[a] !== target.data[b] ||
          source.data[a+1] !== target.data[b+1] ||
          source.data[a+2] !== target.data[b+2]) return false;
    }
  }
  return true;
}

// 在 target 的有效画幅里找出与 source 上 rect 的 RGB 完全一致的全部落点。
// 找满三处即可确认“多处”，但只需分辨 0、1、多处，两个就够。
export function sightings(source, rect, target) {
  const found = [];
  const area = target.box;
  if (!within(source.box,rect) || rect.width > area.width || rect.height > area.height) return found;
  const lastX = area.x + area.width - rect.width;
  const lastY = area.y + area.height - rect.height;
  for (let y = area.y; y <= lastY; y++) {
    for (let x = area.x; x <= lastX; x++) {
      if (same(source, rect, target, x, y)) {
        found.push({x, y});
        if (found.length > 1) return found;
      }
    }
  }
  return found;
}
