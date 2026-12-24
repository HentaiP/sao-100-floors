// 第 3 具・霜鷺槍鬼。設計圖：generated_images/f93-空甲/重繪/3-霜鷺槍鬼/。
// 鷺首：細長直喙、往後掃的尖刺、兩根拱過背後的長翎；樹根絞成長頸。結霜的鋼羽披到膝，尖端掛著冰；兩條霜紗飄帶；三趾鳥爪鐵靴；細長的錐形槍。
import * as THREE from 'three';
import {
  C, VOID, SOFT, METAL, SIDES, prim, T, RX, RY, RZ, SC, put, root, shell, grid, tube, lathe, trunkW, neckW, skirtW, frontW,
  tassetW, V, clamp, mix, smooth, step, lin, blend, dim, rr,
} from '../armour-kit.mjs';
import {
  steel, cusp, leaf, rosette, spray, drape, folds, onShell, lattice, ringPlate, arms, legs, aim, loft, tassel, capeW, ribbon,
} from '../knight-parts.mjs';
const { sin, cos, PI, min, max, abs, pow, round } = Math;
const ICE = lin('#B4C2D0'),
  SHADE = lin('#1D1D26'),
  CORD = lin('#8B8794'),
  VEIL = lin('#6FA9A8');

export const name = '霜鷺槍鬼',
  scale = 1.15;
export const tones = {
  steel: '#625E69', deep: '#33313A', edge: '#BDB1B6', bark: '#4B4245', bloom: '#EFBBC9', bloomDeep: '#B05F7E', leather: '#46434E',
};
export const light = () => ({
  uInk: { value: V(1.3, 1.16, 1.2) }, uCool: { value: 0.4 }, uHue: { value: 0.04 }, uFrost: { value: 1 },
});

// 羽：邊緣一節一節的缺口；末端是一根細冰柱
const plumeOf = (n, ice) => t => {
  const m = 1 - ice,
    q = t / m,
    e = round(t * n) % 2 ? 0.82 : 1;
  return t > m ? 0.07 * (1 - (t - m) / ice) : (0.5 + 0.5 * smooth(q / 0.35)) * pow(max(0, 1 - pow(q, 2.4)), 0.9) * e + 0.06;
};

