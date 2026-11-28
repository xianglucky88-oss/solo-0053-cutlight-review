import assert from 'node:assert/strict';
import {createWorkbench} from '/workspace/src/workbench.mjs';
import {demo} from '/workspace/src/frames/demo.mjs';

const tick = () => new Promise(r => setTimeout(r, 0));
const settings = {interval:.5, threshold:.37, minimum:1.5};

// 假取样器：逐帧推进、可识别改档；可被要求在打开时直接失败。
function makeSampler() {
  return async function sampler(file, intervalRef, cache, progress, signal) {
    if (file.willFail) throw new Error('浏览器无法读取此视频的编解码格式。');
    for (;;) {
      if (signal.aborted) throw new DOMException('已取消','AbortError');
      const interval = intervalRef.interval;
      const wanted = [];
      for (let t=0;t<file.duration;t+=interval) {
        const slot=Math.round(t/interval);
        if (!cache.frames.some(f=>Math.abs(f.time-slot*interval)<1e-9)) wanted.push(slot*interval);
      }
      if (!wanted.length) {
        const frames=[];
        for(let t=0;t<file.duration;t+=interval){const slot=Math.round(t/interval);frames.push(cache.frames.find(f=>Math.abs(f.time-slot*interval)<1e-9));}
        return {frames, duration:file.duration, interval};
      }
      const time = wanted[0];
      await new Promise(r=>setTimeout(r,0));
      if (signal.aborted) throw new DOMException('已取消','AbortError');
      if (Math.abs(time - Math.round(time/intervalRef.interval)*intervalRef.interval) < 1e-9) {
        cache.frames.push({time, width:96, height:54, identityKey:cache.identityKey, box:{x:0,y:0,width:96,height:54}, data:demo(intervalRef.interval).frames.find(f=>Math.abs(f.time-time)<1e-9).data});
      }
      const total=Math.ceil(file.duration/intervalRef.interval);
      progress(cache.frames.length, total);
    }
  };
}

const file = name => ({name, size:1234, lastModified:5, duration:2});

async function scenario() {
  const bench = createWorkbench(()=>settings, makeSampler());
  let renders=0; bench.bind(()=>renders++);

  // 1) 打开第一条片并等待完成
  bench.openSelection(file('A.mp4'));
  await tick();
  assert.equal(bench.state().active.identity.name,'A.mp4');
  while (bench.state().active.status==='running') await tick();
  assert.equal(bench.result().identity.name,'A.mp4');
  assert.equal(bench.result().interval,.5);
  assert.equal(bench.result().frames.length, 4); // 0,.5,1,1.5
  const firstResult = bench.result();

  // 2) 明确另选 B：A 的结果继续可核看，后台处理 B
  bench.openSelection(file('B.mp4'));
  await tick();
  assert.equal(bench.result(), firstResult, '另选期间核看结果保持不变');
  assert.equal(bench.state().active.identity.name,'B.mp4');
  while (bench.state().active.status==='running') await tick();
  assert.equal(bench.result().identity.name,'B.mp4','下一份完成结果只能来自最后选的片 B');
  assert.notEqual(bench.result(), firstResult);

  // 3) B 取样途中连续改档：缓存接着用，只补当前档缺帧，最终按最后选定间隔交付
  bench.openSelection(file('C.mp4'));
  await tick();
  bench.changeInterval(1);      // 改粗
  await tick(); await tick();
  bench.changeInterval(.25);    // 再改细（最终档位）
  while (bench.state().active.status==='running') await tick();
  const c = bench.result();
  assert.equal(c.identity.name,'C.mp4');
  assert.equal(c.interval,.25,'按最后选定的间隔交付');
  assert.equal(c.frames.length, 8); // 0..1.75 @.25
  assert.deepEqual(c.frames.map(f=>f.time), [0,.25,.5,.75,1,1.25,1.5,1.75],'从零开始、止于片尾之前');

  // 4) 读取失败：提示本次失败，手上结果（C）继续可用
  const failBench = createWorkbench(()=>settings, makeSampler());
  failBench.openSelection(file('OK.mp4'));
  while (failBench.state().active.status==='running') await tick();
  const ok = failBench.result();
  assert.ok(ok);
  const bad = file('Bad.mp4'); bad.willFail = true;
  failBench.openSelection(bad);
  while (failBench.state().active.status==='running') await tick();
  assert.equal(failBench.state().active.status,'failed');
  assert.match(failBench.state().active.error, /编解码/);
  assert.equal(failBench.result().identity.name, ok.identity.name,'失败后手上的看片结果继续可用');

  // 5) retune 只影响核看结果，且不破坏后台；阈值变严后切点不会增多
  const before = failBench.result().points.length;
  settings.threshold = .9;
  failBench.retune();
  assert.equal(failBench.result().identity.name, ok.identity.name);
  assert.ok(failBench.result().points.length <= before);
  settings.threshold=.37;

  // 6) 同名但内容不同（size 不同）必须被辨认成两条片，缓存不串用
  const nameBench = createWorkbench(()=>settings, makeSampler());
  const v1 = {name:'same.mp4', size:100, lastModified:1, duration:2};
  nameBench.openSelection(v1);
  while (nameBench.state().active.status==='running') await tick();
  assert.equal(nameBench.result().identity.size, 100);
  const v2 = {name:'same.mp4', size:200, lastModified:1, duration:2}; // 同名、不同大小
  nameBench.openSelection(v2);
  assert.equal(nameBench.state().active.cache.frames.length, 0,'另选的同名片从空缓存开始，不沿用旧片画面');
  while (nameBench.state().active.status==='running') await tick();
  assert.equal(nameBench.result().identity.size, 200);
  assert.equal(nameBench.result().identity.name, 'same.mp4');

  console.log('orchestration: OK');
}
await scenario();
