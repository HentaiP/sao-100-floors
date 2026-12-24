// 第 6 具・黑月城衛。設計圖：generated_images/f93-空甲/重繪/6-黑月城衛/。
// 黑鋼鑲古金。額前一彎細長的弦月；身體是一排排蝠翼邊的弧甲；腰纏鐵鍊；靛藍星紋的破披風從右肩斜披過背；左手月蝕大圓盾，外緣十二根新月彎刺，盾面一圈月相；右手鐮形彎刀。
import * as THREE from 'three';
import {
  C, VOID, SOFT, METAL, SIDES, prim, T, RX, RY, RZ, SC, put, root, shell, grid, tube, plate, lathe, trunkW, neckW, skirtW, frontW,
  tassetW, V, clamp, mix, smooth, step, lin, blend, dim, rr,
} from '../armour-kit.mjs';
import {
  steel, cusp, leaf, spray, drape, trim, folds, onShell, lattice, arms, legs, aim, capeW, moon, chain, tassel, tile,
} from '../knight-parts.mjs';
import { art } from '../art-atlas.mjs';
const { sin, cos, PI, min, max, abs, pow } = Math;
const INDIGO = lin('#2A2446'),
  NIGHT = lin('#110E1C'),
  GOLD = lin('#AD8850'),
  ONYX = lin('#070708');

export const name = '黑月城衛',
  scale = 1.12;
export const tones = {
  steel: '#454146', deep: '#232125', edge: '#8F7142', bark: '#3F3936', bloom: '#F0B6C8', bloomDeep: '#B45A7C', leather: '#3E2A24',
};
export const light = () => ({
  uInk: { value: V(1.12, 0.74, 0.35) }, uCool: { value: 0.12 }, uHue: { value: 0.02 }, uFrost: { value: 0.5 },
});
// 蝠翼邊：幾道凹弧，相接的地方往下收尖。值是 0–1，1 是尖端
// 貼在球面上的浮雕弦月：at(x, y, h) 把平面上的一點放到球面上，h 是浮起的高度
const relief = (at, R, W, H, rot, out, span = 4.2) =>
  grid(
    22,
    4,
    (u, v) => {
      const a = (u - 0.5) * span,
        w = W * pow(max(0, cos((u - 0.5) * PI)), 0.7),
        r = R + (1 - v * 2) * w;
      return at(
        sin(a + rot) * r,
        -cos(a + rot) * r,
        -0.013 + (H + 0.013) * pow(1 - abs(v * 2 - 1), 0.55) * pow(max(0, cos((u - 0.5) * PI)), 0.3),
      );
    },
    { tint: (u, v) => dim(GOLD, 0.7 + 0.45 * (1 - abs(v * 2 - 1))), k: METAL, out },
  );
const bat = (a, n, ph = 0) => pow(1 - abs(sin(((a + ph) * n) / 2)), 1.35),
  fang = t => (t < 0.5 ? 0.9 + 0.1 * smooth(t * 2) : pow(max(0, 1 - (t - 0.5) / 0.5), 1.35));

