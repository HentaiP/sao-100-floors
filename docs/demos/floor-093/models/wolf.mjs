// 寄櫻狼（floors/floor-093/README.md「一般怪物」：背上長出櫻枝的狼群，由開花最盛的一隻帶頭）。造型、骨架與動作都是自己做的。
// 一張蒙皮，身體、腿、尾巴與一束束長毛都在裡面，一次畫完。腳用反向運動學踩在地上，走跑不會滑。
// 動作照規則的時間走（field/wild.mjs 的 state、t、dur、hits），咬到人的那一刻嘴正好合上。座標：頭朝 +z，牠的左邊是 +x。
import * as THREE from 'three';
import { NOISE } from '../core/build.mjs';
import { sin, cos, PI, min, max, abs, hypot, pow, mix, clamp, smooth, ease, lehmer } from '../core/math.mjs';

/* ---------- 骨架：[上一節, x, y, z]，站著不動時的位置 ---------- */
const JOINTS = {
  hips: [null, 0, 0.8, -0.32], spine: ['hips', 0, 0.84, -0.05], chest: ['spine', 0, 0.84, 0.22], neck: ['chest', 0, 0.93, 0.4],
  nape: ['neck', 0, 1.02, 0.53], head: ['nape', 0, 1.1, 0.64], jaw: ['head', 0, 1.062, 0.7],
};
for (const [s, x] of [
  ['L', 1],
  ['R', -1],
]) {
  JOINTS['ear' + s] = ['head', x * 0.064, 1.2, 0.63];
  JOINTS['fore0' + s] = ['chest', x * 0.12, 0.78, 0.33];
  JOINTS['fore1' + s] = ['fore0' + s, x * 0.13, 0.5, 0.24];
  JOINTS['fore2' + s] = ['fore1' + s, x * 0.13, 0.235, 0.305];
  JOINTS['fore3' + s] = ['fore2' + s, x * 0.13, 0.055, 0.32];
  JOINTS['hind0' + s] = ['hips', x * 0.105, 0.77, -0.35];
  JOINTS['hind1' + s] = ['hind0' + s, x * 0.135, 0.5, -0.22];
  JOINTS['hind2' + s] = ['hind1' + s, x * 0.135, 0.27, -0.47];
  JOINTS['hind3' + s] = ['hind2' + s, x * 0.135, 0.055, -0.41];
}
const TAIL = [
  [0.82, -0.47],
  [0.77, -0.6],
  [0.69, -0.73],
  [0.6, -0.84],
  [0.52, -0.93],
];
TAIL.forEach(([y, z], i) => (JOINTS['tail' + i] = [i ? 'tail' + (i - 1) : 'hips', 0, y, z]));
const NAMES = Object.keys(JOINTS),
  ID = Object.fromEntries(NAMES.map((n, i) => [n, i])),
  at0 = n => JOINTS[n].slice(1);

/* ---------- 形狀 ---------- */
const lin = hex => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  },
  blend = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  norm = v => {
    const l = hypot(...v) || 1;
    return v.map(x => x / l);
  };
// 毛色：背深、肚淺、四肢與口鼻最淺。帶頭的整隻偏銀白
const COATS = {
  pack: { back: '#23242f', side: '#3f4253', pale: '#7d8294', tip: '#9aa3b5', skin: '#0d0c11' },
  lead: { back: '#454a5f', side: '#6e758d', pale: '#abb1c1', tip: '#d6dce7', skin: '#121117' },
};

