export const windowSeconds = 0.05;
export const windowSamples = 2400; // 48 kHz × 50 ms
const steadyLimit = 0.03;
const handoffGap = 0.12;

// 自零点按 50 ms 连续分窗，片尾之外的声音不计，返回每窗 RMS（数字满刻度比例）。
export function rmsWindows(samples, rate, duration) {
  const usable = Math.min(samples.length, Math.floor(duration * rate));
  const count = Math.floor(usable / windowSamples);
  const levels = new Float64Array(count);
  for (let window = 0; window < count; window++) {
    let sum = 0;
    const base = window * windowSamples;
    for (let index = 0; index < windowSamples; index++) {
      const value = samples[base + index];
      sum += value * value;
    }
    levels[window] = Math.sqrt(sum / windowSamples);
  }
  return {levels, boundaries:Array.from({length:count + 1}, (_, index) => index * windowSeconds)};
}

// 边界两侧各两个完整窗，同侧波动 ≤3 个百分点，较响侧最低值比另一侧最高值至少高 12 个百分点。
export function soundContacts(windows) {
  const {levels, boundaries} = windows;
  const contacts = [];
  for (let boundary = 2; boundary + 2 <= levels.length; boundary++) {
    const left = [levels[boundary - 2], levels[boundary - 1]];
    const right = [levels[boundary], levels[boundary + 1]];
    if (Math.abs(left[0] - left[1]) > steadyLimit || Math.abs(right[0] - right[1]) > steadyLimit) continue;
    const leftLow = Math.min(...left);
    const leftHigh = Math.max(...left);
    const rightLow = Math.min(...right);
    const rightHigh = Math.max(...right);
    if (leftLow - rightHigh >= handoffGap) {
      contacts.push({time:boundaries[boundary], direction:'down', left:left.map(percent), right:right.map(percent)});
    } else if (rightLow - leftHigh >= handoffGap) {
      contacts.push({time:boundaries[boundary], direction:'up', left:left.map(percent), right:right.map(percent)});
    }
  }
  return contacts;
}

// 展示用：比例转数字满刻度百分比，保留一位小数。
export function percent(level) { return Math.round(level * 1000) / 10; }
