import {features as featureOf} from './features.mjs';
import {distance} from './distance.mjs';
export function candidates(frames) {
  const signatures = frames.map(frame => featureOf(frame));
  return frames.slice(1).map((frame, i) => ({index:i + 1, time:frame.time, ...distance(signatures[i], signatures[i + 1])}));
}
