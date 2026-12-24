// 第 5 具・極光翼將。設計圖：generated_images/f93-空甲/重繪/5-極光翼將/。
// 小尖盔兩側立著一對大鋼翼，盔裡只有垂下來的根；左肩是一整片翼，右肩疊羽；胸甲從中央放射出溝紋；大披風外面是深藍灰與銀繡，裡面映著極光的綠與紫；翼形大戟。
import * as THREE from 'three';
import {
  C, VOID, SOFT, METAL, SIDES, prim, T, RX, RY, RZ, SC, put, root, shell, grid, tube, plate, lathe, trunkW, neckW, skirtW, frontW,
  tassetW, V, clamp, mix, smooth, step, lin, blend, dim, rr,
} from '../armour-kit.mjs';
import {
  steel, cusp, leaf, rosette, sakura, plant, spray, drape, trim, folds, onShell, lattice, ringPlate, arms, legs, aim, capeW,
} from '../knight-parts.mjs';
const { sin, cos, PI, min, max, abs, pow, atan2, hypot, round } = Math;
const OUT = lin('#2A2A3A'),
  TEAL = lin('#0B3A34'),
  JADE = lin('#27B88A'),
  VIOLET = lin('#23133F'),
  ORCHID = lin('#6D37AE'),
  WINE = lin('#4A1F2C');

export const name = '極光翼將',
  scale = 1.17;
export const tones = {
  steel: '#66606B', deep: '#343139', edge: '#C6B6B8', bark: '#4A4044', bloom: '#F0BCCB', bloomDeep: '#B25F80', leather: '#5B2A34',
};
export const light = () => ({
  uInk: { value: V(1.36, 1.17, 1.18) }, uCool: { value: 0.22 }, uHue: { value: 0.3 }, uFrost: { value: 0.5 },
});
const slabOf =
  (k = 0.78, end = 0.2) =>
  t =>
    t < 1 - end ? k + ((1 - k) * t) / (1 - end) : (1 - t) / end;

