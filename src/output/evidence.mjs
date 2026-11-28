// 在帧画面上叠加短闪证据范围，补边区域不参与也不被标注。
export function paintEvidence(canvas, frame, mask) {
  canvas.width = frame.width;
  canvas.height = frame.height;
  const context = canvas.getContext('2d');
  context.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
  const overlay = context.createImageData(frame.width, frame.height);
  for (let index = 0; index < mask.length; index++) {
    if (!mask[index]) continue;
    const offset = index * 4;
    overlay.data[offset] = 255;
    overlay.data[offset + 1] = 176;
    overlay.data[offset + 2] = 64;
    overlay.data[offset + 3] = 150;
  }
  context.putImageData(overlay, 0, 0);
  const {x, y, width: boxWidth, height: boxHeight} = frame.box;
  context.strokeStyle = 'rgba(255,214,140,0.95)';
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, boxWidth - 1, boxHeight - 1);
}

export function paintMaskedFrame(canvas, frame) {
  canvas.width = frame.width;
  canvas.height = frame.height;
  canvas.getContext('2d').putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
