import assert from 'node:assert/strict';
import {align} from '../src/review/align.mjs';

const frame = (value, time) => {
  const data = new Uint8ClampedArray(16 * 9 * 4);
  for (let i = 0; i < data.length; i += 4) data.set([value, value, value, 255], i);
  return {time, width:16, height:9, data, box:{x:0,y:0,width:16,height:9}};
};
const segments = [{id:1,from:0,to:2},{id:2,from:2,to:4},{id:3,from:4,to:6}];

// 同一镜头在两侧各出现两次且画面完全相同，中间的镜头两侧又互不相同，无法充当身份锚点
const left = [frame(40,0),frame(40,.5), frame(120,1),frame(120,1.5), frame(40,2),frame(40,2.5)];
const right = [frame(40,0),frame(40,.5), frame(210,1),frame(210,1.5), frame(40,2),frame(40,2.5)];
const result = align(left, right, segments, segments);

assert.deepEqual([0,1,4,5].map(i => result.leftMap[i].state), Array(4).fill('uncertain'));
// 位置对上但画面不符：标 unmatched，同样暂停联动
assert.ok(['unmatched','uncertain'].includes(result.leftMap[2].state));

// 对照：中间有一个独有的锚点镜头时，整条联动段恢复 linked
const anchoredSeg = [{id:1,from:0,to:2},{id:2,from:2,to:4},{id:3,from:4,to:6}];
const same = [frame(40,0),frame(40,.5), frame(210,1),frame(210,1.5), frame(40,2),frame(40,2.5)];
const anchored = align(same, same, anchoredSeg, anchoredSeg);
assert.ok(anchored.steps.filter(s => s.type === 'pair').every(s => s.state === 'linked'));

console.log('review 重复出场歧义测试通过');