export const body = A => {
  /* ---- 軀幹：窄長，腰側露出樹根 ---- */
  const W = shell(
      [
        [0.88, 0.138, 0.114],
        [0.96, 0.122, 0.1],
        [1.05, 0.098, 0.084],
        [1.13, 0.106, 0.09, 0.004],
        [1.2, 0.124, 0.106, 0.008],
      ],
      { n: 2.2 },
    ),
    B = shell(
      [
        [1.1, 0.104, 0.09, 0.004],
        [1.17, 0.124, 0.11, 0.012],
        [1.25, 0.147, 0.134, 0.018],
        [1.31, 0.15, 0.128, 0.012],
        [1.37, 0.134, 0.1, 0.002],
        [1.42, 0.104, 0.078, -0.002],
        [1.47, 0.078, 0.068, -0.002],
      ],
      { n: 2.2, ridge: 0.022, keel: 0.45 },
    );
  lattice(A, W, 0.9, 1.22, 24, trunkW, { r: 0.0072, glow: 0.6, turn: 1.1 });
  onShell(A, B, 'Chest', {
    top: a => 1.43 - 0.04 * pow(max(0, cos(a)), 3) - 0.05 * pow(abs(sin(a)), 8),
    low: a =>
      1.17 - 0.06 * cusp(a, 0, 0.7) + 0.03 * cusp(a, PI / 2, 0.8) + 0.03 * cusp(a, -PI / 2, 0.8) - 0.04 * cusp(a, PI, 0.9),
    nu: 44, nv: 10, cell: 'vine', rep: 4, uv: [0, 0.05, 1, 0.95],
    tint: steel(1.05, 0.75),
  });
  for (const s of [-1, 1])
    onShell(A, B, 'Chest', {
      a0: s * 0.03, a1: s * 1.12,
      top: a => 1.375 - 0.035 * abs(a),
      low: a => 1.215 + 0.045 * abs(a),
      off: 0.008, nu: 12, nv: 7, cell: 'sakura',
      uv: s > 0 ? [0.04, 0.04, 0.96, 0.96] : [0.96, 0.04, 0.04, 0.96],
      tint: steel(1.1, 0.85),
    });
  for (const [y, h, o] of [
    [1.17, 0.07, 0.012],
    [1.11, 0.066, 0.009],
    [1.05, 0.066, 0.008],
  ])
    onShell(A, W, 'Spine', {
      a0: -1.05, a1: 1.05,
      top: a => y - 0.022 * abs(a),
      low: a => y - h - 0.026 * cusp(a, 0, 0.7) + 0.03 * abs(a),
      off: o, nu: 16, nv: 3, on: 'lab', cell: 'thorn', uv: [0, 0.2, 1, 0.4],
    });
  A.add(
    aim(leaf(0.2, 0.07, { prof: 'thorn', keel: 0.02, cup: 0.3, cell: 'vein' }), [0, 1.3, 0.152], [0, -1, 0.03], [0, 0.1, 1]),
    'Chest',
  );

  /* ---- 長頸：樹根絞成，後面一排小尖甲 ---- */
  const N = shell(
    [
      [1.36, 0.084, 0.074],
      [1.44, 0.066, 0.06, 0.002],
      [1.53, 0.056, 0.054, 0.008],
      [1.62, 0.056, 0.058, 0.016],
      [1.7, 0.058, 0.064, 0.02],
    ],
    {},
  );
  lattice(A, N, 1.37, 1.69, 24, neckW, { r: 0.0074, glow: 1.1, turn: 1.5, vein: 0.6 });
  for (let i = 0; i < 4; i++) {
    const y = 1.68 - i * 0.062,
      p = N(PI, y, 0.006);
    A.add(
      aim(leaf(0.085, 0.062 + 0.006 * i, { cup: 0.6, curl: 0.5, nv: 4, keel: 0.016 }), p, [0, -1, -0.5], [0, 0.4, -1]),
      neckW,
    );
  }
  // 尖領：頸側兩片高起，其餘往外翻
  for (const [f, L, w, up] of [
    [0.55, 0.13, 0.085, 0.5],
    [1.25, 0.2, 0.1, 0.3],
    [1.95, 0.19, 0.1, 0.32],
    [2.7, 0.14, 0.1, 0.4],
  ])
    for (const s of [-1, 1])
      A.add(
        aim(
          leaf(L, w, { cup: 0.5, curl: -0.55, nv: 6, cell: 'vein' }),
          [s * sin(f) * 0.088, 1.4 + (f < 1 ? -0.02 : 0), cos(f) * 0.078],
          [s * sin(f) * up, 1, cos(f) * up],
          [s * sin(f), 0.2, cos(f)],
        ),
        'Chest',
      );

  /* ---- 鷺首 ---- */
  const H = loft([
    [-0.165, 1.735, 0.006, 0.006],
    [-0.12, 1.735, 0.044, 0.044],
    [-0.055, 1.738, 0.066, 0.064],
    [0.015, 1.734, 0.066, 0.062],
    [0.075, 1.72, 0.049, 0.05],
    [0.125, 1.706, 0.03, 0.034],
    [0.165, 1.698, 0.02, 0.022],
  ]);
  A.add(
    grid(18, 16, (u, v) => H((u - 0.5) * PI * 2, v), {
      wrap: true,
      tint: (u, v) => dim(C.steel, mix(0.6, 1.05, cos((u - 0.5) * PI))),
      out: [0, 1.73, 0],
    }),
    'Head',
  );
  const up = loft([
      [0.1, 1.709, 0.034, 0.024],
      [0.17, 1.696, 0.0215, 0.0175],
      [0.29, 1.668, 0.0135, 0.0115],
      [0.42, 1.63, 0.008, 0.0075],
      [0.54, 1.592, 0.0035, 0.0035],
      [0.62, 1.564, 0.0008, 0.0008],
    ]),
    low = loft([
      [0.085, 1.678, 0.03, 0.012],
      [0.17, 1.669, 0.018, 0.008],
      [0.29, 1.645, 0.0115, 0.006],
      [0.41, 1.612, 0.0065, 0.0045],
      [0.51, 1.582, 0.001, 0.001],
    ]);
  A.add(
    grid(10, 16, (u, v) => up((u - 0.5) * PI * 2, v), {
      wrap: true,
      tint: (u, v) => blend(dim(C.steel, 1.15), C.edge, 0.75 * pow(max(0, cos((u - 0.5) * PI * 2)), 3) + 0.3 * v),
      out: [0, null, 0.35],
    }),
    'Head',
  );
  A.add(
    grid(8, 12, (u, v) => low((u - 0.5) * PI * 2, v), { wrap: true, tint: dim(C.steel, 0.85), out: [0, null, 0.3] }),
    'Head',
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const t = 0.1 + i * 0.085,
        p = up(s * 2.05, t),
        L = 0.015 - i * 0.0011;
      A.add(tube([V(...p), V(p[0], p[1] - L, p[2] + 0.003)], 0.0032, 0.0005, { seg: 1, sides: 3, tint: C.edge }), 'Head');
    }
  // 頂冠與鼻稜
  A.add(
    aim(
      leaf(0.3, 0.07, { prof: 'thorn', keel: 0.02, cup: 0.5, curl: 0.35, nv: 8, cell: 'thorn', uv: [0, 0, 1, 0.5] }),
      [0, 1.812, -0.055],
      [0, -0.36, 1],
      [0, 1, 0.36],
    ),
    'Head',
  );
  for (const [p, d, f, L, w, c] of [
    [[0, 1.8, -0.03], [0, 0.5, -1], [0, 1, 0.5], 0.24, 0.055, 0.35],
    [[0, 1.785, -0.09], [0, -0.2, -1], [0, 1, -0.2], 0.16, 0.075, -0.2],
    [[0, 1.75, -0.14], [0, -0.9, -0.6], [0, 0.4, -1], 0.13, 0.085, 0.2],
  ])
    A.add(aim(leaf(L, w, { keel: 0.02, cup: 0.5, curl: c, nv: 6 }), p, d, f), 'Head');
  for (const s of [-1, 1]) {
    for (const [p, d, f, L, w, c, cell] of [
      [[0.02, 1.782, 0.1], [0.17, 0.1, -1], [0.75, 1, 0.05], 0.28, 0.07, 0.12, 'vein'], // 眉：蓋過眼睛往後挑
      [[0.03, 1.79, -0.03], [0.06, 0.34, -1], [0.7, 1, 0.2], 0.2, 0.05, 0.05, 'vein'],
      [[0.052, 1.77, -0.045], [0.1, 0.1, -1], [1, 0.7, 0.1], 0.21, 0.06, -0.05, 'vein'],
      [[0.063, 1.738, -0.05], [0.03, -0.08, -1], [1, 0.1, 0.1], 0.18, 0.066, -0.1, 'vein'],
      [[0.057, 1.708, -0.035], [0, -0.36, -1], [1, -0.3, 0.1], 0.15, 0.062, -0.1, 'vein'],
      [[0.047, 1.752, 0.085], [0.08, -0.06, -1], [1, 0.55, 0.1], 0.09, 0.026, 0.1, null], // 上眼瞼
      [[0.05, 1.728, 0.05], [0.1, -0.55, -0.8], [1, 0.1, 0.3], 0.16, 0.085, 0.15, 'thorn'], // 頰甲
      [[0.03, 1.69, 0.1], [0.12, -0.7, -0.62], [1, -0.1, 0.4], 0.1, 0.045, 0.1, null],
      [[0.018, 1.715, 0.15], [0.17, 0.08, -1], [1, 0.7, 0.1], 0.13, 0.032, 0.1, null],
    ])
      A.add(
        aim(
          leaf(L, w, { keel: 0.014, cup: 0.45, curl: c, nv: 6, cell, hi: 1.2 }),
          [s * p[0], p[1], p[2]],
          [s * d[0], d[1], d[2]],
          [s * f[0], f[1], f[2]],
        ),
        'Head',
      );
    A.add(
      put(
        prim(new THREE.SphereGeometry(1, 10, 8), VOID, SOFT),
        T(s * 0.047, 1.733, 0.074),
        RY(s * -0.34),
        RX(-0.2),
        SC(0.009, 0.0095, 0.03),
      ),
      'Head',
    );
    A.add(
      put(
        prim(new THREE.SphereGeometry(1, 10, 6), lin('#4FD6B4'), [0, 1.5, 0.02]),
        T(s * 0.0535, 1.7305, 0.078),
        RY(s * -0.34),
        RX(-0.34),
        SC(0.0058, 0.0036, 0.02),
      ),
      'Head',
    );
    // 長翎：從頂冠往後上方拱，末端垂下
    const pts = [
        [0.012, 1.8, -0.05],
        [0.03, 1.95, -0.17],
        [0.075, 2.1, -0.36],
        [0.15, 2.19, -0.6],
        [0.24, 2.17, -0.86],
        [0.33, 2.03, -1.07],
        [0.37, 1.86, -1.17],
      ].map(([x, y, z], i) => V(s * x, y + (s > 0 ? 0.06 : -0.05) * min(1, i / 3), z * (s > 0 ? 1.08 : 0.92))),
      c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
      row = [],
      at = v =>
        (row[round(v * 30)] ??= (() => {
          const p = c.getPointAt(v),
            d = c.getTangentAt(v),
            q = V(1, 0, 0.2 * s);
          q.addScaledVector(d, -q.dot(d)).normalize();
          return [p, q, d.clone().cross(q)];
        })());
    A.add(
      grid(
        4,
        30,
        (u, v) => {
          const [p, q, n] = at(v),
            k = u * 2 - 1,
            w = 0.0185 * pow(max(0, sin(PI * pow(v * 0.97 + 0.02, 0.62))), 0.8) * (round(v * 30) % 2 && abs(k) > 0.9 ? 0.8 : 1);
          return p
            .clone()
            .addScaledVector(q, k * w)
            .addScaledVector(n, -0.35 * w * k * k)
            .toArray();
        },
        {
          tint: (u, v) =>
            blend(dim(C.steel, 1.25), blend(C.edge, ICE, 0.5), 0.3 + 0.6 * step(0.4, 1, abs(u * 2 - 1)) * v + 0.3 * v),
          k: (u, v) => [0.35, 0, 0.02 + 0.22 * v * v],
        },
      ),
      'Head',
    );
    A.add(tube(pts, 0.0075, 0.0012, { seg: 26, sides: 5, tint: C.edge, k: v => [0.8, 0, 0.02 + 0.22 * v * v] }), 'Head');
  }

  /* ---- 鋼羽披肩：上三排蓋住肩，往下到膝；前面敞開 ---- */
  {
    const back = (u, t) => {
      const a = mix(1.35, PI * 2 - 1.35, u),
        k = pow(t, 0.8);
      return [
        sin(a) * mix(0.17, 0.34, k) * (1 + 0.1 * sin(u * 40)),
        mix(1.36, 0.5, t),
        -0.03 + cos(a) * mix(0.1, 0.25, k) - 0.07 * t,
      ];
    };
    drape(A, back, capeW, { nu: 40, nv: 8, tone: SHADE, tear: 0.6, rag: 0.95 });
  }
  const FEATHER = [
    [1.45, 0.085, 0.07, 1.0, 0.2, 0.1, 13, 0.75],
    [1.425, 0.15, 0.1, 0.8, 0.24, 0.105, 15, 0.85],
    [1.375, 0.205, 0.13, 0.52, 0.27, 0.105, 17, 0.95],
    [1.3, 0.235, 0.155, 0.36, 0.3, 0.1, 17, 1.12],
    [1.2, 0.255, 0.18, 0.3, 0.32, 0.1, 17, 1.3],
    [1.08, 0.278, 0.205, 0.27, 0.34, 0.1, 17, 1.38],
    [0.95, 0.3, 0.23, 0.25, 0.36, 0.1, 17, 1.42],
    [0.82, 0.318, 0.248, 0.22, 0.4, 0.1, 16, 1.46],
    [0.7, 0.3, 0.235, 0.18, 0.42, 0.095, 12, 1.6],
  ];
  for (const [j, [y, rx, rz, tilt, L, w, n, a0]] of FEATHER.entries())
    for (let i = 0; i < n; i++) {
      const u = (i + (j % 2) * 0.5 + rr(-0.18, 0.18)) / (n - 0.5),
        a = mix(a0, PI * 2 - a0, min(1, u)),
        sx = sin(a),
        cz = cos(a),
        mid = max(0, -cz),
        ice = j > 3 ? rr(0.12, 0.24) : j > 1 ? rr(0.04, 0.14) : 0.02,
        side = clamp((abs(sx) * rx - 0.1) / 0.1),
        hold = j < 4 ? 0.5 * side * (1 - 0.55 * mid) : 0,
        arm = sx > 0 ? 'LeftArm' : 'RightArm';
      const g = leaf(L * rr(0.9, 1.12) * (1 + (j > 5 ? 0.3 * mid * mid : 0)), w * rr(0.9, 1.15), {
        prof: plumeOf(9, ice),
        cup: 0.42,
        curl: j < 3 ? -0.35 : rr(0.05, 0.22),
        sweep: -0.2 * sx * (j > 2 ? 1 : 0.3) + rr(-0.08, 0.08),
        keel: 0.011, nu: 1, nv: 9, rim: 0.0036,
        cell: (i + j) % 3 ? 'thorn' : 'plume',
        uv: (i + j) % 3 ? [0, (0.06 * i) % 0.4, 1, ((0.06 * i) % 0.4) + 0.55] : [0.02, 0.02, 0.98, 0.8],
        base: blend(dim(C.steel, 0.86 + 0.03 * j), ICE, 0.02 * j),
        tip: blend(C.edge, ICE, 0.7),
        tipAt: 0.6,
        edge: blend(C.edge, ICE, 0.15),
        lo: 0.32, hi: 1.12,
        k: t => [1 - 0.55 * step(0.55, 1, t), 0, 0.02 + 0.05 * t * step(2, 6, j)],
      });
      A.add(
        put(g, T(sx * rx * rr(0.97, 1.03), y + rr(-0.012, 0.012), -0.03 - 0.01 * j + cz * rz), RY(a), RX(-tilt * rr(0.85, 1.15))),
        j < 4
          ? () => [
              [arm, hold],
              ['Chest', 1 - hold],
            ]
          : capeW,
      );
    }
  // 肩頭三片尖甲，壓在羽的上面
  for (const [n, s] of SIDES)
    for (const [i, [f, y, L, w, t]] of [
      [0.62, 1.49, 0.28, 0.175, 0.95],
      [1.3, 1.505, 0.32, 0.185, 1.1],
      [2.0, 1.5, 0.28, 0.175, 1.0],
    ].entries())
      A.add(
        put(
          leaf(L, w, {
            prof: 'thorn', cup: 0.5, curl: -0.75, keel: 0.02, nv: 8, rim: 0.0068, cell: 'thorn',
            uv: [0, 0.3 * i, 1, 0.3 * i + 0.35],
            base: dim(C.steel, 0.92),
            lo: 0.6, hi: 1.2,
          }),
          T(s * (0.05 + 0.012 * i), y, 0.04 - 0.045 * i),
          RY(s * f),
          RX(-t),
        ),
        () => [
          [n + 'Arm', 0.3],
          ['Chest', 0.7],
        ],
      );
  // 左肩的櫻枝
  A.add(
    [
      root(
        [
          [0.1, 1.4, 0.07],
          [0.13, 1.47, 0.03],
          [0.18, 1.5, -0.04],
        ],
        0.013,
        0.011,
      ),
      ...spray(V(0.18, 1.5, -0.04), V(0.75, 0.75, -0.35), 0.4, 0.0115, {
        n: 4, size: 0.027, thick: 3, droop: 0.12,
        tint: v => blend(C.bark, lin('#7A6A66'), 0.5 + 0.5 * sin(v * 30)),
      }),
    ],
    'Chest',
  );

  /* ---- 手腳：腿細長，膝甲帶刺，鳥爪鐵靴 ---- */
  arms(A, { g: 0.92, claw: 1.4, glow: 0.9 });
  legs(A, { g: 0.8, star: 1.6, glow: 0.9, boot: talon });
  for (const [n, s] of SIDES) {
    const q = s * 0.09;
    for (const [f, y, L, w, t] of [
      [0, 0.82, 0.3, 0.15, 0.1],
      [s * 1.35, 0.84, 0.26, 0.14, 0.16],
      [s * 0.6, 0.64, 0.2, 0.11, 0.22],
    ])
      A.add(
        put(
          leaf(L, w, { prof: 'thorn', cup: 0.5, curl: 0.3, keel: 0.018, nv: 7, cell: 'thorn', uv: [0, 0.1, 1, 0.6] }),
          T(q + sin(f) * 0.07, y, cos(f) * 0.075),
          RY(f),
          RX(-t),
        ),
        n + 'UpLeg',
      );
    for (const [f, L] of [
      [s * 0.9, 0.13],
      [s * 2.2, 0.11],
    ])
      A.add(
        put(leaf(L, 0.055, { cup: 0.5, curl: 0.6, nv: 5 }), T(q + sin(f) * 0.045, 0.455, cos(f) * 0.05), RY(f), RX(-PI + 0.55)),
        n + 'Leg',
      );
  }

  /* ---- 腰：尖角扣、兩側疊甲、長刻板、窄條與流蘇 ---- */
  onShell(A, W, 'Hips', {
    top: a => 1.02 + 0.012 * cusp(a, 0, 0.5),
    low: a => 0.965 - 0.04 * cusp(a, 0, 0.5) - 0.03 * cusp(a, PI, 0.6),
    off: 0.015, nu: 40, nv: 3, cell: 'border', rep: 4, uv: [0, 0, 0.5, 1],
    tint: steel(1.1, 0.7),
    rim: 0.0055,
  });
  for (const [r, L, w, o] of [
    [0, 0.14, 0.07, 0],
    [PI, 0.09, 0.07, 0],
    [1.1, 0.1, 0.05, 0.004],
    [-1.1, 0.1, 0.05, 0.004],
    [2.1, 0.08, 0.05, 0.004],
    [-2.1, 0.08, 0.05, 0.004],
  ])
    A.add(
      put(
        leaf(L, w, { prof: 'thorn', keel: 0.018, cup: 0.3, curl: -0.3, nv: 5, hi: 1.25 }),
        T(0, 0.985, 0.136 + o),
        RZ(r),
        T(0, 0.012, 0),
      ),
      'Hips',
    );
  for (const [j, [y, r, L, w, t]] of [
    [0.9, 0.168, 0.27, 0.17, 0.34],
    [0.955, 0.15, 0.24, 0.165, 0.44],
    [0.99, 0.132, 0.17, 0.14, 0.6],
  ].entries())
    for (const s of [-1, 1])
      for (const f of j === 1 ? [0.8, 1.42, 2.05, 2.7] : [0.62, 1.12, 1.72, 2.36])
        A.add(
          put(
            leaf(L, w, {
              prof: 'flame', cup: 0.4, curl: 0.35, keel: 0.014, nv: 7, rim: 0.005, cell: 'thorn',
              uv: [0, 0.15 * j, 1, 0.15 * j + 0.55], lo: 0.45, hi: 1.18,
            }),
            T(sin(s * f) * r, y, cos(f) * r * 0.9),
            RY(s * f),
            RX(-t),
          ),
          tassetW,
        );
  const slab = (x, L, w, z, cell, uv, m) =>
    A.add(
      put(
        leaf(L, w, {
          prof: t => (t < 0.74 ? 0.8 + (0.2 * t) / 0.74 : 1 - (t - 0.74) / 0.26),
          cup: 0.12, keel: 0.011, curl: 0.04, nv: 9, rim: 0.005,
          cell,
          uv,
          lo: 0.7, hi: 1.1,
          base: dim(C.steel, m),
        }),
        T(x, 0.965, z),
        RX(-0.05),
      ),
      frontW,
    );
  slab(0, 0.7, 0.104, 0.156, 'bough', [0.1, 0.06, 0.9, 0.98], 1.05);
  for (const s of [-1, 1]) {
    slab(s * 0.074, 0.47, 0.044, 0.152, 'thorn', [0.3, 0, 0.7, 0.9], 0.85);
    A.add(tassel([s * 0.062, 0.97, 0.16], 0.2, CORD, 0.014), tassetW);
    A.add(tassel([s * 0.115, 0.975, 0.13], 0.15, CORD, 0.013), tassetW);
  }
};