export const body = A => {
  /* ---- 軀幹：厚重；胸甲一片，往下五排蝠翼邊的弧甲 ---- */
  const W = shell(
      [
        [0.86, 0.182, 0.154],
        [0.94, 0.174, 0.146],
        [1.02, 0.164, 0.138],
        [1.1, 0.164, 0.14, 0.003],
      ],
      { n: 2.4 },
    ),
    B = shell(
      [
        [1.02, 0.164, 0.14, 0.002],
        [1.1, 0.17, 0.148, 0.006],
        [1.18, 0.188, 0.164, 0.012],
        [1.26, 0.204, 0.174, 0.014],
        [1.32, 0.202, 0.16, 0.008],
        [1.38, 0.172, 0.122, 0],
        [1.44, 0.12, 0.092, -0.005],
        [1.49, 0.09, 0.076, -0.006],
      ],
      { n: 2.4, ridge: 0.016, keel: 0.5 },
    );
  lattice(A, W, 0.88, 1.1, 12, trunkW, { r: 0.009, glow: 0.5 });
  for (const [i, [y, h, o]] of [
    [1.09, 0.1, 0.008],
    [1.145, 0.1, 0.011],
    [1.205, 0.1, 0.013],
    [1.27, 0.105, 0.014],
  ].entries())
    onShell(A, B, i ? 'Chest' : 'Spine', {
      top: y,
      low: a => y - h + 0.035 - 0.05 * bat(a, 8, ((i % 2) * PI) / 8),
      off: t => o + 0.012 * t,
      nu: 56, nv: 3, on: 'l', cell: 'vine', rep: 8, uv: [0, 0.02 + 0.22 * i, 1, 0.3 + 0.22 * i],
      tint: steel(1.05, 0.6),
      rim: 0.0052,
    });
  onShell(A, B, 'Chest', {
    top: a => 1.445 - 0.03 * pow(max(0, cos(a)), 3) - 0.05 * pow(abs(sin(a)), 8),
    low: a => 1.27 - 0.05 * bat(a, 6),
    off: 0.02, nu: 60, nv: 9, cell: 'vine', rep: 4, uv: [0, 0.2, 1, 0.86],
    tint: steel(1.1, 0.8),
    rim: 0.0058,
  });
  A.add(
    tube(
      [1.41, 1.36, 1.3, 1.235].map(y => V(...B(0, y, 0.026))),
      0.0065,
      0.003,
      { seg: 8, sides: 5, tint: GOLD },
    ),
    'Chest',
  );
  for (const s of [-1, 1])
    A.add(
      tube(
        [
          [0.1, 1.4],
          [0.42, 1.375],
          [0.78, 1.385],
          [1.1, 1.36],
        ].map(([a, y]) => V(...B(s * a, y, 0.025))),
        0.0052,
        0.002,
        { seg: 10, sides: 4, tint: GOLD },
      ),
      'Chest',
    );

  /* ---- 盔：圓盔帶簷，簷下只有垂著的根；額前一彎大弦月 ---- */
  lattice(
    A,
    shell(
      [
        [1.36, 0.1, 0.09],
        [1.43, 0.082, 0.076],
        [1.5, 0.078, 0.076],
        [1.58, 0.084, 0.086],
      ],
      {},
    ),
    1.37,
    1.58,
    26,
    neckW,
    { r: 0.008, glow: 1.1, turn: 0.7, vein: 0.7 },
  );
  A.add(put(prim(new THREE.SphereGeometry(1, 16, 12), VOID, SOFT), T(0, 1.61, 0), SC(0.092, 0.08, 0.1)), 'Head');
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2 + rr(-0.08, 0.08),
      b = a + rr(-0.22, 0.22),
      thin = i % 3 === 1;
    A.add(
      root(
        [
          [sin(a) * 0.1, 1.6, cos(a) * 0.104],
          [sin(b) * 0.106, 1.52, cos(b) * 0.106],
          [sin(a) * 0.1, 1.43, cos(a) * 0.096],
        ],
        thin ? 0.0034 : rr(0.0085, 0.0125),
        thin ? 0.002 : 0.006,
        { seg: 6, sides: 4, glow: thin ? 0.9 : 0 },
      ),
      neckW,
    );
  }
  const H = shell(
    [
      [1.6, 0.112, 0.122],
      [1.66, 0.11, 0.12, 0.001],
      [1.715, 0.097, 0.106, 0.001],
      [1.752, 0.077, 0.085, 0],
      [1.782, 0.049, 0.055, -0.001],
      [1.798, 0.021, 0.024, -0.002],
      [1.804, 0.002, 0.002, -0.002],
    ],
    { n: 2.05, ridge: 0.012, keel: 0.42 },
  );
  onShell(A, H, 'Head', {
    top: 1.803, low: 1.605, off: 0, nu: 42, nv: 9, on: 'l', cell: 'vine', rep: 6, uv: [0, 0.1, 1, 0.95],
    tint: steel(1.1, 0.85),
    rim: 0.005,
  });
  A.add(
    plate(
      44,
      3,
      (u, t) => {
        const a = (u - 0.5) * PI * 2,
          R = mix(0.112, 0.158, pow(t, 0.8));
        return [sin(a) * R, mix(1.635, 1.555, t) - 0.014 * cusp(a, 0, 0.5) * t, cos(a) * R * 1.08];
      },
      {
        wrap: true, on: 'tl', rim: 0.0054, trim: 3, edge: C.edge,
        tint: steel(1.12, 0.7),
        out: [0, null, 0],
        art: tile('border', [0, 0.02, 0.5, 0.98], 4),
      },
    ),
    'Head',
  );
  A.add(
    grid(14, 1, (u, t) => H(mix(-0.95, 0.95, u), mix(1.659, 1.641, t) - 0.004 * cos((u - 0.5) * PI), 0.0055), {
      tint: VOID, k: SOFT, out: [0, null, 0],
    }),
    'Head',
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    A.add(
      tube(
        [1.64, 1.7, 1.755, 1.796].map(y => V(...H(a, y, 0.004))),
        i ? 0.0042 : 0.0085,
        i ? 0.002 : 0.004,
        { seg: 7, sides: 4, tint: GOLD },
      ),
      'Head',
    );
  }
  A.add(
    aim(
      leaf(0.13, 0.062, { prof: 'thorn', keel: 0.02, cup: 0.4, nv: 6, base: blend(C.steel, GOLD, 0.35) }),
      H(0, 1.775, 0.03),
      [0, -1, 0.42],
      [0, 0.3, 1],
    ),
    'Head',
  );
  A.add(aim(leaf(0.075, 0.034, { keel: 0.012, nv: 4, base: GOLD }), [0, 1.785, 0.01], [0, 1, -0.1], [0, 0.1, 1]), 'Head');
  {
    const R = 0.34,
      W = 0.045,
      y0 = 2.048,
      wide = q => W * pow(max(0, cos(q * PI)), 0.66),
      Z = a => 0.132 - 0.085 * (1 - cos(a)),
      arc = q => q * 3.95;
    for (const z of [1, -1])
      A.add(
        grid(
          36,
          4,
          (u, v) => {
            const q = u - 0.5,
              a = arc(q),
              r = R + (1 - v * 2) * wide(q),
              e = 1 - abs(v * 2 - 1);
            return [sin(a) * r, y0 - cos(a) * r, Z(a) + z * (0.004 + 0.021 * pow(e, 0.6)) * pow(max(0, cos(q * PI)), 0.45)];
          },
          {
            tint: (u, v) => dim(blend(C.steel, GOLD, 0.42), 0.62 + 0.6 * (1 - abs(v * 2 - 1))),
            out: [0, null, z > 0 ? -3 : 3],
            art: tile('vine', [0.05, 0.1, 0.95, 0.42], 6),
          },
        ),
        'Head',
      );
    for (const e of [1, -1])
      A.add(
        tube(
          Array.from({ length: 19 }, (_, i) => {
            const q = i / 18 - 0.5,
              a = arc(q),
              r = R + e * wide(q);
            return V(sin(a) * r, y0 - cos(a) * r, Z(a));
          }),
          0.0058,
          0.0014,
          { seg: 34, sides: 5, tint: dim(GOLD, 1.1) },
        ),
        'Head',
      );
  }

  /* ---- 領與兩肩：弧甲一層壓一層，右肩立兩彎新月，左肩更大 ---- */
  A.add(
    plate(
      36,
      3,
      (u, t) => {
        const a = (u - 0.5) * PI * 2,
          R = mix(0.094, 0.128, t);
        return [sin(a) * R, 1.415 + (0.05 + 0.03 * cusp(a, PI, 1.5)) * t, -0.004 + cos(a) * R * 0.9];
      },
      { wrap: true, on: 'l', rim: 0.006, trim: 3, edge: C.edge, tint: steel(1.1, 0.6) },
    ),
    'Chest',
  );
  const PR = new THREE.CatmullRomCurve3(
    [
      [0.0005, 0.118],
      [0.052, 0.108],
      [0.094, 0.074],
      [0.117, 0.024],
      [0.121, -0.034],
      [0.112, -0.092],
      [0.1, -0.148],
      [0.092, -0.2],
    ].map(p => V(p[0], p[1], 0)),
    false,
    'centripetal',
  );
  const pauldron = (s, X, Y, g, n, k0) => {
    const arm = s > 0 ? 'LeftArm' : 'RightArm';
    for (let j = n - 1; j >= 0; j--) {
      const e = j / (n - 1),
        full = j < 2,
        v0 = j ? (j / n) * 0.86 - 0.06 : 0,
        v1 = ((j + 1) / n) * 0.86,
        k = mix(k0, 1, e),
        M = [T(s * X, Y, -0.005), RZ(-s * 0.14)];
      A.add(
        put(
          plate(
            full ? 36 : 27,
            4,
            (u, t) => {
              const a = (s * PI) / 2 + (u - 0.5) * (full ? PI * 2 : 4.5),
                q = PR.getPoint(min(1, mix(v0, v1, t) + 0.085 * bat(u - 0.5, PI * 2 * (full ? 4 : 3)) * t * t)),
                r = (q.x + 0.0025 * (n - j) + 0.013 * t * t * (j || n > 4 ? 1 : 0.6)) * g;
              return [sin(a) * r, q.y * g + (j ? 0 : 0.004), cos(a) * r * 1.07];
            },
            {
              wrap: full,
              on: full ? 'l' : 'lab',
              rim: 0.0056, trim: 3, edge: C.edge,
              tint: steel(1.12, 0.5),
              out: [0, -0.1, 0],
              art: tile('vine', [0.05, 0.1 * j, 0.95, 0.1 * j + 0.42], full ? 4 : 3),
            },
          ),
          ...M,
        ),
        () => [
          [arm, k],
          ['Chest', 1 - k],
        ],
      );
    }
  };
  const dome = (s, X, Y, g, yaw, pitch) => {
    const n = V(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)),
      e1 = V(cos(yaw), 0, -sin(yaw)),
      e2 = n.clone().cross(e1),
      c = V(s * X, Y, -0.005),
      R = 0.142 * g;
    return [
      (x, y, h) => {
        const d = n
          .clone()
          .addScaledVector(e1, x / R)
          .addScaledVector(e2, y / R)
          .normalize();
        return [c.x + d.x * (R + h), c.y + d.y * (R * 0.96 + h), c.z + d.z * (R * 1.08 + h)];
      },
      [c.x, c.y, c.z],
    ];
  };
  pauldron(-1, 0.212, 1.405, 1, 5, 0.3);
  pauldron(1, 0.246, 1.418, 1.24, 6, 0.3);
  const half = n => () => [
    [n, 0.35],
    ['Chest', 0.65],
  ];
  for (const [r, w, rot, yaw, pitch] of [
    [0.1, 0.024, -0.95, 0.7, 0.42],
    [0.06, 0.017, -0.95, 0.7, 0.42],
    [0.078, 0.021, -0.95, 1.75, 0.3],
  ]) {
    const [at, c] = dome(1, 0.246, 1.418, 1.24, yaw, pitch);
    A.add(relief(at, r, w, 0.017, rot, c), half('LeftArm'));
  }
  // 右肩的兩彎新月立起來，角往上伸出肩頭
  for (const [p, r, w, rot, yaw] of [
    [[-0.222, 1.572, 0.07], 0.104, 0.03, 0.28, -0.4],
    [[-0.335, 1.525, 0.02], 0.09, 0.027, 0.5, -0.95],
  ])
    for (const g of moon(r, w, 0.022, { span: 4.1, nu: 22, tint: GOLD, fat: 0.62 }))
      A.add(put(g, T(...p), RY(yaw), RX(-0.12), RZ(rot)), half('RightArm'));
  A.add(
    [
      root(
        [
          [0.2, 1.5, -0.03],
          [0.26, 1.6, -0.04],
          [0.31, 1.66, -0.05],
        ],
        0.015,
        0.012,
      ),
      ...spray(V(0.31, 1.66, -0.05), V(0.9, 0.6, 0.05), 0.32, 0.012, {
        n: 4, size: 0.028, thick: 2, droop: 0.05,
        tint: v => blend(C.bark, lin('#6D5C56'), 0.5 + 0.5 * sin(v * 30)),
      }),
    ],
    'Chest',
  );

  /* ---- 手腳：粗壯，膝有新月徽 ---- */
  arms(A, { g: 1.2, claw: 0.4, glow: 0.9, fin: 0.5 });
  legs(A, {
    g: 1.16, toe: 1.2, star: 1.4, glow: 0.9,
    knee: () =>
      [
        put(
          lathe(
            [
              [0.03, 0.0005],
              [0.027, 0.022],
              [0.017, 0.042],
              [0.003, 0.057],
              [-0.016, 0.062],
            ],
            (u, v) => dim(C.steel, 1.25 - 0.5 * v),
            METAL,
            20,
          ),
          RX(PI / 2),
        ),
        put(prim(new THREE.TorusGeometry(0.059, 0.0052, 5, 24), C.edge), T(0, 0, 0.002)),
        ...moon(0.03, 0.0145, 0.012, { span: 4.1, nu: 16, tint: GOLD, back: false, fat: 0.65 }).map(g =>
          put(g, T(0, 0, 0.0265), RZ(-1.0)),
        ),
      ].map(g => put(g, T(0, 0, -0.017))),
  });
  for (const [n, s] of SIDES) {
    const q = s * 0.09;
    for (const [y, L, t] of [
      [0.4, 0.13, 0.12],
      [0.3, 0.13, 0.14],
      [0.19, 0.11, 0.3],
      [0.13, 0.1, 0.42],
    ])
      for (const f of [0, s * 1.3, -s * 1.3])
        A.add(
          put(
            leaf(L, 0.115, {
              prof: fang, cup: 0.6, curl: 0.15, keel: 0.014, nv: 6, rim: 0.005, cell: 'thorn', uv: [0, y, 1, y + 0.3],
            }),
            T(q + sin(f) * 0.055, y, cos(f) * 0.062 - 0.004),
            RY(f),
            RX(-t),
          ),
          n + 'Leg',
        );
  }

  /* ---- 腰：寬腰帶、月輪扣、兩圈鐵鍊 ---- */
  onShell(A, W, 'Hips', {
    top: 1.03,
    low: a => 0.958 - 0.03 * bat(a, 6),
    off: 0.022, nu: 48, nv: 3, cell: 'border', rep: 4, uv: [0, 0, 0.5, 1],
    tint: steel(1.1, 0.7),
    rim: 0.0062,
  });
  A.add(put(prim(new THREE.TorusGeometry(0.052, 0.0095, 6, 22), GOLD), T(0, 0.99, 0.184)), 'Hips');
  A.add(put(moon(0.03, 0.013, 0.008, { span: 4.4, nu: 16, tint: GOLD, back: false }), T(0, 0.992, 0.188), RZ(0.5)), 'Hips');
  A.add(put(prim(new THREE.SphereGeometry(0.047, 14, 8), ONYX, [0.6, 0, 0.002]), T(0, 0.99, 0.176), SC(1, 1, 0.25)), 'Hips');
  for (const s of [-1, 1])
    A.add(
      chain(
        [
          [s * 0.045, 1.0, 0.186],
          [s * 0.11, 0.985, 0.168],
          [s * 0.175, 0.99, 0.095],
          [s * 0.196, 1.0, 0],
          [s * 0.165, 0.995, -0.105],
          [s * 0.07, 0.985, -0.162],
        ],
        0.0235,
        0.0078,
        blend(C.edge, GOLD, 0.2),
      ),
      'Hips',
    );
  A.add(
    chain(
      [
        [-0.15, 0.965, 0.125],
        [-0.08, 0.915, 0.186],
        [0.02, 0.9, 0.206],
        [0.1, 0.855, 0.19],
        [0.185, 0.835, 0.135],
        [0.225, 0.9, 0.02],
      ],
      0.0225,
      0.0074,
      blend(C.edge, GOLD, 0.2),
    ),
    tassetW,
  );
  A.add(
    chain(
      [
        [0, 0.935, 0.194],
        [0.012, 0.88, 0.21],
        [0.05, 0.84, 0.212],
      ],
      0.0205,
      0.0068,
      C.edge,
    ),
    frontW,
  );

  /* ---- 腿側：四排蝠翼尖的弧甲；正面長刻板嵌三彎新月 ---- */
  for (const [j, [y, r, L, w, t, list]] of [
    [0.76, 0.222, 0.27, 0.2, 0.16, [0.62, 1.16, 1.72]],
    [0.835, 0.214, 0.25, 0.2, 0.22, [0.78, 1.36, 1.94]],
    [0.905, 0.2, 0.22, 0.19, 0.3, [0.6, 1.14, 1.7]],
    [0.965, 0.186, 0.17, 0.175, 0.42, [0.46, 0.95, 1.46]],
  ].entries())
    for (const s of [-1, 1])
      for (const f of list)
        A.add(
          put(
            leaf(L * rr(0.97, 1.04), w, {
              prof: fang, cup: 0.34, curl: 0.25, keel: 0.014, nv: 8, rim: 0.0054, cell: 'thorn',
              uv: [0, 0.12 * j, 1, 0.12 * j + 0.5], lo: 0.42, hi: 1.18,
            }),
            T(sin(s * f) * r, y, cos(f) * r * 0.9),
            RY(s * f),
            RX(-t),
          ),
          j > 1 ? tassetW : skirtW,
        );
  const slab = (x, y, L, w, z, m, o = {}) =>
    A.add(
      put(
        leaf(L, w, {
          prof: t => (t < 0.8 ? 0.94 + 0.06 * t : 1 - (t - 0.8) / 0.2),
          cup: 0.08, keel: 0.006, nv: 8, rim: 0.0056, lo: 0.8, hi: 1.1,
          base: dim(C.steel, m),
          ...o,
        }),
        T(x, y, z),
        RX(-0.05),
      ),
      frontW,
    );
  slab(0, 0.92, 0.62, 0.078, 0.174, 0.8, { cell: 'thorn', uv: [0.1, 0.4, 0.9, 1] });
  slab(0, 0.955, 0.46, 0.108, 0.19, 0.95, { cell: 'thorn', uv: [0.05, 0.1, 0.95, 0.5] });
  for (let i = 0; i < 3; i++)
    A.add(
      put(
        moon(0.0215, 0.0085, 0.006, { span: 4.2, nu: 14, tint: GOLD, back: false }),
        T(0, 0.82 - i * 0.068, 0.208 + 0.0034 * (i + 2)),
      ),
      frontW,
    );
  for (const s of [-1, 1]) {
    slab(s * 0.083, 0.95, 0.34, 0.036, 0.184, 0.9, { cell: 'border', uv: [0, 0, 0.2, 1] });
    A.add(tassel([s * 0.083, 0.62, 0.2], 0.12, blend(C.edge, GOLD, 0.4), 0.012), frontW);
  }

  /* ---- 靛藍星紋披風：從右肩斜披過背，三層，下襬都破 ---- */
  {
    const top = (a, y, o) => (y > 1.06 ? B(a, y, o) : W(a, max(0.88, y), o)),
      sash =
        (yEnd, flare, ph, n, y1 = 0.98, a1 = 1.55) =>
        (w, t) => {
          const u = 1 - w,
            a = mix(PI * 2 - 1.05, a1, u) + 0.05 * sin(t * 4 + ph) * t,
            y0 = mix(1.475, y1, smooth(min(1, u * 1.05))),
            y = mix(y0, yEnd + 0.045 * sin(u * 17 + ph), t),
            p = top(a, y0, 0.035),
            k = pow(t, 1.05),
            R = 1 + (flare * k + (folds(u, n, ph) - 0.5) * 0.5 * k);
          return [p[0] * R - 0.03 * k, y, p[2] * R - 0.03 - 0.06 * k];
        };
    const layer = (f, n, ph, tear, nu, nv, w, band) => {
      drape(A, f, w, {
        nu,
        nv,
        tone: (u, t) => blend(INDIGO, NIGHT, 0.25 * t),
        lining: NIGHT,
        fold: (u, t) => folds(1 - u, n, ph),
        deep: 0.38,
        tear,
        rag: 1.28, soft: 0.16, cell: 'star', rep: [6, 2], uv: [0.02, 0.02, 0.98, 0.98],
      });
      trim(A, f, w, {
        from: band[0], to: band[1],
        nu,
        cell: 'border', rep: 3, uv: [0, 0.02, 1, 0.98],
        tone: dim(INDIGO, 0.8),
        metal: 0.15,
        tear,
        rag: 1.28, soft: 0.16,
      });
    };
    const long = (w, t) => {
      const u = 1 - w,
        a = mix(PI * 2 - 1.42, 1.42, u) + 0.04 * sin(t * 4 + 1),
        k = pow(t, 1.05),
        R = mix(0.222, 0.54, k) + (folds(u, 10, 0.8) - 0.5) * 0.13 * k;
      return [sin(a) * R * 1.08, mix(1.0, 0.06 + 0.04 * sin(u * 23), t), cos(a) * R * 0.93 - 0.05 * k];
    };
    layer(long, 10, 0.8, 0.82, 90, 14, skirtW, [0.72, 0.8]);
    layer(sash(0.36, 0.95, 1.4, 8), 8, 1.4, 0.84, 72, 14, capeW, [0.74, 0.82]);
    layer(sash(0.78, 0.5, 2.6, 7, 1.0, 1.75), 7, 2.6, 0.86, 66, 10, capeW, [0.72, 0.83]);
    // 右肩到胸前的一段，收進鍊子裡
    const front = (u, t) => {
      const a = mix(-1.5, -0.6, u) - 0.12 * t,
        y = mix(1.455, 1.0, t),
        p = B(a, y, 0.04 + 0.012 * sin(u * 15 + t * 2));
      return p;
    };
    drape(A, front, trunkW, {
      nu: 18, nv: 10, tone: INDIGO, lining: NIGHT,
      fold: (u, t) => 0.5 + 0.5 * sin(u * 15 + t * 2),
      deep: 0.4, cell: 'star', uv: [0, 0.05, 1, 0.95],
    });
  }
};

