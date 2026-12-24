// 空甲的造型（第一版，AI 暫訂）。第二版在 world/models/knights.mjs。工具在 world/models/armour-kit.mjs。
import * as THREE from 'three';
import {
  C, VOID, METAL, SOFT, SIDES, orient, grid, tube, plate, sheen, prim, T, RX, RY, RZ, SC, put, rivet, petal, root, bundle, flower,
  twig, shell, Soup, bend, trunkW, neckW, skirtW, tassetW, limbs, waist, cloth, hang, blade, lathe, material, V, clamp, mix,
  smooth, step, lin, blend, dim, rnd, rr, TONE, reseed,
} from '../models/armour-kit.mjs';
export { TONE };
const { sin, cos, PI, min, max, abs, pow, exp, sqrt, floor, hypot } = Math;

/* ---------- 頭盔 ---------- */
// 頭盔不坐在脖子上：抬高一點，底下露出根
const up = B => ({
  add(g, bone) {
    B.add(put(g, T(0, 0.018, 0)), bone);
    return this;
  },
});
const eyes = (A, w, y, z, bow) => {
  for (const [dy, r, g] of [
    [0.002, 0.0036, 1],
    [-0.004, 0.0024, 0.7],
  ])
    A.add(
      root(
        [
          [-w, y + dy, z - bow],
          [-w * 0.5, y - dy, z - bow * 0.25],
          [0, y + dy * 0.6, z],
          [w * 0.5, y - dy, z - bow * 0.25],
          [w, y + dy, z - bow],
        ],
        r,
        r,
        { seg: 10, sides: 4, glow: g },
      ),
      'Head',
    );
};
const hollow = (A, x, y, z, cy, cz = -0.006) =>
  A.add(put(prim(new THREE.SphereGeometry(1, 14, 10), VOID, SOFT), T(0, cy, cz), SC(x, y, z)), 'Head');
