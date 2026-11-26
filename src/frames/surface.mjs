import {fit} from './fit.mjs';
import {width, height} from './limits.mjs';
export function surface(video) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  const box = fit(video.videoWidth, video.videoHeight, width, height);
  return time => {
    context.fillStyle = '#000';
    context.fillRect(0,0,width,height);
    context.drawImage(video, box.x, box.y, box.width, box.height);
    return {time, width, height, data:context.getImageData(0,0,width,height).data, box};
  };
}
