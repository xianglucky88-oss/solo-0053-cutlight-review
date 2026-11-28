import {unfold} from '../detect/unfold.mjs';
export function renderUnfold(frames, from, to, registrations) {
  const plan = unfold(frames,from,to,registrations,frames[from].artworkWidth ?? null);
  const canvas = document.createElement('canvas');
  canvas.width = plan.artworkWidth;
  canvas.height = plan.height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(plan.artworkWidth,plan.height);
  const originOf = new Map(plan.origins.map(item => [item.index,item.origin]));
  for (let column = 0; column < plan.artworkWidth; column++) {
    const index = plan.suppliers[column];
    if (index < 0) continue;
    const frame = frames[index];
    const sourceColumn = column-originOf.get(index)+frame.box.x;
    for (let row = 0; row < plan.height; row++) {
      const target = (row*plan.artworkWidth+column)*4;
      const source = ((row+frame.box.y)*frame.width+sourceColumn)*4;
      image.data[target] = frame.data[source];
      image.data[target+1] = frame.data[source+1];
      image.data[target+2] = frame.data[source+2];
      image.data[target+3] = 255;
    }
  }
  context.putImageData(image,0,0);
  return {canvas,plan};
}
export function supplierAt(plan, column) {
  if (column < 0 || column >= plan.artworkWidth) return null;
  const index = plan.suppliers[column];
  return index < 0 ? {blank:true,column} : {blank:false,column,index};
}