// 劍：像含苞的花。圓頂帶一道脊，面甲往前收成稜，兩側是萼片
function helmBud(B) {
  const A = up(B);
  const cy = 1.603,
    cz = -0.004,
    skull = (a, th) => {
      const s = sin(th),
        x = sin(a) * s * 0.1,
        y = cos(th) * 0.138,
        z = cos(a) * s * 0.124,
        l = hypot(x, y, z) || 1,
        comb = 0.02 * exp(-pow(x / 0.011, 2)) * smooth(th * 1.4 + 0.3);
      return [x, cy + y + (y / l) * comb, cz + z + (z / l) * comb];
    },
    lim = a => mix(1.385, 2.1, smooth((abs(a) - 1.1) / 0.5));
  A.add(
    plate(
      40,
      12,
      (u, v) => {
        const a = (u - 0.5) * PI * 2;
        return skull(a, 0.03 + v * (lim(a) - 0.03));
      },
      {
        wrap: true, on: 'l', out: [0, cy, cz],
        tint: (u, v) =>
          blend(
            dim(C.steel, 0.9),
            C.edge,
            exp(-pow((sin((u - 0.5) * PI * 2) * sin(v * 1.6)) / 0.1, 2)) * 0.5 + step(0.88, 1, v) * 0.35,
          ),
      },
    ),
    'Head',
  );
  const vis = (u, v) => {
    const a = (u - 0.5) * 2.76,
      f = abs(a) / 1.38,
      tuck = 1 - 0.3 * v * v;
    return [
      sin(a) * 0.108 * tuck,
      mix(1.606 - 0.008 * (1 - f), 1.47 + 0.026 * f * f, v),
      cz + cos(a) * 0.131 * tuck + 0.04 * pow(1 - f, 1.4) * sin(PI * (0.2 + 0.6 * v)),
    ];
  };
  A.add(
    plate(24, 8, vis, {
      rim: 0.005,
      tint: (u, v) => blend(dim(C.steel, 1.02 - 0.2 * v), C.edge, max(0, 1 - abs(u - 0.5) * 16) * 0.45 + step(0.1, 0, v) * 0.4),
    }),
    'Head',
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const p = vis(0.5 + s * (0.09 + i * 0.052), 0.42 + i * 0.02),
        a = s * (0.09 + i * 0.052) * 2.76;
      A.add(
        put(prim(new THREE.BoxGeometry(0.0055, 0.046 - i * 0.005, 0.006), VOID, SOFT), T(p[0], p[1], p[2]), RY(a), RX(-0.12)),
        'Head',
      );
    }
  hollow(A, 0.09, 0.122, 0.11, 1.602);
  eyes(A, 0.08, 1.6165, 0.122, 0.05);
  for (const s of [-1, 1]) {
    A.add(put(prim(new THREE.CylinderGeometry(0.019, 0.021, 0.014, 12), C.edge), T(s * 0.107, 1.6, 0.016), RZ(PI / 2)), 'Head');
  }
  for (const [a0, w, t1, lift] of [
    [-1.72, 0.36, 0.78, 0.034],
    [1.72, 0.36, 0.78, 0.034],
    [-2.5, 0.4, 0.62, 0.04],
    [2.5, 0.4, 0.62, 0.04],
    [PI, 0.34, 0.95, 0.03],
  ])
    A.add(
      plate(
        8,
        9,
        (u, v) => {
          const s = u * 2 - 1,
            q = pow(max(0, sin(PI * pow(v * 0.88 + 0.12, 0.62))), 0.85),
            th = mix(2.02, t1, v),
            p = skull(a0 + (s * w * q) / max(0.55, sin(th)), th),
            o = [p[0], p[1] - cy, p[2] - cz],
            l = hypot(...o) || 1,
            k = 1 + (0.006 + lift * v * v * v + 0.006 * (1 - s * s)) / l;
          return [o[0] * k, cy + o[1] * k + 0.012 * v * v, cz + o[2] * k];
        },
        {
          rim: 0.0036, on: 'ab', out: [0, cy, cz], k: [1, 0, 0.002],
          tint: (u, v) => {
            const s = abs(u * 2 - 1);
            return blend(
              dim(C.steel, 1.05 + 0.3 * v),
              C.edge,
              exp((-s * s) / 0.02) * 0.25 + step(0.6, 1, s) * 0.25 + step(0.75, 1, v) * 0.3,
            );
          },
        },
      ),
      'Head',
    );
  for (let i = 0; i < 3; i++)
    A.add(
      plate(
        14,
        2,
        (u, v) => {
          const a = PI + (u - 0.5) * 2.7,
            q = i + v,
            r = 0.096 + 0.013 * q;
          return [sin(a) * r, 1.54 - 0.027 * i - 0.037 * v, cz + cos(a) * (r + 0.02)];
        },
        { on: 'l' },
      ),
      'Head',
    );
}
// 槍：往前收成尖喙，頭頂一道往後掃的脊，後面垂著發光的根線
function helmBeak(B) {
  const A = up(B);
  const cy = 1.6,
    cz = -0.008,
    lim = a => mix(1.36, 2.05, smooth((abs(a) - 1) / 0.55)),
    skull = (a, th) => {
      const s = sin(th),
        up = pow(1 - min(1, th / 1.36), 1.4);
      return [sin(a) * s * 0.096, cy + cos(th) * 0.142 + up * 0.035, cz + cos(a) * s * 0.124 - up * 0.045];
    };
  A.add(
    plate(
      36,
      12,
      (u, v) => {
        const a = (u - 0.5) * PI * 2;
        return skull(a, 0.02 + v * (lim(a) - 0.02));
      },
      {
        wrap: true, on: 'l', out: [0, cy, cz],
        tint: (u, v) => blend(dim(C.steel, 0.86 + 0.2 * v), C.edge, step(0.88, 1, v) * 0.4),
      },
    ),
    'Head',
  );
  const beak = (u, v) => {
    const a = (u - 0.5) * 2.6,
      f = abs(a) / 1.3,
      p = 0.15 * pow(max(0, 1 - f), 1.55) * exp(-pow((v - 0.4) / 0.36, 2));
    return [
      sin(a) * 0.104 * (1 - 0.24 * v * v),
      mix(1.606 + 0.012 * f, 1.468 + 0.022 * f, v) - p * 0.2,
      cz + cos(a) * 0.126 * (1 - 0.2 * v * v) + p,
    ];
  };
  A.add(
    plate(24, 10, beak, {
      rim: 0.0046,
      tint: (u, v) => blend(dim(C.steel, 1.05 - 0.25 * v), C.edge, max(0, 1 - abs(u - 0.5) * 13) * 0.55 + step(0.1, 0, v) * 0.4),
    }),
    'Head',
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const p = beak(0.5 + s * (0.1 + (i % 4) * 0.035 + (i > 3 ? 0.018 : 0)), 0.42 + (i > 3 ? 0.14 : 0));
      A.add(prim(new THREE.SphereGeometry(0.0042, 5, 4).translate(p[0] * 1.012, p[1], p[2] + 0.001), VOID, SOFT), 'Head');
    }
  hollow(A, 0.086, 0.126, 0.108, 1.6);
  eyes(A, 0.078, 1.618, 0.117, 0.046);
  // 頭頂的脊
  const fin = (u, v) => {
    const th = mix(-1.02, 1.55, u),
      a = th < 0 ? 0 : PI,
      b = skull(a, abs(th)),
      h = (0.004 + 0.066 * pow(u, 0.7) * (1 - pow(u, 5) * 0.55)) * v - 0.006 * (1 - v),
      dy = cos(th * 0.75),
      dz = -sin(th * 0.75);
    return [0, b[1] + dy * h + 0.02 * v * u * u, b[2] + dz * h - 0.075 * v * u * u];
  };
  A.add(
    plate(18, 2, fin, {
      on: 'lab', rim: 0.005, out: null, k: [1, 0, 0.01],
      tint: (u, v) => blend(C.steel, C.edge, 0.1 + 0.3 * v),
    }),
    'Head',
  );
  // 盔纓：一把發光的根線，看起來像垂下來的極光
  for (let i = 0; i < 44; i++) {
    const u = 0.4 + (0.6 * (i % 22)) / 21,
      p = fin(u, 0.5 + rr(0, 0.45)),
      x = rr(-0.01, 0.01),
      w = rr(-0.1, 0.1),
      L = rr(0.3, 0.58),
      s = rr(0.75, 1.15);
    A.add(
      root(
        [
          [x, p[1], p[2]],
          [x + w * 0.3, p[1] + 0.018, p[2] - 0.07 * s],
          [x + w * 0.7, p[1] - 0.1, p[2] - 0.135 * s],
          [x + w, p[1] - L * 0.62, p[2] - 0.15 * s],
          [x + w * 1.15, p[1] - L, p[2] - 0.12 * s],
        ],
        0.0066,
        0.0022,
        { seg: 8, sides: 3, tint: v => blend(C.teal, C.bloom, v * 0.4), glow: v => 0.1 + 0.5 * v * v, soft: v => 0.02 + v * v },
      ),
      'Head',
    );
  }
  for (let i = 0; i < 3; i++)
    A.add(
      plate(
        14,
        2,
        (u, v) => {
          const a = PI + (u - 0.5) * 2.5,
            q = i + v,
            r = 0.092 + 0.009 * q;
          return [sin(a) * r, 1.535 - 0.026 * i - 0.035 * v, cz + cos(a) * (r + 0.02)];
        },
        { on: 'l' },
      ),
      'Head',
    );
}
// 盾：平頂的桶盔，十字加強條，縮在高起的護頸後面
function helmBarrel(B) {
  const A = up(B);
  const sh = shell(
      [
        [1.456, 0.118, 0.13, 0.004],
        [1.51, 0.127, 0.144, 0.004],
        [1.6, 0.128, 0.142, 0],
        [1.665, 0.121, 0.131, -0.004],
        [1.7, 0.108, 0.115, -0.006],
        [1.72, 0.07, 0.076, -0.006],
      ],
      { n: 2.5, ridge: 0.02, keel: 0.5 },
    ),
    all = (y0, y1, nv, on) =>
      A.add(
        plate(32, nv, (u, v) => sh((u - 0.5) * PI * 2, mix(y0, y1, v)), {
          wrap: true,
          on,
          rim: 0.0055, out: [0, 1.6, 0],
          tint: (u, v) => dim(C.steel, 0.86 + 0.2 * abs(sin(v * 3))),
        }),
        'Head',
      );
  all(1.458, 1.6, 6, 'tl');
  all(1.622, 1.72, 6, 't');
  A.add(
    put(
      prim(new THREE.SphereGeometry(1, 20, 6, 0, PI * 2, 0, PI / 2), dim(C.steel, 1.1)),
      T(0, 1.718, -0.006),
      SC(0.071, 0.012, 0.077),
    ),
    'Head',
  );
  A.add(
    grid(26, 1, (u, v) => sh(1.25 + u * (PI * 2 - 2.5), mix(1.598, 1.624, v), 0.001), {
      out: [0, null, 0],
      tint: dim(C.steel, 0.8),
    }),
    'Head',
  );
  // 十字條與鉚釘
  A.add(
    plate(
      4,
      14,
      (u, v) => {
        const p = sh((u - 0.5) * 0.26, mix(1.466, 1.7, v), 0.007);
        return p;
      },
      { rim: 0.0036, on: 'tlab', tint: blend(C.steel, C.edge, 0.4) },
    ),
    'Head',
  );
  for (const [y0, y1] of [
    [1.584, 1.603],
    [1.62, 1.64],
  ])
    A.add(
      plate(24, 1, (u, v) => sh((u - 0.5) * 2.9, mix(y0, y1, v), 0.006), {
        rim: 0.003, on: 'tl',
        tint: blend(C.steel, C.edge, 0.32),
      }),
      'Head',
    );
  for (const y of [1.488, 1.545, 1.665, 1.69]) A.add(rivet(sh(0, y, 0.011), 0.0065), 'Head');
  for (const s of [-1, 1]) for (const a of [0.5, 0.95, 1.35]) A.add(rivet(sh(s * a, 1.63, 0.009), 0.005), 'Head');
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const p = sh(s * (0.32 + i * 0.17), 1.495 + j * 0.028, 0.001);
        A.add(prim(new THREE.SphereGeometry(0.005, 5, 4).translate(...p), VOID, SOFT), 'Head');
      }
  hollow(A, 0.112, 0.12, 0.122, 1.6);
  eyes(A, 0.098, 1.611, 0.134, 0.05);
}

