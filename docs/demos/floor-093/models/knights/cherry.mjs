// 第 1 具・夜櫻劍主。設計圖：generated_images/f93-空甲/重繪/1-夜櫻劍主/。
// 左肩被一棵老櫻佔去，樹幹拱過頭頂、開滿花；右肩是一片片往外張的刀羽；尖高盔中央一道縫；骨白的破長袍繡著櫻枝；細長直劍。
import * as THREE from 'three';
import {
  C, VOID, SOFT, SIDES, METAL, prim, T, RX, RY, RZ, SC, put, root, shell, grid, tube, plate, blade, lathe, trunkW, neckW, skirtW,
  frontW, tassetW, V, clamp, mix, smooth, step, lin, blend, dim, rr,
} from '../armour-kit.mjs';
import {
  steel, cusp, leaf, rosette, sakura, plant, spray, drape, trim, folds, tassel, onShell, lattice, arms, legs, engrave,
} from '../knight-parts.mjs';
const { sin, cos, PI, min, max, abs, pow } = Math;
const BONE = lin('#A39799'),
  LINING = lin('#2A2533'),
  PINK = lin('#B9688A'),
  WOOD = lin('#5F4C47'),
  PALEWOOD = lin('#9C8E8C');

export const name = '夜櫻劍主',
  scale = 1.1;
export const tones = {
  steel: '#68606A', deep: '#3A343F', edge: '#C2B5BA', bark: '#5A4843', bloom: '#F3BCCC', bloomDeep: '#B45C80', leather: '#3B2D31',
};

export const light = () => ({ uInk: { value: V(1.35, 1.16, 1.2) }, uCool: { value: 0.22 }, uHue: { value: 0.05 } });

