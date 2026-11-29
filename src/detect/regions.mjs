import {features} from './features.mjs';
import {distance} from './distance.mjs';

// 现场证据：只在 mask 标出的共同露出像素上取特征，网格按画面框划分。
export function sceneFeatures(frame, mask) {
  return features(frame, {mask});
}

// 演示证据：只取小窗自身矩形，网格按小窗局部坐标划分，搬动不改变取样位置。
export function windowFeatures(frame, rect) {
  return features(frame, {rect});
}

export function compare(first, second) {
  return distance(first, second);
}

// 某一帧上未被小窗遮挡的现场像素（含 1 像素护边，避免缩放边缘渗色）。
export function visibleMask(frame, rect, guard = 1) {
  const {x, y, width, height} = frame.box;
  const mask = new Uint8Array(frame.width * frame.height);
  const blocker = rect ? {
    left:rect.x - guard,
    top:rect.y - guard,
    right:rect.x + rect.width + guard,
    bottom:rect.y + rect.height + guard
  } : null;
  let visible = 0;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const cx = x + column;
      const cy = y + row;
      if (blocker) {
        const px = cx + .5;
        const py = cy + .5;
        if (px >= blocker.left && px <= blocker.right && py >= blocker.top && py <= blocker.bottom) continue;
      }
      mask[cy * frame.width + cx] = 1;
      visible++;
    }
  }
  return {mask, visible};
}

// 两张相邻样本都露出的同一原画位置。现场换镜只能在这里取证。
export function commonMask(first, firstRect, second, secondRect, guard = 1) {
  const left = visibleMask(first, firstRect, guard);
  const right = visibleMask(second, secondRect, guard);
  const mask = new Uint8Array(first.width * first.height);
  let pixels = 0;
  for (let i = 0; i < mask.length; i++) {
    if (left.mask[i] && right.mask[i]) { mask[i] = 1; pixels++; }
  }
  return {mask, pixels, first:left.visible, second:right.visible};
}