/* ---------- 三種空甲 ---------- */
const BODY = {
  劍(A, v) {
    const R = [
        [1.06, 0.11, 0.088],
        [1.1, 0.114, 0.098, 0.002],
        [1.16, 0.134, 0.12, 0.01],
        [1.22, 0.151, 0.133, 0.015],
        [1.28, 0.159, 0.129, 0.012],
        [1.34, 0.153, 0.107, 0.004],
        [1.385, 0.128, 0.085, -0.004],
        [1.42, 0.09, 0.072, -0.006],
      ],
      sh = shell(R, { n: 2.2, ridge: 0.022, keel: 0.45 });
    const top = a => 1.412 - 0.038 * pow(max(0, cos(a)), 3) - 0.06 * pow(abs(sin(a)), 8),
      low = a => 1.108 - 0.034 * pow(max(0, cos(a)), 6);
    A.add(
      plate(
        44,
        14,
        (u, t) => {
          const a = (u - 0.5) * PI * 2;
          return sh(a, mix(low(a), top(a), t));
        },
        {
          wrap: true, rim: 0.0055, out: [0, null, 0],
          tint: (u, t) => blend(dim(C.steel, 0.9 + 0.15 * t), C.edge, max(0, 1 - abs(u - 0.5) * 40) * 0.4),
        },
      ),
      'Chest',
    );
    // 胸前三片花瓣形的疊甲，背後兩片
    const lobe = (a, list) => max(0, ...list.map(([c, w, h]) => h * pow(max(0, 1 - pow(abs(a - c) / w, 1.7)), 0.62)));
    A.add(
      plate(
        30,
        6,
        (u, t) => {
          const a = (u - 0.5) * 2.1;
          return sh(
            a,
            mix(
              low(a) - 0.002,
              1.118 +
                lobe(a, [
                  [0, 0.5, 0.185],
                  [-0.66, 0.42, 0.115],
                  [0.66, 0.42, 0.115],
                ]),
              t,
            ),
            0.007 + 0.003 * sin(t * PI),
          );
        },
        {
          rim: 0.0052,
          tint: (u, t) => blend(dim(C.steel, 1.12), C.edge, step(0.7, 1, t) * 0.35 + pow(abs(cos(u * PI * 9)), 14) * 0.22),
        },
      ),
      'Chest',
    );
    A.add(
      plate(
        24,
        5,
        (u, t) => {
          const a = PI + (u - 0.5) * 1.9;
          return sh(
            a,
            mix(
              low(a),
              1.12 +
                lobe(a - PI, [
                  [-0.45, 0.5, 0.155],
                  [0.45, 0.5, 0.155],
                ]),
              t,
            ),
            0.007,
          );
        },
        { rim: 0.0045 },
      ),
      'Chest',
    );
    A.add(
      plate(
        24,
        2,
        (u, t) => {
          const a = (u - 0.5) * PI * 2;
          return [sin(a) * mix(0.088, 0.076, t), 1.4 + 0.052 * t + 0.01 * cos(a) * t, -0.006 + cos(a) * mix(0.078, 0.07, t)];
        },
        { wrap: true, on: 'l', rim: 0.005 },
      ),
      'Chest',
    );
    A.add(bundle([0, 1.36, -0.006], [0, 1.56, -0.004], 6, 0.032, 0.011, 0.5, { glow: 0.8, bulge: 0 }), neckW);
    helmBud(A);
    waist(A, [
      [0.9, 0.15, 0.128],
      [0.98, 0.134, 0.112],
      [1.05, 0.114, 0.094],
    ]);
    // 肩甲：左肩三層花瓣，右肩兩層
    for (const [n, s] of SIDES) {
      const x = s * 0.178,
        arm = n + 'Arm',
        layer = (cnt, r, y, len, wid, tilt, span, w, curl) => {
          for (let i = 0; i < cnt; i++) {
            const f = (s * PI) / 2 + (i / (cnt - 1) - 0.5) * span;
            A.add(
              put(petal(len, wid, { cup: 0.5, curl }), T(x - s * 0.012 + sin(f) * r, y, -0.005 + cos(f) * r), RY(f), RX(-tilt)),
              () => [
                [arm, w],
                ['Chest', 1 - w],
              ],
            );
          }
        },
        big = s > 0;
      A.add(put(prim(new THREE.SphereGeometry(0.062, 14, 9), dim(C.steel, 0.8)), T(x, 1.388, -0.005)), arm);
      layer(5, 0.054, 1.355, big ? 0.2 : 0.165, 0.14, 0.28, 3, 0.92, 0.3);
      layer(5, 0.032, 1.42, big ? 0.2 : 0.165, 0.15, 0.72, 3.1, 0.7, 0);
      if (big) layer(5, -0.028, 1.468, 0.185, 0.165, 1.28, 3, 0.3, -0.5);
    }
    hang(A, [
      [0.5, 0.15, 0.982, 0.25, 0.15, 0.3],
      [-0.5, 0.15, 0.982, 0.25, 0.15, 0.3],
      [1.35, 0.155, 0.985, 0.27, 0.165, 0.4],
      [-1.35, 0.155, 0.985, 0.27, 0.165, 0.4],
      [2.3, 0.15, 0.985, 0.25, 0.16, 0.34],
      [-2.3, 0.15, 0.985, 0.25, 0.16, 0.34],
      [PI, 0.148, 0.985, 0.24, 0.15, 0.3],
    ]);
    cloth(
      A,
      [
        [1.75, 0.55, 0.56, 1],
        [-1.75, 0.55, 0.5, 2],
        [2.75, 0.5, 0.62, 3],
        [-2.75, 0.5, 0.6, 4],
      ],
      C.rose,
      { r: 0.142 },
    );
    limbs(A, {
      wing: {
        elbow: (A, x, s, z, g, b) =>
          A.add(put(petal(0.12, 0.085, { cup: 0.6 }), T(x + s * 0.03, 1.15, z - 0.03), RY(s * 2.2), RX(-0.35)), b),
        knee: (A, q, s, g, b) => {
          A.add(put(petal(0.13, 0.11, { cup: 0.6, curl: 0.1 }), T(q, 0.55, 0.058), RX(-0.04)), b);
          A.add(
            put(petal(0.1, 0.07, { cup: 0.4 }), T(q + s * 0.052, 0.5, 0.01), RY((s * PI) / 2), RX(0.35), RZ(PI - s * 0.6)),
            b,
          );
        },
      },
    });
    // 主人睡著後長出來的櫻枝：一具在左肩，一具在頭盔
    A.add(
      [
        root(
          [
            [0.05, 1.1, 0.1],
            [0.11, 1.2, 0.125],
            [0.13, 1.32, 0.1],
            [0.17, 1.42, 0.05],
            [0.19, 1.5, 0],
          ],
          0.011,
          0.008,
          { glow: 0.2 },
        ),
      ],
      'Chest',
    );
    if (v) {
      A.add(twig([-0.05, 1.72, -0.04], [-0.5, 1, -0.3], 0.13, { n: 10 }), 'Head');
      A.add(twig([0.18, 1.49, 0], [0.6, 0.8, -0.2], 0.1, { n: 5 }), 'Chest');
    } else A.add(twig([0.18, 1.49, 0], [0.7, 1, -0.1], 0.17, { n: 15 }), 'Chest');
  },
  槍(A, v) {
    const R = [
        [1.05, 0.098, 0.082],
        [1.1, 0.104, 0.096, 0.002],
        [1.17, 0.126, 0.118, 0.012],
        [1.24, 0.145, 0.13, 0.016],
        [1.3, 0.149, 0.118, 0.01],
        [1.35, 0.14, 0.098, 0.002],
        [1.39, 0.118, 0.08, -0.004],
        [1.425, 0.086, 0.07, -0.006],
      ],
      sh = shell(R, { n: 2.1, ridge: 0.034, keel: 0.42 });
    const top = a => 1.414 - 0.03 * pow(max(0, cos(a)), 3) - 0.055 * pow(abs(sin(a)), 8),
      low = a => 1.112 - 0.056 * pow(max(0, cos(a)), 8);
    A.add(
      plate(
        44,
        14,
        (u, t) => {
          const a = (u - 0.5) * PI * 2;
          return sh(a, mix(low(a), top(a), t));
        },
        {
          wrap: true, rim: 0.005,
          tint: (u, t) => blend(dim(C.steel, 0.92 + 0.12 * t), C.edge, max(0, 1 - abs(u - 0.5) * 34) * 0.5),
        },
      ),
      'Chest',
    );
    // 斜著疊的長甲片，像垂下來的光幕
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        A.add(
          plate(
            8,
            5,
            (u, t) => {
              const a = s * mix(0.1 + i * 0.34, 0.5 + i * 0.36, u),
                y = mix(1.106 + i * 0.004 - 0.04 * (1 - u) * (i ? 0 : 1), 1.32 - i * 0.035 - 0.05 * u, t);
              return sh(a, y, 0.005 + 0.003 * (2 - i));
            },
            { rim: 0.0036, on: 'lab', tint: (u, t) => blend(dim(C.steel, 1.1), C.edge, step(0.75, 1, u) * 0.25) },
          ),
          'Chest',
        );
    A.add(
      plate(
        24,
        3,
        (u, t) => {
          const a = (u - 0.5) * PI * 2;
          return [sin(a) * mix(0.086, 0.082, t), 1.4 + (0.075 + 0.02 * cos(a)) * t, -0.006 + cos(a) * mix(0.076, 0.082, t)];
        },
        { wrap: true, on: 'l', rim: 0.0046 },
      ),
      'Chest',
    );
    A.add(bundle([0, 1.36, -0.006], [0, 1.56, -0.004], 6, 0.03, 0.01, 0.6, { glow: 0.9, bulge: 0 }), neckW);
    helmBeak(A);
    waist(A, [
      [0.9, 0.142, 0.12],
      [0.98, 0.126, 0.106],
      [1.05, 0.104, 0.088],
    ]);
    for (const [n, s] of SIDES) {
      const x = s * 0.182,
        arm = n + 'Arm';
      A.add(
        put(
          prim(new THREE.SphereGeometry(0.066, 16, 10, 0, PI * 2, 0, PI * 0.62), dim(C.steel, 1.12)),
          T(x, 1.392, -0.005),
          SC(1, 1, 1.12),
        ),
        arm,
      );
      for (let i = 0; i < 3; i++)
        A.add(
          put(
            plate(
              16,
              2,
              (u, t) => {
                const a = (s * PI) / 2 + (u - 0.5) * 4.4,
                  r = 0.066 - 0.003 * i + 0.008 * t;
                return [sin(a) * r, 1.386 - i * 0.036 - 0.05 * t, cos(a) * r * 1.1];
              },
              { on: 'l', out: [0, null, 0] },
            ),
            T(x, 0, -0.005),
          ),
          arm,
        );
      A.add(
        put(
          prim(new THREE.CylinderGeometry(0.046, 0.05, 0.01, 16), dim(C.steel, 1.2)),
          T(s * 0.128, 1.325, 0.112),
          RX(PI / 2 + 0.1),
          RZ(-s * 0.3),
        ),
        'Chest',
      );
      A.add(
        put(prim(new THREE.TorusGeometry(0.046, 0.0045, 4, 16), C.edge), T(s * 0.128, 1.325, 0.117), RX(0.1), RY(s * 0.3)),
        'Chest',
      );
      A.add(rivet([s * 0.13, 1.325, 0.122], 0.012), 'Chest');
    }
    hang(A, [
      [0.42, 0.138, 0.98, 0.34, 0.115, 0.16, { curl: 0.1 }],
      [-0.42, 0.138, 0.98, 0.34, 0.115, 0.16, { curl: 0.1 }],
      [1.3, 0.142, 0.982, 0.37, 0.13, 0.24, { curl: 0.1 }],
      [-1.3, 0.142, 0.982, 0.37, 0.13, 0.24, { curl: 0.1 }],
      [2.2, 0.14, 0.982, 0.3, 0.12, 0.22],
      [-2.2, 0.14, 0.982, 0.3, 0.12, 0.22],
    ]);
    cloth(
      A,
      [
        [2.72, 0.42, 0.86, 1, 0.15],
        [-2.72, 0.42, 0.8, 2, 0.15],
        [0, 0.2, 0.46, 3, 0.05],
      ],
      C.teal,
      { r: 0.13 },
    );
    // 只披左肩的短披風
    A.add(
      grid(
        12,
        14,
        (u, t) => {
          const a = mix(1.5, 3.75, u),
            w = 0.5 + 0.5 * sin(u * PI * 5 + 1),
            r = mix(0.075, 0.2, pow(t, 0.8)) + w * 0.03 * t,
            tear = 0.1 * (sin(u * 23) * 0.5 + 0.5) * step(0.7, 1, t);
          return [0.165 + sin(a) * r * 0.82, 1.452 - 0.012 * u - t * (0.66 - tear), -0.02 + cos(a) * r - 0.03 * t];
        },
        {
          k: (u, t) => [0, 0, 0.02 + 0.5 * t * t],
          tint: (u, t) =>
            blend(dim(C.teal, 0.7 + 0.6 * (0.5 + 0.5 * sin(u * PI * 5 + 1))), lin('#5A4A7E'), step(0.35, 1, t) * 0.7),
        },
      ),
      (x, y) => {
        const k = step(1.4, 1.1, y);
        return [
          ['Chest', 1 - k * 0.45],
          ['LeftArm', k * 0.2],
          ['SkirtB', k * 0.25],
        ];
      },
    );
    A.add(
      tube(
        [
          [0.235, 1.455, 0.03],
          [0.242, 1.452, -0.04],
          [0.2, 1.447, -0.095],
          [0.11, 1.442, -0.1],
        ].map(p => V(...p)),
        0.007,
        0.007,
        { seg: 10 },
      ),
      'Chest',
    );
    A.add(rivet([0.233, 1.456, 0.034], 0.016), 'Chest');
    limbs(A, {
      g: 0.93, toe: 1.5,
      wing: {
        elbow: (A, x, s, z, g, b) => A.add(put(petal(0.15, 0.055, { cup: 0.5 }), T(x, 1.13, z - 0.035), RX(2.5), RY(PI)), b),
        knee: (A, q, s, g, b) => A.add(put(petal(0.17, 0.085, { cup: 0.6, curl: 0.15 }), T(q, 0.585, 0.05), RX(-0.06)), b),
      },
    });
    A.add(
      [
        root(
          [
            [-0.08, 1.09, -0.06],
            [-0.125, 1.18, 0.02],
            [-0.13, 1.28, 0.08],
            [-0.1, 1.38, 0.085],
          ],
          0.009,
          0.006,
          { glow: 0.45 },
        ),
      ],
      'Chest',
    );
    A.add(
      v
        ? twig([-0.19, 1.44, 0], [-0.6, 0.9, -0.2], 0.1, { n: 5, bloom: 0.02 })
        : twig([-0.1, 1.39, 0.08], [-0.4, 0.7, 0.6], 0.07, { n: 5, bloom: 0.018 }),
      'Chest',
    );
  },
  盾(A, v) {
    const R = [
        [1.05, 0.13, 0.112],
        [1.1, 0.138, 0.126, 0.004],
        [1.18, 0.158, 0.148, 0.012],
        [1.26, 0.17, 0.156, 0.014],
        [1.33, 0.168, 0.14, 0.006],
        [1.39, 0.146, 0.114, 0],
        [1.43, 0.11, 0.092, -0.004],
      ],
      sh = shell(R, { n: 2.7, ridge: 0.016, keel: 0.7 });
    const top = a => 1.418 - 0.03 * pow(max(0, cos(a)), 3) - 0.05 * pow(abs(sin(a)), 8);
    A.add(
      plate(
        44,
        14,
        (u, t) => {
          const a = (u - 0.5) * PI * 2;
          return sh(a, mix(1.1, top(a), t));
        },
        { wrap: true, rim: 0.0065, tint: (u, t) => dim(C.steel, 0.82 + 0.22 * t) },
      ),
      'Chest',
    );
    // 橫向疊起來的厚板，加鉚釘
    for (const [y0, y1, w, off] of [
      [1.098, 1.17, 1.25, 0.012],
      [1.155, 1.245, 1.18, 0.01],
      [1.232, 1.335, 1.05, 0.008],
    ]) {
      A.add(
        plate(20, 3, (u, t) => sh((u - 0.5) * 2 * w, mix(y0, y1 + 0.014 * (1 - abs(u - 0.5) * 2), t), off + 0.005 * (1 - t)), {
          rim: 0.005,
          tint: (u, t) => blend(dim(C.steel, 0.98 + 0.2 * (1 - t)), C.edge, step(0.2, 0, t) * 0.3),
        }),
        'Chest',
      );
      for (const s of [-1, 1]) A.add(rivet(sh(s * (w - 0.1), (y0 + y1) / 2, off + 0.006), 0.0085), 'Chest');
    }
    A.add(
      plate(16, 6, (u, t) => sh(PI + (u - 0.5) * 2.1, mix(1.08, 1.36, t), 0.012), { rim: 0.005 }),
      'Chest',
    );
    A.add(
      plate(
        24,
        3,
        (u, t) => {
          const a = (u - 0.5) * PI * 2;
          return [sin(a) * mix(0.112, 0.125, t), 1.405 + (0.06 - 0.012 * cos(a)) * t, cos(a) * mix(0.098, 0.125, t)];
        },
        { wrap: true, on: 'l', rim: 0.007 },
      ),
      'Chest',
    );
    A.add(bundle([0, 1.36, -0.004], [0, 1.55, 0], 6, 0.045, 0.013, 0.4, { glow: 0.8, bulge: 0 }), neckW);
    helmBarrel(A);
    waist(
      A,
      [
        [0.88, 0.178, 0.158],
        [0.98, 0.158, 0.138],
        [1.05, 0.134, 0.114],
      ],
      { g: 1.2, rows: 3 },
    );
    // 方正的大肩甲，內側立起護頸板
    for (const [n, s] of SIDES) {
      const x = s * 0.2,
        arm = n + 'Arm',
        box = (a, th, o = 0) => {
          const st = sin(th),
            k = pow(pow(abs(cos(a)), 3) + pow(abs(sin(a)), 3), -1 / 3);
          return [x + s * cos(a) * k * st * (0.108 + o), 1.392 + cos(th) * (0.098 + o), -0.004 + sin(a) * k * st * (0.128 + o)];
        },
        W = w => () => [
          [arm, w],
          ['Chest', 1 - w],
        ];
      A.add(
        plate(22, 8, (u, t) => box((u - 0.5) * 4.6, 0.05 + t * 1.5), {
          rim: 0.0065, on: 'lab', out: [x, 1.36, 0],
          tint: (u, t) => blend(dim(C.steel, 1.08 - 0.2 * t), C.edge, step(0.8, 1, t) * 0.4),
        }),
        W(0.62),
      );
      for (let i = 0; i < 2; i++)
        A.add(
          plate(
            20,
            2,
            (u, t) => {
              const p = box((u - 0.5) * (4.1 - i * 0.3), PI / 2, 0.003 + i * 0.002 + 0.008 * t);
              return [p[0], 1.372 - i * 0.055 - 0.078 * t, p[2]];
            },
            { rim: 0.0058, on: 'lab', out: [x, null, 0] },
          ),
          W(0.9),
        );
      for (let i = 0; i < 6; i++) A.add(rivet(box((i / 5 - 0.5) * 3.9, 1.34, 0.003), 0.0085), W(0.62));
      A.add(
        plate(
          12,
          4,
          (u, t) => {
            const z = mix(0.115, -0.12, u),
              h = 0.125 * pow(sin(PI * clamp(u * 0.8 + 0.12)), 0.6);
            return [s * (0.128 + 0.026 * t + 0.05 * pow(abs(u - 0.5) * 2, 2) * -1), 1.43 + h * t, z];
          },
          { rim: 0.006, on: 'lab', out: [0, null, 0], tint: (u, t) => blend(C.steel, C.edge, step(0.6, 1, t) * 0.35) },
        ),
        'Chest',
      );
    }
    // 前後左右四片厚重的方形裙甲
    for (const [f, w, len, tilt] of [
      [0.52, 0.17, 0.24, 0.22],
      [-0.52, 0.17, 0.24, 0.22],
      [1.5, 0.2, 0.27, 0.32],
      [-1.5, 0.2, 0.27, 0.32],
      [2.55, 0.19, 0.25, 0.26],
      [-2.55, 0.19, 0.25, 0.26],
    ])
      for (let i = 0; i < 2; i++)
        A.add(
          put(
            plate(
              6,
              3,
              (u, t) => {
                const q = u * 2 - 1;
                return [
                  q * w * 0.5 * (1 + 0.08 * t),
                  -(i * 0.5 + t * 0.56) * len,
                  0.012 * i - 0.16 * q * q * w * 0.5 + 0.008 * t,
                ];
              },
              { rim: 0.0052, on: 'lab', out: null, k: [1, 0, 0.002], tint: sheen(C.steel, 0.7, 0.45) },
            ),
            T(sin(f) * 0.172, 0.955, cos(f) * 0.15),
            RY(f),
            RX(-tilt),
          ),
          tassetW,
        );
    cloth(
      A,
      [
        [0.0, 0.42, 0.4, 1, 0.06],
        [PI, 0.6, 0.5, 2, 0.08],
        [1.6, 0.5, 0.42, 3, 0.08],
        [-1.6, 0.5, 0.42, 4, 0.08],
      ],
      C.slate,
      { r: 0.16 },
    );
    limbs(A, {
      g: 1.22, dx: 0.02, toe: 0.5,
      wing: {
        elbow: (A, x, s, z, g, b) =>
          A.add(
            put(
              plate(
                6,
                3,
                (u, t) => {
                  const q = u * 2 - 1;
                  return [q * 0.052, -t * 0.11, 0.012 - 0.4 * q * q * 0.05];
                },
                { rim: 0.0045, out: null, k: [1, 0, 0.002] },
              ),
              T(x + s * 0.035, 1.185, z - 0.04),
              RY(s * 2.3),
            ),
            b,
          ),
        knee: (A, q, s, g, b) => {
          A.add(
            put(
              plate(
                6,
                4,
                (u, t) => {
                  const k = u * 2 - 1;
                  return [k * 0.062, -t * 0.13, 0.014 - 0.45 * k * k * 0.06];
                },
                { rim: 0.005, out: null, k: [1, 0, 0.002] },
              ),
              T(q, 0.55, 0.07),
            ),
            b,
          );
          A.add(rivet([q, 0.49, 0.088], 0.012), b);
        },
      },
    });
    A.add(
      [
        root(
          [
            [-0.1, 1.08, 0.12],
            [-0.15, 1.18, 0.13],
            [-0.17, 1.3, 0.1],
            [-0.15, 1.42, 0.06],
            [-0.17, 1.5, 0.02],
          ],
          0.014,
          0.009,
          { glow: 0.25 },
        ),
        root(
          [
            [0.05, 1.07, -0.12],
            [0.1, 1.2, -0.16],
            [0.05, 1.32, -0.15],
            [0.09, 1.43, -0.1],
          ],
          0.013,
          0.008,
          { glow: 0.25 },
        ),
      ],
      'Chest',
    );
    A.add(
      v
        ? twig([-0.06, 1.715, -0.03], [-0.3, 1, -0.2], 0.12, { n: 10 })
        : twig([-0.17, 1.5, 0.02], [-0.8, 0.8, 0.2], 0.13, { n: 10 }),
      v ? 'Head' : 'Chest',
    );
  },
};

