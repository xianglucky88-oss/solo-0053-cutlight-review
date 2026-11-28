export const backdrops = ['black','white'];
export const labels = {black:'黑底',white:'白底'};
export const colors = {black:[0,0,0],white:[255,255,255]};
export function composite(frame, backdrop) {
  const color = colors[backdrop];
  if (!color) throw new Error('底色无效。');
  const source = frame.data;
  const data = new Uint8ClampedArray(source.length);
  for (let index = 0; index < source.length; index += 4) {
    const alpha = source[index+3]/255;
    data[index] = Math.round(source[index]*alpha + color[0]*(1-alpha));
    data[index+1] = Math.round(source[index+1]*alpha + color[1]*(1-alpha));
    data[index+2] = Math.round(source[index+2]*alpha + color[2]*(1-alpha));
    data[index+3] = 255;
  }
  return {...frame, data, backdrop};
}
export function transparent(frames) {
  return frames.some(frame => {
    const {x,y,width,height} = frame.box;
    const inset = width > 2 && height > 2 ? 1 : 0;
    for (let row = inset; row < height-inset; row++) {
      const start = ((row+y)*frame.width+x)*4;
      for (let column = inset; column < width-inset; column++) {
        if (frame.data[start+column*4+3] < 255) return true;
      }
    }
    return false;
  });
}