export const body = A => {
  /* ---- 軀幹：寬厚；胸前一顆星，溝紋往外放射 ---- */
  const W = shell(
      [
        [0.88, 0.166, 0.142],
        [0.96, 0.15, 0.128],
        [1.04, 0.136, 0.118],
        [1.12, 0.14, 0.122, 0.002],
      ],
      { n: 2.3 },
    ),
    B = shell(
      [
        [1.06, 0.138, 0.12],
        [1.14, 0.154, 0.136, 0.006],
        [1.22, 0.176, 0.158, 0.014],
        [1.29, 0.184, 0.16, 0.014],
        [1.35, 0.174, 0.134, 0.006],
        [1.4, 0.14, 0.1, -0.003],
        [1.46, 0.094, 0.076, -0.006],
      ],
      { n: 2.4, ridge: 0.014, keel: 0.5 },
    ),
    y0 = 1.285;
  lattice(A, W, 0.9, 1.14, 12, trunkW, { r: 0.008, glow: 0.5 });
  onShell(A, B, 'Chest', {
    top: a => 1.43 - 0.03 * pow(max(0, cos(a)), 3) - 0.055 * pow(abs(sin(a)), 8),
    low: a => 1.125 - 0.035 * cusp(a, 0, 0.8) - 0.03 * cusp(a, PI, 0.9),
    nu: 48, nv: 10, cell: 'vine', rep: 4, uv: [0, 0.1, 1, 0.95],
    tint: steel(1.02, 0.8),
  });
  const wrapA = a => atan2(sin(a), cos(a)) * 0.17,
    ray = (a, y) => {
      const x = wrapA(a),
        h = hypot(x, (y - y0) * 1.1);
      return abs(cos(atan2(x, (y - y0) * 1.1) * 8)) * smooth(h / 0.035);
    };
  onShell(A, B, 'Chest', {
    a0: -1.3, a1: 1.3,
    top: a => 1.405 - 0.02 * pow(max(0, cos(a)), 3) - 0.03 * pow(abs(a) / 1.3, 6),
    low: a => 1.12 - 0.055 * cusp(a, 0, 0.9, 1.2) + 0.05 * pow(abs(a) / 1.3, 3),
    off: 0.009, nu: 66, nv: 15,
    tint: (u, v) => blend(dim(C.steel, 0.72), C.edge, 0),
    rim: 0.006,
    bump: (a, y) => 0.0105 * ray(a, y),
  });
  const on = (x, y, o = 0.01) => V(...B(x / 0.17, y, o));
  for (let i = 0; i < 16; i++) {
    const q = (i / 16) * PI * 2,
      L = i % 2 ? 0.13 : 0.2;
    A.add(
      tube(
        [0.05, 0.35, 0.7, 1].map(k => {
          const x = sin(q) * L * k * 1.05,
            y = min(1.392, y0 + cos(q) * L * k * 0.72);
          return on(x, y, 0.0205 - 0.004 * k);
        }),
        i % 2 ? 0.0034 : 0.0052,
        0.0012,
        { seg: 9, sides: 4, tint: v => blend(C.edge, C.steel, v * 0.4) },
      ),
      'Chest',
    );
  }
  for (let i = 0; i < 8; i++)
    A.add(
      put(
        leaf(i % 2 ? 0.042 : 0.074, 0.024, { keel: 0.01, cup: 0.2, nv: 4, rim: 0.002, hi: 1.4, base: C.edge }),
        T(...B(0, y0, 0.024)),
        RZ((i / 8) * PI * 2),
      ),
      'Chest',
    );
  for (const [t, l, o] of [
    [1.13, 1.055, 0.011],
    [1.075, 1.0, 0.006],
  ])
    onShell(A, W, 'Spine', {
      top: t,
      low: a => l - 0.04 * cusp(a, 0, 0.7) - 0.025 * cusp(a, PI, 0.8),
      off: o, nu: 36, nv: 3, on: 'l', cell: 'border', rep: 4, uv: [0, 0, 0.5, 1],
      tint: steel(1.08, 0.7),
    });
  for (const [y, L, w] of [
    [1.4, 0.2, 0.12],
    [1.3, 0.2, 0.1],
    [1.2, 0.17, 0.085],
  ])
    A.add(
      put(
        leaf(L, w, { prof: 'thorn', cup: 0.3, keel: 0.016, nv: 6, cell: 'thorn', uv: [0, 0, 1, 0.4] }),
        T(...B(PI, y, 0.008)),
        RY(PI),
        RX(0.06),
      ),
      'Chest',
    );

  /* ---- 盔：小尖盔，前簷尖，臉是空的，樹根從盔裡垂到領口 ---- */
  lattice(
    A,
    shell(
      [
        [1.36, 0.07, 0.064],
        [1.44, 0.058, 0.054],
        [1.54, 0.064, 0.062],
        [1.6, 0.07, 0.07],
      ],
      {},
    ),
    1.37,
    1.6,
    16,
    neckW,
    { r: 0.0076, glow: 0.9, turn: 0.5, vein: 0.7 },
  );
  A.add(put(prim(new THREE.SphereGeometry(1, 16, 12), VOID, SOFT), T(0, 1.61, -0.006), SC(0.08, 0.11, 0.084)), 'Head');
  for (let i = 0; i < 9; i++) {
    const q = (i - 4) / 4,
      x = q * 0.062;
    A.add(
      root(
        [
          [x, 1.64, 0.066 - 0.03 * q * q],
          [x * 1.05 + 0.006 * sin(i * 3), 1.57, 0.082 - 0.032 * q * q],
          [x * 0.9 + 0.008 * sin(i * 5), 1.5, 0.07 - 0.028 * q * q],
          [x * 1.1, 1.44, 0.062 - 0.02 * q * q],
        ],
        0.0066,
        0.0035,
        { seg: 8, sides: 4, glow: i % 3 === 1 ? 0.35 : 0 },
      ),
      neckW,
    );
  }
  const H = shell(
    [
      [1.5, 0.086, 0.092],
      [1.57, 0.094, 0.104, 0.002],
      [1.63, 0.094, 0.106, 0.003],
      [1.685, 0.08, 0.092, 0.001],
      [1.735, 0.054, 0.064, -0.004],
      [1.78, 0.027, 0.033, -0.008],
      [1.825, 0.01, 0.012, -0.011],
      [1.87, 0.0012, 0.0014, -0.012],
    ],
    { n: 2.1, ridge: 0.026, keel: 0.42 },
  );
  onShell(A, H, 'Head', {
    top: 1.865,
    low: a =>
      1.525 + 0.1 * pow(max(0, cos(a)), 1.4) - 0.035 * cusp(a, 1.15, 0.5) - 0.035 * cusp(a, -1.15, 0.5) - 0.03 * cusp(a, PI, 0.8),
    off: 0, nu: 40, nv: 12, cell: 'vine', rep: 4, uv: [0, 0, 1, 1],
    tint: steel(1.08, 0.85),
    rim: 0.006, on: 'l',
  });
  A.add(
    aim(
      leaf(0.2, 0.075, { prof: 'thorn', keel: 0.024, cup: 0.5, curl: 0.12, nv: 7, cell: 'thorn', uv: [0, 0.1, 1, 0.5] }),
      H(0, 1.79, 0.003),
      [0, -1, 0.42],
      [0, 0.35, 1],
    ),
    'Head',
  );
  for (const s of [-1, 1]) {
    A.add(
      aim(
        leaf(0.15, 0.05, { prof: 'thorn', keel: 0.012, cup: 0.5, nv: 5 }),
        H(s * 0.16, 1.665, 0.008),
        [s * 0.8, -0.32, -0.2],
        [s * 0.3, 0.4, 1],
      ),
      'Head',
    );
    A.add(
      aim(
        leaf(0.13, 0.07, { prof: 'blade', keel: 0.012, cup: 0.5, nv: 5, cell: 'vein' }),
        H(s * 1.2, 1.6, 0.006),
        [s * 0.02, -1, 0.22],
        [s, 0, 0.3],
      ),
      'Head',
    );
    A.add(put(rosette(0.036, 6, { layers: 2 }), T(...H(s * 1.45, 1.64, 0.012)), RY(s * 1.35)), 'Head');
    // 鋼翼：羽從盔側往外長、再彎上去，三層；最裡面那根最長最粗，兩邊合起來像豎琴
    const ya = 0.3,
      P = (x, y, z) => [s * (0.09 + (x - 0.09) * cos(ya) + z * sin(ya)), y, z * cos(ya) - 0.035 - (x - 0.09) * sin(ya)],
      fly = (x, y, z, q, L, w, sweep, o = {}) =>
        A.add(
          aim(
            leaf(L, w, {
              prof: 'quill', sweep: s * sweep, cup: 0.3, keel: 0.009, curl: -0.1, nv: 9, rim: 0.0038, cell: 'plume',
              uv: [0.02, 0.02, 0.98, 0.8], lo: 0.5, hi: 1.2, ...o,
            }),
            P(x, y, z),
            [s * cos(q) * cos(ya), sin(q), -cos(q) * sin(ya)],
            [s * sin(ya), 0, cos(ya)],
          ),
          'Head',
        );
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      fly(
        mix(0.086, 0.125, u),
        mix(1.575, 1.74, u),
        0.001 * i,
        mix(-0.28, 0.6, u),
        mix(0.15, 0.56, pow(u, 1.1)),
        mix(0.052, 0.07, u),
        mix(0.55, 1.22, u),
      );
    }
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      fly(
        mix(0.085, 0.12, u),
        mix(1.59, 1.74, u),
        0.014 + 0.001 * i,
        mix(-0.2, 0.66, u),
        mix(0.11, 0.36, u),
        0.054,
        mix(0.5, 1.05, u),
        { cell: 'thorn', uv: [0, (0.1 * i) % 0.5, 1, ((0.1 * i) % 0.5) + 0.4] },
      );
    }
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      fly(mix(0.084, 0.114, u), mix(1.6, 1.73, u), 0.029, mix(-0.1, 0.72, u), mix(0.08, 0.2, u), 0.046, 0.7, {
        cell: null, nv: 5,
      });
    }
    fly(0.118, 1.745, 0.024, 0.64, 0.6, 0.034, 1.26, {
      prof: 'thorn', keel: 0.02, cup: 0.5, cell: null,
      base: blend(C.steel, C.edge, 0.3),
    });
  }

  /* ---- 領與兩肩 ---- */
  for (const [f, L, w] of [
    [0.5, 0.1, 0.09],
    [1.2, 0.13, 0.1],
    [2.0, 0.13, 0.1],
    [2.8, 0.12, 0.11],
  ])
    for (const s of [-1, 1])
      A.add(
        aim(
          leaf(L, w, { prof: 'scale', cup: 0.5, curl: -0.4, nv: 5, cell: 'vein' }),
          [s * sin(f) * 0.1, 1.395, cos(f) * 0.086],
          [s * sin(f) * 0.5, 1, cos(f) * 0.5],
          [s * sin(f), 0.2, cos(f)],
        ),
        'Chest',
      );
  const shoulder = (s, rows) => {
    const arm = s > 0 ? 'LeftArm' : 'RightArm';
    for (const [row, [n, e, L, w, dy, k, span, back, up]] of rows.entries())
      for (let i = 0; i < n; i++) {
        const q = (n > 1 ? (i / (n - 1) - 0.5) * span : 0) - (s > 0 ? 0.3 : 0.12),
          len = L * (1 - 0.2 * abs(q)) * (1 + back * max(0, -q)) * rr(0.97, 1.03);
        A.add(
          put(
            leaf(len, w, {
              prof: 'blade', sweep: s * (q * 0.3 + back * 0.35), curl: up, cup: 0.4, keel: 0.018, nv: 9, rim: 0.0056,
              cell: 'thorn', uv: [0, (0.11 * (i + row)) % 0.4, 1, ((0.11 * (i + row)) % 0.4) + 0.55], lo: 0.42, hi: 1.2,
            }),
            T(s * 0.115, 1.43 + dy, -0.005),
            RY(s * (PI / 2 - q)),
            T(0, 0, 0.02 + 0.012 * row),
            RX(-PI / 2 - e),
          ),
          () => [
            [arm, k],
            ['Chest', 1 - k],
          ],
        );
      }
  };
  // 右肩：五層疊羽
  shoulder(-1, [
    [4, -1.05, 0.2, 0.14, -0.1, 0.9, 1.7, 0, 0.2],
    [5, -0.74, 0.23, 0.14, -0.07, 0.75, 1.8, 0, 0.25],
    [5, -0.5, 0.26, 0.14, -0.035, 0.55, 1.6, 0, 0.28],
    [5, -0.28, 0.27, 0.135, 0, 0.4, 1.35, 0, 0.3],
    [4, -0.06, 0.25, 0.125, 0.025, 0.25, 1.0, 0, 0.32],
  ]);
  // 左肩：一整片翼，往外伸、翼尖上挑
  shoulder(1, [
    [5, -1.02, 0.25, 0.15, -0.1, 0.85, 1.8, 0.2, 0.2],
    [6, -0.68, 0.46, 0.15, -0.06, 0.6, 1.7, 0.3, 0.42],
    [6, -0.46, 0.58, 0.15, -0.02, 0.45, 1.35, 0.3, 0.42],
    [6, -0.26, 0.58, 0.145, 0.015, 0.3, 1.1, 0.25, 0.42],
    [5, -0.06, 0.46, 0.13, 0.035, 0.2, 0.85, 0.2, 0.4],
  ]);
  for (const s of [-1, 1])
    A.add(
      aim(
        leaf(0.2, 0.16, {
          prof: 'scale', cup: 0.55, curl: 0.55, keel: 0.02, nv: 7, rim: 0.0065, cell: 'thorn', uv: [0, 0.05, 1, 0.45], hi: 1.2,
        }),
        [s * 0.085, 1.475, 0.0],
        [s, 0.12, 0],
        [0, 1, 0.15],
      ),
      'Chest',
    );
  A.add(
    [
      root(
        [
          [0.12, 1.45, 0.05],
          [0.18, 1.53, 0.01],
          [0.25, 1.565, -0.03],
        ],
        0.012,
        0.01,
      ),
      ...spray(V(0.25, 1.565, -0.03), V(1, 0.62, -0.1), 0.34, 0.0105, {
        n: 4, size: 0.03, thick: 3, droop: 0.08,
        tint: v => blend(C.bark, lin('#7A6A66'), 0.5 + 0.5 * sin(v * 30)),
      }),
    ],
    'Chest',
  );

  /* ---- 手腳：厚重，上臂多兩片弧甲，踝上三片 ---- */
  arms(A, { g: 1.1, claw: 1.4, glow: 0.7 });
  legs(A, { g: 1.1, toe: 1.4, star: 1.25, glow: 0.7, knee: () => plant(sakura(0.026), V(0, 0.02, 0.012), V(0, 0, 1)) });
  for (const [n, s] of SIDES) {
    const q = s * 0.09;
    for (const [y, L, t] of [
      [0.2, 0.1, 0.3],
      [0.15, 0.1, 0.4],
      [0.105, 0.095, 0.5],
    ])
      for (const f of [0, s * 1.2, -s * 1.2])
        A.add(
          put(
            leaf(L, 0.1, { prof: 'thorn', cup: 0.6, curl: 0.2, keel: 0.016, nv: 5, rim: 0.005 }),
            T(q + sin(f) * 0.044, y, cos(f) * 0.05),
            RY(f),
            RX(-t),
          ),
          y > 0.12 ? n + 'Leg' : n + 'Foot',
        );
    A.add(
      put(
        leaf(0.2, 0.13, {
          prof: 'thorn', cup: 0.5, curl: 0.1, keel: 0.022, nv: 7, rim: 0.006, cell: 'bough', uv: [0.2, 0.1, 0.8, 0.5],
        }),
        T(q, 0.455, 0.062),
        RX(0.02),
      ),
      n + 'Leg',
    );
    A.add(
      put(
        leaf(0.26, 0.17, {
          prof: 'thorn', cup: 0.5, curl: 0.2, keel: 0.02, nv: 7, rim: 0.006, cell: 'thorn', uv: [0, 0.1, 1, 0.6],
        }),
        T(q, 0.83, 0.078),
        RX(-0.1),
      ),
      n + 'UpLeg',
    );
  }

  /* ---- 腰：盾形大扣、兩層寬腰甲 ---- */
  for (const [t, l, o] of [
    [1.025, 0.96, 0.02],
    [0.985, 0.915, 0.012],
  ])
    onShell(A, W, 'Hips', {
      top: a => t + 0.014 * cusp(a, PI / 2, 0.7) + 0.014 * cusp(a, -PI / 2, 0.7),
      low: a => l - 0.03 * cusp(a, PI / 2, 0.7) - 0.03 * cusp(a, -PI / 2, 0.7) - 0.035 * cusp(a, PI, 0.7),
      off: o, nu: 44, nv: 3, cell: 'border', rep: 4, uv: [0, 0, 0.5, 1],
      tint: steel(1.1, 0.7),
      rim: 0.006,
    });
  A.add(
    put(
      leaf(0.21, 0.17, {
        prof: t => pow(max(0, 1 - pow(t, 2.2)), 0.8) * (0.75 + 0.5 * sin(PI * min(1, t * 1.7))),
        keel: 0.026, cup: 0.25, nv: 9, rim: 0.0075, cell: 'rings', uv: [0.1, 0.1, 0.9, 0.9], hi: 1.25,
      }),
      T(0, 1.055, 0.183),
      RX(0.01),
    ),
    'Hips',
  );
  for (const [r, L, w] of [
    [PI, 0.06, 0.05],
    [1.35, 0.15, 0.07],
    [-1.35, 0.15, 0.07],
    [2.1, 0.1, 0.05],
    [-2.1, 0.1, 0.05],
    [0.75, 0.12, 0.05],
    [-0.75, 0.12, 0.05],
  ])
    A.add(
      put(leaf(L, w, { keel: 0.014, cup: 0.3, curl: -0.35, nv: 5, hi: 1.25 }), T(0, 1.0, 0.18), RZ(r), T(0, -0.03, 0)),
      'Hips',
    );

  /* ---- 裙甲：長條羽，四層往下疊，前面留給刻板 ---- */
  for (const [j, [y, r, L, w, t, list]] of [
    [0.83, 0.212, 0.42, 0.15, 0.3, [0.62, 1.02, 1.44, 1.86, 2.3, 2.76]],
    [0.885, 0.198, 0.36, 0.145, 0.36, [0.44, 0.84, 1.25, 1.66, 2.08, 2.52, 2.96]],
    [0.935, 0.184, 0.3, 0.14, 0.43, [0.58, 1.0, 1.42, 1.84, 2.28, 2.74]],
    [0.975, 0.17, 0.22, 0.135, 0.52, [0.4, 0.8, 1.22, 1.64, 2.06, 2.5, 2.95]],
  ].entries())
    for (const s of [-1, 1])
      for (const f of list)
        A.add(
          put(
            leaf(L * rr(0.96, 1.05), w, {
              prof: slabOf(0.74, 0.24),
              cup: 0.32, curl: 0.22, keel: 0.013, nv: 7, rim: 0.0056,
              cell: j % 2 ? 'thorn' : 'bough',
              uv: j % 2 ? [0, 0.1 * j, 1, 0.1 * j + 0.6] : [0.05, 0.06, 0.95, 0.75],
              lo: 0.38, hi: 1.16,
            }),
            T(sin(s * f) * r, y, cos(f) * r * 0.9),
            RY(s * f),
            RX(-t),
          ),
          j > 1 ? tassetW : skirtW,
        );
  const strip = (x, L, w, z, m) =>
    A.add(
      put(
        leaf(L, w, {
          prof: slabOf(0.84, 0.2),
          cup: 0.12, keel: 0.011, nv: 8, rim: 0.0056, cell: 'thorn', uv: [0.15, 0, 0.85, 1], lo: 0.75, hi: 1.12,
          base: dim(C.steel, m),
        }),
        T(x, 0.96, z),
        RX(-0.05),
      ),
      frontW,
    );
  strip(0, 0.56, 0.085, 0.182, 1.05);
  for (const s of [-1, 1]) {
    strip(s * 0.075, 0.36, 0.062, 0.176, 0.95);
    const f = (u, t) => [
      s * (0.034 + 0.075 * u) + 0.008 * sin(t * 6),
      0.96 - 0.6 * t,
      0.162 + 0.02 * t + 0.008 * sin(u * 9 + t * 5),
    ];
    drape(A, f, frontW, { nu: 6, nv: 10, tone: WINE, fold: (u, t) => 0.5 + 0.5 * sin(u * 9), tear: 0.75, soft: 0.2 });
  }

  /* ---- 披風：左右各一片從肩後垂下，下襬翻起大浪；中間露出背甲與裙甲 ---- */
  for (const s of [-1, 1]) {
    const phase = (u, t) => u * PI * 2 * 2.6 + (s > 0 ? 0.5 : 1.4) + t * 0.9,
      wave = (u, t) => sin(phase(u, t)) * 0.8 + 0.2 * sin(u * 31 + t * 3),
      f = (w, t) => {
        const u = s > 0 ? w : 1 - w,
          g = smooth(t * 1.2),
          k = pow(t, 1.2),
          lip = step(0.8, 1, t),
          a = mix(mix(1.74, 1.16, g), mix(2.82, 2.66, g), u) + 0.17 * k * cos(phase(u, t)),
          R = mix(0.15, 0.62, k) + 0.115 * k * wave(u, t) + 0.1 * lip * (0.6 + 0.4 * wave(u, t));
        return [
          s * sin(a) * R * 1.14,
          max(
            0.025,
            mix(1.44, 0.1, pow(t, 0.97)) +
              0.05 * k * cos(phase(u, t) * 1.0 + 0.6) +
              0.1 * lip * (0.55 + 0.45 * wave(u, t)) * (1.5 - lip),
          ),
          cos(a) * R * 0.95 - 0.045 - 0.06 * t,
        ];
      };
    const streak = (u, t) => pow(0.5 + 0.5 * sin(u * 58 + 4 * sin(t * 3.4 + u * 9)), 3) * (0.55 + 0.45 * sin(u * 17 + t * 5 + s)),
      hue = (w, t) => {
        const u = s > 0 ? w : 1 - w,
          q = clamp(streak(u, t)),
          k = step(0.46, 0.72, t + 0.1 * sin(u * 21 + s));
        return blend(blend(TEAL, JADE, q), blend(VIOLET, ORCHID, 0.25 + 0.75 * q), k);
      };
    drape(A, f, capeW, {
      nu: 56, nv: 16, tone: OUT, lining: hue,
      fold: (u, t) => 0.55 + 0.42 * wave(u, t) * smooth(t * 2),
      deep: 0.45,
      inGlow: (u, t) => (0.12 + 1.0 * clamp(streak(s > 0 ? u : 1 - u, t))) * step(0.02, 0.25, t) * step(1.02, 0.8, t),
      soft: 0.14,
    });
    trim(A, f, capeW, {
      from: 0.88, to: 0.985, nu: 60, cell: 'border', rep: 4, uv: [0, 0.02, 0.6, 0.98],
      tone: dim(C.steel, 1.0),
      metal: 0.7, soft: 0.14, both: true,
    });
    for (const u of [
      [0, 0.08],
      [1, 0.92],
    ])
      trim(A, f, capeW, {
        side: u, from: 0.03, to: 0.89, nu: 28, cell: 'border', rep: 4, uv: [0, 0.02, 0.5, 0.98],
        tone: dim(C.steel, 1.0),
        metal: 0.7, soft: 0.14, both: true,
      });
    const line = (g, n, seg) =>
      A.add(
        tube(
          Array.from({ length: n }, (_, i) => V(...g(i / (n - 1)))),
          0.0062,
          0.0062,
          { seg, sides: 4, tint: C.edge, k: () => [1, 0, 0.14] },
        ),
        capeW,
      );
    line(u => f(u, 1), 44, 60);
    line(t => f(0, t), 18, 22);
    line(t => f(1, t), 18, 22);
    // 肩後的披風扣
    A.add(
      aim(
        leaf(0.2, 0.15, {
          prof: 'thorn', cup: 0.5, curl: 0.2, keel: 0.02, nv: 7, rim: 0.006, cell: 'thorn', uv: [0, 0.1, 1, 0.5],
        }),
        [s * 0.1, 1.47, -0.085],
        [s * 0.35, -1, -0.35],
        [s * 0.2, 0.3, -1],
      ),
      'Chest',
    );
  }
};
void round;
void clamp;
void folds;
void ringPlate;
void plate;
void METAL;
void PI;

