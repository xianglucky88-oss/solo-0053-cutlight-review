import {lumaPlane,registerPlanes} from './register.mjs';
export function links(frames) {
  const planes = frames.map(lumaPlane);
  return frames.slice(1).map((frame,i) => {
    const {width,height} = frame.box;
    return {index:i+1,time:frame.time,...registerPlanes(planes[i],planes[i+1],width,height)};
  });
}
