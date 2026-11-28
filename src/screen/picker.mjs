// 在取样画布上拖拽出一个选框，换算回取样像素坐标。
export function mapper(canvas, frame) {
  const bounds = canvas.getBoundingClientRect();
  const scale = Math.min(bounds.width/frame.width, bounds.height/frame.height) || 1;
  const x0 = bounds.left + (bounds.width - frame.width*scale)/2;
  const y0 = bounds.top + (bounds.height - frame.height*scale)/2;
  return (clientX, clientY) => ({x:(clientX-x0)/scale, y:(clientY-y0)/scale});
}

export function snap(from, to) {
  const left = Math.round(Math.min(from.x,to.x));
  const top = Math.round(Math.min(from.y,to.y));
  const right = Math.round(Math.max(from.x,to.x));
  const bottom = Math.round(Math.max(from.y,to.y));
  return {x:left, y:top, width:right-left, height:bottom-top};
}

export function picker(canvas) {
  let from = null;
  let against = null;
  return {
    start(event, frame, begin) {
      if (event.button !== 0) return;
      against = frame;
      from = mapper(canvas,frame)(event.clientX,event.clientY);
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      begin();
    },
    move(event, show) {
      if (!from) return;
      show(snap(from,mapper(canvas,against)(event.clientX,event.clientY)));
    },
    done(event, submit) {
      if (!from) return;
      const start = from;
      from = null;
      submit(snap(start,mapper(canvas,against)(event.clientX,event.clientY)));
    },
  };
}
