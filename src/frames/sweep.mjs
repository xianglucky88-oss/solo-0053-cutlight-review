import {schedule} from './clock.mjs';
import {width,height} from './limits.mjs';
import {sweepFrame} from './demo-sweep.mjs';
export function sweep(interval) {
  const duration = 16;
  const frames = schedule(duration,interval).map(time => sweepFrame(time,width,height));
  return {frames,duration};
}
