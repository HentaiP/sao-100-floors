// 團長的鎧甲與裙子（層主 2026-12-24：太粗糙，照 boss.md 的概念圖細化）。造型與尺寸量自團長的三面圖，規格在 floors/floor-093/boss.md §10「盔甲與衣物」：
//   頸甲五片外翻的萼片、肩甲三層花瓣、胸甲一整片弧面加中央直稜、腰三道 V 形甲片、裙甲左右分開、手腳一節一節、尖頭平底的鐵靴、四片開衩的墨紫長布。
// 翼、光環、劍與骨架仍是正式 Demo 的團長（models/captain.mjs，建模時要帶 noSkirt）。甲片怎麼打、亮邊與磨痕怎麼畫在 captain-forge.mjs；
// 臉在 captain-face.mjs，頭髮在 captain-hair.mjs。座標：1 單位 1 公尺，腳底 y = 0，臉朝 +z，她的左手邊是 +x，雙手垂直放下。
import * as THREE from 'three';
import { mix, smooth, clamp } from '../core/math.mjs';
import { Forge, hull, forgeMaterial, lin, step, cusp, UNDER, CLOTH } from './captain-forge.mjs';
import { Soup, tube, V, neckW } from './armour-kit.mjs';
import { neck } from './head.mjs';
import { buildCaptainFace, DROP } from './captain-face.mjs';
import { buildCaptainHair } from './captain-hair.mjs';

const { sin, cos, PI, max, min, abs, pow, sign } = Math,
  SIDES = [
    ['Left', 1],
    ['Right', -1],
  ],
  SUIT = lin('#1b1b21'), // 關節底下的內襯
  LEATHER = lin('#3a2d27'),
  VIOLET = lin('#2e2836'),
  // 肩關節離中線多遠。骨架原本是 0.178，肩膀比三面圖寬一截；手要到的位置不變，只有肩膀往內收（core/joints.mjs 讀 cap.shoulder）
  SHOULDER = 0.15,
  AZ = -0.005; // 手臂在前後方向的位置

/* ---------- 軀幹的外形：[高, 半寬, 前緣, 後緣] ---------- */
const TRUNK = hull(
    [
      [1.138, 0.0905, 0.096, -0.079],
      [1.152, 0.085, 0.0905, -0.079],
      [1.166, 0.0838, 0.0892, -0.081],
      [1.186, 0.0848, 0.0895, -0.086],
      [1.21, 0.0905, 0.095, -0.093],
      [1.235, 0.0985, 0.103, -0.1],
      [1.26, 0.1055, 0.1105, -0.105],
      [1.285, 0.11, 0.1155, -0.108],
      [1.31, 0.1115, 0.1155, -0.109],
      [1.335, 0.11, 0.109, -0.108],
      [1.36, 0.106, 0.096, -0.104],
      [1.384, 0.0985, 0.077, -0.097],
      [1.404, 0.087, 0.06, -0.089],
      [1.419, 0.072, 0.047, -0.081],
      [1.432, 0.054, 0.037, -0.073],
    ],
    { n: 2.35, mid: 0.5 },
  ),
  // 胸甲中央一道直稜
  chest = (a, y, off = 0) => {
    const p = TRUNK(a, y, off);
    p[2] += cos(a) > 0 ? 0.0042 * max(0, 1 - abs(p[0]) / 0.017) * step(1.142, 1.17, y) * step(1.4, 1.36, y) : 0;
    return p;
  },
  // 腰以下一片壓一片，整體像鐘一樣往外張
  BELL = hull(
    [
      [0.86, 0.207, 0.124, -0.152],
      [0.93, 0.187, 0.121, -0.139],
      [0.997, 0.163, 0.117, -0.124],
      [1.067, 0.1315, 0.111, -0.104],
      [1.114, 0.1045, 0.1005, -0.088],
      [1.142, 0.09, 0.0915, -0.081],
      [1.17, 0.0815, 0.086, -0.079],
    ],
    { n: 2.25, mid: 0.45 },
  );
const W1 = [
    ['Chest', 0.45],
    ['Spine', 0.55],
  ],
  W2 = [
    ['Spine', 0.55],
    ['Hips', 0.45],
  ],
  W3 = [
    ['Spine', 0.1],
    ['Hips', 0.9],
  ],
  hipW = (x, y) => {
    const k = step(0.99, 0.86, y) * 0.34,
      L = step(-0.04, 0.04, x);
    return [
      ['Hips', 1 - k],
      ['LeftUpLeg', k * L],
      ['RightUpLeg', k * (1 - L)],
    ];
  };

function torso(F) {
  // 內襯：只在肩窩與腰的縫裡看得到
  F.sheet(
    20,
    9,
    (u, v) => TRUNK((u - 0.5) * PI * 2, mix(1.428, 1.1, v), -0.006),
    (x, y) => [
      ['Chest', step(1.13, 1.2, y)],
      ['Spine', 1 - step(1.13, 1.2, y)],
    ],
    { wrap: true, on: '', kind: UNDER, tint: SUIT, thick: 0 },
  );
  // 背甲在下、胸甲在上，兩側相接。腋下往下挖，手臂才抬得起來
  const arm = a => 0.118 * pow(abs(sin(a)), 8),
    low = c => a => 1.155 - 0.0145 * cusp(a, c, 1.15, 1.15),
    tucked = y => mix(0.35, 1, step(1.412, 1.372, y));
  F.sheet(
    34,
    15,
    (u, v) => {
      const a = PI + (u - 0.5) * 3.3;
      return TRUNK(a, mix(1.431 - arm(a), low(PI)(a), v), -0.0014);
    },
    'Chest',
    { on: 'lrb', keel: 0.5, ao: (u, v) => tucked(1.43 - v * 0.28) },
  );
  F.sheet(
    44,
    18,
    (u, v) => {
      const a = (u - 0.5) * 3.16;
      return chest(a, mix(1.4205 - arm(a), low(0)(a), v));
    },
    'Chest',
    { on: 'lrb', keel: 0.5, ao: (u, v) => tucked(1.43 - v * 0.28) },
  );
  // 護喉：兩片 V 字，壓在胸甲上面
  for (const [y0, side, tip, off] of [
    [1.418, 1.395, 0.044, 0.0034],
    [1.4225, 1.4135, 0.032, 0.0066],
  ])
    F.sheet(
      30,
      5,
      (u, v) => {
        const a = (u - 0.5) * 2.9;
        return chest(a, mix(y0, side - tip * cusp(a, 0, 1.02, 1.12), v), off);
      },
      'Chest',
      { on: 'b', keel: 0.5, ao: (u, v) => mix(0.3, 1, step(0.1, 0.5, v)) },
    );
}

