import assert from 'node:assert/strict';
import {fileIdentity, demoIdentity, identityKey, sameIdentity} from '/workspace/src/frames/identity.mjs';
import {planGrid, inGrid, slotAt, targetTimes} from '/workspace/src/frames/grid.mjs';

// 同名文件内容不同（大小/修改时间不同）必须被辨认成不同片源
const a = fileIdentity({name:'clip.mp4', size:1000, lastModified:11});
const b = fileIdentity({name:'clip.mp4', size:2000, lastModified:11});
const c = fileIdentity({name:'clip.mp4', size:1000, lastModified:22});
const a2 = fileIdentity({name:'clip.mp4', size:1000, lastModified:11});
assert.notEqual(identityKey(a), identityKey(b));
assert.notEqual(identityKey(a), identityKey(c));
assert.equal(identityKey(a), identityKey(a2));
assert.ok(sameIdentity(a, a2));
assert.ok(!sameIdentity(a, b));
assert.ok(!sameIdentity(demoIdentity(), a));

// 取样时刻：起点为零、止于片尾之前
assert.deepEqual(targetTimes(16, .5).at(-1), 15.5);
assert.deepEqual(targetTimes(.65, .25), [0,.25,.5]);
assert.ok(inGrid(1.0, .5) && inGrid(1.5, .25) && !inGrid(.3, .25));
assert.equal(slotAt(2.0, .5), 4);

// 同一片源缓存：当前档位可接着用，缺帧补取；改细档后旧档时刻若仍在档位上也复用
const cache = {identity:a, identityKey:identityKey(a), sequence:1, frames:[]};
const mk = time => ({time, identityKey:identityKey(a)});
for (const t of [0,.5,1,1.5,2]) cache.frames.push(mk(t));
// 片源不符的迟到画面（哪怕时刻在档位上）也不能进入进度与结果
cache.frames.push({time:2.5, identityKey:identityKey(b)});
const guard = planGrid(cache, 3, .5);
assert.equal(guard.reused, 5);
assert.ok(!guard.frames.some(f => f && f.identityKey === identityKey(b)));

// 改到 0.25 档：0/0.5/1/1.5/2 仍在档位上复用，其余补取
const plan25 = planGrid(cache, 3, .25);
assert.equal(plan25.reused, 5);
assert.equal(plan25.wanted.length, 12); // 0..2.75
assert.deepEqual(plan25.frames.filter(Boolean).map(f=>f.time), [0,.5,1,1.5,2]);
assert.ok(!plan25.missing.includes(.5) && plan25.missing.includes(.25));
assert.equal(plan25.frames[0].time, 0);

// 改到 1 秒档：只有 0/1/2 落在档位上，0.5/1.5 被排除
const plan1 = planGrid(cache, 3, 1);
assert.equal(plan1.reused, 3);
assert.deepEqual(plan1.frames.filter(Boolean).map(f=>f.time), [0,1,2]);
assert.deepEqual(plan1.missing, []);

// 片尾之外的画面不参与
const edge = {identity:a, identityKey:identityKey(a), sequence:2, frames:[{time:0,identityKey:identityKey(a)},{time:3,identityKey:identityKey(a)}]};
const p = planGrid(edge, 3, 1);
assert.equal(p.reused, 1);
console.log('identity + grid + admission: OK');
