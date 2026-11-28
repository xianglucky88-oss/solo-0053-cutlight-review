// 解析本机 WAV，只接受 48 kHz、单声道、16 位 PCM；返回归一化到 [-1,1] 的采样与时长。
export function parseWav(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 44 || ascii(view, 0, 4) !== 'RIFF' || ascii(view, 8, 4) !== 'WAVE') {
    throw new Error('伴音不是受支持的 WAV 文件。');
  }
  let offset = 12;
  let format;
  let data;
  while (offset + 8 <= view.byteLength) {
    const id = ascii(view, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (body + size > view.byteLength) throw new Error('WAV 数据块不完整。');
    if (id === 'fmt ') {
      if (size < 16) throw new Error('WAV 格式块不完整。');
      format = {
        tag:view.getUint16(body, true),
        channels:view.getUint16(body + 2, true),
        rate:view.getUint32(body + 4, true),
        bits:view.getUint16(body + 14, true)
      };
    } else if (id === 'data') {
      data = {start:body, size};
    }
    offset = body + size + (size % 2);
  }
  if (!format || !data) throw new Error('WAV 缺少格式或数据块。');
  if (format.tag !== 1) throw new Error('复核只接受无压缩 PCM WAV。');
  if (format.channels !== 1) throw new Error('复核只接受单声道 WAV。');
  if (format.rate !== 48000) throw new Error('复核只接受 48 kHz 采样率的 WAV。');
  if (format.bits !== 16) throw new Error('复核只接受 16 位 WAV。');
  if (data.size % 2 !== 0) throw new Error('16 位 WAV 的数据长度必须是偶数。');
  const count = data.size / 2;
  const samples = new Float32Array(count);
  for (let index = 0; index < count; index++) samples[index] = view.getInt16(data.start + index * 2, true) / 32768;
  return {rate:format.rate, samples, duration:count / format.rate};
}

function ascii(view, offset, length) {
  let text = '';
  for (let index = 0; index < length; index++) text += String.fromCharCode(view.getUint8(offset + index));
  return text;
}