/* ---------- 頸甲：五片萼片圍成立領，尖端微微外翻，正面留一道 V 口 ---------- */
const COLLAR = hull(
  [
    [1.414, 0.0545, 0.0425, -0.0735],
    [1.428, 0.0505, 0.0378, -0.071],
    [1.444, 0.0462, 0.0345, -0.0702],
    [1.466, 0.0452, 0.0335, -0.0714],
  ],
  { n: 2.05, mid: 0.5 },
);
function collar(F) {
  const sepal = (c, w, off, top) =>
    F.sheet(
      14,
      7,
      (u, v) => {
        const q = u * 2 - 1,
          t = 1 - v,
          [y1, tip] = top(q);
        return COLLAR(c + q * w, mix(1.416, y1, t), off + (0.0025 + 0.0075 * tip) * t * t);
      },
      'Chest',
      { on: 'lrt', keel: 0.5, ao: (u, v) => mix(0.45, 1, step(1, 0.7, v)), thick: 0.0028 },
    );
  const point = (tip, valley) => q => {
    const k = 1 - pow(abs(q), 1.5);
    return [mix(valley, tip, k), k];
  };
  sepal(PI, 0.95, 0, point(1.4655, 1.452));
  for (const s of [1, -1]) sepal(s * 1.74, 0.74, 0.0022, point(1.468, 1.451));
  // 正面兩片：靠中間那一側低下去，合起來是 V 口
  for (const s of [1, -1])
    sepal(s * 0.62, 0.61, 0.0046, q => {
      const e = (q * s + 1) / 2; // 0 在正中央
      return [1.4255 + 0.0375 * pow(smooth(e / 0.8), 0.75) - 0.012 * step(0.8, 1, e), step(0.2, 0.75, e) * step(1, 0.8, e)];
    });
}

/* ---------- 腰：三道 V 形甲片，往下接左右分開的裙甲 ---------- */
function waist(F) {
  const under = (u, v) => mix(0.22, 1, step(0.06, 0.5, v)),
    slide = v => mix(-0.0045, 0.0015, smooth(v * 1.4)),
    dip = (a, f, b) => f * cusp(a, 0, 1.2, 1.12) + b * cusp(a, PI, 1.25, 1.12);
  const ring = (y0, y1, f, b, off, w) =>
    F.sheet(
      48,
      5,
      (u, v) => {
        const a = (u - 0.5) * PI * 2;
        return BELL(a, mix(y0, y1 - dip(a, f, b), v), off + slide(v));
      },
      w,
      { wrap: true, on: 'b', keel: [0.5, 0, 1], ao: under },
    );
  ring(1.17, 1.1145, 0.0185, 0.019, 0, () => W1);
  // 第二道：正面中央一小片在下，兩側的一整圈從後面繞過來壓住它
  F.sheet(
    18,
    4,
    (u, v) => {
      const a = (u - 0.5) * 1.7;
      return BELL(a, mix(1.125, 1.069 - 0.027 * cusp(a, 0, 1.2, 1.12), v), slide(v));
    },
    () => W2,
    { on: 'b', keel: 0.5, ao: under },
  );
  const round = (y0, y1, x0, x1, off, w, back) =>
    F.sheet(
      46,
      5,
      (u, v) => {
        const y = mix(y0, y1, v),
          a = mix(BELL.aim(mix(x0, x1, v), y), PI * 2 - BELL.aim(mix(x0, x1, v), y), u),
          side = min(a, PI * 2 - a);
        return BELL(a, mix(y0, y1 + 0.017 * step(1, 0.4, side) - back * cusp(a, PI, 1.25, 1.12), v), off + slide(v));
      },
      w,
      { on: 'lrb', keel: 0.5, ao: under },
    );
  round(1.123, 1.0655, 0.046, 0.067, 0.0042, () => W2, 0.024);
  round(1.078, 0.997, 0.046, 0.072, 0.0025, () => W3, 0.024);
  // 裙甲：左右各一大片，正面與背面留空，跨步時布從這裡出來
  for (const s of [1, -1])
    F.sheet(
      24,
      9,
      (u, v) => {
        const y = mix(1.046, 0.912, v),
          a = mix(BELL.aim(mix(0.04, 0.085, v), y), BELL.aim(mix(0.05, 0.075, v), y, true), u);
        return BELL(s * a, mix(1.046, 0.876 + 0.038 * pow(abs(a - 1.6) / 1.2, 1.25), v), 0.001 + slide(v));
      },
      hipW,
      { on: 'lrb', ao: under, thick: 0.003 },
    );
}

