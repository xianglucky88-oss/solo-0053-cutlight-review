import assert from 'node:assert/strict';
import {reviewDemo} from '../src/review/demo.mjs';
import {characterize, analyze} from '../src/detect/analyze.mjs';
import {align, matchLimit, uncertainFloor} from '../src/review/align.mjs';
import {circleRange} from '../src/review/range.mjs';

const demo = reviewDemo();
const left = analyze(characterize({frames:demo.left.frames, duration:demo.left.duration}), 0.37, 1.5);
const right = analyze(characterize({frames:demo.right.frames, duration:demo.right.duration}), 0.37, 1.5);
const alignment = align(left.frames, right.frames, left.segments, right.segments);

// 重复镜头：两次出场靠前后文确认同一次出场，分别落到对侧两个不同区间
const first = alignment.steps.filter(s => s.type === 'pair' && s.a >= 8 && s.a < 16).map(p => p.b);
const second = alignment.steps.filter(s => s.type === 'pair' && s.a >= 28 && s.a < 32).map(p => p.b);
assert.ok(Math.min(...first) >= 12 && Math.max(...first) <= 19);
assert.ok(Math.min(...second) >= 30 && Math.max(...second) <= 33);
assert.ok(alignment.steps
  .filter(s => s.type === 'pair' && ((s.a >= 8 && s.a < 16) || (s.a >= 28 && s.a < 32)))
  .every(p => p.state === 'linked'));

// 只在返修版出现的插入帧标 solo，照常可看
assert.deepEqual([8,9,10,11,36,37].map(j => alignment.rightMap[j].state), Array(6).fill('solo'));
// 删短：被删帧 solo，保留帧 linked
assert.deepEqual([24,25].map(i => alignment.leftMap[i].state), ['solo','solo']);
assert.deepEqual([26,27].map(i => alignment.leftMap[i].state), ['linked','linked']);
// 局部遮挡的同一镜头落入弱匹配区间，暂停联动
assert.deepEqual([32,33].map(i => alignment.leftMap[i].state), ['uncertain','uncertain']);
assert.ok(alignment.leftMap[32].score >= uncertainFloor && alignment.leftMap[32].score < matchLimit);
// 每帧都有映射，联动帧带对侧时码
assert.ok(left.frames.every((_,i) => alignment.leftMap[i]));
assert.ok(right.frames.every((_,j) => alignment.rightMap[j]));
assert.equal(alignment.leftMap[0].time, right.frames[0].time);

// 整段圈定：对侧被新增画面隔开的范围分开，删除与存疑保留原位置
const whole = circleRange(alignment, 'left', 0, left.frames.length, left.frames, right.frames);
const ranges = whole.pieces.filter(p => p.kind === 'range');
const inserts = whole.pieces.filter(p => p.kind === 'insert');
const gaps = whole.pieces.filter(p => p.kind === 'gap');
assert.equal(ranges.length, 4);
assert.deepEqual(ranges.map(r => [r.from, r.to]), [[0,8],[12,28],[28,34],[38,40]]);
assert.deepEqual(inserts.map(x => x.indices), [[8,9,10,11],[36,37]]);
assert.ok(gaps.some(g => g.indices.includes(24) && g.indices.includes(25)));
assert.ok(gaps.some(g => g.indices.includes(32) && g.indices.includes(33)));

// 纯插入帧从返修侧圈定：对侧无可确认范围，本侧列入 homeSolo
const inserted = circleRange(alignment, 'right', 8, 12, left.frames, right.frames);
assert.deepEqual(inserted.pieces.filter(p => p.kind === 'range'), []);
assert.deepEqual(inserted.homeSolo, [8,9,10,11]);

// 从返修侧圈定首次出场，不会串到第二次出场
const revCircle = circleRange(alignment, 'right', 12, 20, left.frames, right.frames);
assert.ok(revCircle.pieces.filter(p => p.kind === 'range').every(r => r.from >= 8 && r.to <= 16));

console.log('review 对齐与圈选测试通过');
