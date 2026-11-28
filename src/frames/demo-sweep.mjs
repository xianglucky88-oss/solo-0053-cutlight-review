export const sweepArtworkWidth = 240;
const bases = [[58,104,132],[196,138,72],[34,48,62]];
const grainOf = (art, x, y) => {
  const value = Math.sin((x+art*37)*12.9898+y*78.233)*43758.5453;
  return (value-Math.floor(value)-.5)*16;
};
function motif(x,y) {
  const dx = x-150,dy = y-27;
  return Math.hypot(dx,dy) < 7 ? 1 : 0;
}
export function sweepPixel(time, x, y) {
  const art = time < 8 ? 0 : time < 12 ? 1 : 2;
  const [r,g,b] = bases[art];
  const stripe = (x % 24 < 5) ? 22 : 0;
  const blob = Math.hypot(x-(40+art*46),y-(14+art*6)) < 10 ? 26 : 0;
  const shared = motif(x,y) ? 30 : 0;
  const gradient = (x/sweepArtworkWidth)*18;
  const sharedOnly = art === 2 && x < 60 ? -10 : 0;
  const shade = art === 0 && time >= 2.5 && time < 5.5 ? -58 : 0;
  const value = Math.round(grainOf(art,x,y)+stripe+blob+shared+gradient+sharedOnly)+shade;
  return [
    Math.max(0,Math.min(255,r+value)),
    Math.max(0,Math.min(255,g+value)),
    Math.max(0,Math.min(255,b+value)),
  ];
}
function originAt(time) {
  if (time < 2) return 30+Math.round(time/2*84);
  if (time < 3) return 114;
  if (time < 5.5) return Math.round(114-(time-3)/2.5*84);
  if (time < 8) return 30;
  if (time < 12) {
    const step = Math.round((time-8)/4*104);
    return Math.min(step,60);
  }
  return Math.round((time-12)/4*104);
}
export function sweepFrame(time, width, height) {
  const origin = originAt(time);
  const data = new Uint8ClampedArray(width*height*4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const artworkX = x+origin;
      const rgb = artworkX < sweepArtworkWidth ? sweepPixel(time,artworkX,y) : [16,16,16];
      data.set([...rgb,255],(y*width+x)*4);
    }
  }
  return {time,width,height,data,box:{x:0,y:0,width,height},
    artworkWidth:sweepArtworkWidth,originOffset:originAt(time)};
}
