import {node} from './dom.mjs';
import {timecode} from '../output/timecode.mjs';

export function reviewPanel(target, review, jump) {
  if (!review) {
    target.replaceChildren(node('p', '指定 VP8 WebM 成片与 48 kHz 单声道 16 位 PCM WAV 伴音后开始复核。'));
    return;
  }
  const sections = [
    node('h3', `声画配对（${review.pairs.length} 对）`),
    pairsBlock(review.pairs, jump),
    node('h3', `未配对的声音接点（${review.unpairedSounds.length}）`),
    soundBlock(review.unpairedSounds, jump),
    node('h3', `未配对的已核画面（${review.unpairedPictures.length}）`),
    pictureBlock(review.unpairedPictures, jump),
    node('h3', `待核粗切点（${review.pending.length}）`),
    pendingBlock(review.pending, jump)
  ];
  target.replaceChildren(...sections);
}

function pairsBlock(pairs, jump) {
  if (!pairs.length) return node('p', '没有满足条件的声画配对。');
  const list = node('div');
  list.className = 'review-list';
  for (const pair of pairs) {
    const row = node('button');
    row.type = 'button';
    row.className = 'review-row paired';
    const delay = pair.lead === 'sound'
      ? `声音领先 ${pair.gap.toFixed(2)} 秒`
      : `声音滞后 ${pair.gap.toFixed(2)} 秒`;
    row.append(
      node('strong', `画面 ${timecode(pair.picture.time)}`),
      node('span', `声音 ${timecode(pair.sound.time)}`),
      node('span', delay)
    );
    row.addEventListener('click', () => jump({picture:pair.picture.time, sound:pair.sound.time}));
    list.append(row);
  }
  return list;
}

function soundBlock(sounds, jump) {
  if (!sounds.length) return node('p', '无。');
  const list = node('div');
  list.className = 'review-list';
  for (const sound of sounds) {
    const row = node('button');
    row.type = 'button';
    row.className = 'review-row';
    const label = sound.direction === 'up' ? '转响' : '转静';
    row.append(node('strong', timecode(sound.time)), node('span', label), node('span', `${sound.left.join('% / ')}% → ${sound.right.join('% / ')}%`));
    row.addEventListener('click', () => jump({sound:sound.time}));
    list.append(row);
  }
  return list;
}

function pictureBlock(pictures, jump) {
  if (!pictures.length) return node('p', '无。');
  const list = node('div');
  list.className = 'review-list';
  for (const item of pictures) {
    const row = node('button');
    row.type = 'button';
    row.className = 'review-row';
    row.append(node('strong', timecode(item.contact.time)), node('span', `粗切采样 ${timecode(item.time)}`), node('span', `跳变得分 ${Math.round(item.contact.score * 100)}%`));
    row.addEventListener('click', () => jump({picture:item.contact.time}));
    list.append(row);
  }
  return list;
}

function pendingBlock(pending, jump) {
  if (!pending.length) return node('p', '无。');
  const list = node('div');
  list.className = 'review-list';
  for (const item of pending) {
    const row = node('button');
    row.type = 'button';
    row.className = 'review-row pending';
    row.append(node('strong', timecode(item.time)), node('span', '待核'), node('span', item.reason));
    row.addEventListener('click', () => jump({picture:item.time}));
    list.append(row);
  }
  return list;
}