/* ---------- 肩甲：三層、寬而尖的花瓣，中央一道葉脈，邊緣有細小缺口 ---------- */
// 一片花瓣：從 root 到 tip，往 from 的反方向拱起來。W 是半寬
function petal(F, root, tip, W, from, bone, { rise = 0.24, sag = 0.42, nick = 0.0034, on = 'lr', ao = null, stem = 0.6 } = {}) {
  const A = V(...root),
    B = V(...tip),
    chord = B.clone().sub(A),
    L = chord.length(),
    d = chord.clone().normalize(),
    up = A.clone()
      .add(B)
      .multiplyScalar(0.5)
      .sub(V(...from));
  up.addScaledVector(d, -up.dot(d)).normalize();
  const c = new THREE.CubicBezierCurve3(
      A,
      A.clone()
        .addScaledVector(chord, 0.28)
        .addScaledVector(up, L * rise * 1.15),
      A.clone()
        .addScaledVector(chord, 0.74)
        .addScaledVector(up, L * rise * 0.95),
      B,
    ),
    side = up.clone().cross(d).normalize(),
    wide = t => (stem + (1 - stem) * smooth(t / 0.38)) * pow(max(0, 1 - pow(t, 3.4)), 0.86);
  F.sheet(
    8,
    12,
    (u, v) => {
      const q = u * 2 - 1,
        p = c.getPoint(v),
        n = side.clone().cross(c.getTangent(v)).normalize(),
        w = W * wide(v);
      if (n.dot(up) < 0) n.negate();
      return p
        .addScaledVector(side, q * w)
        .addScaledVector(n, -sag * pow(abs(q), 1.65) * w)
        .toArray();
    },
    bone,
    { on, keel: 0.5, out: from, nick, thick: 0.0022, ao: ao || ((u, v) => mix(0.25, 1, step(0.08, 0.5, v))) },
  );
}
function pauldrons(F) {
  for (const [side, s] of SIDES) {
    const X = ([x, y, z]) => [s * x, y, z + AZ],
      arm = side + 'Arm',
      by = k => () => [
        [arm, k],
        ['Chest', 1 - k],
      ];
    // 肩窩的內襯
    F.sheet(
      14,
      8,
      (u, v) => {
        const a = u * PI * 2,
          h = v * PI;
        return [s * SHOULDER + sin(a) * sin(h) * 0.045, 1.362 + cos(h) * 0.045, AZ + cos(a) * sin(h) * 0.045];
      },
      by(0.6),
      { wrap: true, on: '', kind: UNDER, tint: SUIT, thick: 0, out: [s * SHOULDER, 1.375, AZ] },
    );
    // [髮根般的起點, 尖端, 半寬]。由下層到上層；前後各兩片，正中一片朝外
    for (const [k, y0, list] of [
      [
        0.95,
        1.25,
        [
          [[0.128, 1.35, 0.038], [0.143, 1.18, 0.076], 0.035],
          [[0.158, 1.352, 0.03], [0.186, 1.176, 0.062], 0.043],
          [[0.168, 1.354, 0], [0.214, 1.156, 0], 0.052],
        ],
      ],
      [
        0.72,
        1.3,
        [
          [[0.112, 1.39, 0.036], [0.146, 1.246, 0.092], 0.04],
          [[0.142, 1.394, 0.028], [0.212, 1.238, 0.072], 0.049],
          [[0.15, 1.398, 0], [0.252, 1.22, 0], 0.06],
        ],
      ],
      [
        0.3,
        1.32,
        [
          [[0.09, 1.421, 0.018], [0.196, 1.32, 0.078], 0.052],
          [[0.078, 1.431, 0], [0.274, 1.314, 0], 0.066],
        ],
      ],
    ])
      for (const [a, b, w] of list)
        for (const f of a[2] ? [1, -1] : [1])
          petal(
            F,
            X([a[0], a[1], a[2] * f]),
            X([b[0], b[1], b[2] * f]),
            w,
            X([k < 0.5 ? 0.12 : 0.14, y0, 0]),
            by(k),
            k < 0.5 ? { rise: 0.2, stem: 0.86, ao: (u, v) => mix(0.55, 1, step(0, 0.25, v)) } : { rise: 0.17 },
          );
  }
}