// 鳥爪鐵靴：三前趾、一後趾，每趾三節疊甲與一根彎爪
function talon(A, q, foot, g) {
  for (const [y, L, t] of [
    [0.17, 0.09, 0.28],
    [0.125, 0.1, 0.42],
  ])
    for (const f of [0, PI * 0.5, PI, -PI * 0.5])
      A.add(
        put(leaf(L, 0.085, { cup: 0.6, curl: 0.3, nv: 4, keel: 0.014 }), T(q + sin(f) * 0.034, y, cos(f) * 0.038), RY(f), RX(-t)),
        foot,
      );
  A.add(put(prim(new THREE.SphereGeometry(1, 12, 8), dim(C.steel, 0.8)), T(q, 0.058, 0.008), SC(0.044, 0.042, 0.056)), foot);
  for (const [f, L] of [
    [-0.55, 0.19],
    [0, 0.225],
    [0.55, 0.19],
    [PI, 0.12],
  ]) {
    const at = (k, y) => V(q + sin(f) * L * k, y, 0.008 + cos(f) * L * k),
      back = f === PI;
    A.add(
      tube([at(0.05, 0.062), at(0.35, 0.056), at(0.62, 0.042), at(0.88, 0.036)], 0.025, 0.0165, {
        seg: 6, sides: 6,
        tint: dim(C.steel, 0.75),
      }),
      foot,
    );
    for (let i = 0; i < (back ? 2 : 3); i++) {
      const k = 0.06 + i * 0.27,
        p = at(k, 0.088 - i * 0.013);
      A.add(
        aim(
          leaf(0.092 - 0.008 * i, 0.068 - 0.008 * i, { prof: 'scale', cup: 0.75, curl: -0.35, keel: 0.012, nv: 4, hi: 1.2 }),
          p.toArray(),
          [sin(f), -0.12, cos(f)],
          [sin(f) * 0.1, 1, cos(f) * 0.1],
        ),
        foot,
      );
    }
    A.add(
      tube([at(0.82, 0.044), at(1.04, 0.056), at(1.26, 0.038), at(1.38, 0.001)], 0.0165, 0.0012, {
        seg: 7, sides: 6,
        tint: v => blend(dim(C.steel, 1.1), C.edge, v),
      }),
      foot,
    );
  }
  void g;
}

