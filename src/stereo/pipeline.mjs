import {fps} from './constants.mjs';
import {splitHalf} from './split.mjs';
import {detectBoards, toOriginal} from './boards.mjs';
import {features} from '../detect/features.mjs';
import {distance} from '../detect/distance.mjs';
import {cuts} from '../detect/cuts.mjs';
import {evaluateShot} from './evaluate.mjs';

function analyzeEye(half) {
  const boards = detectBoards(half).map(board => ({
    ...board,
    corners: board.corners.map(mark => ({...mark, original: toOriginal(mark, half.originalWidth, half.originalHeight)}))
  }));
  const signature = features({...half, box: {x: 0, y: 0, width: half.width, height: half.height}});
  return {boards, signature, frame: {width: half.width, height: half.height, data: half.data}};
}

// 把逐帧全幅画面拆成左右眼、识别校准板，并以左眼为准切镜、逐镜判定偏移。
export function analyzeStereo(frames, {threshold = 0.37, minimum = 0.5} = {}) {
  const count = frames.length;
  const eyes = frames.map((full, index) => {
    const leftHalf = splitHalf(full, 'left');
    const rightHalf = splitHalf(full, 'right');
    const left = analyzeEye(leftHalf);
    const right = analyzeEye(rightHalf);
    return {
      index,
      time: index / fps,
      thumb: full.thumb ?? null,
      leftThumb: full.leftThumb ?? null,
      rightThumb: full.rightThumb ?? null,
      fullWidth: full.width,
      fullHeight: full.height,
      halfWidth: leftHalf.originalWidth,
      halfHeight: leftHalf.originalHeight,
      // 右半幅识别不到任何校准板且无显式画面标记时，视为右眼原帧缺失。
      rightMissing: full.rightMissing === true || right.boards.length === 0,
      left,
      right
    };
  });
  // 镜段判定只看左眼时间线：相邻帧签名距离形成切点曲线。
  const curve = eyes.slice(1).map((frame, index) => ({
    index: index + 1,
    time: frame.time,
    ...distance(eyes[index].left.signature, frame.left.signature)
  }));
  const duration = count / fps;
  const peaks = cuts(curve, duration, threshold, minimum);
  const edges = [{index: 0, time: 0, score: null}, ...peaks, {index: count, time: duration}];
  const shots = edges.slice(0, -1).map((edge, id) => ({
    id: id + 1,
    from: edge.index,
    to: edges[id + 1].index,
    start: edge.time,
    end: edges[id + 1].time,
    score: edge.score
  }));
  const results = shots.map(shot => evaluateShot(shot, eyes));
  return {fps, duration, frames: eyes, shots, results, curve, peaks, threshold, minimum};
}