/* ---------- 手臂與手 ---------- */
// slim：三面圖的手腳比骨架細
const limb = (x, z, R, slim = 1, n = 2.05) => {
  const S = hull(
    R.map(([y, w, f = w, b = f]) => [y, w * slim, f * slim, -b * slim]),
    { n, mid: 0.5 },
  );
  return (a, y, off) => {
    const p = S(a, y, off);
    return [p[0] + x, y, p[2] + z];
  };
};
function arms(F) {
  for (const [side, s] of SIDES) {
    const x = s * SHOULDER,
      out = (s * PI) / 2,
      arm = side + 'Arm',
      fore = side + 'ForeArm',
      both = (x, y) => [
        [arm, step(1.07, 1.16, y)],
        [fore, 1 - step(1.07, 1.16, y)],
      ],
      O = { out: [x, null, AZ] },
      // 一圈或一段甲：a0、a1 是相對外側的角度
      band = (S, half, y0, y1, bone, o = {}) =>
        F.sheet(
          o.nu || 26,
          o.nv || 4,
          (u, v) => {
            const a = out + (u - 0.5) * 2 * half;
            return S(
              a,
              mix(typeof y0 === 'function' ? y0(a) : y0, typeof y1 === 'function' ? y1(a) : y1, v),
              (o.off || 0) + (o.flare || 0) * v,
            );
          },
          bone,
          {
            wrap: half >= PI,
            on: half >= PI ? 'b' : 'lrb',
            keel: 0.5,
            ao: (u, v) => mix(0.3, 1, step(0.04, 0.42, v)),
            ...O,
            ...o,
          },
        );
    // 內襯：肘彎有幾道皺褶
    const sleeve = limb(
      x,
      AZ,
      [
        [0.88, 0.0285],
        [0.95, 0.0315],
        [1.04, 0.039],
        [1.12, 0.0385],
        [1.24, 0.042],
        [1.38, 0.044],
      ],
      0.88,
    );
    F.sheet(
      14,
      26,
      (u, v) => {
        const y = mix(1.385, 0.885, v);
        return sleeve((u - 0.5) * PI * 2, y, 0.0022 * sin(y * 330 + sin(u * 12) * 1.6) * step(0.06, 0, abs(y - 1.125)));
      },
      both,
      { wrap: true, on: '', kind: UNDER, tint: SUIT, thick: 0, ...O },
    );
    // 上臂兩道
    const upper = limb(
      x,
      AZ,
      [
        [1.15, 0.0485],
        [1.2, 0.0475],
        [1.27, 0.0475],
      ],
      0.88,
    );
    band(upper, PI, 1.21, a => 1.162 - 0.014 * cusp(a, out, 1.1), arm, { off: -0.002, flare: 0.0025 });
    band(upper, PI, 1.26, a => 1.202 - 0.014 * cusp(a, out, 1.1), arm, { off: 0.0005, flare: 0.0025 });
    // 肘甲：上下兩片，外側收成尖角
    const elbow = limb(
      x,
      AZ,
      [
        [1.04, 0.046],
        [1.075, 0.0495],
        [1.105, 0.0535],
        [1.13, 0.0545],
        [1.165, 0.0525],
        [1.19, 0.0535],
      ],
      0.88,
    );
    const near = a => smooth(abs(Math.atan2(sin(a - out), cos(a - out))) / 2.5 - 0.35);
    band(
      elbow,
      2.5,
      a => 1.098 + 0.008 * cusp(a, out, 1) - 0.012 * near(a),
      a => 1.06 - 0.017 * cusp(a, out, 1.05) + 0.008 * near(a),
      fore,
      { off: 0.0005, flare: 0.003 },
    );
    band(
      elbow,
      2.35,
      a => 1.139 + 0.036 * cusp(a, out, 1.05, 1.15) - 0.018 * near(a),
      a => 1.098 - 0.014 * cusp(a, out, 1.05) + 0.01 * near(a),
      both,
      { off: 0.003, flare: 0.0025, on: 'lrtb', ao: null, nv: 6 },
    );
    // 前臂甲：一整片，外側一道稜，上緣是尖角
    const fo = limb(
        x,
        AZ,
        [
          [0.915, 0.0318],
          [0.95, 0.0325],
          [0.985, 0.036],
          [1.02, 0.0405],
          [1.055, 0.0435],
          [1.09, 0.0445],
        ],
        0.88,
      ),
      ridge = (a, y, off) => {
        const p = fo(a, y, off),
          k = 0.0036 * max(0, 1 - abs(Math.atan2(sin(a - out), cos(a - out))) / 0.42);
        p[0] += s * k;
        return p;
      };
    band(ridge, PI, a => 1.058 + 0.022 * cusp(a, out, 1.25, 1.1), 0.922, fore, { on: 'tb', ao: null, nv: 9, nu: 30 });
    // 護腕外翻
    const cuff = limb(
      x,
      AZ,
      [
        [0.89, 0.0425],
        [0.906, 0.0385],
        [0.925, 0.0355],
        [0.95, 0.0345],
      ],
      0.88,
    );
    band(
      cuff,
      PI,
      a => 0.944 + 0.006 * cusp(a, out, 1),
      a => 0.9 - 0.008 * cusp(a, out, 1.1),
      fore,
      { on: 'tb', ao: null },
    );
    hand(F, s, x, side + 'Hand');
  }
}
// 手背一片帶四道稜的扇形甲，手指一節一節。右手握住劍柄（軸線是 z），左手自然張開
function hand(F, s, x, bone) {
  const grip = s < 0,
    P = (dx, y, z) => [x + s * dx, y, AZ + z],
    O = { out: [x, 0.86, AZ] };
  // 掌骨一整圈，手背那一面四道稜；掌心貼一塊磨薄的皮革
  const palm = (a, v, off = 0) => {
    const c = cos(a),
      n = sin(a),
      k = pow(pow(abs(c), 2.6) + pow(abs(n), 2.6), -1 / 2.6);
    return P(
      0.004 + c * k * (0.0165 + 0.002 * sin(PI * v) + off),
      mix(0.908, 0.834, v) - 0.004 * c,
      n * k * (mix(0.027, 0.0375, v) + off),
    );
  };
  F.sheet(20, 5, (u, v) => palm((u - 0.5) * PI * 2, v), bone, { wrap: true, on: 'tb', keel: [0.41, 0.47, 0.53, 0.59], ...O });
  F.sheet(
    20,
    1,
    (u, v) => {
      const a = (u - 0.5) * PI * 2,
        p = palm(a, 1),
        c = P(0.004, 0.834, 0);
      return p.map((q, i) => mix(q, c[i], v));
    },
    bone,
    { wrap: true, on: '', kind: UNDER, tint: SUIT, thick: 0, out: [x, 0.9, AZ] },
  );
  F.sheet(6, 4, (u, v) => palm(PI + (u - 0.5) * 1.5, mix(0.18, 0.95, v), 0.0012), bone, {
    on: '', kind: UNDER,
    tint: grip ? LEATHER : SUIT,
    thick: 0,
    ...O,
  });
  const digit = (pts, r, cuts) => {
    const c = new THREE.CatmullRomCurve3(
      pts.map(p => V(...p)),
      false,
      'centripetal',
    );
    cuts.slice(1).forEach((b, i) => {
      const a = cuts[i],
        seg = [0, 0.34, 0.67, 1].map(t => c.getPointAt(mix(a, b, t)).toArray()),
        k = 1 - 0.13 * i,
        last = i === cuts.length - 2;
      // 每一節前粗後細，最後一節收成圓的指尖
      F.pipe(
        seg,
        t => r * k * (1.08 - 0.16 * smooth(t * 1.2)) * (last ? Math.sqrt(max(0, 1 - pow(max(0, t - 0.55) / 0.45, 2))) : 1),
        bone,
        { sides: 7, seg: last ? 7 : 4, on: 't', keel: null, thick: 0.0014, ao: (u, v) => mix(0.6, 1, step(0, 0.25, v)) },
      );
    });
  };
  for (let i = 0; i < 4; i++) {
    const z = -0.0318 + i * 0.0212;
    if (grip) {
      const e = [0, 0.001, 0, -0.001][i];
      digit(
        [
          P(0.0215, 0.842, z * 1.06),
          P(0.0285, 0.818 + e, z),
          P(0.0195, 0.7885, z * 0.98),
          P(-0.001, 0.7785, z * 0.97),
          P(-0.0215, 0.789, z * 0.97),
          P(-0.027, 0.81, z * 0.97),
        ],
        0.0104,
        [0, 0.36, 0.7, 1],
      );
    } else {
      const L = [0.86, 1.02, 1.06, 0.95][i];
      digit(
        [
          P(0.0195, 0.842, z * 1.05),
          P(0.0215, 0.812, z * 1.08),
          P(0.0165, 0.842 - 0.058 * L, z * 1.1),
          P(0.0055, 0.842 - 0.083 * L, z * 1.1),
          P(-0.0095, 0.842 - 0.1 * L, z * 1.08),
        ],
        0.0098,
        [0, 0.42, 0.74, 1],
      );
    }
  }
  digit(
    grip
      ? [P(0.004, 0.886, 0.025), P(-0.009, 0.86, 0.041), P(-0.016, 0.834, 0.0415), P(-0.0125, 0.812, 0.037)]
      : [P(0.006, 0.886, 0.026), P(-0.004, 0.858, 0.043), P(-0.011, 0.83, 0.05), P(-0.017, 0.806, 0.049)],
    0.0112,
    [0, 0.55, 1],
  );
}

