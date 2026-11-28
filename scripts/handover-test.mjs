import assert from 'node:assert/strict';
import {demo} from '../src/frames/demo.mjs';
import {characterize, analyze} from '../src/detect/analyze.mjs';
import {manifest} from '../src/output/manifest.mjs';
import {buildHandover} from '../src/handover/export.mjs';
import {readHandover} from '../src/handover/import.mjs';
import {readAttachment} from '../src/handover/container.mjs';
import {encodeShards, reconstruct, SHARD_COUNT, REQUIRED_SHARDS} from '../src/handover/codec.mjs';
import {gfInverse, gfMul, vandermonde, invert} from '../src/handover/gf256.mjs';

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

// 模拟浏览器 File：readHandover 只依赖 name 与 arrayBuffer。
function asFile(entry) {
  return {name: entry.name, arrayBuffer: async () => entry.bytes.buffer.slice(entry.bytes.byteOffset, entry.bytes.byteOffset + entry.bytes.byteLength)};
}

function review(interval = 0.5, threshold = 0.37, minimum = 1.5, frameIndex = 7) {
  const data = demo(interval);
  const source = characterize(data);
  const result = analyze(source, threshold, minimum);
  return {
    source, result,
    pack: {
      sourceName: '离线交接演练',
      frames: source.frames,
      duration: source.duration,
      interval, threshold, minimum,
      view: {frameIndex, time: source.frames[frameIndex].time}
    }
  };
}

function sameManifest(a, b) {
  assert.deepEqual(manifest(a), manifest(b));
}

// 1. GF(256) 基础性质与范德蒙矩阵任意 k 行可逆。
await test('GF(256) 乘法、逆元与矩阵可逆', () => {
  assert.equal(gfMul(0, 99), 0);
  assert.equal(gfMul(1, 200), 200);
  for (const a of [1, 2, 55, 127, 255]) assert.equal(gfMul(a, gfInverse(a)), 1);
  const matrix = vandermonde(SHARD_COUNT, REQUIRED_SHARDS);
  for (let start = 0; start <= SHARD_COUNT - REQUIRED_SHARDS; start++) {
    const picked = matrix.slice(start, start + REQUIRED_SHARDS);
    const inverse = invert(picked);
    const product = inverse.map((row, i) => picked[0].map((_, j) =>
      row.reduce((sum, value, index) => sum ^ gfMul(value, picked[index][j]), 0)));
    product.forEach((row, i) => row.forEach((value, j) => assert.equal(value, i === j ? 1 : 0)));
  }
});

// 2. 编码再重建：全部 5 份、任意 3 份、任意 4 份都得到同一载荷。
await test('任意 3/4/5 份附件可完整重建', async () => {
  const payload = new Uint8Array(1000).map((_, i) => i * 31 + 7);
  const shards = encodeShards(payload);
  const combinations = [];
  for (const mask of [0b11100, 0b00111, 0b10101, 0b01010, 0b11110, 0b01111, 0b11111]) {
    const picked = shards.map((data, index) => ({index, data})).filter((_, index) => mask & (1 << index));
    if (picked.length >= REQUIRED_SHARDS) combinations.push(picked);
  }
  for (const picked of combinations) {
    const rebuilt = reconstruct(picked, payload.byteLength);
    assert.deepEqual(rebuilt, payload);
  }
});

const original = review();
const pack = await buildHandover(original.pack);

// 3. 导出结构：5 份附件、同一批次、各自头部自校验。
await test('一次导出 5 份同批附件且头部可独立校验', async () => {
  assert.equal(pack.files.length, SHARD_COUNT);
  const exportIds = new Set(pack.files.map(file => file.header.exportId));
  assert.equal(exportIds.size, 1);
  for (let i = 0; i < SHARD_COUNT; i++) {
    const parsed = await readAttachment(pack.files[i].bytes, pack.files[i].name);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.header.shard, i);
    assert.equal(parsed.header.shardCount, 5);
    assert.equal(parsed.header.required, 3);
  }
});

// 4. 顺序打乱后全量恢复，画面、画幅、设置、看片位置一致。
await test('乱序导入完整恢复画面、有效画幅与设置', async () => {
  const shuffled = [...pack.files].reverse().map(asFile);
  const outcome = await readHandover(shuffled);
  assert.equal(outcome.ok, true);
  const {metadata, frames} = outcome.snapshot;
  assert.equal(frames.length, original.source.frames.length);
  assert.equal(metadata.duration, original.source.duration);
  assert.equal(metadata.interval, 0.5);
  assert.equal(metadata.settings.threshold, 0.37);
  assert.equal(metadata.settings.minimum, 1.5);
  assert.equal(metadata.view.frameIndex, 7);
  for (const [index, frame] of frames.entries()) {
    const before = original.source.frames[index];
    assert.equal(frame.time, before.time);
    assert.deepEqual(frame.box, before.box);
    assert.deepEqual(Array.from(frame.data), Array.from(before.data));
  }
});