const ARMS = {
  劍(S) {
    S.add(blade(0.105, 0.93, 0.029, 0.0062, v => (v > 0.84 ? 0.82 * pow(max(0, 1 - (v - 0.84) / 0.16), 0.75) : 1 - 0.215 * v)));
    for (const z of [1, -1])
      S.add(
        grid(2, 4, (u, v) => [(u - 0.5) * 0.012 * (1 - v * 0.4), 0.12 + v * 0.52, z * 0.0068], {
          tint: C.deep, k: [1, 0.12, 0.01],
        }),
      );
    S.add(
      lathe(
        [
          [-0.112, 0.004],
          [-0.104, 0.019],
          [-0.082, 0.021],
          [-0.066, 0.012],
          [-0.05, 0.0135],
          [0.0, 0.0155],
          [0.06, 0.0135],
          [0.076, 0.02],
        ],
        (u, v) => (v > 0.3 && v < 0.9 ? dim(C.leather, 0.7 + 0.4 * abs(sin(v * 42))) : C.steel),
        [0.6, 0, 0],
      ),
    );
    for (const s of [-1, 1]) {
      S.add(put(petal(0.135, 0.046, { cup: 0.3, curl: -0.35, base: dim(C.steel, 1.1) }), T(s * 0.008, 0.092, 0), RZ(s * 1.72)));
      S.add(
        put(
          petal(0.135, 0.046, { cup: 0.3, curl: -0.35, base: dim(C.steel, 1.1) }),
          T(s * 0.008, 0.092, 0),
          RY(PI),
          RZ(-s * 1.72),
        ),
      );
    }
  },
  槍(S) {
    S.add(
      lathe(
        [
          [-0.86, 0.004],
          [-0.8, 0.017],
          [-0.78, 0.013],
          [-0.3, 0.0145],
          [0.4, 0.0145],
          [0.96, 0.0135],
          [1, 0.022],
          [1.04, 0.024],
          [1.08, 0.017],
          [1.13, 0.02],
        ],
        (u, v) => (v > 0.24 && v < 0.62 ? dim(C.leather, 0.62 + 0.3 * abs(sin(v * 60))) : dim(C.steel, 0.95)),
        [0.5, 0, 0],
        9,
      ),
    );
    for (const y of [-0.3, 0.2, 0.5, 0.8])
      S.add(
        lathe(
          [
            [y - 0.012, 0.015],
            [y - 0.008, 0.0195],
            [y + 0.008, 0.0195],
            [y + 0.012, 0.015],
          ],
          C.edge,
          METAL,
          9,
        ),
      );
    S.add(
      blade(1.11, 0.44, 0.05, 0.0095, v =>
        v < 0.22 ? 0.42 + 0.58 * smooth(v / 0.22) : pow(max(0, 1 - (v - 0.22) / 0.78), 0.72),
      ),
    );
    for (const s of [-1, 1])
      S.add(
        put(
          petal(0.13, 0.036, { cup: 0.2, curl: 0.5, base: dim(C.steel, 1.2) }),
          T(s * 0.014, 1.1, 0),
          RY((s * PI) / 2),
          RX(0.95),
          RZ(PI),
        ),
      );
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05,
        l = rr(0.2, 0.42);
      S.add(
        root(
          [
            [cos(a) * 0.02, 1.03, sin(a) * 0.02],
            [cos(a) * 0.05, 0.96, sin(a) * 0.05],
            [cos(a) * 0.06, 1.02 - l * 0.6, sin(a) * 0.07],
            [cos(a) * 0.05, 1.02 - l, sin(a) * 0.06],
          ],
          0.004,
          0.0016,
          { seg: 7, sides: 3, tint: v => blend(C.teal, C.bloom, v * 0.4), glow: v => 0.15 + 0.6 * v, soft: v => 0.02 + 0.5 * v },
        ),
      );
    }
  },
  盾(S) {
    S.add(blade(0.1, 0.7, 0.036, 0.0075, v => (v > 0.78 ? 0.922 * pow(max(0, 1 - (v - 0.78) / 0.22), 0.8) : 1 - 0.1 * v)));
    S.add(
      lathe(
        [
          [-0.11, 0.006],
          [-0.1, 0.024],
          [-0.075, 0.024],
          [-0.06, 0.014],
          [0, 0.0165],
          [0.06, 0.0145],
          [0.075, 0.02],
        ],
        (u, v) => (v > 0.3 && v < 0.9 ? dim(C.leather, 0.7 + 0.4 * abs(sin(v * 38))) : C.steel),
        [0.6, 0, 0],
      ),
    );
    S.add(put(prim(new THREE.BoxGeometry(0.2, 0.024, 0.03), dim(C.steel, 1.15)), T(0, 0.088, 0)));
    for (const s of [-1, 1]) S.add(put(prim(new THREE.BoxGeometry(0.03, 0.036, 0.036), C.edge), T(s * 0.1, 0.088, 0)));
  },
};
// 塔盾：黑鋼厚板，中央一道稜，橫條加鉚釘；根從盾緣爬上來
function tower(S, v) {
  const R = 0.62,
    W = 0.76,
    A = W / R / 2,
    top = s => 0.63 - 0.1 * pow(abs(s), 1.6),
    bot = s => -0.62 + 0.17 * pow(abs(s), 1.4),
    face = (u, t, off = 0) => {
      const s = u * 2 - 1,
        a = s * A,
        r = R + off;
      return [
        sin(a) * r,
        mix(bot(s), top(s), t),
        0.08 - R + cos(a) * r + 0.036 * max(0, 1 - abs(s) / 0.2) + 0.012 * step(0.86, 0.92, abs(s)),
      ];
    };
  S.add(
    grid(28, 14, (u, t) => face(u, t), {
      out: [0, null, -2],
      tint: (u, t) => {
        const s = abs(u * 2 - 1);
        return blend(dim(C.steel, 0.8 + 0.22 * t), C.edge, step(0.2, 0, s) * 0.28 + step(0.9, 1, s) * 0.25);
      },
    }),
  );
  S.add(
    orient(
      grid(14, 6, (u, t) => face(mix(0.02, 0.98, u), mix(0.02, 0.98, t), -0.026), {
        tint: (u, t) => dim(C.leather, 0.5 + 0.3 * abs(sin(u * 22))),
        k: SOFT,
      }),
      [0, null, 2],
    ),
  );
  const loop = [...Array(15)]
    .map((_, i) => face(i / 14, 1))
    .concat(
      [...Array(9)].map((_, i) => face(1, 1 - (i + 1) / 10)),
      [...Array(15)].map((_, i) => face(1 - i / 14, 0)),
      [...Array(9)].map((_, i) => face(0, (i + 1) / 10)),
    )
    .map(p => V(p[0], p[1], p[2] - 0.012));
  S.add(tube(loop, 0.0165, 0.0165, { seg: 84, sides: 6, closed: true, tint: blend(C.steel, C.edge, 0.55) }));
  for (const [t0, t1] of [
    [0.17, 0.235],
    [0.765, 0.83],
  ]) {
    S.add(
      plate(24, 1, (u, t) => face(mix(0.03, 0.97, u), mix(t0, t1, t), 0.012), {
        rim: 0.0042, on: 'tl', out: [0, null, -2],
        tint: blend(C.steel, C.edge, 0.16),
      }),
    );
    for (let i = 0; i < 7; i++) S.add(rivet(face(mix(0.07, 0.93, i / 6), (t0 + t1) / 2, 0.018), 0.0115));
  }
  // 內側的握把和前臂的皮帶
  S.add(
    tube(
      [
        [-0.085, 0.1, 0.05],
        [-0.075, 0.1, -0.045],
        [0, 0.1, -0.062],
        [0.075, 0.1, -0.045],
        [0.085, 0.1, 0.05],
      ].map(p => V(...p)),
      0.0125,
      0.0125,
      { seg: 12, sides: 6, tint: C.leather, k: [0.1, 0, 0.002] },
    ),
  );
  for (const y of [0.16, 0.04]) S.add(put(prim(new THREE.BoxGeometry(0.24, 0.03, 0.012), dim(C.steel, 1.2)), T(0, y, 0.046)));
  // 盾心：一圈厚邊，六片花瓣形的鋼
  for (let i = 0; i < 5; i++)
    S.add(
      put(
        petal(0.175, 0.125, { cup: 0.12, curl: 0.12, base: dim(C.steel, 1.15) }),
        T(0, 0, 0.118),
        RZ(PI + i * PI * 0.4),
        RX(0.1),
        T(0, -0.052, 0),
      ),
    );
  S.add(
    put(
      prim(new THREE.SphereGeometry(0.068, 16, 6, 0, PI * 2, 0, PI / 2), blend(C.steel, C.edge, 0.3)),
      T(0, 0, 0.112),
      RX(PI / 2),
    ),
  );
  S.add(put(prim(new THREE.TorusGeometry(0.07, 0.009, 6, 20), C.edge), T(0, 0, 0.118)));
  const on = (x, y, o = 0.012) => {
      const s = clamp(x / (W / 2), -1, 1),
        u = (s + 1) / 2,
        t = clamp((y - bot(s)) / (top(s) - bot(s)));
      return face(u, t, o);
    },
    f = v ? -1 : 1;
  S.add([
    root([on(f * 0.36, -0.42), on(f * 0.27, -0.3), on(f * 0.3, -0.12), on(f * 0.2, 0.04), on(f * 0.24, 0.2)], 0.017, 0.007, {
      glow: 0.3,
    }),
    root([on(f * 0.34, -0.36), on(f * 0.2, -0.38), on(f * 0.1, -0.27), on(f * 0.12, -0.14)], 0.012, 0.005, { glow: 0.3 }),
    root([on(f * 0.29, -0.22), on(f * 0.36, -0.05), on(f * 0.33, 0.12)], 0.01, 0.005, { glow: 0.3 }),
  ]);
  for (const [x, y, n] of [
    [0.24, 0.2, 10],
    [0.12, -0.14, 5],
    [0.33, 0.12, 5],
  ])
    S.add(twig(on(f * x, y), [f * 0.3, 0.6, 0.7], 0.09, { n, bloom: 0.026 }));
}