/* ---------- 腿與鐵靴 ---------- */
function legs(F) {
  for (const [side, s] of SIDES) {
    const x = s * 0.09,
      up = side + 'UpLeg',
      leg = side + 'Leg',
      foot = side + 'Foot',
      O = { out: [x, null, 0] },
      knee = (x, y) => [
        [up, step(0.43, 0.53, y)],
        [leg, 1 - step(0.43, 0.53, y)],
      ],
      band = (S, half, y0, y1, bone, o = {}) =>
        F.sheet(
          o.nu || 28,
          o.nv || 4,
          (u, v) => {
            const a = (u - 0.5) * 2 * half;
            return S(
              a,
              mix(typeof y0 === 'function' ? y0(a) : y0, typeof y1 === 'function' ? y1(a) : y1, v),
              (o.off || 0) + (o.flare || 0) * v,
            );
          },
          bone,
          {
            wrap: half >= PI,
            on: half >= PI ? 'b' : 'lrb',
            keel: 0.5,
            ao: (u, v) => mix(0.3, 1, step(0.04, 0.4, v)),
            ...O,
            ...o,
          },
        );
    const inner = limb(
      x,
      0,
      [
        [0.07, 0.036, 0.04, 0.04],
        [0.2, 0.0385, 0.043, 0.044],
        [0.33, 0.0515, 0.053, 0.063],
        [0.44, 0.0495, 0.056, 0.05],
        [0.52, 0.054, 0.06, 0.052],
        [0.7, 0.0665, 0.069, 0.066],
        [0.92, 0.078, 0.079, 0.08],
      ],
      0.86,
    );
    F.sheet(
      14,
      22,
      (u, v) => inner((u - 0.5) * PI * 2, mix(0.92, 0.075, v), 0),
      (X, y) =>
        y > 0.3
          ? knee(X, y)
          : [
              [leg, step(0.07, 0.13, y)],
              [foot, 1 - step(0.07, 0.13, y)],
            ],
      { wrap: true, on: '', kind: UNDER, tint: SUIT, thick: 0, ...O },
    );
    // 大腿一大片；膝上兩片由下往上壓，上緣是朝上的尖角
    const thigh = limb(
      x,
      0,
      [
        [0.47, 0.0615, 0.0715, 0.053],
        [0.52, 0.0625, 0.0715, 0.0565],
        [0.58, 0.066, 0.0735, 0.0625],
        [0.68, 0.0712, 0.077, 0.069],
        [0.78, 0.0765, 0.0805, 0.075],
        [0.89, 0.0815, 0.084, 0.081],
      ],
      0.86,
    );
    band(thigh, PI, 0.892, 0.596, up, { on: 'b', nv: 9, off: 0 });
    band(thigh, 2.25, a => 0.63 + 0.05 * cusp(a, 0, 1.55, 1.05), 0.552, up, { on: 'lrt', ao: null, nv: 6, off: 0.0028 });
    band(thigh, 2.05, a => 0.538 + 0.046 * cusp(a, 0, 1.5, 1.05), 0.487, knee, { on: 'lrt', ao: null, nv: 5, off: 0.0058 });
    // 膝下兩道，下緣往下尖；裡面墊一圈
    const below = limb(
      x,
      0,
      [
        [0.3, 0.0545, 0.0555, 0.0665],
        [0.36, 0.0585, 0.063, 0.0675],
        [0.4, 0.0585, 0.0665, 0.0625],
        [0.44, 0.058, 0.068, 0.056],
        [0.48, 0.0585, 0.0695, 0.0535],
      ],
      0.86,
    );
    band(below, PI, 0.43, 0.31, leg, { on: '', keel: null, off: -0.001, ao: () => 0.72 });
    band(below, 1.95, 0.44, a => 0.402 - 0.033 * cusp(a, 0, 1.55, 1.05), leg, { off: 0.0022, flare: 0.002 });
    band(below, 1.9, 0.472, a => 0.437 - 0.037 * cusp(a, 0, 1.5, 1.05), leg, { off: 0.0052, flare: 0.002 });
    // 膝蓋：菱形的一片，正中間最高
    const cap = limb(
        x,
        0,
        [
          [0.4, 0.0585, 0.0695, 0.052],
          [0.45, 0.061, 0.0745, 0.052],
          [0.49, 0.0622, 0.0775, 0.052],
          [0.53, 0.0625, 0.0755, 0.054],
          [0.57, 0.0635, 0.0735, 0.056],
        ],
        0.86,
      ),
      boss = (a, y, off) => {
        const p = cap(a, y, off);
        p[2] += 0.0095 * max(0, 1 - abs(a) / 0.7) * max(0, 1 - abs(y - 0.49) / 0.045);
        return p;
      };
    band(
      boss,
      1.72,
      a => 0.503 + 0.042 * cusp(a, 0, 1.45, 1.02),
      a => 0.465 - 0.05 * cusp(a, 0, 1.45, 1.02),
      knee,
      { on: 'lrtb', nv: 10, off: 0.0088, ao: null },
    );
    // 膝蓋兩側的小翼
    for (const k of [1, -1])
      petal(F, [x + k * 0.049, 0.492, 0.026], [x + k * 0.063, 0.5, -0.04], 0.023, [x, 0.49, 0], knee, {
        rise: 0.08, sag: 0.25, nick: 0,
        ao: () => 1,
      });
    // 小腿：正面一道長稜，上緣中間高、兩側低
    const shin = limb(
        x,
        0,
        [
          [0.1, 0.0455, 0.054, 0.05],
          [0.14, 0.0412, 0.0475, 0.0462],
          [0.19, 0.0415, 0.0475, 0.0478],
          [0.25, 0.047, 0.051, 0.0575],
          [0.31, 0.0558, 0.0575, 0.0685],
          [0.36, 0.0595, 0.064, 0.0685],
          [0.41, 0.06, 0.0675, 0.064],
        ],
        0.86,
      ),
      keeled = (a, y, off) => {
        const p = shin(a, y, off);
        if (cos(a) > 0) p[2] += 0.005 * max(0, 1 - abs(a) / 0.5);
        return p;
      };
    band(keeled, PI, a => 0.303 + 0.067 * cusp(a, 0, 1.75, 1.05), 0.112, leg, { on: 'tb', nv: 13, nu: 32, ao: null });
    // 腳踝一道，往下張開蓋住鞋口
    const ankle = limb(
      x,
      0,
      [
        [0.09, 0.0555, 0.069, 0.06],
        [0.12, 0.049, 0.0585, 0.0545],
        [0.15, 0.0448, 0.052, 0.0505],
        [0.19, 0.0445, 0.0515, 0.0505],
      ],
      0.86,
    );
    band(
      ankle,
      2.5,
      a => 0.158 + 0.024 * cusp(a, 0, 1.3, 1.05),
      a => 0.1 + 0.012 * cusp(a, 0, 1.2, 1.2),
      leg,
      { on: 'lrtb', nv: 5, ao: null },
    );
    boot(F, x, foot);
  }
}
// 尖頭鐵靴：四片往腳尖疊過去，鞋底是平的一圈
const LAST = (() => {
  // [z, 半寬, 高]
  const R = [
    [-0.0705, 0.001, 0.006],
    [-0.068, 0.0165, 0.042],
    [-0.06, 0.028, 0.074],
    [-0.03, 0.0365, 0.102],
    [0.01, 0.0385, 0.104],
    [0.045, 0.0405, 0.084],
    [0.08, 0.043, 0.064],
    [0.11, 0.0425, 0.052],
    [0.14, 0.035, 0.041],
    [0.165, 0.0215, 0.028],
    [0.182, 0.008, 0.016],
    [0.189, 0.0012, 0.009],
  ];
  return z => {
    let i = 0;
    while (i < R.length - 2 && z > R[i + 1][0]) i++;
    const t = clamp((z - R[i][0]) / (R[i + 1][0] - R[i][0])),
      g = (k, c) => R[clamp(k, 0, R.length - 1)][c];
    return [1, 2].map(c => {
      const [a, b, d, e] = [g(i - 1, c), g(i, c), g(i + 1, c), g(i + 2, c)];
      return max(0.0008, 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t));
    });
  };
})();
function boot(F, x, bone) {
  const S = (q, z, off) => {
      const [w, h] = LAST(z),
        a = (q * PI) / 2,
        k = pow(pow(abs(sin(a)), 2.4) + pow(abs(cos(a)), 2.1), -1 / 2.25);
      return [x + sin(a) * k * (w + off), 0.007 + cos(a) * k * (h + off) + 0.003 * max(0, 1 - abs(q) / 0.3), z + off * 0.6];
    },
    O = { out: [x, 0.02, 0.04] };
  for (const [z0, z1, point, off] of [
    [0.1, 0.1888, 0, 0],
    [0.062, 0.112, 0.012, 0.0014],
    [0.024, 0.076, 0.012, 0.0028],
    [-0.0695, 0.036, 0.012, 0.0042],
  ])
    F.sheet(
      18,
      off ? 5 : 10,
      (u, v) => {
        const q = u * 2 - 1;
        return S(q, mix(z0, z1 + point * (1 - abs(q)), off === 0.0042 ? v : v), off);
      },
      bone,
      { on: 'lrb', keel: 0.5, ao: (u, v) => (off === 0.0042 ? 1 : mix(0.3, 1, step(0, 0.4, v))), ...O },
    );
  // 鞋底
  const rim = t => {
    const a = t * PI * 2,
      z = mix(-0.072, 0.193, 0.5 - 0.5 * cos(a)),
      [w] = LAST(clamp(z, -0.0695, 0.1885));
    return [x + sign(sin(a)) * (w + 0.0042) * smooth(abs(sin(a)) * 6), z];
  };
  F.sheet(
    40,
    1,
    (u, v) => {
      const [X, z] = rim(u);
      return [X, mix(0.0115, 0, v), z];
    },
    bone,
    { wrap: true, on: 't', ...O },
  );
  F.sheet(
    40,
    1,
    (u, v) => {
      const [X, z] = rim(u);
      return [mix(X, x, v), 0.0004, mix(z, 0.05, v)];
    },
    bone,
    { wrap: true, on: '', kind: UNDER, tint: SUIT, thick: 0, out: [x, 1, 0.05] },
  );
}