function sew(coat, rnd) {
  const K = Object.fromEntries(Object.entries(COATS[coat]).map(([k, v]) => [k, lin(v)])),
    P = [],
    N = [],
    C = [],
    U = [],
    G = [],
    SI = [],
    SW = [],
    I = [],
    rr = (a, b) => a + rnd() * (b - a);
  const put = (p, n, c, uv, w, glow = 0) => {
    P.push(...p);
    N.push(...n);
    C.push(...c);
    U.push(...uv);
    G.push(glow);
    const l = Object.entries(w)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
      sum = l.reduce((s, q) => s + q[1], 0) || 1;
    for (let i = 0; i < 4; i++) {
      SI.push(l[i] ? ID[l[i][0]] : 0);
      SW.push(l[i] ? l[i][1] / sum : 0);
    }
    return P.length / 3 - 1;
  };
  // 沿著一條路徑（都在 x 固定的平面上）的一圈圈截面。rings：[x, y, z, 半寬, 半高]；color、weight 收到 (t, 角度 0 是朝上)
  function hull(rings, { sides = 14, steps = 3, color, weight, shape = () => 1, uv = 1, cap = true }) {
    const n = rings.length - 1,
      near = i => rings[clamp(i, 0, n)],
      on = t => {
        const x = min(n - 1e-6, t * n),
          i = Math.floor(x),
          f = x - i,
          [a, b, c, d] = [near(i - 1), near(i), near(i + 1), near(i + 2)];
        return b.map(
          (_, k) =>
            0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * f +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f),
        );
      },
      m = n * steps,
      turn = rings[0][2] - rings[n][2] > abs(rings[0][1] - rings[n][1]) ? -1 : 1,
      base = P.length / 3,
      frame = t => {
        const q = on(t),
          e = on(min(1, t + 0.01)),
          s = on(max(0, t - 0.01)),
          T = norm([0, e[1] - s[1], e[2] - s[2]]);
        // 截面的「上」：和前進方向垂直。整條路徑用同一個轉向，不然在關節處會翻半圈、擠成一團。往後走的（尾巴）反過來，才會朝背側
        const up = [0, T[2] * turn, -T[1] * turn];
        return { q, T, up };
      };
    const point = (t, a) => {
      const { q, T, up } = frame(t),
        k = shape(t, a),
        s = sin(a) * q[3] * k,
        c = cos(a) * q[4] * k;
      return { p: [q[0] + s, q[1] + up[1] * c, q[2] + up[2] * c], T, up, q };
    };
    for (let j = 0; j <= m; j++) {
      const t = j / m,
        shut = cap && (j === 0 || j === m) ? 0.02 : 1;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * PI * 2,
          { p, up, q } = point(t, a),
          c = [q[0], q[1], q[2]],
          v = p.map((x, k) => c[k] + (x - c[k]) * shut),
          nn = norm([sin(a) / q[3], (up[1] * cos(a)) / q[4], (up[2] * cos(a)) / q[4]]);
        put(v, nn, color(t, a), [(i / sides) * uv, t * uv], weight(t, a, v));
      }
    }
    for (let j = 0; j < m; j++)
      for (let i = 0; i < sides; i++) {
        const a = base + j * sides + i,
          b = base + j * sides + ((i + 1) % sides),
          c = a + sides,
          d = b + sides;
        if (turn < 0) I.push(a, b, c, b, d, c);
        else I.push(a, c, b, b, c, d);
      }
    return point;
  }
  // 一束毛：扁的三角錐，尾端往 dir 倒。w 是跟著哪些骨頭
  function tuft(p, n, dir, len, wide, from, to, w, lift = 0.3) {
    const d = norm(dir),
      out = norm(n),
      side = norm([out[1] * d[2] - out[2] * d[1], out[2] * d[0] - out[0] * d[2], out[0] * d[1] - out[1] * d[0]]),
      spot = (f, s, h) => p.map((x, i) => x + d[i] * len * f + side[i] * wide * s + out[i] * (len * lift * h - wide * 0.25)),
      base = P.length / 3,
      seed = rnd();
    const row = (f, s, h, c) => {
      put(spot(f, -s, h * 0.55), norm(out.map((v, i) => v - side[i] * 0.7)), c, [seed, f * 0.5], w);
      put(spot(f, 0, h + 0.12), out, c, [seed + 0.08, f * 0.5], w);
      put(spot(f, s, h * 0.55), norm(out.map((v, i) => v + side[i] * 0.7)), c, [seed + 0.16, f * 0.5], w);
    };
    row(-0.12, 0.8, 0, from);
    row(0.34, 1, 0.62, blend(from, to, 0.3));
    row(0.7, 0.62, 0.86, blend(from, to, 0.7));
    const tip = put(spot(1, 0, 0.8), out, to, [seed + 0.08, 0.5], w);
    for (const r of [0, 3])
      for (const i of [0, 1])
        I.push(base + r + i, base + r + 3 + i, base + r + i + 1, base + r + i + 1, base + r + 3 + i, base + r + 4 + i);
    I.push(base + 6, tip, base + 7, base + 7, tip, base + 8);
  }
  const orb = (c, r, sx, sy, sz, color, w, { n = 8, glow = 0 } = {}) => {
    const g = new THREE.SphereGeometry(r, n, Math.round(n * 0.75)),
      p = g.attributes.position,
      q = g.attributes.normal,
      base = P.length / 3;
    for (let i = 0; i < p.count; i++)
      put(
        [c[0] + p.getX(i) * sx, c[1] + p.getY(i) * sy, c[2] + p.getZ(i) * sz],
        norm([q.getX(i) / sx, q.getY(i) / sy, q.getZ(i) / sz]),
        color,
        [0.5, 0.5],
        w,
        glow,
      );
    for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i));
    g.dispose();
  };
  const cone = (from, to, r, color, w, n = 5) => {
    const d = norm(to.map((v, i) => v - from[i])),
      a = norm(abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2], 0, -d[0]]),
      b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]],
      base = P.length / 3;
    for (let i = 0; i < n; i++) {
      const k = (i / n) * PI * 2,
        o = a.map((v, j) => v * cos(k) + b[j] * sin(k));
      put(
        from.map((v, j) => v + o[j] * r),
        o,
        color,
        [0.5, 0],
        w,
      );
    }
    const t = put(to, d, color, [0.5, 1], w);
    for (let i = 0; i < n; i++) I.push(base + i, base + ((i + 1) % n), t);
  };

  /* ---------- 軀幹 ---------- */
  const spineW = z => {
      const w = {},
        L = [
          ['hips', -0.32],
          ['spine', -0.05],
          ['chest', 0.22],
        ];
      if (z <= L[0][1]) w.hips = 1;
      else if (z >= L[2][1]) w.chest = 1;
      else {
        const i = z < L[1][1] ? 0 : 1,
          k = smooth((z - L[i][1]) / (L[i + 1][1] - L[i][1]));
        w[L[i][0]] = 1 - k;
        w[L[i + 1][0]] = k;
      }
      return w;
    },
    // 角度 0 朝上、π 朝下
    coatAt = a => {
      const d = (1 - cos(a)) / 2;
      return d < 0.42 ? blend(K.back, K.side, smooth(d / 0.42)) : blend(K.side, K.pale, smooth((d - 0.42) / 0.42));
    };
  const BODY = [
    [0, 0.8, -0.52, 0.05, 0.06],
    [0, 0.805, -0.45, 0.115, 0.135],
    [0, 0.805, -0.32, 0.145, 0.17],
    [0, 0.825, -0.15, 0.132, 0.15],
    [0, 0.825, 0.02, 0.14, 0.175],
    [0, 0.812, 0.18, 0.165, 0.222],
    [0, 0.835, 0.32, 0.158, 0.222],
    [0, 0.89, 0.43, 0.122, 0.175],
    [0, 0.93, 0.5, 0.06, 0.09],
  ];
  const torso = hull(BODY, {
    sides: 18,
    color: (t, a) => coatAt(a),
    weight: (t, a, p) => spineW(p[2]),
    // 肩胛與背脊微微隆起，腰側收進去
    shape: (t, a) =>
      1 + 0.05 * pow(max(0, cos(a)), 8) + 0.04 * max(0, sin(abs(((a + PI) % (2 * PI)) - PI) * 1.4)) * smooth((t - 0.5) / 0.2),
    uv: 6,
  });
  const NECK = [
    [0, 0.86, 0.34, 0.135, 0.185],
    [0, 0.94, 0.43, 0.118, 0.155],
    [0, 1.02, 0.52, 0.1, 0.125],
    [0, 1.085, 0.6, 0.086, 0.1],
    [0, 1.12, 0.66, 0.06, 0.07],
  ];
  const neckW = t =>
    t < 0.28
      ? { chest: 1 - t / 0.28, neck: t / 0.28 }
      : t < 0.62
        ? { neck: 1 - (t - 0.28) / 0.34, nape: (t - 0.28) / 0.34 }
        : { nape: 1 - (t - 0.62) / 0.38, head: (t - 0.62) / 0.38 };
  const throat = hull(NECK, { sides: 14, color: (t, a) => coatAt(a), weight: neckW, uv: 4 });

  /* ---------- 頭：額頭、口鼻、下顎、耳朵、眼睛、牙 ---------- */
  const H = { head: 1 },
    J = { jaw: 1 };
  hull(
    [
      [0, 1.112, 0.55, 0.055, 0.06],
      [0, 1.13, 0.595, 0.104, 0.096],
      [0, 1.14, 0.65, 0.118, 0.102],
      [0, 1.132, 0.71, 0.108, 0.09],
      [0, 1.106, 0.758, 0.077, 0.066],
      [0, 1.093, 0.808, 0.063, 0.055],
      [0, 1.086, 0.862, 0.056, 0.049],
      [0, 1.081, 0.912, 0.048, 0.043],
      [0, 1.08, 0.942, 0.03, 0.03],
    ],
    {
      sides: 18,
      // 額頭深色、臉頰與口鼻兩側淺。眼睛周圍一圈深色，往鼻樑與耳根拉長
      color: (t, a) => {
        const d = (1 - cos(a)) / 2,
          muzzle = smooth((t - 0.45) / 0.2),
          top = blend(K.back, K.side, muzzle * 0.6),
          b = min(a, 2 * PI - a),
          mask = Math.exp(-(((t - 0.43) / 0.09) ** 2) - ((b - 1.28) / 0.34) ** 2);
        return blend(blend(top, K.pale, smooth((d - 0.2 - 0.18 * (1 - muzzle)) / 0.3)), K.skin, 0.8 * mask);
      },
      // 眉骨往外突，額頭中間凹一點，臉頰鼓起來
      shape: (t, a) => {
        const b = min(a, 2 * PI - a);
        return (
          1 +
          0.13 * Math.exp(-(((t - 0.42) / 0.07) ** 2) - ((b - 0.95) / 0.3) ** 2) -
          0.05 * Math.exp(-(((t - 0.45) / 0.12) ** 2) - (b / 0.35) ** 2) +
          0.05 * Math.exp(-(((t - 0.3) / 0.12) ** 2) - ((b - 2.1) / 0.5) ** 2)
        );
      },
      weight: () => H,
      uv: 3,
    },
  );
  hull(
    [
      [0, 1.038, 0.655, 0.066, 0.032],
      [0, 1.028, 0.715, 0.06, 0.031],
      [0, 1.029, 0.79, 0.049, 0.023],
      [0, 1.035, 0.862, 0.039, 0.018],
      [0, 1.042, 0.905, 0.022, 0.013],
    ],
    { sides: 10, color: (t, a) => blend(K.pale, K.skin, cos(a) > 0.2 ? 0.85 : 0), weight: () => J, uv: 2 },
  );
  // 口腔：張嘴時看到的深色
  orb([0, 1.055, 0.782], 0.034, 1, 0.45, 2.9, lin('#3a1622'), H);
  orb([0, 1.034, 0.8], 0.026, 0.95, 0.4, 2.7, lin('#8a3f50'), J);
  orb([0, 1.1, 0.938], 0.0185, 1.25, 0.8, 0.75, K.skin, H, { n: 7 });
  for (const s of [1, -1]) {
    // 牙：上下各一對長的，後面一排短的
    cone([s * 0.033, 1.056, 0.902], [s * 0.034, 1.018, 0.9], 0.007, lin('#e9e4d8'), H, 4);
    cone([s * 0.028, 1.043, 0.885], [s * 0.029, 1.076, 0.889], 0.0058, lin('#e9e4d8'), J, 4);
    for (const z of [0.868, 0.845, 0.822, 0.8]) cone([s * 0.046, 1.055, z], [s * 0.045, 1.037, z], 0.0058, lin('#ddd7ca'), H, 3);
    // 眼：細長、往上吊，虹膜發淡粉光，中間一道直的瞳孔。上眼皮是一片由外往內壓下來的皮，看起來在瞪人
    orb([s * 0.0905, 1.1275, 0.733], 0.0145, 0.6, 0.72, 1.25, lin('#ff86ab'), H, { glow: 1 });
    orb([s * 0.0972, 1.1275, 0.737], 0.006, 0.5, 1.5, 0.6, K.skin, H, { n: 6 });
    // 上、下眼皮：[貼著眉骨（顴骨）的那一邊, 蓋在眼珠上的那一邊, 朝上或朝下]，由內眼角到外眼角
    const LIDS = [
      [
        [
          [0.074, 1.146, 0.766],
          [0.094, 1.156, 0.742],
          [0.104, 1.158, 0.712],
        ],
        [
          [0.0815, 1.127, 0.763],
          [0.1015, 1.1345, 0.739],
          [0.1035, 1.143, 0.709],
        ],
        1,
      ],
      [
        [
          [0.0785, 1.106, 0.76],
          [0.098, 1.106, 0.737],
          [0.105, 1.118, 0.71],
        ],
        [
          [0.0815, 1.122, 0.763],
          [0.1005, 1.119, 0.739],
          [0.1035, 1.129, 0.709],
        ],
        -1,
      ],
    ];
    for (const [rim, edge, k] of LIDS) {
      const base = P.length / 3;
      for (let i = 0; i < 3; i++) {
        put(
          [s * rim[i][0], rim[i][1], rim[i][2]],
          norm([s, 0.5 * k, 0.3]),
          k > 0 ? K.back : blend(K.side, K.pale, 0.25),
          [0.5, i * 0.2],
          H,
        );
        put([s * edge[i][0], edge[i][1], edge[i][2]], norm([s, 0.1 * k, 0.3]), K.skin, [0.5, i * 0.2], H);
      }
      for (let i = 0; i < 2; i++) {
        const a = base + i * 2;
        if (s * k > 0) I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        else I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    // 耳：外殼與裡面的淺毛
    const ear = { [s > 0 ? 'earL' : 'earR']: 1 };
    cone([s * 0.07, 1.19, 0.615], [s * 0.098, 1.335, 0.595], 0.05, K.back, ear, 6);
    cone([s * 0.069, 1.196, 0.637], [s * 0.093, 1.3, 0.615], 0.03, K.side, ear, 4);
    for (let i = 0; i < 5; i++)
      tuft(
        [s * (0.045 + i * 0.013), 1.205, 0.64],
        [0, 0, 1],
        [s * (i - 2) * 0.12, 1, -0.15],
        0.045,
        0.012,
        K.side,
        K.pale,
        ear,
        0.1,
      );
  }

  /* ---------- 腿：關節之間一段段，肌肉在上半 ---------- */
  for (const S of ['L', 'R']) {
    const x = S === 'L' ? 1 : -1;
    for (const [k, seg] of [
      [
        'fore',
        [
          [0.08, 0.115],
          [0.056, 0.062],
          [0.036, 0.038],
          [0.034, 0.034],
        ],
      ],
      [
        'hind',
        [
          [0.092, 0.15],
          [0.062, 0.076],
          [0.031, 0.037],
          [0.031, 0.034],
        ],
      ],
    ]) {
      const j = [0, 1, 2, 3].map(i => at0(k + i + S)),
        body = k === 'fore' ? 'chest' : 'hips',
        top = [j[0][0] - x * 0.028, j[0][1] + (k === 'fore' ? 0.11 : 0.06), j[0][2] - (k === 'fore' ? 0.03 : 0.02)],
        half = (a, b, f) => a.map((v, i) => mix(v, b[i], f)),
        R = [
          [...top, seg[0][0] * 0.55, seg[0][1] * 0.7],
          [...j[0], ...seg[0]],
          [...half(j[0], j[1], 0.5), mix(seg[0][0], seg[1][0], 0.45), mix(seg[0][1], seg[1][1], 0.45)],
          [...j[1], ...seg[1]],
          [...half(j[1], j[2], 0.45), mix(seg[1][0], seg[2][0], 0.55), mix(seg[1][1], seg[2][1], 0.5)],
          [...j[2], seg[2][0] * 1.12, seg[2][1] * 1.18],
          [...half(j[2], j[3], 0.5), ...seg[2].map(v => v * 0.92)],
          [j[3][0], j[3][1] + 0.012, j[3][2], ...seg[3]],
        ],
        W = t => {
          // 8 圈：0 肩上、1 關節一、3 關節二、5 關節三、7 腳掌
          const u = t * 7,
            w = {},
            mixIn = (a, b, f) => {
              w[a] = (w[a] ?? 0) + 1 - f;
              w[b] = (w[b] ?? 0) + f;
            };
          if (u < 1.2) mixIn(body, k + '0' + S, smooth(u / 1.2) * 0.85 + 0.1);
          else if (u < 2.5) mixIn(k + '0' + S, k + '1' + S, 0);
          else if (u < 3.5) mixIn(k + '0' + S, k + '1' + S, smooth(u - 2.5));
          else if (u < 4.6) mixIn(k + '1' + S, k + '2' + S, 0);
          else if (u < 5.4) mixIn(k + '1' + S, k + '2' + S, smooth((u - 4.6) / 0.8));
          else if (u < 6.5) mixIn(k + '2' + S, k + '3' + S, 0);
          else mixIn(k + '2' + S, k + '3' + S, smooth((u - 6.5) * 2));
          return w;
        };
      // 由上往下慢慢變淺，前側深一點；最淺也只到半淺，不然亮的地方四條腿會白得像踩高蹺
      const leg = (t, a) =>
          blend(blend(K.back, K.side, smooth(t / 0.45)), K.pale, 0.42 * smooth((t - 0.4) / 0.5) * (1 - 0.35 * max(0, cos(a)))),
        sock = blend(K.side, K.pale, 0.55);
      hull(R, { sides: 12, steps: 3, weight: W, uv: 3, color: leg });
      // 腳掌：四根趾頭與爪
      const w = { [k + '3' + S]: 1 },
        [px, py, pz] = j[3];
      orb([px, py - 0.01, pz + 0.014], 0.047, 1, 0.74, 1.16, sock, w);
      for (const [i, o] of [-1.45, -0.5, 0.5, 1.45].entries()) {
        const z = pz + (i === 1 || i === 2 ? 0.062 : 0.046);
        orb([px + o * 0.021, py - 0.027, z], 0.022, 0.82, 0.88, 1.32, sock, w, { n: 6 });
        cone([px + o * 0.0195, py - 0.028, z + 0.018], [px + o * 0.0205, py - 0.048, z + 0.044], 0.0062, K.skin, w, 4);
      }
      // 小腿後側與腳踝的短毛，輪廓才不會是一根光滑的圓柱
      for (let i = 0; i < 15; i++) {
        const f = (i + rnd()) / 15,
          low = f > 0.62,
          p = low ? half(j[2], j[3], (f - 0.62) / 0.42) : half(j[1], j[2], f / 0.62),
          r = low ? 0.026 : mix(seg[1][1], seg[2][1], f / 0.62) * 0.8;
        tuft(
          [p[0] + x * rr(-0.016, 0.02), p[1], p[2] - r],
          [x * rr(-0.4, 0.5), 0, -1],
          [x * rr(-0.1, 0.15), -1, -0.3],
          rr(0.035, 0.065),
          0.013,
          leg(0.45 + f * 0.4, PI),
          blend(leg(0.55 + f * 0.4, PI), K.tip, 0.25),
          { [k + (low ? '2' : '1') + S]: 1 },
          0.22,
        );
      }
      // 肘後與大腿後的長毛
      const n = k === 'fore' ? 7 : 12;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n,
          p = k === 'fore' ? half(j[0], j[1], 0.35 + f * 0.75) : half(top, j[1], 0.15 + f * 0.8),
          b = k === 'fore' ? -0.045 : -mix(0.12, 0.055, f);
        tuft(
          [p[0] + x * rr(-0.02, 0.035), p[1], p[2] + b],
          [x * rr(0.1, 0.5), 0.1, -1],
          [x * 0.12, -1, -0.5],
          rr(0.075, 0.12),
          0.022,
          K.side,
          K.pale,
          { [k + '0' + S]: 1 },
          0.25,
        );
      }
    }
  }

  /* ---------- 尾巴 ---------- */
  const tailW = t => {
      const u = t * 4.6,
        i = min(4, Math.floor(u)),
        f = u - i;
      return i >= 4 ? { tail4: 1 } : { ['tail' + i]: 1 - smooth(f), ['tail' + (i + 1)]: smooth(f) };
    },
    brush = hull(
      [
        [0, 0.825, -0.42, 0.045, 0.05],
        ...TAIL.map(([y, z], i) => [0, y, z, [0.046, 0.066, 0.078, 0.07, 0.045][i], [0.05, 0.07, 0.084, 0.076, 0.05][i]]),
        [0, 0.455, -0.995, 0.012, 0.014],
      ],
      { sides: 10, steps: 2, color: (t, a) => blend(coatAt(a), K.back, 0.25), weight: tailW, uv: 3 },
    );

  /* ---------- 一束束的毛：脖子最長最密，往背、腰遞減；尾巴全是毛 ---------- */
  const fur = (count, point, tRange, aRange, make) => {
    for (let i = 0; i < count; i++) {
      const t = mix(...tRange, (i + rnd()) / count),
        a = mix(...aRange, rnd()) * (rnd() < 0.5 ? 1 : -1),
        o = point(t, a),
        n = norm(o.p.map((v, k) => v - o.q[k]));
      make(t, a, o, n);
    }
  };
  // 頸圈
  fur(190, throat, [0.02, 0.82], [0, PI], (t, a, o, n) => {
    const under = (1 - cos(a)) / 2;
    tuft(
      o.p,
      n,
      [n[0] * 0.35, -0.45 - under * 0.5, -1 + under * 0.55],
      rr(0.12, 0.19) * mix(1.1, 0.75, t),
      rr(0.024, 0.036),
      coatAt(a),
      blend(coatAt(a), K.tip, 0.55),
      neckW(t),
      0.34,
    );
  });
  // 胸前
  fur(46, throat, [0, 0.4], [PI * 0.62, PI], (t, a, o, n) =>
    tuft(o.p, n, [n[0] * 0.4, -1, 0.1], rr(0.11, 0.17), 0.03, K.pale, K.tip, neckW(t), 0.3),
  );
  // 肩、背、腰、肚：細長、貼著身體往後順，一層蓋一層
  fur(340, torso, [0.08, 0.92], [0, PI * 0.74], (t, a, o, n) =>
    tuft(
      o.p,
      n,
      [n[0] * 0.12, -0.16 - 0.34 * ((1 - cos(a)) / 2), -1],
      rr(0.1, 0.165) * mix(0.9, 1.2, t),
      rr(0.014, 0.021),
      blend(coatAt(a), K.back, 0.12),
      blend(coatAt(a), K.tip, rr(0.18, 0.5)),
      spineW(o.p[2]),
      0.13,
    ),
  );
  // 背脊豎起來的一排
  fur(40, torso, [0.16, 0.94], [0, 0.22], (t, a, o, n) =>
    tuft(o.p, n, [n[0] * 0.2, 0.42, -1], rr(0.09, 0.14), 0.026, K.back, blend(K.back, K.tip, 0.5), spineW(o.p[2]), 0.42),
  );
  fur(40, torso, [0.25, 0.8], [PI * 0.8, PI], (t, a, o, n) =>
    tuft(o.p, n, [n[0] * 0.3, -0.75, -0.8], rr(0.06, 0.1), 0.026, K.pale, K.tip, spineW(o.p[2]), 0.2),
  );
  fur(130, brush, [0.05, 0.96], [0, PI], (t, a, o, n) =>
    tuft(
      o.p,
      n,
      [n[0] * 0.3 + o.T[0], o.T[1] + n[1] * 0.2, o.T[2]],
      rr(0.1, 0.17),
      rr(0.022, 0.032),
      blend(coatAt(a), K.back, 0.2),
      blend(coatAt(a), K.tip, 0.35 + 0.3 * t),
      tailW(t),
      0.3,
    ),
  );
  // 臉頰的鬢毛：長短錯開，由臉的顏色慢慢接到鬃毛
  for (const s of [1, -1])
    for (let i = 0; i < 26; i++) {
      const f = (i + rnd()) / 26,
        y = mix(1.185, 1.05, f),
        z = mix(0.655, 0.6, rnd()) + 0.02 * sin(f * PI);
      tuft(
        [s * 0.104 * mix(0.82, 1, sin(f * PI)), y, z],
        [s, 0.1, 0.1],
        [s * rr(0.25, 0.55), mix(0.2, -0.8, f), -1],
        rr(0.05, 0.1),
        0.019,
        blend(K.back, K.pale, f * 0.8),
        blend(K.side, K.tip, 0.25 + 0.4 * f),
        H,
        0.28,
      );
    }

  const g = new THREE.BufferGeometry(),
    f32 = (a, k) => new THREE.Float32BufferAttribute(a, k);
  g.setAttribute('position', f32(P, 3));
  g.setAttribute('normal', f32(N, 3));
  g.setAttribute('color', f32(C, 3));
  g.setAttribute('uv', f32(U, 2));
  g.setAttribute('aGlow', f32(G, 1));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  g.setAttribute('skinWeight', f32(SW, 4));
  g.setIndex(I);
  return g;
}

