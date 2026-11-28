// 立体校准的固定口径：本机短片统一 25 fps，左右并排半幅。
export const fps = 25;
// 同一镜内右眼相对左眼只可能同步、早一帧或晚一帧。
export const offsetOptions = [-1, 0, 1];
// 单眼识别用的工作分辨率；标记坐标始终换算回各自半幅原像素。
export const workWidth = 192;
export const workHeight = 108;
// 判定阈值（工作像素）。
export const brightLuma = 0.45;
export const darkLuma = 0.2;
export const minBoardSpan = 14;
export const maxBoardSpan = 130;
export const minMarkSpan = 1;
export const maxMarkSpan = 14;
export const glyphCells = 4;
// 同一拍摄时刻的角标在两眼高度对齐；工作分辨率下只接受四舍五入误差。
export const heightTolerance = 0.6;
// 同点候选的水平视差上限（原像素，取半幅宽的一半）。
export const maxParallax = 96;
export const status = Object.freeze({
  confirmed: 'confirmed',
  pending: 'pending'
});
export const pendingReason = Object.freeze({
  noEvidence: '镜内可见校准画面无法唯一支持任何偏移',
  ambiguous: '多个偏移均有校准画面支持，无法唯一确认',
  missingRight: '同刻右眼原帧缺失',
  unmatched: '左右标记无法确认为同一点'
});
