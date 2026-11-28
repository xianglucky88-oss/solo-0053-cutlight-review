import {maxBytes, width, height} from './limits.mjs';
import {frameCountFor, fps, frameDuration} from './field-grid.mjs';
import {fit} from './fit.mjs';
import {waitFor} from './wait.mjs';
function seekExact(video, target, signal) {
  return waitFor(video,'seeked',() => !video.seeking && video.readyState >= 2 && Math.abs(video.currentTime - target) <= 0.021,
    () => { video.currentTime = target; },signal);
}
function fieldReader(video) {
  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  const canvas = document.createElement('canvas');
  canvas.width = sourceWidth;
  canvas.height = sourceHeight;
  const context = canvas.getContext('2d',{willReadFrequently:true});
  const box = fit(sourceWidth,sourceHeight,width,height);
  box.height -= box.height % 2;
  box.y = Math.floor((height - box.height) / 2);
  const fieldWidth = box.width;
  const fieldHeight = box.height / 2;
  if (fieldWidth < 2 || fieldHeight < 2) throw new Error('无法逐场核看：画面尺寸过小。');
  const stride = sourceWidth >= 2560 ? 4 : sourceWidth >= 1280 ? 2 : 1;
  const rows = [Math.ceil(sourceHeight / 2), Math.floor(sourceHeight / 2)];
  const rowOf = rows.map(count => Int32Array.from({length:count},(_, row) => Math.min(fieldHeight - 1, Math.floor(row * fieldHeight / count))));
  const colOf = Int32Array.from({length:sourceWidth},(_, column) => Math.min(fieldWidth - 1, Math.floor(column * fieldWidth / sourceWidth)));
  const read = () => {
    context.drawImage(video,0,0);
    const source = context.getImageData(0,0,sourceWidth,sourceHeight).data;
    const sums = [new Uint32Array(fieldWidth * fieldHeight * 3), new Uint32Array(fieldWidth * fieldHeight * 3)];
    const counts = [new Uint32Array(fieldWidth * fieldHeight), new Uint32Array(fieldWidth * fieldHeight)];
    for (const parity of [0,1]) {
      for (let row = 0; row < rows[parity]; row += stride) {
        const y = 2 * row + parity;
        const target = rowOf[parity][row];
        for (let x = 0; x < sourceWidth; x += stride) {
          const from = (y * sourceWidth + x) * 4;
          const cell = target * fieldWidth + colOf[x];
          sums[parity][cell * 3] += source[from];
          sums[parity][cell * 3 + 1] += source[from + 1];
          sums[parity][cell * 3 + 2] += source[from + 2];
          counts[parity][cell]++;
        }
      }
    }
    return [0,1].map(parity => {
      const data = new Uint8ClampedArray(fieldWidth * fieldHeight * 4);
      for (let cell = 0; cell < fieldWidth * fieldHeight; cell++) {
        const count = counts[parity][cell] || 1;
        data[cell * 4] = sums[parity][cell * 3] / count;
        data[cell * 4 + 1] = sums[parity][cell * 3 + 1] / count;
        data[cell * 4 + 2] = sums[parity][cell * 3 + 2] / count;
        data[cell * 4 + 3] = 255;
      }
      return {data, width:fieldWidth, height:fieldHeight};
    });
  };
  return {box, read};
}
function probeInterlace(frames) {
  let peak = 0;
  for (const frame of frames) {
    const [first, second] = frame.fields;
    const cells = first.width * first.height;
    let sum = 0;
    let picks = 0;
    for (let cell = 0; cell < cells; cell += 7) {
      sum += Math.abs(first.data[cell * 4] - second.data[cell * 4])
        + Math.abs(first.data[cell * 4 + 1] - second.data[cell * 4 + 1])
        + Math.abs(first.data[cell * 4 + 2] - second.data[cell * 4 + 2]);
      picks++;
    }
    peak = Math.max(peak, sum / picks / 3 / 255);
  }
  if (peak < 0.002) throw new Error('无法逐场核看：浏览器画面未保留隔行扫描线。');
}
export async function sampleFields(file, progress, signal) {
  if (file.size > maxBytes) throw new Error('视频文件超过 180 MB。');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await waitFor(video,'loadeddata',() => video.readyState >= 2,() => { video.src = url; },signal);
    if (!video.videoWidth || !video.videoHeight) throw new Error('视频没有图像轨。');
    const count = frameCountFor(video.duration);
    const reader = fieldReader(video);
    const frames = [];
    for (let index = 0; index < count; index++) {
      await seekExact(video,(index + 0.5) / fps,signal);
      frames.push({time:index * frameDuration, width, height, box:reader.box, fields:reader.read()});
      progress(frames.length, count);
    }
    probeInterlace(frames);
    return {frames, duration:video.duration};
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    if (error.message.startsWith('无法逐场核看')) throw error;
    throw new Error(`无法逐场核看：${error.message}`);
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