// 毛的質感：順著毛流一絲一絲的深淺，朝上的地方積霜，邊緣映一圈冷光。uEye 是眼睛多亮
function pelt(env) {
  const uEye = { value: 1 },
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.45 });
  m.onBeforeCompile = q => {
    q.uniforms.uEye = uEye;
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aGlow; varying float vGlow; varying vec2 vF; varying vec3 vW;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vF = uv; vW = position;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uEye; varying float vGlow; varying vec2 vF;\n' + NOISE)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        { vec3 wn = inverseTransformDirection(normal, viewMatrix), v = normalize(vViewPosition);
          float strand = n2(vec2(vF.x * 34., vF.y * 5.)) * .6 + n2(vec2(vF.x * 90. + 4., vF.y * 9.)) * .4;
          diffuseColor.rgb *= mix(.62, 1.28, strand);
          float frost = smoothstep(.55, 1., wn.y) * smoothstep(.35, .8, n2(vW.xz * 13.) * .6 + strand * .4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .57, .66), frost * .3);
          float rim = pow(1. - clamp(dot(normal, v), 0., 1.), 3.);
          totalEmissiveRadiance += vec3(.05, .1, .125) * rim * (.35 + .65 * strand) * (1. - vGlow);
          totalEmissiveRadiance += vColor.rgb * vGlow * uEye; }`,
      );
  };
  m.customProgramCacheKey = () => 'wolf-pelt';
  return { m, uEye };
}

const coats = new Map();
export function buildWolf({ env, lead = false }) {
  const coat = lead ? 'lead' : 'pack';
  if (!coats.has(coat)) coats.set(coat, sew(coat, lehmer(lead ? 6151 : 4421)));
  const { m, uEye } = pelt(env),
    root = new THREE.Group(),
    B = {},
    off = {};
  for (const n of NAMES) {
    const b = (B[n] = new THREE.Bone()),
      [up, ...p] = JOINTS[n];
    b.name = n;
    off[n] = up ? p.map((v, i) => v - JOINTS[up][i + 1]) : p;
    b.position.set(...off[n]);
    (up ? B[up] : root).add(b);
  }
  root.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(coats.get(coat), m);
  mesh.name = 'wolf.body';
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(NAMES.map(n => B[n])));
  mesh.frustumCulled = false;
  // 鬃毛很厚，頭照骨架的比例會顯得太小
  B.head.scale.setScalar(1.16);
  return {
    root,
    B,
    off,
    mesh,
    uEye,
    S: { hy: 0, hz: 0, tilt: 0, bend: 0, neck: 0, head: 0, yaw: 0, jaw: 0, tail: 0, ears: 0, roll: 0, shake: 0 },
    F: ['foreL', 'foreR', 'hindL', 'hindR'].map(k => ({ k: k.slice(0, 4), s: k.at(-1), z: 0, y: 0, fold: 0 })),
    ph: 0, gait: 0, blink: 2,
    dispose() {
      m.dispose();
      mesh.skeleton.dispose();
    },
  };
}
export const dropCoats = () => {
  for (const g of coats.values()) g.dispose();
  coats.clear();
};

/* ---------- 動作 ---------- */
// 走、小跑、奔跑：[一步多長, 踩地佔幾成, 四隻腳的先後（左前、右前、左後、右後）, 抬多高]
const GAITS = [
  [0.95, 0.64, [0.25, 0.75, 0, 0.5], 0.07],
  [1.55, 0.46, [0.5, 0, 0, 0.5], 0.12],
  [2.7, 0.3, [0.5, 0.62, 0, 0.13], 0.17],
];
const Q = Array.from({ length: 6 }, () => new THREE.Quaternion()),
  X = new THREE.Vector3(1, 0, 0),
  A = new THREE.Vector3(),
  D = new THREE.Vector3(),
  Y = new THREE.Vector3(0, 1, 0),
  rotX = (q, a) => q.setFromAxisAngle(X, a),
  rotY = (q, a) => q.setFromAxisAngle(Y, a);

// 反向運動學：髖（或肩）到腳掌四節。y、z 是腳掌要在的位置（相對於牠的腳下），fold 是提腳時往後收幾成
function leg(w, f, hipP, bodyQ) {
  const { B } = w,
    k = f.k,
    s = f.s,
    J = [0, 1, 2, 3].map(i => at0(k + i + s)),
    len = (a, b) => hypot(a[1] - b[1], a[2] - b[2]),
    [l0, l1, l2] = [len(J[0], J[1]), len(J[1], J[2]), len(J[2], J[3])],
    fore = k === 'fore',
    py = J[3][1] + f.y,
    pz = J[3][2] + f.z,
    // 掌骨：站著時和站姿相同，提腳時往後折
    m0 = Math.atan2(J[2][2] - J[3][2], J[2][1] - J[3][1]),
    ma = m0 - (fore ? -1 : 1) * f.fold * (fore ? 1.25 : 0.55) + clamp(-f.z * 0.5, -0.45, 0.45),
    hy = py + cos(ma) * l2,
    hz = pz + sin(ma) * l2,
    dy = hy - hipP.y,
    dz = hz - hipP.z,
    d = clamp(hypot(dy, dz), abs(l0 - l1) + 0.02, l0 + l1 - 0.004),
    a = Math.atan2(dz, -dy),
    c = Math.acos(clamp((l0 * l0 + d * d - l1 * l1) / (2 * l0 * d), -1, 1)),
    // 前腳的肘往後彎，後腳的膝往前彎
    u = a + (fore ? -c : c),
    kneeY = hipP.y - cos(u) * l0,
    kneeZ = hipP.z + sin(u) * l0,
    endY = hipP.y - cos(a) * d,
    endZ = hipP.z + sin(a) * d,
    v = Math.atan2(endZ - kneeZ, kneeY - endY),
    // 每一節相對於站姿轉了多少（繞 x 軸，角度由「往下」量起）
    bind = (p, q) => Math.atan2(q[2] - p[2], p[1] - q[1]),
    world = [
      u - bind(J[0], J[1]),
      v - bind(J[1], J[2]),
      Math.atan2(pz - endZ, endY - py) - bind(J[2], J[3]),
      f.fold * (fore ? 0.9 : 0.7),
    ];
  const up = Q[0].copy(bodyQ);
  world.forEach((r, i) => {
    const q = rotX(Q[1], i === 3 ? r : -r);
    B[k + i + s].quaternion.copy(up.invert().multiply(q));
    up.copy(q);
  });
}

// e：規則裡的這隻狼；v：每秒幾公尺（畫面上的），倒退是負的；look：頭要往哪邊轉才看得到人（身體轉向走的方向時）
// kick：挨打、咬在劍上時的反應 [往後幾公尺, 頭往左甩, 頭往上抬]（core/kick.mjs）
export function moveWolf(w, e, dt, clock, pace, [back, turn, up] = [0, 0, 0], look = 0) {
  const { S, F, B, off } = w,
    v = abs(pace),
    st = e.state,
    id = e.id,
    tele = st === 'tele',
    hit = st === 'strike',
    k = e.dur ? clamp(e.t / e.dur) : 0,
    to = { hy: 0, hz: 0, tilt: 0, bend: 0, neck: 0, head: 0, yaw: 0, jaw: 0, tail: 0, ears: 0, roll: 0, shake: 0 },
    feet = [0, 0, 0, 0].map(() => ({ z: 0, y: 0, fold: 0 }));
  let rate = 9,
    held = false; // 腳照姿勢擺，不走路
  const pose = (o, legs) => {
    Object.assign(to, o);
    if (legs) {
      held = true;
      legs.forEach((l, i) => Object.assign(feet[i], { z: l[0], y: l[1], fold: l[2] ?? 0 }));
    }
  };
  const both = (f, h) => [f, f, h, h];
  /* 每一招 */
  if (st === 'greet' || (tele && id === 'howl' && k < 0.35))
    pose({ hy: -0.06, neck: -0.42, head: 0.22, jaw: 0.3, ears: 0.9, tail: 0.25, shake: 1 }, both([0.05, 0], [-0.03, 0]));
  else if (tele && id === 'howl') {
    // 花吠：坐穩、仰頭、背上的櫻枝張開
    const u = smooth((k - 0.35) / 0.3);
    pose(
      { hy: -0.03 - 0.07 * u, tilt: 0.22 * u, neck: 0.35 * u, head: 0.75 * u, jaw: 0.15 + 0.35 * u, ears: 0.8, tail: -0.2 },
      both([0.02, 0], [0.08, 0]),
    );
  } else if (hit && id === 'howl') {
    rate = 22;
    pose(
      { hy: -0.08, hz: 0.06, tilt: -0.14, neck: -0.35, head: -0.12, jaw: 0.95, ears: 1, shake: 1 },
      both([0.1, 0], [-0.08, 0]),
    );
  } else if (id === 'leap' && tele) {
    // 蹲到底，重心往後，後腿壓緊
    const u = smooth(k / 0.7);
    pose(
      {
        hy: -0.23 * u, hz: -0.1 * u, tilt: -0.03 * u, bend: 0.12 * u, neck: -0.5 * u, head: 0.3 * u, jaw: 0.22 * u, ears: 0.9 * u,
        tail: 0.35 * u,
      },
      both([0.16 * u, 0], [0.05 * u, 0]),
    );
  } else if (id === 'leap' && hit) {
    const at = e.mv.hits[0][0],
      a = e.t / at;
    rate = 34;
    if (a < 0.3)
      pose(
        { hy: 0.04, tilt: 0.42, bend: -0.12, neck: -0.1, head: -0.1, jaw: 0.5, ears: 1, tail: -0.35 },
        both([0.12, 0.26, 0.7], [-0.42, 0.02, 0.2]),
      );
    else if (a < 1) {
      const u = smooth((a - 0.3) / 0.7);
      pose(
        {
          hy: 0.04,
          tilt: mix(0.3, -0.28, u),
          bend: mix(-0.14, 0.1, u),
          neck: mix(0, -0.18, u),
          head: mix(0, -0.15, u),
          jaw: mix(0.7, 1, u),
          ears: 1, tail: -0.5,
        },
        both([mix(0.3, 0.36, u), mix(0.42, 0.3, u), 0.25], [-0.5, mix(0.22, 0.34, u), 0.5]),
      );
    } else
      pose(
        { hy: -0.13, tilt: -0.12, bend: 0.12, neck: -0.25, head: 0.05, jaw: a < 1.3 ? 0.05 : 0.25, ears: 0.8, tail: 0.1 },
        both([0.14, 0], [0.12, 0]),
      );
  } else if (tele && (id === 'snap' || (id === 'flank' && k > 0.62))) {
    // 咬之前：壓低、頭往後收、露牙
    const u = smooth(id === 'snap' ? k / 0.5 : (k - 0.62) / 0.2);
    pose(
      { hy: -0.09 * u, hz: -0.1 * u, neck: -0.28 * u, head: 0.42 * u, jaw: 0.45 * u, ears: u, tail: 0.3 * u, shake: 0.6 * u },
      both([0.1 * u, 0], [-0.05 * u, 0]),
    );
  } else if (hit && (id === 'snap' || id === 'flank')) {
    // 每一口：張到最大往前送，咬到的那一刻合上，甩一下頭
    const next = e.mv.hits.find(([h]) => e.t < h + 0.09)?.[0] ?? e.mv.hits.at(-1)[0],
      u = e.t - next;
    rate = 40;
    if (u < -0.02) pose({ hy: -0.05, hz: 0.1, neck: -0.12, head: -0.12, jaw: 1, ears: 1, tail: 0.1 }, both([0.2, 0], [-0.16, 0]));
    else
      pose(
        { hy: -0.08, hz: 0.12, neck: -0.3, head: -0.05, jaw: 0.02, yaw: 0.3 * sin(u * 30), ears: 1, tail: 0.1 },
        both([0.2, 0], [-0.16, 0]),
      );
  } else if (st === 'recover' && e.t < 0.35) pose({ hy: -0.06, neck: -0.2, head: 0.1, jaw: 0.15, ears: 0.5 });
  else if (st === 'stagger')
    pose(
      { hy: -0.1, neck: -0.45, head: -0.2, yaw: 0.5 * sin(clock * 13), roll: 0.1 * sin(clock * 6), jaw: 0.3, ears: 1, tail: 0.6 },
      [
        [0.14, 0],
        [-0.04, 0],
        [-0.12, 0],
        [0.06, 0],
      ],
    );
  else if (st === 'dead') {
    rate = 5;
    const u = smooth(e.t / 0.55);
    pose({ hy: -0.62 * u, roll: 1.5 * u, neck: -0.35 * u, head: 0.2, jaw: 0.25, ears: 0.6, tail: 0.4 }, [
      [0.1, 0.1, 0.4],
      [0.02, 0.02, 0.3],
      [-0.06, 0.1, 0.4],
      [0.04, 0.02, 0.3],
    ]);
  }

  /* 走跑：一步多長由速度決定，腳踩地時往後的速度就是身體的速度，所以不會滑 */
  const go = held ? 0 : smooth((v - 0.12) / 0.5),
    want = v < 1.9 ? 0 : v < 3.9 ? (v - 1.9) / 2 : 1 + min(1, (v - 3.9) / 1.6);
  w.gait += (want - w.gait) * ease(6, dt);
  const gi = min(1, Math.floor(w.gait)),
    gf = w.gait - gi,
    pick = i => mix(GAITS[gi][i], GAITS[gi + 1][i], gf),
    stride = pick(0) * mix(0.55, 1, smooth(v / 1.4)),
    duty = pick(1),
    high = pick(3);
  // 後退時整套腳步倒著播
  w.ph = (w.ph + (pace * dt) / stride + 1) % 1;
  const gallop = smooth(w.gait - 1) * go,
    wave = w.ph * PI * 2;
  if (go > 0) {
    F.forEach((f, i) => {
      const o = mix(GAITS[gi][2][i], GAITS[gi + 1][2][i], gf),
        p = (w.ph + o + 1) % 1,
        reach = stride * duty;
      if (p < duty) Object.assign(feet[i], { z: reach * (0.5 - p / duty) * go, y: 0, fold: 0 });
      else {
        const u = (p - duty) / (1 - duty),
          q = smooth(u);
        Object.assign(feet[i], {
          z: reach * (q - 0.5) * go, y: high * sin(u * PI) * go,
          fold: sin(min(1, u * 1.15) * PI) * go * mix(0.7, 1, gallop),
        });
      }
    });
    to.hy += (-0.015 * cos(wave * 2) - 0.02) * go * (1 - gallop) + 0.055 * sin(wave + 0.6) * gallop;
    to.tilt += 0.1 * sin(wave - 0.4) * gallop;
    to.bend += 0.2 * sin(wave + 1.9) * gallop;
    to.neck += -0.14 * go - 0.12 * gallop + 0.05 * sin(wave * 2) * go * (1 - gallop) - 0.08 * sin(wave - 0.4) * gallop;
    to.tail += 0.2 * go + 0.55 * gallop;
    to.ears += 0.7 * gallop;
    if (gallop > 0.4) rate = 18;
  }
  /* 站著：呼吸、偶爾轉頭 */
  const calm = held || go > 0.4 ? 0 : 1,
    n = e.i ?? 0;
  to.hy += 0.006 * sin(clock * 1.7 + n);
  to.neck += 0.03 * sin(clock * 0.8 + n * 2) * calm;
  to.yaw += 0.28 * sin(clock * 0.53 + n * 1.7) * smooth(sin(clock * 0.31 + n) * 2) * calm;

  for (const q in S) S[q] += (to[q] - S[q]) * ease(rate, dt);
  F.forEach((f, i) => {
    const r = go > 0.02 ? 60 : hit ? 34 : 14;
    for (const q of ['z', 'y', 'fold']) f[q] += (feet[i][q] - f[q]) * ease(r, dt);
  });

  /* 骨頭 */
  const tremble = S.shake * 0.012 * sin(clock * 47);
  // 小的一頓：腳站著，身體往後讓；大的才整隻往後退
  const give = clamp(back, -0.08, 0.1);
  w.root.position.z = give - back;
  B.hips.position.set(0, off.hips[1] + S.hy - Math.abs(give) * 0.35, off.hips[2] + S.hz - give);
  rotX(B.hips.quaternion, -S.tilt - S.bend * 0.5);
  rotX(B.spine.quaternion, S.bend * 0.55);
  rotX(B.chest.quaternion, S.bend * 0.45 + tremble);
  // 蹲下時胸口也要跟著低，脖子再抬回來看著前面
  rotX(B.neck.quaternion, -(S.neck + up * 0.7) * 0.62 + S.tilt * 0.35);
  rotX(B.nape.quaternion, -(S.neck + up * 0.7) * 0.38 + S.tilt * 0.3);
  // 回頭看人：胸口轉一點，其餘由頸與頭分擔
  const face = S.yaw + turn + look * 0.76;
  B.chest.quaternion.multiply(rotY(Q[5], look * 0.24));
  B.head.rotation.set(-S.head - up * 0.45 + S.neck * 0.55 + S.tilt * 0.25 + tremble, face * 0.65, face * 0.15 + turn * 0.3);
  B.nape.rotation.y = face * 0.35;
  B.jaw.rotation.x = S.jaw * 0.62 + min(0.35, Math.abs(turn) * 0.5 + back * 0.8);
  for (const [s, x] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const flick = pow(max(0, sin(clock * 1.9 + x * 2 + n)), 40) * 0.35;
    B['ear' + s].rotation.set(-S.ears * 0.75, 0, x * (-0.1 - S.ears * 0.35 - flick));
  }
  for (let i = 0; i < 5; i++)
    B['tail' + i].rotation.set(
      S.tail * [0.55, 0.3, 0.2, 0.1, 0.05][i] + 0.03 * sin(clock * 1.3 - i * 0.6),
      (0.09 + 0.05 * go) * sin(clock * 1.6 - i * 0.7 + n) + S.yaw * 0.12,
      0,
    );
  /* 腿：先算出胸與臀現在的位置與角度，再解每一條腿 */
  const hipQ = Q[2].copy(B.hips.quaternion),
    chestQ = Q[3].copy(hipQ).multiply(B.spine.quaternion).multiply(B.chest.quaternion),
    chestP = A.set(...off.spine)
      .applyQuaternion(hipQ)
      .add(B.hips.position);
  D.set(...off.chest)
    .applyQuaternion(Q[4].copy(hipQ).multiply(B.spine.quaternion))
    .add(chestP);
  chestP.copy(D);
  for (const f of F) {
    const fore = f.k === 'fore';
    D.set(...off[f.k + '0' + f.s])
      .applyQuaternion(fore ? chestQ : hipQ)
      .add(fore ? chestP : B.hips.position);
    leg(w, f, D, fore ? chestQ : hipQ);
  }
  w.root.rotation.z = S.roll;
  w.root.position.y = 0.16 * smooth(S.roll / 1.5) * (st === 'dead' ? 1 : 0);
  // 眼睛：平常淡淡的，出招前亮起來，倒下就熄掉
  w.blink -= dt;
  if (w.blink < -0.12) w.blink = 1.6 + ((clock * 7.3 + n) % 3);
  const glow = st === 'dead' ? 0 : tele || hit ? 1.7 : st === 'greet' ? 1.3 : 0.75;
  w.uEye.value += ((w.blink < 0 && !tele && !hit ? 0.05 : glow) - w.uEye.value) * ease(w.blink < 0 ? 30 : 7, dt);
}