export const body = A => {
  /* ---- 軀幹 ---- */
  const W = shell(
      [
        [0.88, 0.158, 0.134],
        [0.96, 0.138, 0.118],
        [1.03, 0.115, 0.099],
        [1.1, 0.113, 0.099, 0.002],
      ],
      { n: 2.2 },
    ),
    B = shell(
      [
        [1.05, 0.108, 0.092],
        [1.12, 0.118, 0.106, 0.004],
        [1.18, 0.138, 0.126, 0.012],
        [1.25, 0.156, 0.142, 0.016],
        [1.31, 0.16, 0.136, 0.012],
        [1.36, 0.15, 0.11, 0.004],
        [1.4, 0.122, 0.084, -0.004],
        [1.45, 0.086, 0.07, -0.006],
      ],
      { n: 2.3, ridge: 0.016, keel: 0.5 },
    );
  lattice(A, W, 0.9, 1.12, 14, trunkW, { r: 0.008, glow: 0.6 });
  onShell(A, B, 'Chest', {
    top: a => 1.418 - 0.035 * pow(max(0, cos(a)), 3) - 0.055 * pow(abs(sin(a)), 8),
    low: a => 1.1 - 0.03 * cusp(a, PI, 1.2),
    nu: 48, nv: 12, cell: 'vine', rep: 4, uv: [0, 0.02, 1, 0.98],
    tint: steel(1, 0.8),
  });
  for (const [t, l, o] of [
    [1.1, 1.035, 0.008],
    [1.055, 0.99, 0.004],
  ])
    onShell(A, W, 'Spine', {
      top: t,
      low: a => l - 0.035 * cusp(a, 0, 0.7) - 0.02 * cusp(a, PI, 0.8),
      off: o, nu: 36, nv: 3, on: 'l', cell: 'border', rep: 4, uv: [0, 0.02, 0.5, 0.98],
    });
  onShell(A, B, 'Chest', {
    a0: -1.25, a1: 1.25,
    top: a => 1.17 + 0.06 * cusp(a, 0, 1.1, 1.8),
    low: a => 1.075 - 0.05 * cusp(a, 0, 0.8),
    off: 0.012, nu: 26, nv: 5,
    tint: steel(1.1, 0.6),
    cell: 'thorn', uv: [0, 0.3, 1, 0.62],
  });
  onShell(A, W, 'Hips', {
    top: 1.012,
    low: a => 0.958 - 0.035 * cusp(a, 0, 0.5) - 0.03 * cusp(a, PI, 0.5),
    off: 0.016, nu: 44, nv: 3, cell: 'border', rep: 4, uv: [0, 0, 0.5, 1],
    tint: steel(1.1, 0.7),
    rim: 0.006,
  });
  // 腰扣：四角星加一朵鋼花，兩側掛粉流蘇
  {
    const c = [T(0, 0.982, 0.148)];
    for (const [a, L] of [
      [0, 0.1],
      [PI, 0.085],
      [PI / 2, 0.075],
      [-PI / 2, 0.075],
    ])
      A.add(put(leaf(L, 0.062, { keel: 0.016, cup: 0.2, curl: -0.3, nv: 5, hi: 1.25 }), ...c, RZ(a), T(0, 0.008, 0)), 'Hips');
    A.add(put(rosette(0.034, 5, { base: dim(C.bloom, 0.8), tip: C.bloom, open: 0.4 }), ...c, T(0, 0, 0.016)), 'Hips');
  }
  for (const s of [-1, 1]) {
    A.add(put(rosette(0.02, 5), T(s * 0.088, 0.975, 0.135), RY(s * 0.5)), 'Hips');
    A.add(tassel([s * 0.088, 0.962, 0.142], 0.17, PINK, 0.016), tassetW);
  }
  // 胸前的浮雕櫻：主幹從腰往左上長，枝頭開在兩胸與鎖骨
  const on = (a, y, o = 0.012) => V(...B(a, y, o)),
    relief = (list, r0, r1) =>
      A.add(
        root(
          list.map(([a, y]) => on(a, y)),
          r0,
          r1,
          { seg: list.length * 4, sides: 5, tint: v => blend(PALEWOOD, WOOD, 0.25 + 0.3 * sin(v * 20) ** 2) },
        ),
        'Chest',
      );
  relief(
    [
      [0.34, 1.09],
      [0.2, 1.13],
      [0.26, 1.18],
      [0.1, 1.225],
      [0.14, 1.27],
      [0.02, 1.31],
      [-0.06, 1.345],
    ],
    0.0125,
    0.005,
  );
  relief(
    [
      [0.2, 1.13],
      [0.02, 1.15],
      [-0.16, 1.19],
      [-0.3, 1.24],
      [-0.5, 1.265],
      [-0.62, 1.3],
    ],
    0.008,
    0.003,
  );
  relief(
    [
      [0.1, 1.225],
      [-0.08, 1.25],
      [-0.2, 1.295],
      [-0.36, 1.33],
    ],
    0.006,
    0.0025,
  );
  relief(
    [
      [0.14, 1.27],
      [0.34, 1.285],
      [0.5, 1.325],
      [0.6, 1.35],
    ],
    0.006,
    0.0025,
  );
  relief(
    [
      [0.26, 1.18],
      [0.46, 1.21],
      [0.66, 1.24],
      [0.8, 1.28],
    ],
    0.006,
    0.0025,
  );
  relief(
    [
      [-0.16, 1.19],
      [-0.34, 1.18],
      [-0.5, 1.2],
    ],
    0.005,
    0.002,
  );
  for (const [a, y, r] of [
    [-0.06, 1.35, 0.027],
    [0.12, 1.345, 0.024],
    [-0.22, 1.325, 0.026],
    [-0.38, 1.335, 0.025],
    [-0.62, 1.305, 0.024],
    [-0.5, 1.255, 0.021],
    [-0.3, 1.262, 0.023],
    [-0.52, 1.2, 0.018],
    [0.0, 1.285, 0.02],
    [0.36, 1.31, 0.024],
    [0.55, 1.34, 0.025],
    [0.72, 1.27, 0.023],
    [0.5, 1.225, 0.018],
    [0.84, 1.3, 0.02],
    [-0.12, 1.2, 0.015],
    [0.24, 1.37, 0.019],
  ])
    A.add(plant(sakura(r), on(a, y, 0.02), V(sin(a) + rr(-0.2, 0.2), rr(0, 0.35), cos(a))), 'Chest');

  /* ---- 頭盔：尖高盔，中央一道縫 ---- */
  lattice(
    A,
    shell(
      [
        [1.36, 0.062, 0.058],
        [1.44, 0.05, 0.05],
        [1.56, 0.054, 0.054],
      ],
      {},
    ),
    1.37,
    1.55,
    12,
    neckW,
    { r: 0.0075, glow: 0.75 },
  );
  A.add(
    plate(
      28,
      3,
      (u, t) => {
        const a = (u - 0.5) * PI * 2,
          R = mix(0.088, 0.098, t);
        return [sin(a) * R, 1.395 + (0.075 + 0.035 * cusp(a, PI, 1.4) - 0.02 * cusp(a, 0, 0.8)) * t, -0.006 + cos(a) * R * 0.9];
      },
      { wrap: true, on: 'l', rim: 0.005, edge: C.edge, tint: steel(1.05, 0.6) },
    ),
    'Chest',
  );
  const H = shell(
    [
      [1.44, 0.084, 0.092, 0.0],
      [1.52, 0.096, 0.11, 0.004],
      [1.59, 0.101, 0.12, 0.007],
      [1.655, 0.095, 0.113, 0.005],
      [1.715, 0.076, 0.09, 0.001],
      [1.77, 0.05, 0.06, -0.004],
      [1.825, 0.029, 0.036, -0.008],
      [1.89, 0.0165, 0.02, -0.011],
      [1.97, 0.008, 0.01, -0.013],
      [2.05, 0.001, 0.0014, -0.015],
    ],
    { n: 2.1, ridge: 0.022, keel: 0.42 },
  );
  A.add(put(prim(new THREE.SphereGeometry(1, 16, 12), VOID, SOFT), T(0, 1.61, 0.004), SC(0.084, 0.165, 0.1)), 'Head');
  for (let i = -2; i <= 2; i++)
    A.add(
      root(
        [
          [i * 0.006, 1.48, 0.1],
          [i * 0.005, 1.58, 0.118],
          [i * 0.003, 1.69, 0.09],
          [0, 1.77, 0.045],
        ],
        0.0038,
        0.002,
        { glow: 0.7, seg: 8, sides: 4 },
      ),
      'Head',
    );
  const hem = a =>
    1.5 -
    0.05 * cusp(a, 0.3, 0.42) -
    0.05 * cusp(a, -0.3, 0.42) -
    0.035 * cusp(a, 1.3, 0.5) -
    0.035 * cusp(a, -1.3, 0.5) -
    0.03 * cusp(a, PI, 0.9);
  onShell(A, H, 'Head', {
    a0: 0.085, a1: PI * 2 - 0.085, top: 2.03, low: hem, off: 0, nu: 44, nv: 16, on: 'lab', cell: 'vine', rep: 4, uv: [0, 0, 1, 1],
    tint: steel(1, 0.85),
  });
  for (const s of [-1, 1]) {
    onShell(A, H, 'Head', {
      a0: s * 0.075, a1: s * 0.92,
      top: a => 1.85 - 0.12 * abs(a),
      low: a => 1.49 - 0.055 * cusp(a, s * 0.3, 0.4) + 0.03 * step(0.6, 0.92, abs(a)),
      off: 0.009, nu: 12, nv: 14, rim: 0.0058, cell: 'thorn', uv: [0.5, 0, 1, 1],
      tint: steel(1.15, 0.8),
    });
    for (const [a, y, L, w, z] of [
      [s * 1.12, 1.665, 0.23, 0.08, -0.02],
      [s * 1.62, 1.64, 0.2, 0.075, 0.04],
      [s * 2.15, 1.63, 0.18, 0.075, 0.06],
      [s * 2.7, 1.63, 0.18, 0.075, 0.06],
    ]) {
      const p = H(a, y, 0.008);
      A.add(put(leaf(L, w, { prof: 'thorn', cup: 0.3, curl: 0.3, nv: 7, cell: 'vein', hi: 1.2 }), T(...p), RY(a), RX(z)), 'Head');
    }
    for (const [a, y, r] of [
      [s * 0.62, 1.66, 0.021],
      [s * 0.8, 1.6, 0.017],
      [s * 0.45, 1.74, 0.014],
      [s * 1.25, 1.68, 0.016],
    ])
      A.add(plant(sakura(r), V(...H(a, y, 0.018)), V(sin(a), 0.2, cos(a))), 'Head');
  }

  /* ---- 右肩：刀羽 ---- */
  {
    const c = [-0.15, 1.415, -0.005],
      hold = k => () => [
        ['RightArm', k],
        ['Chest', 1 - k],
      ];
    A.add(
      put(
        plate(
          16,
          6,
          (u, t) => {
            const a = -PI / 2 + (u - 0.5) * 4.6,
              th = 0.1 + t * 1.45,
              R = 0.078 * sin(th);
            return [sin(a) * R * 1.1, cos(th) * 0.06, cos(a) * R * 1.15];
          },
          { on: 'l', rim: 0.005, edge: C.edge, tint: steel(1.05), out: [0, -0.05, 0] },
        ),
        T(-0.18, 1.4, -0.005),
        RZ(-0.25),
      ),
      hold(0.5),
    );
    for (const [row, [n, e, L, w0, dy, k]] of [
      [4, 0.8, 0.34, 0.115, 0.035, 0.25],
      [5, 0.42, 0.4, 0.125, 0.02, 0.35],
      [6, 0.02, 0.37, 0.12, -0.01, 0.55],
      [6, -0.42, 0.3, 0.115, -0.045, 0.8],
    ].entries())
      for (let i = 0; i < n; i++) {
        const q = (i / (n - 1) - 0.5) * (1.9 + row * 0.32),
          len = L * (1 - 0.16 * abs(q)) * rr(0.95, 1.05);
        A.add(
          put(
            leaf(len, w0, {
              sweep: -q * 0.28, curl: -1.25 - 0.1 * row, cup: 0.38, keel: 0.016, nv: 8, rim: 0.0042, cell: 'thorn',
              uv: [0.04, (0.1 * i) % 0.4, 0.96, ((0.1 * i) % 0.4) + 0.6], lo: 0.42, hi: 1.2,
            }),
            T(c[0] - 0.02, c[1] + dy, c[2]),
            RY(-PI / 2 + q),
            T(0, 0, 0.03 + 0.008 * row),
            RX(-PI / 2 - e),
          ),
          hold(k),
        );
      }
    for (let i = 0; i < 3; i++)
      A.add(
        put(
          leaf(0.15, 0.075, { curl: -0.7, cup: 0.4 }),
          T(-0.075, 1.425, 0.06 - i * 0.06),
          RY(-PI / 2 + (i - 1) * -0.7),
          RX(-PI / 2 - 0.5),
        ),
        'Chest',
      );
  }

  /* ---- 左肩：老櫻。七股樹根從上臂盤上肩，絞成樹幹，拱過頭頂 ---- */
  const axis = new THREE.CatmullRomCurve3(
      [
        [0.186, 1.19, -0.005],
        [0.19, 1.3, -0.005],
        [0.205, 1.415, -0.012],
        [0.255, 1.51, -0.035],
        [0.345, 1.575, -0.06],
        [0.4, 1.69, -0.05],
        [0.375, 1.81, -0.085],
        [0.29, 1.9, -0.07],
        [0.2, 1.995, -0.095],
        [0.06, 2.03, -0.075],
        [-0.09, 2.1, -0.09],
        [-0.26, 2.075, -0.07],
        [-0.41, 2.02, -0.085],
        [-0.55, 1.9, -0.06],
      ].map(p => V(...p)),
      false,
      'centripetal',
    ),
    fat = t =>
      t < 0.2
        ? mix(0.058, 0.078, t / 0.2)
        : t < 0.36
          ? mix(0.078, 0.04, (t - 0.2) / 0.16)
          : mix(0.04, 0.007, pow((t - 0.36) / 0.64, 0.8)),
    treeW = (x, y) => {
      const k = x > 0.08 && y < 1.4 ? step(1.38, 1.24, y) * 0.9 : 0;
      return [
        ['Chest', 1 - k],
        ['LeftArm', k],
      ];
    };
  {
    const F = axis.computeFrenetFrames(60, false),
      bark = v => blend(WOOD, C.bark, 0.5 + 0.5 * sin(v * 31));
    A.add(
      root(
        Array.from({ length: 14 }, (_, i) => axis.getPointAt(i / 13)),
        0.05,
        0.008,
        { seg: 44, sides: 7, tint: bark },
      ),
      treeW,
    );
    for (let i = 0; i < 8; i++) {
      const top = i < 5 ? 1 : 0.62;
      A.add(
        root(
          Array.from({ length: 24 }, (_, j) => {
            const t = (j / 23) * top,
              k = Math.round(t * 60),
              q = (i / 8) * PI * 2 + t * 10.5 + sin(t * 9 + i) * 0.25,
              R = fat(t);
            return axis
              .getPointAt(t)
              .addScaledVector(F.normals[k], cos(q) * R)
              .addScaledVector(F.binormals[k], sin(q) * R);
          }),
          0.021,
          i < 5 ? 0.0055 : 0.004,
          { seg: 48, sides: 5, tint: bark, glow: i % 4 ? 0 : v => 0.1 * step(0.3, 0.05, v) },
        ),
        treeW,
      );
    }
    // 往胸前、背後與手臂爬的細根
    for (const pts of [
      [
        [0.19, 1.44, 0.06],
        [0.13, 1.415, 0.115],
        [0.1, 1.35, 0.15],
        [0.125, 1.265, 0.16],
        [0.09, 1.18, 0.14],
      ],
      [
        [0.17, 1.45, 0.03],
        [0.1, 1.44, 0.08],
        [0.05, 1.4, 0.115],
        [0.02, 1.36, 0.14],
      ],
      [
        [0.2, 1.4, 0.075],
        [0.165, 1.33, 0.125],
        [0.15, 1.24, 0.13],
        [0.155, 1.16, 0.1],
      ],
      [
        [0.18, 1.44, -0.07],
        [0.12, 1.41, -0.11],
        [0.09, 1.32, -0.135],
        [0.11, 1.22, -0.125],
        [0.07, 1.12, -0.1],
      ],
      [
        [0.16, 1.45, -0.03],
        [0.08, 1.44, -0.07],
        [0.02, 1.39, -0.1],
      ],
    ])
      A.add(root(pts, 0.0145, 0.004, { seg: 18, sides: 5, tint: bark }), 'Chest');
    for (let i = 0; i < 4; i++)
      A.add(
        root(
          Array.from({ length: 9 }, (_, j) => {
            const v = j / 8,
              q = v * 8 + i * 1.6;
            return [0.178 + sin(q) * 0.057, 1.25 - v * 0.3, -0.005 + cos(q) * 0.06];
          }),
          0.0125,
          0.0045,
          { seg: 24, sides: 5, tint: bark, glow: i ? 0 : 0.08 },
        ),
        (x, y) => {
          const k = step(1.08, 1.16, y);
          return [
            ['LeftArm', k],
            ['LeftForeArm', 1 - k],
          ];
        },
      );
    // 三根大枝：往左上、往正上、往前右。花枝沿著大枝與主幹不等距地長，方向偏上、偏離頭盔
    const blossom = (curve, from, to, n, L, up = 0.55) => {
      for (let i = 0; i < n; i++) {
        const t = mix(from, to, clamp((i + rr(0.1, 0.9)) / n)),
          p = curve.getPointAt(t),
          d = curve.getTangentAt(t),
          q = V(rr(-1, 1), rr(-0.75, 1), rr(-1, 1));
        q.addScaledVector(d, -q.dot(d))
          .normalize()
          .addScaledVector(d, rr(0.2, 0.8))
          .add(V(0, up * rr(0.2, 1.3), 0));
        A.add(spray(p, q, L * rr(0.65, 1.2), 0.0075, { n: 3, size: 0.034, thick: 4, droop: rr(0.1, 0.55), tint: bark }), 'Chest');
      }
    };
    const limb = (pts, r0, r1, ...o) => {
      const c = new THREE.CatmullRomCurve3(
        pts.map(p => V(...p)),
        false,
        'centripetal',
      );
      A.add(root(pts, r0, r1, { seg: 20, sides: 6, tint: bark, soft: v => 0.02 + 0.06 * v }), 'Chest');
      A.add(
        root(
          pts.map(([x, y, z], i) => [x + 0.012 * sin(i * 2.1), y + 0.012 * cos(i * 2.6), z + 0.014]),
          r0 * 0.6,
          r1 * 0.7,
          { seg: 20, sides: 5, tint: bark, soft: v => 0.02 + 0.06 * v },
        ),
        'Chest',
      );
      blossom(c, ...o);
    };
    limb(
      [
        [0.37, 1.72, -0.06],
        [0.46, 1.82, -0.1],
        [0.5, 1.95, -0.1],
        [0.59, 2.04, -0.08],
        [0.62, 2.17, -0.07],
      ],
      0.021,
      0.006,
      0.35,
      1,
      6,
      0.2,
    );
    limb(
      [
        [0.31, 1.92, -0.075],
        [0.3, 2.05, -0.12],
        [0.19, 2.15, -0.15],
        [0.09, 2.27, -0.14],
        [-0.06, 2.31, -0.13],
      ],
      0.019,
      0.006,
      0.3,
      1,
      6,
      0.2,
    );
    limb(
      [
        [0.22, 1.98, -0.08],
        [0.12, 2.03, 0.02],
        [-0.05, 2.04, 0.08],
        [-0.2, 1.99, 0.13],
        [-0.36, 1.96, 0.12],
      ],
      0.014,
      0.005,
      0.4,
      1,
      4,
      0.16,
      0.2,
    );
    blossom(axis, 0.5, 1, 11, 0.22);
    A.add(spray(axis.getPointAt(1), V(-1, -0.4, 0.1), 0.24, 0.008, { n: 4, size: 0.032, thick: 6, tint: bark }), 'Chest');
    for (const t of [0.24, 0.29, 0.34, 0.4]) {
      const p = axis.getPointAt(t);
      for (let i = 0; i < 2; i++) {
        const n = V(rr(-0.3, 1), rr(-0.3, 0.8), rr(0.2, 1)).normalize();
        A.add(plant(sakura(rr(0.02, 0.028)), p.clone().addScaledVector(n, fat(t) + 0.018), n), 'Chest');
      }
    }
  }

  /* ---- 手腳 ---- */
  arms(A, { g: 0.96 });
  legs(A, { g: 0.96, toe: 1.5, star: 1.15, knee: () => rosette(0.03, 5, { base: dim(C.bloom, 0.75), tip: C.bloom, open: 0.4 }) });

  /* ---- 裙甲：三層往外翹的長刀葉，前面一塊長刻板 ---- */
  for (const [row, [y, r, L, w, tilt, list]] of [
    [0.865, 0.2, 0.38, 0.17, 0.46, [0.6, 1.1, 1.64, 2.2, 2.78]],
    [0.93, 0.178, 0.33, 0.165, 0.52, [0.46, 0.94, 1.44, 1.96, 2.48, 3]],
    [0.985, 0.156, 0.25, 0.15, 0.6, [0.62, 1.15, 1.7, 2.25, 2.8]],
  ].entries())
    for (const s of [-1, 1])
      for (const f of list)
        A.add(
          put(
            leaf(L * (1 + 0.12 * sin(f)), w, {
              cup: 0.38, curl: 0.3, keel: 0.014, nv: 7, rim: 0.0046, cell: 'thorn', uv: [0, 0.1 + 0.2 * row, 1, 0.8 + 0.1 * row],
              lo: 0.5, hi: 1.25,
            }),
            T(sin(s * f) * r, y, cos(s * f) * r * 0.88),
            RY(s * f),
            RX(-tilt),
          ),
          tassetW,
        );
  const slab = (y, L, w, z, uv, m) =>
    A.add(
      put(
        leaf(L, w, {
          prof: t => (1 - 0.12 * sin(t * PI)) * (t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2),
          cup: 0.12, keel: 0.01, curl: 0.05, nu: 2, nv: 9, rim: 0.0056, cell: 'bough',
          uv,
          lo: 0.75, hi: 1.1,
          base: dim(C.steel, m),
        }),
        T(0, y, z),
        RX(-0.04),
      ),
      frontW,
    );
  slab(0.965, 0.5, 0.112, 0.166, [0.08, 0.12, 0.92, 0.9], 0.95);
  slab(0.95, 0.62, 0.07, 0.156, [0.2, 0, 0.8, 1], 0.75);

  /* ---- 長袍：外層骨白、繡櫻枝，下襬破成尖；裡層近黑，再長一截 ---- */
  {
    const fall =
      (a0, a1, y0, y1, r1, n, ph, tip = 0, r0 = 0.142, deep = 0.05) =>
      (u, t) => {
        const a = mix(a0, a1, u) + sin(t * 3 + ph) * 0.04,
          k = pow(t, 1.12),
          R = mix(r0, r1, k) + (folds(u, n, ph) - 0.5) * deep * 2.4 * k + 0.018 * sin(t * 7 + ph * 2) * t;
        return [
          sin(a) * R * 1.06 - 0.13 * t * t,
          mix(y0, y1 - tip * (1 - abs(u * 2 - 1)) + 0.05 * sin(u * 9 + ph), t),
          cos(a) * R * 0.95 - 0.06 * t * t,
        ];
      };
    const dark = fall(0.52, PI * 2 - 0.52, 0.975, 0.045, 0.47, 8, 0.4, 0, 0.136, 0.05);
    drape(A, dark, skirtW, { nu: 84, nv: 14, tone: LINING, fold: (u, t) => folds(u, 8, 0.4), tear: 0.5, rag: 0.95, soft: 0.2 });
    for (const s of [-1, 1])
      for (const [a0, a1, y1, r1, tip, ph] of [
        [0.36, 0.9, s > 0 ? 0.36 : 0.24, 0.47, 0.14, 1],
        [0.86, 1.6, s > 0 ? 0.26 : 0.14, 0.55, 0.12, 2.2],
        [1.62, 2.32, s > 0 ? 0.13 : 0.22, 0.6, 0.12, 0.5],
        [2.3, 3.0, s > 0 ? 0.17 : 0.08, 0.58, 0.1, 3.1],
      ]) {
        const f = fall(s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, 0.985, y1, r1, 2, ph, tip),
          fo = (u, t) => mix(0.75, folds(u, 2, ph), 0.25 + 0.75 * t);
        drape(A, f, skirtW, {
          nu: 16, nv: 14,
          tone: (u, t) => dim(BONE, 1 - 0.32 * step(0.55, 1, t)),
          lining: LINING, fold: fo, tear: 0.72, rag: 0.9, soft: 0.2, cell: 'bough',
          uv: s > 0 ? [0, 0.02, 1, 0.98] : [1, 0.02, 0, 0.98],
          deep: 0.5,
        });
        for (const u of [0.0, 0.97])
          trim(A, f, skirtW, {
            side: [u, u + 0.03], from: 0, to: 0.9, nu: 14, cell: 'hem', uv: [0, 0.96, 0.02, 0.99],
            tone: dim(BONE, 0.7),
            metal: 0.0, tear: 0.72, soft: 0.2,
          });
      }
  }
};

