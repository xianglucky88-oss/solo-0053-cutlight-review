import {features} from '../detect/features.mjs';
import {distance} from '../detect/distance.mjs';
// 终审沿用现有采样精度：复用粗切的像素特征与距离口径，不另造一套画面描述。
export function signatures(frames) {
  return frames.map(features);
}
export function score(left, right) {
  return distance(left, right).score;
}
