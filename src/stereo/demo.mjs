import {fps} from './constants.mjs';
import {renderHalf} from './demo-scene.mjs';

// 演示片共 80 帧（3.2 秒）。镜内偏移 d 表示：左眼第 j 帧的同刻画面
// 出现在右眼第 j+d 个文件帧（d=+1 右眼早一帧，d=-1 晚一帧，d=0 同步）。
const shots = [
  // 镜一：同步，板号 7，板单向移动 → 只有 offset=0 能逐帧对上。
  {frames: 20, scene: 0, offset: 0, boards: [
    {id: 7, x0: 50, y0: 28, vx: 3.0, vy: 1.6, parallax: 14}
  ]},
  // 镜二：右眼早一帧（offset=+1），板号 3。
  {frames: 20, scene: 1, offset: 1, boards: [
    {id: 3, x0: 120, y0: 30, vx: -2.6, vy: 2.0, parallax: 10}
  ]},
  // 镜三：右眼晚一帧（offset=-1），板号 1 与镜五重复，部分帧角标不全。
  // 首帧同刻右画面落在镜二尾部（边界另一侧），核实属本镜后配回。
  {frames: 20, scene: 2, offset: -1, boards: [
    {id: 1, x0: 48, y0: 60, vx: 2.4, vy: -1.0, parallax: 18,
      corners: {topRight: false}, glyph: true}
  ]},
  // 镜四：板静止，三种偏移给出同一画面 → 镜内无法唯一确认，整镜待核。
  {frames: 12, scene: 3, offset: 0, boards: [
    {id: 9, x0: 96, y0: 36, static: true, parallax: 12}
  ]},
  // 镜五：同步，复用镜三板号 1；末帧右眼原帧缺失 → 该帧待核，其余帧确认。
  {frames: 8, scene: 2, offset: 0, missingRight: 1, boards: [
    {id: 1, x0: 60, y0: 32, vx: 2.8, vy: 1.8, parallax: 16}
  ]}
];

export function demoShots() {
  let cursor = 0;
  return shots.map(shot => {
    const spec = {...shot, from: cursor};
    cursor += shot.frames;
    return spec;
  });
}

// 全幅 = 左眼当前文件帧 + 右眼当前文件帧；右帧缺失时右半幅留黑。
function compose(leftHalf, rightHalf, index, height) {
  const halfWidth = leftHalf.width;
  const width = halfWidth * 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    data.set(leftHalf.data.subarray(y * halfWidth * 4, (y + 1) * halfWidth * 4), y * width * 4);
    if (rightHalf) {
      data.set(rightHalf.data.subarray(y * halfWidth * 4, (y + 1) * halfWidth * 4),
        (y * width + halfWidth) * 4);
    }
  }
  return {index, width, height, data};
}

export function stereoDemo() {
  const specs = demoShots();
  const total = specs.reduce((sum, part) => sum + part.frames, 0);
  const ownerOf = frameIndex => specs.find(part => frameIndex >= part.from && frameIndex < part.from + part.frames);

  // 先逐镜生成“拍摄时刻 → 左右半幅”。同刻两眼几何除水平视差外严格相同。
  const leftEye = new Array(total);
  const rightEye = new Array(total).fill(null);
  for (const spec of specs) {
    for (let local = 0; local < spec.frames; local++) {
      const captureMoment = spec.from + local;
      leftEye[captureMoment] = renderHalf(spec, captureMoment, 'left');
      // 同刻画面在右眼文件序列中的位置 = 拍摄时刻 + offset。
      const rightFileIndex = captureMoment + spec.offset;
      const isMissing = spec.missingRight && local >= spec.frames - spec.missingRight;
      if (!isMissing && rightFileIndex >= 0 && rightFileIndex < total) {
        rightEye[rightFileIndex] = renderHalf(spec, captureMoment, 'right');
      }
    }
  }
  const frames = leftEye.map((leftHalf, index) => compose(leftHalf, rightEye[index], index, leftHalf.height));
  return {frames, duration: total / fps};
}