// 細長直劍：護手向前彎、各分一叉，中央一朵粉櫻
export const weapon = S => {
  S.add(
    blade(
      0.115,
      0.98,
      0.0215,
      0.0062,
      v => (v > 0.84 ? 0.8 * pow(max(0, 1 - (v - 0.84) / 0.16), 0.85) : 1 - 0.24 * v),
      lin('#CFC9CF'),
    ),
  );
  for (const z of [1, -1])
    S.add(
      grid(2, 10, (u, v) => [(u - 0.5) * 0.02 * (1 - v * 0.4), 0.13 + v * 0.56, z * 0.0068], {
        tint: C.deep,
        art: (u, v) => [mix(1024 + 70, 1024 + 190, u) / 2048, mix(20, 620, v) / 1024],
        k: METAL,
      }),
    );
  S.add(put(leaf(0.085, 0.042, { prof: 'petal', cup: 0.3, keel: 0.008 }), T(0, 0.1, 0.004), RZ(PI)));
  S.add(
    lathe(
      [
        [-0.112, 0.002],
        [-0.1, 0.016],
        [-0.082, 0.02],
        [-0.066, 0.011],
        [-0.05, 0.0135],
        [0, 0.0155],
        [0.055, 0.0135],
        [0.07, 0.02],
        [0.084, 0.018],
      ],
      (u, v) => (v > 0.36 && v < 0.82 ? dim(C.leather, 0.6 + 0.6 * abs(sin(v * 46 + u * 6))) : C.edge),
      [0.7, 0, 0],
    ),
  );
  S.add(put(leaf(0.04, 0.026, { prof: 'petal', keel: 0.008 }), T(0, -0.1, 0.0), RX(0.05)));
  for (const s of [-1, 1]) {
    S.add(
      put(
        leaf(0.16, 0.036, { sweep: s * 0.75, cup: 0.4, keel: 0.012, nv: 8, hi: 1.3 }),
        T(s * 0.008, 0.088, 0),
        RZ((s * PI) / 2),
      ),
    );
    S.add(
      put(
        leaf(0.075, 0.02, { sweep: s * -0.9, cup: 0.3, keel: 0.006, nv: 5, hi: 1.3 }),
        T(s * 0.075, 0.085, 0),
        RZ(s * (PI / 2 - 0.7)),
      ),
    );
  }
  for (const z of [1, -1])
    S.add(
      put(rosette(0.036, 5, { base: dim(C.bloom, 0.8), tip: C.bloom, open: 0.3 }), T(0, 0.09, z * 0.014), RY(z > 0 ? 0 : PI)),
    );
};
void clamp;
void min;
void SIDES;
void tube;
void RX;
void engrave;