// 霜紗飄帶：兩側腰後各一條，末端結冰
export const veil = S => {
  for (const s of [-1, 1]) {
    const w = (x, y) => {
      const k = step(1.02, 0.35, y) * 0.85;
      return [
        ['Hips', 1 - k],
        ['SkirtB', k],
      ];
    };
    S.add(
      ribbon(
        [
          [0.13, 1.0, -0.09],
          [0.24, 0.84, -0.17],
          [0.42, 0.62, -0.2],
          [0.53, 0.42, -0.25],
          [0.47, 0.22, -0.36],
          [0.55, 0.06, -0.5],
          [0.68, 0.05, -0.66],
        ].map(([x, y, z]) => [s * x, y, z]),
        t => (0.07 + 0.11 * sin(PI * min(1, t * 0.9 + 0.05))) * pow(1 - pow(t, 5), 0.8),
        t => [s * cos(t * 5.2 + 0.4), 0.45, sin(t * 5.2 + 0.4)],
        { tone: (u, t) => blend(VEIL, ICE, 0.25 + 0.5 * t), uv: s > 0 ? [0, 0, 1, 1] : [1, 0, 0, 1], tear: 2 },
      ),
      w,
    );
    S.add(
      ribbon(
        [
          [0.1, 0.99, -0.12],
          [0.19, 0.76, -0.24],
          [0.3, 0.52, -0.34],
          [0.34, 0.3, -0.5],
          [0.26, 0.14, -0.64],
          [0.33, 0.04, -0.82],
        ].map(([x, y, z]) => [s * x, y, z]),
        t => (0.06 + 0.09 * sin(PI * min(1, t * 0.9 + 0.05))) * pow(1 - pow(t, 5), 0.8),
        t => [s * cos(t * 4.4 + 1.6), 0.4, sin(t * 4.4 + 1.6)],
        { tone: (u, t) => blend(VEIL, ICE, 0.15 + 0.5 * t), tear: 2 },
      ),
      w,
    );
  }
};