/* ---------- 四片開衩的長布：正面、背面各一條窄的，左右各一大片。墨紫，內裡是褪色的粉 ---------- */
// 褶子：寬的凸面、窄的凹溝
const pleat = (u, n, ph) => {
  const w = 0.5 + 0.5 * cos((u * n + ph + 0.16 * sin(u * n * 2.3 + ph)) * PI * 2);
  return pow(w, 0.62);
};
const skirtW = (x, y, z) => {
    const k = step(0.96, 0.42, y),
      L = step(-0.1, 0.1, x),
      leg = k * 0.55;
    return [
      ['Hips', 1 - k],
      ['LeftUpLeg', leg * L],
      ['RightUpLeg', leg * (1 - L)],
      [z > 0 ? 'SkirtF' : 'SkirtB', k - leg],
    ];
  },
  middleW = (x, y, z) => {
    const k = step(0.98, 0.55, y) * 0.92;
    return [
      ['Hips', 1 - k],
      [z > 0 ? 'SkirtF' : 'SkirtB', k],
    ];
  };
function skirt(F) {
  const panel = (nu, nv, f, bone, folds, tint = VIOLET) =>
    F.sheet(nu, nv, f, bone, {
      kind: CLOTH,
      tint,
      cloth: (u, v) => mix(1, folds(u), 0.35 + 0.65 * v),
      ao: (u, v) => mix(0.15, 1, step(0.02, 0.2, v)),
      nick: (u, v) => 0.018 + 0.15 * v * v,
      out: [0, null, -0.03],
    });
  // 鐘形：越往下越張開，中心也往後移，後襬拖得比較長
  const flare = (a, t, r = 0) => {
    const w = mix(0.143, 0.352, pow(t, 0.84)) + r,
      zc = mix(-0.002, -0.07, pow(t, 1.4)),
      f = mix(0.112, 0.196, t) + r,
      b = mix(0.098, 0.2, pow(t, 0.9)) + r,
      c = cos(a);
    return [sin(a) * w, zc + c * (c > 0 ? f : b)];
  };
  for (const s of [1, -1]) {
    const folds = u => 0.72 * pleat(u, 7, s > 0 ? 0.12 : 0.47) + 0.28 * pleat(u, 15, s),
      from = t => mix(0.34, 0.66, smooth(t / 0.55)),
      to = t => PI - mix(0.4, 0.27, t),
      // 靠正面那一角垂得最低，外側短一點，背後又長
      long = u => 0.62 + 0.115 * pow(max(0, 1 - u / 0.2), 1.3) + 0.085 * step(0.45, 1, u) + 0.018 * sin(u * 23 + s);
    panel(
      48,
      18,
      (u, v) => {
        const a = mix(from(v), to(v), u),
          [x, z] = flare(a, v, (folds(u) - 0.6) * 0.05 * pow(v, 0.8));
        return [s * x, 1.03 - v * long(u), z];
      },
      skirtW,
      folds,
    );
    // 內裡：沿著前後兩道開衩露出來一條
    for (const [edge, dir, wide] of [
      [from, -1, 1],
      [to, 1, 0.8],
    ])
      panel(
        5,
        16,
        (u, v) => {
          const show =
              wide *
              (0.075 * pow(max(0, sin(PI * clamp((v - 0.2) / 0.36))), 0.8) +
                0.08 * pow(max(0, sin(PI * clamp((v - 0.56) / 0.44))), 0.9)),
            a = mix(edge(v) + dir * show, edge(v) - dir * 0.14, u),
            [x, z] = flare(a, v, -0.012);
          return [s * x, 1.0 - v * (long(dir < 0 ? 0 : 1) - 0.05), z];
        },
        skirtW,
        () => 0.86,
        lin('#7d525b'),
      );
  }
  // 正面一條與背面一條，直直垂下來
  for (const [back, half0, half1, len] of [
    [false, 0.049, 0.042, 0.665],
    [true, 0.055, 0.064, 0.7],
  ]) {
    const folds = u => pleat(u, 2, back ? 0.3 : 0.5);
    panel(
      12,
      16,
      (u, v) => {
        const q = u * 2 - 1,
          // 下襬中間缺一塊
          L = len * (1 - 0.055 * pow(1 - abs(q), 1.6)),
          z = back ? -mix(0.1, 0.262, pow(v, 0.95)) : mix(0.108, 0.13, v);
        return [
          q * mix(half0, half1, v),
          1.045 - v * L,
          z + (folds(u) - 0.6) * 0.014 * v * (back ? -1 : 1) - (back ? -1 : 1) * 0.012 * q * q,
        ];
      },
      middleW,
      folds,
    );
  }
}

