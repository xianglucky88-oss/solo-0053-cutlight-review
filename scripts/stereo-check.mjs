import assert from 'node:assert/strict';
import {stereoDemo, demoShots} from '../src/stereo/demo.mjs';
import {analyzeStereo} from '../src/stereo/pipeline.mjs';
import {stereoReport} from '../src/stereo/report.mjs';
import {pairMarks} from '../src/stereo/pairing.mjs';
import {splitHalf} from '../src/stereo/split.mjs';
import {detectBoards, toOriginal} from '../src/stereo/boards.mjs';
import {status, pendingReason} from '../src/stereo/constants.mjs';

const demo = stereoDemo();
assert.equal(demo.frames.length, 80);
assert.equal(demo.duration, 3.2);

// 板号解码与标板不全。
const specs = demoShots();
assert.deepEqual(specs.map(s => s.boards[0].id), [7, 3, 1, 9, 1]);
const partial = detectBoards(splitHalf(demo.frames[40], 'left'))[0];
assert.equal(partial.id, 1);
assert.equal(partial.corners.some(c => c.role === 'topRight'), false);

// 配对：唯一候选确认、视差符号为左眼 x 减右眼 x。
const eye = (i, side) => {
  const half = splitHalf(demo.frames[i], side);
  return {boards: detectBoards(half).map(b => ({
    ...b,
    corners: b.corners.map(c => ({...c, original: toOriginal(c, half.originalWidth, half.originalHeight)}))
  }))};
};
const sameInstant = pairMarks(eye(0, 'left'), eye(0, 'right'));
assert.ok(sameInstant.every(p => p.status === status.confirmed));
assert.ok(sameInstant.every(p => p.parallax === p.left.x - p.right.x));

// 配对：候选不唯一 → 标记级待核。
const ambiguous = pairMarks(
  {boards: [{id: 5, corners: [{role: 'topLeft', x: 50, y: 40, original: {x: 50, y: 40}}]}]},
  {boards: [
    {id: 5, corners: [{role: 'topLeft', x: 40, y: 40, original: {x: 40, y: 40}}]},
    {id: 5, corners: [{role: 'topLeft', x: 45, y: 40, original: {x: 45, y: 40}}]}
  ]}
);
assert.equal(ambiguous[0].status, status.pending);
assert.equal(ambiguous[0].reason, pendingReason.unmatched);
assert.equal(ambiguous[0].parallax, null);

// 整镜判定：偏移只由本镜证据唯一支持；静态板整镜待核。
const model = analyzeStereo(demo.frames, {threshold: 0.37, minimum: 0.2});
assert.equal(model.shots.length, 5);
assert.deepEqual(model.results.map(r => r.offset), [0, 1, -1, null, 0]);
assert.deepEqual(model.results.map(r => r.status),
  [status.confirmed, status.confirmed, status.confirmed, status.pending, status.confirmed]);

// 板号 1 在镜三、镜五重复，互不顶替。
assert.equal(model.results[2].supportFrames.length, 19);
assert.equal(model.results[4].supportFrames.length, 7);

// 跨镜界配回：镜三首帧左 40 配右眼文件帧 39。
assert.deepEqual(model.results[2].boundaryFrames, [40]);
const crossed = model.results[2].entries.get(40);
assert.equal(crossed.rightFrame, 39);
assert.equal(crossed.crossesBoundary, true);
assert.ok(crossed.pairs.every(p => p.status === status.confirmed));

// 右眼原帧缺失：镜五末帧 79 待核。
const tail = model.results[4].entries.get(79);
assert.equal(tail.status, status.pending);
assert.equal(tail.rightFrame, null);
assert.equal(tail.reason, pendingReason.missingRight);

// 报告三层结构与待核留痕。
const report = stereoReport(model);
assert.equal(report.fps, 25);
assert.equal(report.shots.length, 5);
const tailReport = report.shots.at(-1).frames.find(f => f.leftFrame === 79);
assert.equal(tailReport.status, status.pending);
assert.equal(tailReport.rightFrame, null);
assert.ok(report.shots[3].frames.every(f => f.status === status.pending));

console.log('立体校准规则全部通过：板号、配对、视差、证据隔离、跨镜界、原帧缺失与报告。');
