export function fit(sourceWidth, sourceHeight, width, height) {
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const w = Math.max(1, Math.round(sourceWidth * scale));
  const h = Math.max(1, Math.round(sourceHeight * scale));
  return {x:Math.floor((width-w)/2), y:Math.floor((height-h)/2), width:w, height:h};
}