// 翼形大戟：中央長刃，兩側各五片羽組成月牙；桿上纏暗紅皮
export const weapon = S => {
  S.add(
    lathe(
      [
        [-0.94, 0.001],
        [-0.86, 0.02],
        [-0.83, 0.0135],
        [-0.8, 0.026],
        [-0.76, 0.026],
        [-0.74, 0.0155],
        [-0.4, 0.0155],
        [0, 0.0165],
        [0.5, 0.0165],
        [0.93, 0.018],
      ],
      (u, v) => (v > 0.56 && v < 0.97 ? dim(C.leather, 0.55 + 0.6 * abs(sin(v * 66 + u * 6.28))) : dim(C.steel, 1)),
      [0.6, 0, 0],
      10,
    ),
  );
  for (const y of [-0.7, -0.28, 0.26, 0.62, 0.93])
    S.add(
      lathe(
        [
          [y - 0.034, 0.017],
          [y - 0.026, 0.025],
          [y - 0.008, 0.021],
          [y, 0.0285],
          [y + 0.008, 0.021],
          [y + 0.026, 0.025],
          [y + 0.034, 0.017],
        ],
        (u, v) => blend(dim(C.steel, 1.2), C.edge, 0.5 + 0.5 * sin(v * 22)),
        METAL,
        10,
      ),
    );
  const L = 0.74,
    w = v =>
      (v < 0.12
        ? mix(0.034, 0.056, v / 0.12)
        : v < 0.3
          ? mix(0.056, 0.074, smooth((v - 0.12) / 0.18))
          : 0.074 * pow(1 - (v - 0.3) / 0.7, 0.78)) + 0.0006;
  for (const z of [1, -1]) {
    S.add(
      grid(
        4,
        20,
        (u, v) => {
          const e = u * 2 - 1;
          return [e * w(v), 0.97 + v * L, z * (0.011 * (1 - abs(e)) * (1 - 0.55 * v) + 0.0006)];
        },
        {
          tint: (u, v) => blend(dim(C.steel, 1.2), C.edge, step(0.55, 1, abs(u * 2 - 1)) * 0.9 + 0.25 * v),
          out: [0, 1.2, -3 * z],
        },
      ),
    );
    S.add(
      grid(
        2,
        12,
        (u, v) => {
          const e = u * 2 - 1;
          return [e * w(v * 0.8) * 0.62, 1.0 + v * L * 0.74, z * (0.0125 * (1 - abs(e) * 0.55) * (1 - 0.45 * v))];
        },
        { tint: dim(C.steel, 0.95), art: (u, v) => [mix(1290, 1526, u) / 2048, mix(10, 630, v) / 1024], out: [0, 1.2, -3 * z] },
      ),
    );
  }
  for (const s of [-1, 1]) {
    // 一整片翼形斧刃：外緣上端長長挑起、下端彎成鉤，內緣留出缺口
    const outer = [
        [0.055, 0.985],
        [0.12, 0.955],
        [0.185, 0.985],
        [0.235, 1.07],
        [0.25, 1.18],
        [0.235, 1.3],
        [0.255, 1.42],
        [0.3, 1.52],
      ],
      inner = [
        [0.052, 1.02],
        [0.085, 1.03],
        [0.105, 1.06],
        [0.11, 1.12],
        [0.1, 1.18],
        [0.115, 1.26],
        [0.18, 1.38],
        [0.3, 1.52],
      ],
      C1 = new THREE.CatmullRomCurve3(
        outer.map(p => V(...p)),
        false,
        'centripetal',
      ),
      C2 = new THREE.CatmullRomCurve3(
        inner.map(p => V(...p)),
        false,
        'centripetal',
      );
    for (const z of [1, -1])
      S.add(
        grid(
          4,
          24,
          (u, v) => {
            const a = C1.getPoint(v),
              b = C2.getPoint(v);
            return [s * mix(a.x, b.x, u), mix(a.y, b.y, u), z * 0.012 * sin(PI * u) * (1 - v * 0.7) + z * 0.0006];
          },
          {
            tint: (u, v) => blend(dim(C.steel, 1.1), C.edge, step(0.3, 0, u) * 0.85 + 0.15 * v),
            out: [s * 0.16, 1.2, -3 * z],
            art: z > 0 ? (u, v) => [mix(1290, 1526, u) / 2048, mix(10, 630, v) / 1024] : null,
          },
        ),
      );
    S.add(
      tube(
        outer.map(([x, y]) => V(s * x, y, 0)),
        0.0055,
        0.0012,
        { seg: 24, sides: 4, tint: C.edge },
      ),
    );
    S.add(
      tube(
        inner.slice(3).map(([x, y]) => V(s * x, y, 0)),
        0.004,
        0.001,
        { seg: 14, sides: 4, tint: C.edge },
      ),
    );
    S.add(
      aim(
        leaf(0.24, 0.062, { prof: 'blade', sweep: s * 0.85, cup: 0.2, keel: 0.013, nv: 9, rim: 0.005, lo: 0.8, hi: 1.25 }),
        [s * 0.1, 0.985, 0],
        [s, -0.12, 0],
        [0, 0, 1],
      ),
    );
    for (const [q, l, W, sw, y] of [
      [1.0, 0.27, 0.05, -0.3, 1.1],
      [0.66, 0.22, 0.052, -0.4, 1.08],
      [0.3, 0.19, 0.054, -0.35, 1.06],
      [-0.06, 0.17, 0.054, -0.1, 1.035],
    ])
      for (const z of [1, -1])
        S.add(
          aim(
            leaf(l, W, {
              prof: 'quill', sweep: -s * sw * z * -1, cup: 0.3, keel: 0.01, nv: 7, rim: 0.0036, cell: 'plume',
              uv: [0.02, 0.02, 0.98, 0.8], lo: 0.62, hi: 1.22,
            }),
            [s * 0.035, y, z * 0.012],
            [s * cos(q), sin(q), z * 0.05],
            [0, 0, z],
          ),
        );
  }
  for (const z of [1, -1]) S.add(put(rosette(0.034, 6, { layers: 2 }), T(0, 1.08, z * 0.016), RY(z > 0 ? 0 : PI)));
};