// kind：劍、槍、盾；v：同一種的第幾具（0 或 1），櫻枝長的位置不同；rig：captain.mjs 的模型，只借骨架
export function buildLook({ kind, v = 0, env, rig }) {
  reseed(7 + '劍槍盾'.indexOf(kind) * 131 + v * 37);
  const U = {
      uT: { value: 0 }, uLife: { value: 1 }, uFrost: { value: 1 }, uLift: { value: 0.2 }, uRim: { value: 0.42 },
      uFlat: { value: 0 },
    },
    mat = material(env, U),
    skeleton = rig.meshes[0].skeleton,
    index = Object.fromEntries(skeleton.bones.map((b, i) => [b.name, i]));
  const A = new Soup();
  BODY[kind](A, v);
  const body = new THREE.SkinnedMesh(A.merge(index), mat);
  body.name = 'armour.' + kind;
  body.bind(skeleton, rig.meshes[0].bindMatrix);
  body.boundingSphere = new THREE.Sphere(V(0, 1, 0), 2.4);
  const W = new Soup();
  ARMS[kind](W);
  const weapon = new THREE.Mesh(W.merge(), mat);
  let shield = null;
  if (kind === '盾') {
    const S = new Soup();
    tower(S, v);
    shield = new THREE.Group();
    shield.add(new THREE.Mesh(S.merge(), mat));
  }
  return {
    body,
    weapon,
    shield,
    U,
    mat,
    scale: { 劍: 1.06, 槍: 1.1, 盾: 1.16 }[kind],
    drop() {
      body.geometry.dispose();
      weapon.geometry.dispose();
      shield?.children[0].geometry.dispose();
      mat.dispose();
    },
  };
}