// 月蝕大圓盾：正面 +z，中心在原點；外緣連彎刺半徑 .57
export const shield = S => {
  const dome = r => 0.055 * (1 - pow(r / 0.46, 2)),
    ring = (r0, r1, tint, o = {}) =>
      S.add(
        grid(
          o.n || 56,
          o.m || 2,
          (u, v) => {
            const a = u * PI * 2,
              r = mix(r1, r0, v);
            return [sin(a) * r, cos(a) * r, (o.z || 0) + dome(r) + (o.bump ? o.bump * sin(v * PI) : 0)];
          },
          { wrap: true, tint, out: [0, 0, -3], k: o.k || METAL, art: o.art || null },
        ),
      ),
    hoop = (r, w, tint = GOLD) => S.add(put(prim(new THREE.TorusGeometry(r, w, 6, 60), tint), T(0, 0, dome(r) + 0.003)));
  // 黑月：微微凹下去的黑面，一圈圈磨痕
  S.add(
    grid(
      48,
      6,
      (u, v) => {
        const a = u * PI * 2,
          r = mix(0.196, 0.0005, v);
        return [sin(a) * r, cos(a) * r, dome(0.196) - 0.014 * sin(((1 - r / 0.196) * PI) / 2)];
      },
      { wrap: true, tint: (u, v) => dim(ONYX, 1 + 1.6 * pow(abs(sin(v * 40)), 6)), out: [0, 0, -3], k: [0.55, 0, 0.002] },
    ),
  );
  hoop(0.2, 0.009);
  ring(0.205, 0.352, (u, v) => dim(C.steel, 0.72 + 0.2 * v), { art: tile('vine', [0.05, 0.1, 0.95, 0.7], 8) });
  hoop(0.357, 0.0075);
  ring(0.36, 0.452, dim(C.steel, 1.05), { bump: 0.012, art: tile('border', [0, 0.02, 0.5, 0.98], 8), n: 72 });
  hoop(0.456, 0.0105, dim(GOLD, 0.95));
  S.add(
    put(
      lathe(
        [
          [0.004, 0.45],
          [0.01, 0.464],
          [-0.012, 0.472],
          [-0.036, 0.464],
          [-0.044, 0.446],
        ],
        (u, v) => dim(C.steel, 1.2 - 0.5 * v),
        METAL,
        60,
      ),
      RX(PI / 2),
    ),
  );
  hoop(0.4695, 0.0045);
  // 月相：正上方滿月，順著一圈虧到正下方的新月，再盈回來；左右兩格改成枝形徽
  for (let i = 0; i < 16; i++) {
    const q = (i / 16) * PI * 2,
      x = sin(q) * 0.279,
      y = cos(q) * 0.279,
      z = dome(0.279) + 0.004,
      r = 0.031;
    if (i % 8 === 4) {
      for (const [a, L, w] of [
        [0, 0.066, 0.034],
        [PI, 0.066, 0.034],
        [PI / 2, 0.042, 0.028],
        [-PI / 2, 0.042, 0.028],
      ])
        S.add(put(leaf(L, w, { keel: 0.008, nv: 4, rim: 0.003, base: GOLD }), T(x, y, z + 0.002), RZ(a)));
      continue;
    }
    const c = -cos(q * 2) * (cos(q * 2) < 0 ? 0.5 : 1),
      sg = sin(q * 2) > 0 ? -1 : 1;
    S.add(
      put(
        grid(
          16,
          1,
          (u, v) => {
            const a = u * PI * 2;
            return [sin(a) * r * (1 - v), cos(a) * r * (1 - v), 0.001];
          },
          { wrap: true, tint: dim(C.deep, 0.7), out: [0, 0, -3] },
        ),
        T(x, y, z),
      ),
    );
    S.add(put(prim(new THREE.TorusGeometry(r, 0.0022, 4, 18), GOLD), T(x, y, z + 0.001)));
    if (c < 0.98)
      S.add(
        put(
          grid(
            3,
            12,
            (u, v) => {
              const a = (v - 0.5) * PI,
                X = cos(a) * r * 0.96;
              return [sg * mix(X, X * c, u), sin(a) * r * 0.96, 0.003 + 0.0065 * cos(a) * sin(PI * mix(0.15, 0.85, u))];
            },
            { tint: (u, v) => dim(GOLD, 0.8 + 0.42 * abs(sin(u * 7 + v * 11 + i))), out: [0, 0, -3] },
          ),
          T(x, y, z),
        ),
      );
  }
  // 外緣十二根新月彎刺，全往同一個方向彎
  for (let i = 0; i < 12; i++) {
    const q = ((i + 0.5) / 12) * PI * 2;
    S.add(
      put(
        moon(0.056, 0.025, 0.02, { span: 3.9, nu: 18, tint: dim(GOLD, 0.95), fat: 0.6 }),
        T(sin(q) * 0.497, cos(q) * 0.497, -0.012),
        RZ(-q),
        RZ(-1.15),
      ),
    );
  }
  // 背面：木板、皮帶、握把
  S.add(
    grid(
      40,
      2,
      (u, v) => {
        const a = u * PI * 2,
          r = mix(0.455, 0.0005, v);
        return [sin(a) * r, cos(a) * r, -0.012 + dome(r) * 0.6];
      },
      { wrap: true, tint: (u, v) => dim(C.deep, 0.8 + 0.3 * v), out: [0, 0, 3], k: [0.4, 0, 0.002] },
    ),
  );
  for (const x of [-0.14, 0.14])
    S.add(put(prim(new THREE.BoxGeometry(0.034, 0.5, 0.012), dim(C.leather, 1.3), [0, 0, 0.02]), T(x, 0, 0.005)));
  S.add(
    put(
      lathe(
        [
          [-0.15, 0.012],
          [-0.13, 0.02],
          [0, 0.0225],
          [0.13, 0.02],
          [0.15, 0.012],
        ],
        (u, v) => dim(C.leather, 0.8 + 0.5 * abs(sin(v * 40))),
        [0, 0, 0.02],
      ),
      T(0, 0, -0.045),
      RZ(PI / 2),
    ),
  );
};

