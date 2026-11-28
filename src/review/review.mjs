import {sampleVideo} from '../frames/video.mjs';
import {reviewDemo} from './demo.mjs';
import {align} from './align.mjs';
import {circleRange} from './range.mjs';
import {createPane, retunePane} from './pane.mjs';
import {panel} from './panel.mjs';

export function reviewApp(host, ui) {
  const state = {
    left:null, right:null, alignment:null, master:'left',
    rangeView:null, // 当前展示的对侧映射结果
    jobs:new Map(),
  };
  const panes = () => [state.left, state.right];
  const opposite = side => side === 'left' ? state.right : state.left;
  const mappingOf = side => {
    const map = side === 'left' ? state.alignment?.leftMap : state.alignment?.rightMap;
    return map ?? state[side].frames.map(() => null);
  };

  function render() {
    if (!state.left && !state.right) return;
    if (!state.left || !state.right) {
      for (const side of ['left','right']) {
        if (!state[side]) { host[side].replaceChildren(); continue; }
        panel(host[side], state[side], mappingOf(side), {
          isMaster: state.master === side, rangeView:null,
          onSeek:() => {}, onSegment:() => {}, onSetStart:() => {}, onSetEnd:() => {},
          onClearRange:() => {}, onTune:() => {}, onJumpPiece:() => {},
        });
      }
      return;
    }
    for (const side of ['left','right']) {
      const pane = state[side];
      // pieces 用的是对侧帧索引，因此只在“非发起方”面板展示；发起方仅高亮自己圈定的范围
      const showsPieces = state.rangeView && state.rangeView.side !== side ? state.rangeView : null;
      panel(host[side], pane, mappingOf(side), {
        isMaster: state.master === side,
        rangeView: showsPieces,
        onSeek:index => seek(side, index),
        onSegment:id => seek(side, state[side].result.segments[id-1].representative),
        onSetStart:() => setStart(side),
        onSetEnd:() => setEnd(side),
        onClearRange:() => clearRange(side),
        onTune:patch => { Object.assign(state[side], patch); realign(); },
        onJumpPiece:index => seek(side, index),
      });
    }
    const stats = state.alignment.stats;
    ui.reviewStatus.textContent = `联动 ${stats.linked} 帧 · 存疑 ${stats.uncertain} · 不符 ${stats.unmatched} · 送审独有 ${stats.leftSolo} · 返修独有 ${stats.rightSolo}`;
  }

  // 主视图驱动：任一版都能当主视图，按自己的时码拉片；联动只在有把握时接上
  function seek(side, index) {
    state.master = side;
    const pane = state[side];
    pane.current = index;
    const link = mappingOf(side)[index];
    if (link?.state === 'linked') opposite(side).current = link.index;
    render();
  }

  function setStart(side) {
    const pane = state[side];
    pane.range = {from:pane.current, to:pane.current+1};
    opposite(side).range = null;
    state.rangeView = null;
    render();
  }
  function setEnd(side) {
    const pane = state[side];
    if (!pane.range) return;
    const from = Math.min(pane.range.from, pane.current);
    const to = Math.max(pane.range.from, pane.current) + 1;
    pane.range = {from, to};
    state.rangeView = circleRange(state.alignment, side, from, to, state.left.frames, state.right.frames);
    render();
  }
  function clearRange(side) {
    state[side].range = null;
    if (state.rangeView?.side === side) state.rangeView = null;
    render();
  }

  function realign() {
    if (!state.left || !state.right) return;
    for (const pane of panes()) retunePane(pane);
    state.alignment = align(state.left.frames, state.right.frames, state.left.result.segments, state.right.result.segments);
    state.rangeView = null;
    for (const pane of panes()) pane.range = null;
    render();
  }

  async function loadVideo(side, file, interval) {
    const prior = state.jobs.get(side);
    prior?.abort();
    const job = new AbortController();
    state.jobs.set(side, job);
    ui.reviewStatus.textContent = `正在读取${side === 'left' ? '送审' : '返修'}版画面…`;
    try {
      const sample = await sampleVideo(file, interval, (done,total) => {
        if (state.jobs.get(side) === job) ui.reviewStatus.textContent = `已采样 ${done}/${total} 帧`;
      }, job.signal);
      if (state.jobs.get(side) !== job) return;
      state[side] = createPane(side, side === 'left' ? '送审版' : '返修版', {name:file.name, ...sample});
      if (state.left && state.right) realign();
      else render();
    } catch (error) {
      if (state.jobs.get(side) === job && error.name !== 'AbortError') ui.reviewStatus.textContent = error.message;
    }
  }

  function loadDemo(interval) {
    const demo = reviewDemo();
    state.left = createPane('left', '送审版', {...demo.left});
    state.right = createPane('right', '返修版', {...demo.right});
    realign();
  }

  return {loadVideo, loadDemo, realign, seek, state};
}
