import {luma} from './luma.mjs';
export function features(frame) {
  const histogram = new Float64Array(16);
  const cells = new Float64Array(24);
  const population = new Uint32Array(cells.length);
  const {x,y,width,height} = frame.box;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const offset = ((row+y)*frame.width+column+x)*4;
      const value = luma(frame.data[offset],frame.data[offset+1],frame.data[offset+2]);
      histogram[Math.min(15,Math.floor(value*16))]++;
      const cell = Math.floor(row*4/height)*6+Math.floor(column*6/width);
      cells[cell] += value;
      population[cell]++;
    }
  }
  return {histogram:histogram.map(value => value/(width*height)), cells:cells.map((sum,index) => population[index] ? sum/population[index] : 0)};
}