/* ---------- 劍鞘與皮帶：左腰是淺色的空鞘（未央），右腰是黑鞘（負曉） ---------- */
const SHEATH = 0.047; // 鞘比正式 Demo 往外移多少，才不會插進裙甲
function sheaths(F) {
  for (const [s, tone, w0] of [
    [1, [3.1, 3.02, 2.95], 0.046],
    [-1, [0.62, 0.62, 0.68], 0.05],
  ]) {
    const M = new THREE.Matrix4()
        .makeTranslation(s * (0.175 + SHEATH), 0.945, 0.015)
        .multiply(new THREE.Matrix4().makeRotationX(0.32))
        .multiply(new THREE.Matrix4().makeRotationZ(s * 0.1)),
      R = [
        [0.012, 1.1, 0.0185],
        [0, 1.1, 0.0185],
        [-0.02, 1.04, 0.0165],
        [-0.05, 1, 0.0145],
        [-0.35, 0.84, 0.0135],
        [-0.62, 0.62, 0.012],
        [-0.8, 0.4, 0.0105],
        [-0.86, 0.16, 0.007],
        [-0.885, 0.01, 0.002],
      ],
      at = t => {
        const f = t * (R.length - 1),
          i = min(R.length - 2, Math.floor(f));
        return R[i].map((v, k) => mix(v, R[i + 1][k], f - i));
      },
      body = (u, v) => {
        const [y, k, d] = at(v),
          a = u * PI * 2,
          c = cos(a),
          n = sin(a);
        return [n * d * (1 + 0.12 * abs(n)), y, c * w0 * k];
      };
    F.sheet(16, 16, body, 'Hips', { wrap: true, on: 't', keel: [0.25, 0.75], tint: tone, m: M, out: [0, null, 0] });
    F.sheet(
      16,
      1,
      (u, v) => {
        const [y, k, d] = at(0),
          a = u * PI * 2;
        return [sin(a) * d * mix(0.94, 0.8, v), y - 0.03 * v, cos(a) * w0 * k * mix(0.96, 0.9, v)];
      },
      'Hips',
      { wrap: true, on: '', kind: UNDER, tint: [0.006, 0.006, 0.008], m: M, thick: 0, out: [0, null, 0] },
    );
    // 皮帶：貼著腰甲繞到鞘口的一條扁帶，左邊有一枚方扣
    F.sheet(
      18,
      2,
      (u, v) => {
        const a = mix(0.42, 1.66, u),
          y = mix(1.048, 0.984, smooth(u));
        return BELL(s * a, y + (0.5 - v) * 0.021, 0.0105 + 0.0012 * sin(PI * v));
      },
      () => W3,
      { on: '', kind: UNDER, tint: LEATHER, thick: 0, ao: (u, v) => mix(0.55, 1, sin(PI * v)) },
    );
    if (s > 0) {
      const at = (dx, dy) => BELL(0.78 + dx, 1.035 + dy, 0.0135),
        box = [
          [-0.075, 0.0155],
          [0, 0.017],
          [0.075, 0.0155],
          [0.085, 0],
          [0.075, -0.0155],
          [0, -0.017],
          [-0.075, -0.0155],
          [-0.085, 0],
          [-0.075, 0.0155],
        ];
      F.pipe(
        box.map(([a, b]) => at(a, b)),
        0.0021,
        () => W3,
        { sides: 5, seg: 24, tint: [1.7, 1.7, 1.7], thick: 0 },
      );
      F.pipe([at(0, 0.016), at(0.004, 0), at(0, -0.016)], 0.0016, () => W3, {
        sides: 4, seg: 4, tint: [1.7, 1.7, 1.7], thick: 0,
      });
    }
  }
}

