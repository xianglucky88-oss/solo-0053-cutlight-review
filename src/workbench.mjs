import {demo} from './frames/demo.mjs';
import {sampleVideo as defaultSampleVideo} from './frames/video.mjs';
import {fileIdentity, demoIdentity, identityKey} from './frames/identity.mjs';
import {characterize, analyze} from './detect/analyze.mjs';

// 镜切工作台编排：每次明确选片是一次 selection，持有按实际片源累积的画面缓存；
// 后台可继续取样，已完成的上一份结果始终保留供剪辑师核看。
// sampler 可注入以便在浏览器之外编排测试，生产环境使用真实的本地解码取样器。
export function createWorkbench(getSettings, sampler = defaultSampleVideo) {
  let sequence = 0;
  let active = null;   // 最近一次明确选定的片，只有它能交付下一份完成结果
  let view = null;     // 正在核看的上一份完成结果 {source, result}
  let onchange = () => {};

  const render = () => onchange();
  const settings = () => getSettings();

  function abortJob(selection) {
    const job = selection?.job;
    if (job) { selection.job = null; job.abort.abort(); }
  }

  function spawn(selection, interval) {
    const abort = new AbortController();
    const intervalRef = {interval};
    const job = {abort, intervalRef, status:'running', progress:null, error:null};
    selection.interval = interval;
    selection.status = 'running';
    selection.job = job;

    const finish = data => {
      if (active !== selection || selection.job !== job) return; // 中途另选，迟到作业不交付
      selection.job = null;
      selection.status = 'done';
      const source = {...characterize(data), identity:selection.identity, interval};
      const {threshold, minimum} = settings();
      view = {source, result:{...analyze(source, threshold, minimum), identity:source.identity, interval}};
      render();
    };
    const fail = error => {
      if (active !== selection || selection.job !== job) return;
      selection.job = null;
      if (error?.name === 'AbortError') return; // 改档或另选打断，不算读取失败
      selection.status = 'failed';
      job.status = 'failed';
      selection.error = error?.message || '视频读取失败。';
      render();
    };

    if (selection.cache.identity.kind === 'demo') {
      Promise.resolve().then(() => {
        const built = demo(interval).map(frame => ({...frame, identityKey:selection.cache.identityKey}));
        selection.cache.frames = built;
        job.progress = {done:built.length, total:built.length};
        return {frames:built, duration:16, interval};
      }).then(finish, fail);
    } else {
      sampler(selection.file, intervalRef, selection.cache, (done, total) => {
        job.progress = {done, total};
        render();
      }, abort.signal).then(finish, fail);
    }
  }

  // 明确另选一条片：另起一次选片并中止旧片作业；手上的看片结果保持不动。
  function openSelection(file) {
    if (active) abortJob(active);
    sequence += 1;
    const identity = file ? fileIdentity(file) : demoIdentity();
    active = {
      sequence,
      identity,
      file:file ?? null,
      interval:null,
      status:'running',
      cache:{identity, identityKey:identityKey(identity), sequence, frames:[]},
      job:null
    };
    spawn(active, Number(settings().interval));
    render();
  }

  // 改采样间隔：仍是同一次选片，缓存接着用，只补当前档位缺的时刻。
  function changeInterval(interval) {
    if (!active) return;
    if (active.job) {
      // 后台还在取：把运行中的作业改到新档位，取样循环下一帧前会自动重排计划并补取。
      active.interval = interval;
      active.job.intervalRef.interval = interval;
      active.job.progress = null;
      render();
      return;
    }
    // 已完成或上次失败：用同一份缓存按新档重排，缺帧补取后再划镜。
    spawn(active, interval);
  }

  // 只重算镜段：始终针对正在核看的那份完成结果，与后台作业互不干扰。
  function retune() {
    if (!view) return null;
    const {threshold, minimum} = settings();
    view.result = analyze(view.source, threshold, minimum);
    return view.result;
  }

  const result = () => view?.result ?? null;
  const state = () => ({active, view:view?.result ?? null});
  const bind = callback => { onchange = callback; };

  return {bind, openSelection, changeInterval, retune, result, state};
}
