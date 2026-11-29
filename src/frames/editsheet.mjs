const timePattern = /^(?:(\d+):)?(?:(\d+):)?(\d+(?:\.\d+)?)$/;

export function parseTime(value) {
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  const match = timePattern.exec(text);
  if (!match) throw new Error(`无法识别剪辑单时刻：${text}`);
  const [, first, second, last] = match;
  const seconds = Number(last);
  if (second === undefined) return first === undefined ? seconds : Number(first) * 60 + seconds;
  return Number(first) * 3600 + Number(second) * 60 + seconds;
}

function absentWord(value) {
  return /^(absent|none|null|-|—|无|撤下|空)$/i.test(String(value).trim());
}

function rectFrom(entry) {
  if (!entry) return null;
  if (entry.rect === null || entry.present === false || entry.visible === false) return null;
  const rect = entry.rect ?? entry;
  if (rect.x === undefined || rect.y === undefined || rect.width === undefined || rect.height === undefined) return null;
  const values = ['x', 'y', 'width', 'height'].map(key => Number(rect[key]));
  if (!values.every(Number.isFinite)) throw new Error('剪辑单里的矩形缺少有效的 x、y、宽、高。');
  return {x:values[0], y:values[1], width:values[2], height:values[3]};
}

function normalizeEntry(entry) {
  if (Array.isArray(entry)) {
    if (entry.length === 1 && absentWord(entry[0])) return {time:null, rect:null};
    return {time:parseTime(entry[0]), rect:rectFrom({x:entry[1], y:entry[2], width:entry[3], height:entry[4]}), opacity:entry[5]};
  }
  return {time:parseTime(entry.time), rect:rectFrom(entry), opacity:entry.opacity ?? entry.alpha};
}

function splitLine(line) {
  return line.replace(/\t/g, ' ').split(/[ ,;]+/).filter(Boolean);
}

function parseText(text) {
  const entries = [];
  let width;
  let height;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const size = /^(?:size|画面|画幅)\s*[:=]?\s*(\d+)\s*[x×*]\s*(\d+)$/i.exec(line)
      ?? /(?:^|\s)width\s*=\s*(\d+)\s+height\s*=\s*(\d+)/i.exec(line);
    if (size) { [width,height] = [Number(size[1]),Number(size[2])]; continue; }
    const tokens = splitLine(line);
    if (tokens.length < 2) throw new Error(`无法识别剪辑单行：${raw}`);
    const time = parseTime(tokens[0]);
    const rest = tokens.slice(1);
    if (rest.length === 1 && absentWord(rest[0])) { entries.push({time, rect:null}); continue; }
    let numbers = rest;
    if (rest.length === 1) numbers = rest[0].split(/[,x×:]/);
    if (numbers.length !== 4 && numbers.length !== 5) throw new Error(`剪辑单行需要四个矩形数值：${raw}`);
    const [x,y,widthOfRect,heightOfRect] = numbers.map(Number);
    const opacity = numbers.length === 5 ? Number(numbers[4]) : undefined;
    entries.push({time, rect:{x,y,width:widthOfRect,height:heightOfRect}, opacity});
  }
  return {width, height, entries};
}

export function parseSheet(text) {
  const trimmed = String(text).trim();
  if (!trimmed) return {entries:[], width:undefined, height:undefined};
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const data = JSON.parse(trimmed);
    const entries = Array.isArray(data) ? data : data.entries ?? data.windows ?? data.rows ?? data.records ?? data.shots;
    if (!Array.isArray(entries)) throw new Error('剪辑单 JSON 需要 entries 数组。');
    return {
      width:data.width === undefined ? undefined : Number(data.width),
      height:data.height === undefined ? undefined : Number(data.height),
      entries:entries.map(normalizeEntry)
    };
  }
  return parseText(trimmed);
}

export function normalizeSheet(source, fallbackWidth, fallbackHeight) {
  const parsed = source && typeof source === 'object' && !Array.isArray(source) && Array.isArray(source.entries)
    ? {width:source.width, height:source.height, entries:source.entries.map(normalizeEntry)}
    : Array.isArray(source)
      ? {width:undefined, height:undefined, entries:source.map(normalizeEntry)}
      : parseSheet(source ?? '');
  const width = Number(parsed.width ?? fallbackWidth);
  const height = Number(parsed.height ?? fallbackHeight);
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    throw new Error('剪辑单缺少有效的原画幅宽高。');
  }
  if (fallbackWidth && Number(parsed.width) && Number(parsed.width) !== fallbackWidth) throw new Error('剪辑单画幅宽度与片源不一致。');
  if (fallbackHeight && Number(parsed.height) && Number(parsed.height) !== fallbackHeight) throw new Error('剪辑单画幅高度与片源不一致。');
  const entries = parsed.entries
    .map(entry => ({...entry, time:Number(entry.time)}))
    .filter(entry => Number.isFinite(entry.time) && entry.time >= 0)
    .sort((a,b) => a.time-b.time);
  const limit = width * height / 4 + 1e-6;
  let size = null;
  for (const entry of entries) {
    if (entry.opacity !== undefined && Number(entry.opacity) !== 1) throw new Error('剪辑单中的小窗必须完全不透明。');
    if (!entry.rect) continue;
    const {x,y,width:rectWidth,height:rectHeight} = entry.rect;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(rectWidth) || !Number.isFinite(rectHeight)
      || rectWidth <= 0 || rectHeight <= 0) throw new Error('剪辑单中的小窗矩形无效。');
    if (x < 0 || y < 0 || x+rectWidth > width || y+rectHeight > height) throw new Error('剪辑单中的小窗超出原画幅。');
    if (rectWidth*rectHeight > limit) throw new Error('剪辑单中的小窗超过原画幅四分之一。');
    if (!size) size = {width:rectWidth, height:rectHeight};
    else if (rectWidth !== size.width || rectHeight !== size.height) throw new Error('剪辑单中的小窗尺寸前后不一致。');
  }
  return {width, height, entries, size};
}

export function windowAt(sheet, time) {
  let low = 0;
  let high = sheet.entries.length - 1;
  let found = null;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (sheet.entries[middle].time <= time + 1e-9) { found = sheet.entries[middle]; low = middle + 1; }
    else high = middle - 1;
  }
  return found?.rect ?? null;
}
