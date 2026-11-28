import {status} from './constants.mjs';

const offsetLabel = value => value === 0 ? 'sync' : value > 0 ? 'right-leads' : 'right-lags';

// 立体校准报告：镜级结论 + 逐帧核对现场 + 同点视差，待核在各层级留痕。
export function stereoReport(model) {
  return {
    version: 1,
    fps: model.fps,
    frames: model.frames.length,
    halfWidth: model.frames[0]?.halfWidth ?? null,
    halfHeight: model.frames[0]?.halfHeight ?? null,
    shots: model.shots.map(shot => {
      const result = model.results.find(part => part.shotId === shot.id);
      return {
        shot: shot.id,
        startFrame: shot.from,
        endFrame: shot.to - 1,
        startTime: shot.start,
        endTime: shot.end,
        status: result.status,
        offset: result.offset,
        offsetLabel: result.offset === null ? null : offsetLabel(result.offset),
        reason: result.reason ?? null,
        supportFrames: result.supportFrames,
        boundaryFrames: result.boundaryFrames,
        frames: [...result.entries.values()].map(entry => ({
          leftFrame: entry.leftFrame,
          rightFrame: entry.rightFrame,
          status: entry.status,
          reason: entry.reason ?? null,
          crossesBoundary: entry.crossesBoundary ?? false,
          pairs: entry.pairs.map(pair => ({
            role: pair.role,
            boardId: pair.boardId,
            status: pair.status,
            left: pair.left,
            right: pair.right,
            // 视差 = 左眼横坐标 − 右眼横坐标（各自半幅原像素）。
            parallax: pair.parallax,
            reason: pair.reason ?? null
          }))
        }))
      };
    })
  };
}

export {status};
