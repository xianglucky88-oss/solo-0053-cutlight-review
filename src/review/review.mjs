import {verifyPictures} from './picture.mjs';
import {rmsWindows, soundContacts} from './sound.mjs';
import {pairContacts} from './pairing.mjs';

// 一次终审复核：粗切点带入当前阈值，原帧来自 WebM 全帧解码，声音来自零点覆盖全片的 WAV。
export function review({points, threshold, sampled, originals, audio, duration}) {
  const marked = points.map(point => ({...point, threshold}));
  const pictures = verifyPictures(marked, sampled, originals);
  const windows = rmsWindows(audio.samples, audio.rate, duration);
  const sounds = soundContacts(windows);
  const pairing = pairContacts(pictures, sounds);
  return {
    threshold,
    windows,
    pictures,
    sounds,
    ...pairing
  };
}