// 鐮形彎刀：先往上再大弧度往前彎，刀背結霜；圓柄頭刻月
export const weapon = S => {
  const L = 0.96,
    turn = 2.05,
    N = 40,
    path = [[0, 0]];
  for (let i = 1; i <= N; i++) {
    const a = turn * pow((i - 0.5) / N, 1.35) - 0.16,
      [x, y] = path[i - 1];
    path.push([x + (sin(a) * L) / N, y + (cos(a) * L) / N]);
  }
  const at = v => {
      const x = min(N - 1e-6, max(0, v) * N),
        i = Math.floor(x),
        f = x - i;
      return [mix(path[i][0], path[i + 1][0], f), mix(path[i][1], path[i + 1][1], f)];
    },
    dir = v => turn * pow(clamp(v), 1.35) - 0.16,
    wide = v => (v < 0.42 ? mix(0.03, 0.083, smooth(v / 0.42)) : 0.083 * pow(max(0, 1 - (v - 0.42) / 0.58), 0.72)) + 0.0006,
    P = (v, e) => {
      const [x, y] = at(v),
        a = dir(v),
        w = wide(v) * e;
      return [x + cos(a) * w * (e < 0 ? 1.05 : 0.8), 0.1 + y - sin(a) * w * (e < 0 ? 1.05 : 0.8)];
    };
  for (const z of [1, -1]) {
    S.add(
      grid(
        5,
        34,
        (u, v) => {
          const e = u * 2 - 1,
            [x, y] = P(v, e);
          return [x, y, z * 0.0082 * pow(1 - e * e, 0.7) * (1 - 0.4 * v)];
        },
        {
          tint: (u, v) =>
            blend(
              blend(dim(C.steel, 1.15), GOLD, step(0.2, 0, v) * 0.5),
              lin('#C7CDD6'),
              step(0.2, 0.02, u) * 0.9 + step(0.9, 1, u) * 0.35,
            ),
          out: [0.15, 0.5, -3 * z],
        },
      ),
    );
    S.add(
      grid(
        2,
        28,
        (u, v) => {
          const e = mix(-0.52, 0.72, u),
            [x, y] = P(mix(0.03, 0.8, v), e);
          return [x, y, z * (0.0092 - 0.003 * v)];
        },
        {
          tint: dim(C.steel, 0.95),
          art: (u, v) => [mix(1290, 1526, u) / 2048, mix(6, 634, (v * 1.5) % 1) / 1024],
          out: [0.15, 0.5, -3 * z],
        },
      ),
    );
  }
  for (const [e, r] of [
    [-1, 0.0042],
    [1, 0.0048],
  ])
    S.add(
      tube(
        Array.from({ length: 20 }, (_, i) => V(...P(i / 19, e), 0)),
        r,
        0.001,
        { seg: 34, sides: 4, tint: e > 0 ? GOLD : lin('#D5DAE2') },
      ),
    );
  S.add(
    aim(
      leaf(0.13, 0.06, {
        prof: 'thorn', sweep: -0.5, keel: 0.014, cup: 0.2, nv: 7, rim: 0.0045,
        base: blend(C.steel, GOLD, 0.4),
      }),
      [0.02, 0.14, 0],
      [1, -0.42, 0],
      [0, 0, 1],
    ),
  );
  S.add(
    aim(
      leaf(0.09, 0.05, { prof: 'thorn', keel: 0.012, cup: 0.2, nv: 5, rim: 0.004, base: blend(C.steel, GOLD, 0.4) }),
      [-0.012, 0.13, 0],
      [-1, 0.1, 0],
      [0, 0, 1],
    ),
  );
  S.add(
    lathe(
      [
        [-0.115, 0.013],
        [-0.1, 0.0165],
        [0, 0.0185],
        [0.06, 0.016],
        [0.066, 0.022],
      ],
      (u, v) => dim(C.leather, 0.6 + 0.8 * abs(sin(v * 46 + u * 6.28))),
      [0.2, 0, 0],
      10,
    ),
  );
  S.add(
    lathe(
      [
        [0.062, 0.018],
        [0.068, 0.042],
        [0.078, 0.046],
        [0.088, 0.04],
        [0.1, 0.02],
        [0.112, 0.028],
      ],
      (u, v) => blend(C.edge, GOLD, 0.5 + 0.5 * sin(v * 14)),
      METAL,
      14,
    ),
  );
  S.add(put(prim(new THREE.SphereGeometry(0.037, 16, 11), blend(C.steel, GOLD, 0.25)), T(0, -0.15, 0)));
  for (const r of [0, PI / 2]) S.add(put(prim(new THREE.TorusGeometry(0.0375, 0.0042, 5, 22), GOLD), T(0, -0.15, 0), RY(r)));
  S.add(put(moon(0.02, 0.009, 0.006, { span: 4.3, nu: 12, tint: GOLD }), T(0, -0.15, 0.0375)));
};
