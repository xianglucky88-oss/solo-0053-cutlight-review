import {features} from './features.mjs';
import {distance} from './distance.mjs';
import {extractField} from '../frames/field.mjs';
export function fieldSignals(frames, order) {
  const firstParity = order === 'even-first' ? 1 : 0;
  const signals = [];
  let previousFirst;
  let previousSecond;
  frames.forEach((frame, index) => {
    const first = features(extractField(frame,firstParity));
    const second = features(extractField(frame,1 - firstParity));
    if (index > 0) {
      signals.push({
        frame:index,
        first:distance(previousFirst,first).score,
        second:distance(previousSecond,second).score
      });
    }
    previousFirst = first;
    previousSecond = second;
  });
  return signals;
}
