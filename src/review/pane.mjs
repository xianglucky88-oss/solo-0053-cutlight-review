import {characterize, analyze} from '../detect/analyze.mjs';
// 一侧工作台：按自己的采样帧与粗切结果独立拉片，同时持有对侧联动映射。
export function createPane(side, label, sample) {
  const characterized = characterize({frames:sample.frames, duration:sample.duration});
  const pane = {
    side,
    label,
    name: sample.name ?? label,
    frames: sample.frames,
    duration: sample.duration,
    source: characterized,
    result: null,
    threshold: 0.37,
    minimum: 1.5,
    current: 0,
    range: null, // {from,to} 本侧发起的圈定
  };
  return retunePane(pane);
}
export function retunePane(pane) {
  pane.result = analyze(pane.source, pane.threshold, pane.minimum);
  pane.current = Math.min(pane.current, pane.frames.length - 1);
  return pane;
}
export function segmentAt(pane, frameIndex) {
  return pane.result.segments.find(part => frameIndex >= part.from && frameIndex < part.to) ?? pane.result.segments[0];
}
