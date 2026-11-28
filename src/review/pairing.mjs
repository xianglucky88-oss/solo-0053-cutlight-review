const maxGap = 0.8;

// 声画接点配对：每个接点最多配一次，声画时刻均按对单调递增，时差至多 0.80 秒。
// 先使配对数量最多，再选绝对时差总和最小；仍并列则从第一对起依次取画面、声音时刻较早者。
export function pairContacts(pictures, sounds) {
  const image = pictures.filter(item => item.status === 'confirmed' && item.contact);
  const voice = sounds;
  const rows = image.length;
  const cols = voice.length;
  const memo = new Map();

  function solve(row, column) {
    if (row === rows || column === cols) return {count:0, total:0, pairs:[]};
    const key = row * (cols + 1) + column;
    const cached = memo.get(key);
    if (cached) return cached;
    const skipImage = solve(row + 1, column);
    const skipVoice = solve(row, column + 1);
    const picture = image[row].contact;
    const sound = voice[column];
    const gap = Math.abs(picture.time - sound.time);
    const take = gap <= maxGap ? attach(solve(row + 1, column + 1), picture, sound, gap) : null;
    const result = choose(take, choose(skipImage, skipVoice));
    memo.set(key, result);
    return result;
  }

  const best = solve(0, 0);
  const pairedPictures = new Set(best.pairs.map(pair => pair.picture.index));
  const pairedSounds = new Set(best.pairs.map(pair => pair.sound.time));
  return {
    pairs:best.pairs,
    unpairedPictures:image.filter(item => !pairedPictures.has(item.contact.index)),
    unpairedSounds:voice.filter(sound => !pairedSounds.has(sound.time)),
    pending:pictures.filter(item => item.status === 'pending')
  };
}

function attach(rest, picture, sound, gap) {
  return {
    count:rest.count + 1,
    total:rest.total + gap,
    pairs:[{picture, sound, gap, lead:sound.time < picture.time ? 'sound' : 'picture'}, ...rest.pairs]
  };
}

function choose(a, b) {
  if (!a) return b;
  if (a.count !== b.count) return a.count > b.count ? a : b;
  if (Math.abs(a.total - b.total) > 1e-9) return a.total < b.total ? a : b;
  return lexicographic(a.pairs, b.pairs) <= 0 ? a : b;
}

// 字典序：依次比较画面时刻，相同再比声音时刻。
function lexicographic(a, b) {
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index++) {
    const pictureGap = a[index].picture.time - b[index].picture.time;
    if (Math.abs(pictureGap) > 1e-9) return pictureGap;
    const soundGap = a[index].sound.time - b[index].sound.time;
    if (Math.abs(soundGap) > 1e-9) return soundGap;
  }
  return a.length - b.length;
}
