export function waitFor(media, event, ready, trigger, signal) {
  return new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer);
      media.removeEventListener(event, onReady);
      media.removeEventListener('error', onError);
      signal.removeEventListener('abort', onAbort);
      if (error) reject(error); else resolve();
    };
    const onReady = () => { if (ready()) finish(); };
    const onError = () => finish(new Error('浏览器无法读取此视频的编解码格式。'));
    const onAbort = () => finish(new DOMException('已取消', 'AbortError'));
    const timer = setTimeout(() => finish(new Error('等待视频帧超时。')), 8000);
    if (signal.aborted) { onAbort(); return; }
    media.addEventListener(event, onReady);
    media.addEventListener('error', onError, {once:true});
    signal.addEventListener('abort', onAbort, {once:true});
    try { trigger(); onReady(); }
    catch (error) { finish(error); }
  });
}