/* ---------- 背：翼的接口，以及主根穿出來的三道裂縫 ---------- */
function back(F) {
  const on = (x, y, off) => {
    const S = y < 1.142 ? BELL : TRUNK,
      a = S.aim(x, y, true) * (x < 0 ? -1 : 1);
    return S(a, y, off);
  };
  for (const s of [1, -1]) {
    const cx = s * 0.066,
      cy = 1.326,
      oval = (rx, ry, off) =>
        Array.from({ length: 17 }, (_, i) => {
          const a = (i / 16) * PI * 2;
          return on(cx + cos(a) * rx, cy + sin(a) * ry, off);
        });
    F.sheet(
      22,
      2,
      (u, v) => {
        const a = u * PI * 2,
          k = mix(1, 0.06, v);
        return on(cx + cos(a) * 0.0235 * k, cy + sin(a) * 0.0315 * k, 0.0012 - 0.004 * v);
      },
      'Chest',
      { wrap: true, on: '', kind: UNDER, tint: [0.012, 0.012, 0.015], thick: 0, out: [cx, cy, 0] },
    );
    F.pipe(oval(0.0262, 0.0348, 0.0015), 0.0036, 'Chest', { sides: 6, seg: 26, tint: [1.25, 1.25, 1.25], thick: 0 });
    F.pipe(oval(0.0172, 0.0238, 0.0014), 0.0024, 'Chest', { sides: 5, seg: 22, thick: 0 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 2,
        p = on(cx + cos(a) * 0.0215, cy + sin(a) * 0.0293, 0.0022);
      F.sheet(
        6,
        3,
        (u, v) => {
          const b = u * PI * 2,
            h = v * PI;
          return [p[0] + sin(b) * sin(h) * 0.0032, p[1] + cos(h) * 0.0032, p[2] + cos(b) * sin(h) * 0.0032];
        },
        'Chest',
        { wrap: true, on: '', thick: 0, tint: [1.5, 1.5, 1.5], out: p },
      );
    }
  }
  // 裂縫的形狀量自背面圖；邊緣的金屬往外翹。位置跟著主根（正式 Demo 的 roots.update）
  const shape = [
    [0, 34],
    [5, 17],
    [13, 19],
    [22, 25],
    [15, 13],
    [12, 5],
    [17, -1],
    [31, -5],
    [16, -6],
    [9, -11],
    [3, -21],
    [-6, -29],
    [-19, -36],
    [-9, -23],
    [-3, -12],
    [3, -3],
    [-2, 7],
    [-13, 14],
    [-4, 15],
  ];
  for (const [y, k, flip] of [
    [1.285, 1, 1],
    [1.2, 0.9, -1],
    [1.118, 0.8, 1],
  ]) {
    const w = y < 1.142 ? () => W1 : 'Chest',
      ring = off => shape.map(([a, b]) => on((flip * a * k) / 1000, y + (b * k) / 1000, off)),
      hole = ring(0.0016),
      n = hole.length,
      at = u => hole[Math.round(u * n) % n];
    F.sheet(n, 1, (u, v) => (v ? on(0.004 * flip, y, 0.0012) : at(u)), w, {
      on: '', kind: UNDER, tint: [0.02, 0.012, 0.014], thick: 0, out: [0, y, 0],
    });
    F.pipe([...ring(0.0024), ring(0.0024)[0]], 0.0017, w, { sides: 4, seg: n * 2, tint: [1.6, 1.6, 1.6], thick: 0 });
  }
}

// 背後的主根：原本是光滑的管子，補上樹皮的稜、裂紋與朝上那一面的霜。形狀與發光的紋路不變
function bark(cap) {
  const m = cap.roots?.mesh.material;
  if (!m) return;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.fragmentShader = s.fragmentShader
      .replace(
        'uniform float uPulse;',
        `uniform float uPulse;
      float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }
      float barkOf(vec2 u){ float w = u.x * 9. + sin(u.y * 1.3) * .8, a = bn(vec2(w, u.y * 1.6)), b = bn(vec2(w * 2.7, u.y * 5.)); return smoothstep(.2, .75, a) * .7 + b * .3; }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      float bark = barkOf(vBark); { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(bark) * r1 + dFdy(bark) * r2) * .022); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `diffuseColor.rgb *= mix(.35, 1.35, bark); float up = inverseTransformDirection(normal, viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .58), smoothstep(.45, .95, up) * smoothstep(.35, .8, bark) * .5);
      #include <emissivemap_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'captain-bark';
  m.needsUpdate = true;
}

// 頭身比例：三面圖將近八頭身，原本的頭大了一成
const HEAD = 0.94;
// 換上精緻版。cap 是 buildCaptain() 做出來的團長
export function refineCaptain(cap, env, { low = false } = {}) {
  const old = cap.meshes[0],
    sk = old.skeleton,
    index = Object.fromEntries(sk.bones.map((b, i) => [b.name, i])),
    forge = forgeMaterial(env, { low }),
    { m: mat, U } = forge;
  // 肩膀往內收：骨頭與綁定時的位置一起改，手的目標不變
  cap.shoulder = SHOULDER;
  for (const [side, s] of SIDES) {
    cap.bones[side + 'Arm'].position.x = s * SHOULDER;
    for (const n of ['Arm', 'ForeArm', 'Hand']) {
      const m = sk.boneInverses[index[side + n]];
      m.elements[12] = -s * SHOULDER;
    }
  }
  const F = new Forge(index, low ? 0.6 : 1);
  torso(F);
  collar(F);
  waist(F);
  pauldrons(F);
  arms(F);
  legs(F);
  skirt(F);
  sheaths(F);
  back(F);
  const mesh = F.build(mat, sk, old.bindMatrix);
  mesh.name = 'captain.armour';
  old.parent.add(mesh);
  // 原本的鎧甲、內襯與劍鞘整個換掉
  old.visible = cap.meshes[1].visible = false;
  cap.meshes[0] = mesh;
  cap.armorMat = mat;
  if (cap.second) cap.second.group.position.x -= SHEATH;
  // 脖子，加上從後頸爬到左下顎的根痕：淺色、微微凸起
  const H = new Soup();
  neck(H, { wide: 0.96 });
  const pale = lin('#f3ebe8');
  for (const [r, ...p] of [
    [0.0013, [0.026, 1.425, -0.043], [0.034, 1.444, -0.031], [0.0375, 1.466, -0.016], [0.038, 1.487, 0.001]],
    [0.001, [0.0345, 1.446, -0.029], [0.0345, 1.46, -0.032], [0.034, 1.477, -0.031], [0.0335, 1.493, -0.028]],
    [0.0008, [0.0375, 1.462, -0.019], [0.0362, 1.466, -0.003], [0.0335, 1.477, 0.009]],
    [0.0009, [0.03, 1.434, -0.037], [0.036, 1.438, -0.022], [0.0372, 1.449, -0.008], [0.035, 1.459, 0.005]],
  ])
    H.add(
      tube(
        p.map(q => V(...q)),
        r,
        r * 0.4,
        { seg: p.length * 4, sides: 4, tint: pale, k: [0, 0, 0.02] },
      ),
      neckW,
    );
  const throat = new THREE.SkinnedMesh(
    H.merge(index),
    new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.58, metalness: 0, envMap: env, envMapIntensity: 0.4, emissive: '#e8d5d2',
      emissiveIntensity: 0.03, side: THREE.DoubleSide,
    }),
  );
  throat.name = 'captain.neck';
  throat.bind(sk, old.bindMatrix);
  throat.frustumCulled = false;
  old.parent.add(throat);
  bark(cap);
  const face = buildCaptainFace(cap, env, { low });
  cap.face = face;
  face.mesh.scale.setScalar(HEAD);
  // 頭髮跟著骨架，臉掛在頭骨上：臉的位置換算回綁定時的座標，兩個才對得準
  const at = face.mesh.position
    .clone()
    .add(V(0, (-DROP / 1000) * HEAD, 0))
    .applyMatrix4(sk.boneInverses[index.Head].clone().invert());
  const hair = buildCaptainHair({ skeleton: sk, bindMatrix: old.bindMatrix, index, env, at: at.toArray(), scale: HEAD, low });
  old.parent.add(hair.mesh);
  const update = cap.update;
  cap.update = (dt, o) => {
    U.uT.value += dt;
    update(dt, o);
  };
  const dispose = cap.dispose;
  cap.dispose = () => {
    face.dispose();
    hair.dispose();
    forge.dispose();
    mesh.geometry.dispose();
    throat.geometry.dispose();
    throat.material.dispose();
    dispose?.call(cap);
  };
  return { mesh, U, triangles: mesh.geometry.index.count / 3 };
}
