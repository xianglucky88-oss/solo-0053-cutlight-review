import {heightTolerance, maxParallax, status, pendingReason} from './constants.mjs';

// 为左眼一帧的每个角标寻找同刻右帧上的同一点。
// 同一点必须角色一致、高度对齐、板号相容；候选不唯一则不能确认。
export function pairMarks(leftFrame, rightFrame) {
  const pairs = [];
  for (const leftBoard of leftFrame.boards) {
    for (const leftMark of leftBoard.corners) {
      const candidates = [];
      for (const rightBoard of rightFrame.boards) {
        if (leftBoard.id !== null && rightBoard.id !== null && leftBoard.id !== rightBoard.id) continue;
        const rightMark = rightBoard.corners.find(mark => mark.role === leftMark.role);
        if (!rightMark) continue;
        if (Math.abs(rightMark.y - leftMark.y) > heightTolerance) continue;
        const parallax = leftMark.x - rightMark.x;
        if (parallax < -maxParallax || parallax > maxParallax) continue;
        candidates.push({rightBoard, rightMark, parallax});
      }
      if (candidates.length === 1) {
        const [{rightBoard, rightMark, parallax}] = candidates;
        pairs.push({
          status: status.confirmed,
          role: leftMark.role,
          boardId: leftBoard.id ?? rightBoard.id,
          left: {x: leftMark.original.x, y: leftMark.original.y},
          right: {x: rightMark.original.x, y: rightMark.original.y},
          // 视差：左眼横坐标减右眼横坐标，坐标取各自半幅原像素。
          parallax: leftMark.original.x - rightMark.original.x,
          workParallax: parallax
        });
      } else {
        pairs.push({
          status: status.pending,
          reason: pendingReason.unmatched,
          role: leftMark.role,
          boardId: leftBoard.id,
          left: {x: leftMark.original.x, y: leftMark.original.y},
          right: null,
          parallax: null
        });
      }
    }
  }
  return pairs;
}
