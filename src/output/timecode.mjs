export function timecode(value) {
  const millis = Math.round(value*1000);
  return [Math.floor(millis/60000),Math.floor(millis/1000)%60].map(num => String(num).padStart(2,'0')).join(':') + '.' + String(millis%1000).padStart(3,'0');
}