// 5. 缺 1 份、缺 2 份都能恢复，且重算的切点/镜段/代表帧与原会话一致。
await test('缺少附件时恢复且重调结果与原会话一致', async () => {
  for (const drop of [[0], [4], [1, 3], [0, 4]]) {
    const files = pack.files.filter((_, index) => !drop.includes(index)).map(asFile);
    const outcome = await readHandover(files);
    assert.equal(outcome.ok, true, `缺 ${drop.join(',')} 应可恢复`);
    assert.ok(outcome.notices.some(message => message.includes('缺少')));
    const source = characterize({frames: outcome.snapshot.frames, duration: outcome.snapshot.metadata.duration});
    for (const args of [[0.37, 1.5], [0.2, 2.5], [0.9, 0.5]]) {
      sameManifest(analyze(original.source, ...args), analyze(source, ...args));
    }
  }
});

// 6. 损坏附件被具名指出，其余有效附件仍可恢复。
await test('损坏附件具名报告且不影响恢复', async () => {
  const damaged = pack.files.map(file => ({...file, bytes: new Uint8Array(file.bytes)}));
  damaged[2].bytes[damaged[2].bytes.length - 1] ^= 0xff;
  const files = damaged.map((file, index) => ({name:`碎件-${index}.clh`, arrayBuffer: async () => file.bytes.buffer.slice(0)}));
  const outcome = await readHandover(files);
  assert.equal(outcome.ok, true);
  assert.ok(outcome.notices.some(message => message.includes('第 3 份') && message.includes('碎件-2.clh')));
});

// 7. 只剩 2 份有效附件：无法恢复，当前会话不受影响。
await test('有效附件不足时拒绝恢复', async () => {
  const outcome = await readHandover(pack.files.slice(0, 2).map(asFile));
  assert.equal(outcome.ok, false);
  assert.ok(outcome.notices.some(message => message.includes('至少需要 3 份')));
});

// 8. 重复选入同一份不能冒充另一份。
await test('重复附件被忽略且不能凑数', async () => {
  const repeated = [pack.files[0], pack.files[0], pack.files[0]].map(file => asFile(file));
  const outcome = await readHandover(repeated);
  assert.equal(outcome.ok, false);
  assert.ok(outcome.notices.some(message => message.includes('重复')));
  assert.ok(outcome.notices.some(message => message.includes('至少需要 3 份')));
});

// 9. 不同批次附件混传：提示问题且不恢复。
await test('不同导出批次混传被拦下', async () => {
  const other = await buildHandover(review(0.25, 0.3, 2).pack);
  const mixed = [pack.files[0], pack.files[1], other.files[0], other.files[1], other.files[2]].map(asFile);
  const outcome = await readHandover(mixed);
  assert.equal(outcome.ok, false);
  assert.ok(outcome.notices.some(message => message.includes('不同的导出')));
});

// 10. 非附件与截断文件给出可读错误。
await test('无法识别的附件被跳过并说明', async () => {
  const garbage = {name:'随便.bin', arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer};
  const truncated = {name:'截断.clh', arrayBuffer: async () => pack.files[0].bytes.slice(0, 20).buffer};
  const good = [pack.files[0], pack.files[1], pack.files[2]].map(asFile);
  const outcome = await readHandover([garbage, truncated, ...good]);
  assert.equal(outcome.ok, true);
  assert.ok(outcome.notices.some(message => message.includes('不是工作台交接附件')));
  assert.ok(outcome.notices.some(message => message.includes('已损坏')));
});

// 11. 恢复后下载的镜段清单与原始一致；看片位置保留。
await test('恢复后的清单、代表帧与看片位置一致', async () => {
  const outcome = await readHandover(pack.files.slice(0, 3).map(asFile));
  const source = characterize({frames: outcome.snapshot.frames, duration: outcome.snapshot.metadata.duration});
  const restored = analyze(source, 0.37, 1.5);
  sameManifest(original.result, restored);
  assert.equal(restored.frames[outcome.snapshot.metadata.view.frameIndex].time, original.source.frames[7].time);
  assert.deepEqual(restored.segments.map(part => part.representative), original.result.segments.map(part => part.representative));
});

// 12. 头部损坏、截断与多份损坏：具名指出，剩余好片仍可恢复；坏到不足 3 份则拒绝。
await test('头部损坏具名报告且坏片不拖累恢复', async () => {
  const headCorrupt = pack.files.map(file => ({...file, bytes:new Uint8Array(file.bytes)}));
  headCorrupt[0].bytes[8] = headCorrupt[0].bytes[8] === 123 ? 124 : 123;
  const named = await readHandover(headCorrupt.map(file => asFile(file)));
  assert.equal(named.ok, true);
  assert.ok(named.notices.some(message => message.includes(headCorrupt[0].name) && message.includes('损坏')));

  const twoBad = pack.files.map(file => ({...file, bytes:new Uint8Array(file.bytes)}));
  twoBad[0].bytes.fill(0, twoBad[0].bytes.length - 10);
  twoBad[4].bytes.fill(0, twoBad[4].bytes.length - 10);
  assert.equal((await readHandover(twoBad.map(asFile))).ok, true);

  const threeBad = pack.files.map(file => ({...file, bytes:new Uint8Array(file.bytes)}));
  [0, 1, 2].forEach(index => threeBad[index].bytes.fill(0, threeBad[index].bytes.length - 10));
  const failed = await readHandover(threeBad.map(asFile));
  assert.equal(failed.ok, false);
  assert.ok(failed.notices.some(message => message.includes('至少需要 3 份')));
});

console.log(`\n交接功能 ${passed} 项检查全部通过。`);

console.log(`\n交接功能 ${passed} 项检查全部通过。`);
