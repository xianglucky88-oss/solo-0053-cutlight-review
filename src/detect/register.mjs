import {luma} from './luma.mjs';
export const nccThreshold = 0.72;
export const nccMargin = 0.06;
export const textureFloor = 0.008;
export const minOverlapRatio = 0.25;
export function lumaPlane(frame) {
  const {x,y,width,height} = frame.box;
  const plane = new Float32Array(width*height);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const offset = ((row+y)*frame.width+col+x)*4;
      plane[row*width+col] = luma(frame.data[offset],frame.data[offset+1],frame.data[offset+2]);
    }
  }
  return plane;
}
function overlapScore(a,b,width,height,delta) {
  const firstA = Math.max(0,delta);
  const firstB = Math.max(0,-delta);
  const cols = width-Math.abs(delta);
  if (cols < Math.ceil(minOverlapRatio*width)) return null;
  const count = cols*height;
  let sumA = 0,sumB = 0;
  for (let row = 0; row < height; row++) {
    const base = row*width;
    for (let col = 0; col < cols; col++) {
      sumA += a[base+firstA+col];
      sumB += b[base+firstB+col];
    }
  }
  const meanA = sumA/count,meanB = sumB/count;
  let numerator = 0,squareA = 0,squareB = 0;
  for (let row = 0; row < height; row++) {
    const base = row*width;
    for (let col = 0; col < cols; col++) {
      const va = a[base+firstA+col]-meanA;
      const vb = b[base+firstB+col]-meanB;
      numerator += va*vb;
      squareA += va*va;
      squareB += vb*vb;
    }
  }
  if (squareA === 0 || squareB === 0) return {score:0,std:0};
  return {score:numerator/Math.sqrt(squareA*squareB),std:Math.sqrt(squareA/count)};
}
export function registerPlanes(a,b,width,height) {
  const maxShift = width-Math.ceil(minOverlapRatio*width);
  const trials = [];
  for (let delta = -maxShift; delta <= maxShift; delta++) {
    const result = overlapScore(a,b,width,height,delta);
    if (result) trials.push({delta,...result});
  }
  if (!trials.length) return {delta:0,score:0,std:0,joined:false,reason:'无足够重叠'};
  trials.sort((p,q) => q.score-p.score);
  const best = trials[0];
  const runner = trials.find(trial => Math.abs(trial.delta-best.delta) >= 4);
  const margin = runner ? best.score-runner.score : 1;
  const joined = best.score >= nccThreshold && best.std >= textureFloor && margin >= nccMargin;
  const reason = best.score < nccThreshold ? '共同细节不足'
    : best.std < textureFloor ? '重叠区缺少纹理'
    : margin < nccMargin ? '位移存在歧义' : null;
  return {delta:best.delta,score:best.score,std:best.std,margin,joined,reason:joined?null:reason};
}
export function register(prev,next) {
  const {width,height} = prev.box;
  return registerPlanes(lumaPlane(prev),lumaPlane(next),width,height);
}