// 細長的錐形槍：槍擋像倒扣的冠，尾端也有一個小的，掛流蘇
export const weapon = S => {
  const flare = (y, r, h, n, dir) => {
    S.add(
      lathe(
        [
          [y - h * 0.9 * dir, 0.015],
          [y - h * 0.5 * dir, 0.021],
          [y - h * 0.1 * dir, r * 0.72],
          [y, r],
          [y + h * 0.12 * dir, r * 0.8],
          [y + h * 0.5 * dir, r * 0.62],
        ],
        (u, v) => blend(dim(C.steel, 1.1), C.edge, step(0.45, 0.6, v) * step(0.8, 0.62, v)),
        METAL,
        12,
      ),
    );
    for (let i = 0; i < n; i++)
      S.add(
        put(
          leaf(h * 1.15, r * 1.05, { prof: 'thorn', cup: 0.45, curl: -0.5, keel: 0.008, nv: 5, rim: 0.003 }),
          T(0, y + h * 0.35 * dir, 0),
          RY((i / n) * PI * 2),
          dir > 0 ? RX(0) : RX(PI),
          T(0, 0, r * 0.62),
          RX(-0.42),
        ),
      );
  };
  S.add(
    lathe(
      [
        [-0.88, 0.0125],
        [-0.4, 0.0145],
        [0, 0.015],
        [0.4, 0.0155],
        [0.72, 0.0175],
      ],
      (u, v) => (v > 0.4 && v < 0.72 ? dim(C.leather, 0.6 + 0.5 * abs(sin(v * 70 + u * 6))) : dim(C.steel, 0.95)),
      [0.6, 0, 0],
      10,
    ),
  );
  for (const y of [-0.62, -0.24, 0.2, 0.5])
    S.add(
      lathe(
        [
          [y - 0.016, 0.015],
          [y - 0.008, 0.0215],
          [y + 0.008, 0.0215],
          [y + 0.016, 0.015],
        ],
        C.edge,
        METAL,
        10,
      ),
    );
  flare(0.8, 0.056, 0.11, 6, 1);
  flare(-0.88, 0.036, 0.08, 5, -1);
  // 錐形槍身：六道棱，刻枝紋
  const L = 1.0,
    r = v => 0.041 * pow(1 - v, 0.82) + 0.0012;
  S.add(
    grid(
      12,
      22,
      (u, v) => {
        const a = u * PI * 2,
          k = r(v) * (1 + 0.1 * cos(a * 6));
        return [cos(a) * k, 0.84 + v * L, sin(a) * k];
      },
      {
        wrap: true,
        tint: (u, v) => blend(dim(C.steel, 1.12), blend(C.edge, ICE, 0.4), step(0.35, 1, v) * 0.85),
        out: [0, null, 0],
        art: (u, v) => [mix(1284, 1532, (u * 2) % 1) / 2048, mix(6, 634, min(1, v * 1.6)) / 1024],
      },
    ),
  );
  for (let i = 0; i < 3; i++)
    S.add(
      tube(
        Array.from({ length: 12 }, (_, j) => {
          const v = (j / 11) * 0.9,
            a = (i / 3) * PI * 2 + v * 4.2,
            k = r(v) + 0.0016;
          return V(cos(a) * k, 0.84 + v * L, sin(a) * k);
        }),
        0.0032,
        0.0008,
        { seg: 24, sides: 4, tint: C.edge },
      ),
    );
  S.add(tassel([0.03, 0.7, 0], 0.13, CORD, 0.013));
};
void RZ;
void rosette;
void folds;
void ringPlate;
void skirtW;
