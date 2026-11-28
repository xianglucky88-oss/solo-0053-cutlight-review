import {restoreField} from '../frames/restore.mjs';
export function pictureOf(result, index) {
  if (result.mode === 'field') return restoreField(result,index);
  return result.frames[index];
}
