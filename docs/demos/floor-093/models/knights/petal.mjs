// 第 2 具・凋華刑姬。設計圖：generated_images/f93-空甲/重繪/2-凋華刑姬/。
// 頭盔是一朵垂下來的花苞，花瓣蓋住臉，花蕊像冠一樣往上散開；六層刃狀的鋼花瓣疊成及地的鐘形裙甲，瓣尖與裡布是深梅紫；五瓣護手的超長彎刀。
import * as THREE from 'three';
import {
  C, VOID, SOFT, METAL, SIDES, prim, T, RX, RY, RZ, SC, put, root, shell, grid, tube, plate, lathe, trunkW, neckW, skirtW, frontW,
  V, clamp, mix, smooth, step, lin, blend, dim, rr,
} from '../armour-kit.mjs';
import { art } from '../art-atlas.mjs';
import { steel, cusp, leaf, rosette, spray, drape, folds, onShell, lattice, arms, legs } from '../knight-parts.mjs';
const { sin, cos, PI, min, max, abs, pow } = Math;
const PLUM = lin('#54233A'),
  DEEP = lin('#21101B'),
  TIP = lin('#7A2E50'),
  BUD = lin('#D9A3B2');

export const name = '凋華刑姬',
  scale = 1.08;
export const tones = {
  steel: '#5E535C', deep: '#332C34', edge: '#BFAEB1', bark: '#5C4843', bloom: '#F0B9C9', bloomDeep: '#B55F80', leather: '#4A2B3A',
};
export const light = () => ({
  uInk: { value: V(1.22, 0.98, 1.02) }, uCool: { value: 0.1 }, uHue: { value: 0.1 }, uFrost: { value: 0.2 },
});

// 鐘形裙的輪廓：每一層花瓣根部的 [高, 半徑]，越往下越張開
const BELL = t => [mix(1.0, 0.26, t), 0.13 + 0.3 * pow(t, 0.9)];

export const body = A => {
  /* ---- 軀幹：窄腰，腰間露出樹根 ---- */
  const W = shell(
      [
        [0.9, 0.148, 0.128],
        [0.97, 0.13, 0.112],
        [1.05, 0.1, 0.086],
        [1.12, 0.102, 0.088, 0.002],
        [1.2, 0.124, 0.108, 0.008],
      ],
      { n: 2.2 },
    ),
    B = shell(
      [
        [1.1, 0.102, 0.09, 0.002],
        [1.17, 0.122, 0.112, 0.012],
        [1.24, 0.146, 0.134, 0.018],
        [1.3, 0.151, 0.126, 0.012],
        [1.35, 0.14, 0.102, 0.003],
        [1.4, 0.114, 0.08, -0.004],
        [1.45, 0.082, 0.066, -0.006],
      ],
      { n: 2.2, ridge: 0.012, keel: 0.5 },
    );
  lattice(A, W, 0.92, 1.22, 26, trunkW, { r: 0.0072, glow: 0.4, turn: 1.2, every: 4 });
  lattice(A, B, 1.16, 1.42, 16, 'Chest', {
    r: 0.0075, glow: 0.35, turn: 0.8, off: 0.006, dark: false, from: PI * 0.62, to: PI * 1.38,
  });
  onShell(A, B, 'Chest', {
    top: a => 1.415 - 0.03 * pow(max(0, cos(a)), 3) - 0.055 * pow(abs(sin(a)), 8),
    low: a => 1.185 - 0.09 * cusp(a, 0, 0.8, 1.7) + 0.05 * cusp(a, 1.1, 0.7) + 0.05 * cusp(a, -1.1, 0.7),
    a0: -2.05, a1: 2.05, nu: 36, nv: 12, cell: 'vine', rep: 3, uv: [0, 0.1, 1, 0.9],
    tint: steel(1.05, 0.8),
  });
  onShell(A, W, 'Spine', {
    a0: -0.95, a1: 0.95,
    top: a => 1.17 - 0.03 * abs(a),
    low: a => 1.04 + 0.07 * pow(abs(a), 1.2),
    off: 0.008, nu: 16, nv: 8, cell: 'bough', uv: [0.1, 0.05, 0.9, 0.4],
    tint: steel(1.1, 0.7),
  });
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) {
      const a = s * (0.62 + i * 0.5);
      A.add(
        put(
          leaf(0.2 - i * 0.03, 0.1, { prof: 'flame', cup: 0.4, curl: 0.25, nv: 7, cell: 'plume', tip: TIP, tipAt: 0.7 }),
          T(...B(a, 1.275, 0.008)),
          RY(a),
          RZ(s * 0.34),
          RX(0.1),
        ),
        'Chest',
      );
    }
  A.add(put(rosette(0.075, 6, { layers: 2, open: 0.22, cell: 'vein' }), T(...B(0, 1.3, 0.014)), RX(-0.1)), 'Chest');
  // 花瓣高領：前低後高，兩側各一片往外翻的大角
  for (let i = 0; i < 9; i++) {
    const a = PI + (i - 4) * 0.5,
      h = 0.13 - 0.05 * pow(abs(i - 4) / 4, 1.4);
    A.add(
      put(
        leaf(h, 0.085, { prof: 'petal', cup: 0.4, curl: -0.7, nv: 5, tip: TIP, tipAt: 0.65 }),
        T(sin(a) * 0.088, 1.4, -0.005 + cos(a) * 0.076),
        RY(a),
        RX(-PI + 0.42),
      ),
      'Chest',
    );
  }

  /* ---- 頭盔：倒垂的花苞。外層八片鋼瓣、裡層八片梅紫瓣，臉的位置只有樹根 ---- */
  lattice(
    A,
    shell(
      [
        [1.36, 0.058, 0.054],
        [1.44, 0.046, 0.046],
        [1.56, 0.05, 0.05],
        [1.66, 0.062, 0.06],
      ],
      {},
    ),
    1.37,
    1.65,
    16,
    neckW,
    { r: 0.0068, glow: 0.7 },
  );
  A.add(put(prim(new THREE.SphereGeometry(1, 16, 12), VOID, SOFT), T(0, 1.655, -0.004), SC(0.088, 0.125, 0.092)), 'Head');
  const hood = (o, y0, y1, w, f0, lift) => (u, v) => {
    const s = u * 2 - 1,
      t = v,
      r = 0.006 + 0.128 * pow(sin((min(1, t * 1.08) * PI) / 2), 0.85) + 0.05 * pow(t, 3.2) + o,
      wide = w * pow(max(0, sin(PI * pow(t * 0.965 + 0.035, 0.8))), 0.7),
      a = f0 + (s * wide) / max(0.02, r),
      k = 1 - 0.1 * s * s;
    return [
      sin(a) * r * k,
      mix(y0, y1, t) - 0.02 * s * s * t + lift * pow(1 - t, 3),
      -0.01 + cos(a) * r * k * 1.04 + 0.012 * (1 - abs(s)) * sin(PI * t),
    ];
  };
  const bud = (list, o, y0, w, tone, tip, m) => {
    for (const [f, y1] of list)
      A.add(
        plate(6, 12, hood(o, y0, y1, w, f, 0), {
          on: 'ab', rim: 0.0036,
          edge: tone === PLUM ? dim(PLUM, 1.5) : C.edge,
          k: [m, 0, 0.002],
          tint: (u, v) => blend(dim(tone, mix(0.55, 1.15, v)), tip, step(0.6, 1, v) * 0.8),
          out: [0, 1.62, 0],
          art: m > 0.5 ? art('thorn', 0.5, 0.05, 1, 0.6) : null,
        }),
        'Head',
      );
  };
  bud(
    Array.from({ length: 9 }, (_, i) => {
      const f = (i / 9) * PI * 2 + PI / 9;
      return [f, 1.5 - 0.035 * pow(max(0, -cos(f)), 0.6) - 0.03 * abs(sin(f))];
    }),
    -0.012,
    1.83,
    0.062,
    PLUM,
    dim(PLUM, 1.35),
    0.15,
  );
  bud(
    Array.from({ length: 9 }, (_, i) => {
      const f = (i / 9) * PI * 2;
      return [f, 1.575 - 0.055 * pow(max(0, -cos(f)), 0.7) - 0.02 * abs(sin(f))];
    }),
    0,
    1.845,
    0.056,
    dim(C.steel, 1.05),
    TIP,
    1,
  );
  A.add(
    put(leaf(0.12, 0.034, { prof: 'blade', curl: -0.5, cup: 0.6, keel: 0.01, nv: 6 }), T(0, 1.83, 0.004), RX(PI - 0.12)),
    'Head',
  );
  A.add(put(leaf(0.09, 0.03, { prof: 'blade', curl: 0.5, cup: 0.6, nv: 5 }), T(0, 1.83, -0.012), RY(PI), RX(PI - 0.25)), 'Head');
  // 花蕊冠
  for (let i = 0; i < 15; i++) {
    const q = (i / 14 - 0.5) * 2,
      f = q * 2.35,
      L = rr(0.2, 0.27) * (1 - 0.22 * abs(q)),
      out = 0.5 + 0.9 * abs(q),
      x0 = sin(q * 1.4) * 0.062,
      z0 = -0.05 + 0.03 * cos(q * 2),
      p = [
        V(x0, 1.775 - 0.035 * abs(q), z0),
        V(x0 + sin(f * 0.5) * L * 0.42 * out, 1.775 + L * 0.55, z0 - 0.035),
        V(x0 + sin(f * 0.5) * L * 0.95 * out, 1.775 + L * (1.12 - 0.35 * abs(q)), z0 - 0.02 + rr(-0.03, 0.03)),
      ];
    A.add(
      tube(p, 0.0036, 0.0022, { seg: 9, sides: 4, tint: v => blend(C.edge, BUD, v), k: v => [0.6 - 0.5 * v, 0, 0.02 + 0.1 * v] }),
      'Head',
    );
    A.add(
      put(
        prim(new THREE.SphereGeometry(0.0095, 7, 5), BUD, [0.1, 0.02, 0.12]),
        T(p[2].x, p[2].y + 0.006, p[2].z),
        SC(0.85, 1.6, 0.85),
      ),
      'Head',
    );
  }

  /* ---- 肩與袖：一層層往下疊的花瓣，底下垂著撕破的梅紫布 ---- */
  for (const [n, s] of SIDES) {
    const arm = n + 'Arm',
      fore = n + 'ForeArm',
      x = s * 0.178,
      o = (s * PI) / 2;
    for (const [i, [L, w, e, dy]] of [
      [0.3, 0.115, 0.62, 0.02],
      [0.24, 0.1, 0.12, 0.0],
    ].entries())
      A.add(
        put(
          leaf(L, w, {
            prof: 'blade',
            curl: i ? 0.5 : 1.05,
            cup: 0.5, nv: 8, tip: TIP, tipAt: 0.6, cell: 'thorn', uv: [0.5, 0, 1, 0.5],
          }),
          T(s * 0.1, 1.42 + dy, -0.03 + i * 0.05),
          RY(o + s * (0.35 - i * 0.7)),
          RX(-PI / 2 - e),
        ),
        'Chest',
      );
    for (const [row, [y, R, cnt, L, w, tilt, k]] of [
      [1.44, 0.022, 6, 0.2, 0.13, 0.82, 0.45],
      [1.375, 0.05, 6, 0.18, 0.125, 0.6, 0.75],
      [1.305, 0.056, 6, 0.165, 0.115, 0.42, 1],
      [1.235, 0.053, 6, 0.14, 0.1, 0.32, 1],
    ].entries()) {
      for (let i = 0; i < cnt; i++) {
        const f = o + (i / (cnt - 1) - 0.5) * 3.5 + (row % 2) * 0.18;
        A.add(
          put(
            leaf(L * rr(0.94, 1.1), w, {
              prof: 'flame', cup: 0.45, curl: 0.55, nv: 6, rim: 0.004, cell: 'thorn', uv: [0, 0.15 * row, 1, 0.15 * row + 0.4],
              tip: TIP, tipAt: 0.72, lo: 0.42, hi: 1.15,
            }),
            T(x + sin(f) * R, y, -0.005 + cos(f) * R),
            RY(f),
            RX(-tilt),
          ),
          () => [
            [arm, k],
            ['Chest', 1 - k],
          ],
        );
      }
      if (row > 0)
        for (let i = 0; i < 4; i++) {
          const f = o + (i / 3 - 0.5) * 2.6 + 0.1;
          A.add(
            put(
              leaf(L * 1.18, w * 0.8, {
                prof: 'petal', cup: 0.3, curl: 0.25, keel: 0, rim: 0, nv: 5, base: PLUM, lo: 0.5, hi: 1.15,
                k: t => [-(0.001 + 0.8 * step(0.45, 1, t)), 0, 0.02 + 0.1 * t],
              }),
              T(x + sin(f) * (R - 0.008), y - 0.012, -0.005 + cos(f) * (R - 0.008)),
              RY(f),
              RX(-tilt * 0.8),
            ),
            () => [
              [arm, k],
              ['Chest', 1 - k],
            ],
          );
        }
    }
    for (const [y, R, L, w, tilt] of [
      [1.095, 0.05, 0.12, 0.085, 0.36],
      [1.04, 0.046, 0.11, 0.078, 0.32],
      [0.985, 0.042, 0.1, 0.07, 0.3],
    ])
      for (let i = 0; i < 4; i++) {
        const f = o + (i / 3 - 0.5) * 2.7;
        A.add(
          put(
            leaf(L, w, { prof: 'petal', cup: 0.45, curl: 0.3, nv: 5, cell: 'vein', tip: TIP, tipAt: 0.7, lo: 0.45, hi: 1.15 }),
            T(x + sin(f) * R, y, -0.005 + cos(f) * R),
            RY(f),
            RX(-tilt),
          ),
          fore,
        );
      }
    // 前臂下方垂著的破袖
    const f = (u, t) => {
      const a = o + s * 0.5 + (u - 0.5) * 2.2,
        R = 0.036 + 0.055 * t + 0.012 * sin(u * 14) * t;
      return [x + sin(a) * R, 1.09 - t * (0.3 - 0.06 * abs(u - 0.5)), -0.012 + cos(a) * R - 0.05 * t * t];
    };
    drape(A, f, (X, y) => [[fore, 1]], {
      nu: 12, nv: 8, tone: PLUM, lining: DEEP,
      fold: (u, t) => 0.5 + 0.5 * sin(u * 14),
      tear: 0.35, rag: 0.95, soft: 0.3,
    });
  }
  arms(A, { g: 0.9 });
  legs(A, { g: 0.9, toe: 1.6, star: 1, knee: () => rosette(0.052, 6, { layers: 2, open: 0.3 }) });
  // 左肩的櫻枝
  A.add(
    [
      root(
        [
          [0.1, 1.3, 0.1],
          [0.13, 1.38, 0.08],
          [0.17, 1.44, 0.02],
          [0.24, 1.48, 0],
        ],
        0.009,
        0.008,
      ),
      ...spray(V(0.24, 1.48, 0), V(1, 0.5, 0.15), 0.27, 0.0085, { n: 2, size: 0.027, thick: 2, droop: 0.1 }),
    ],
    'Chest',
  );

  /* ---- 腰：大朵鋼蓮扣，前面三條窄長的刻板 ---- */
  onShell(A, W, 'Hips', {
    top: 1.03,
    low: a => 0.965 - 0.05 * cusp(a, 0, 0.7) - 0.03 * cusp(a, PI, 0.8),
    off: 0.014, nu: 40, nv: 3, cell: 'border', rep: 4, uv: [0, 0, 0.5, 1],
    tint: steel(1.15, 0.7),
    rim: 0.0055,
  });
  A.add(put(rosette(0.088, 8, { layers: 2, open: 0.26 }), T(0, 0.985, 0.148)), 'Hips');
  A.add(put(rosette(0.06, 6, { layers: 2, open: 0.26 }), T(0, 0.99, -0.148), RY(PI)), 'Hips');
  const strap = (x, L, w, z) =>
    A.add(
      put(
        leaf(L, w, {
          prof: t => (t < 0.86 ? 1 - 0.1 * sin(t * PI) : 1 - (t - 0.86) / 0.14),
          cup: 0.1, keel: 0.009, nv: 8, rim: 0.0048, cell: 'thorn', uv: [0.2, 0, 0.8, 1], lo: 0.8, hi: 1.12,
        }),
        T(x, 0.955, z),
        RX(-0.05),
      ),
      frontW,
    );
  strap(0, 0.5, 0.062, 0.165);
  for (const s of [-1, 1]) strap(s * 0.055, 0.3, 0.034, 0.158);

  /* ---- 鐘形裙甲：六層，每片寬瓣往下疊、瓣尖外翻；前面留一道開口 ---- */
  for (let j = 5; j >= 0; j--) {
    const [y, r] = BELL(j / 5.6),
      cnt = [6, 7, 8, 9, 9, 10][j],
      open = 0.3 + 0.05 * j,
      L = [0.34, 0.38, 0.41, 0.42, 0.4, 0.33][j],
      arc = PI * 2 - open * 2,
      w = ((arc * (r + L * 0.42)) / cnt) * 1.5;
    for (let i = 0; i < cnt; i++) {
      const f = open + ((i + 0.5) / cnt) * arc + rr(-0.06, 0.06);
      A.add(
        put(
          leaf(L * rr(0.86, 1.1), w * rr(0.92, 1.1), {
            prof: 'flame', cup: 0.26, curl: 0.8,
            sweep: 0.34 * sin(f) * (cos(f) > -0.8 ? 1 : 0.3),
            keel: 0.014, nu: 3, nv: 9, rim: 0.005,
            edge: blend(C.edge, TIP, 0.28),
            cell: 'thorn', uv: [0, 0.08 * j, 1, 0.08 * j + 0.6], tip: TIP, tipAt: 0.52, lo: 0.3, hi: 1.05,
            base: dim(C.steel, 0.92 - 0.03 * j),
          }),
          T(sin(f) * r, y, cos(f) * r * 0.95),
          RY(f),
          RX(-0.36 + 0.01 * j),
        ),
        skirtW,
      );
    }
    // 每層之間露出的梅紫破布
    if (j > 0)
      for (let i = 0; i < cnt; i++) {
        const f = open + (i / cnt) * arc + 0.1;
        A.add(
          put(
            leaf(L * rr(1.0, 1.35), w * 0.55, {
              prof: 'petal', cup: 0.15, curl: 0.55, keel: 0, rim: 0, nv: 6, base: PLUM, lo: 0.4, hi: 1.1,
              k: t => [-(0.001 + 0.85 * step(0.4, 1, t)), 0, 0.02 + 0.12 * t],
            }),
            T(sin(f) * (r - 0.016), y + 0.01, cos(f) * (r - 0.016) * 0.95),
            RY(f),
            RX(-0.38 + 0.02 * j),
          ),
          skirtW,
        );
      }
  }
  // 裡裙：深梅紫，及地，正面開衩處垂兩條長破布
  const under = (u, t) => {
    const a = mix(0.34, PI * 2 - 0.34, u),
      R = mix(0.12, 0.5, pow(t, 1.05)) + (folds(u, 13, 0.7) - 0.5) * 0.07 * t;
    return [sin(a) * R, mix(0.98, 0.02, t), cos(a) * R * 0.94];
  };
  drape(A, under, skirtW, {
    nu: 72, nv: 12,
    tone: dim(PLUM, 0.7),
    lining: DEEP,
    fold: (u, t) => folds(u, 13, 0.7),
    tear: 0.8, soft: 0.2,
  });
  for (const [x, L, w, ph] of [
    [-0.05, 0.62, 0.09, 0],
    [0.045, 0.74, 0.08, 2],
    [0.0, 0.5, 0.07, 4],
  ]) {
    const f = (u, t) => [
      x + (u - 0.5) * w * (1 + 0.3 * t) + 0.02 * sin(t * 5 + ph),
      0.965 - L * t,
      0.135 + 0.04 * t + 0.012 * sin(u * 7 + t * 6 + ph),
    ];
    drape(A, f, skirtW, {
      nu: 6, nv: 12, tone: PLUM,
      fold: (u, t) => 0.5 + 0.5 * sin(u * 7 + ph),
      tear: 0.5, rag: 0.95, soft: 0.3,
    });
  }
};

// 超長彎刀：五瓣護手，刀面整條刻著花枝，刀身往後彎
export const weapon = S => {
  const L = 1.24,
    bow = v => 0.4 * v * v - 0.06 * v,
    wide = v => 0.036 * (1 + 0.35 * sin(PI * clamp(v * 0.92))) * (v > 0.8 ? pow(max(0, 1 - (v - 0.8) / 0.2), 0.72) : 1);
  for (const z of [1, -1]) {
    S.add(
      grid(
        5,
        30,
        (u, v) => {
          const w = wide(v),
            e = abs(u * 2 - 1);
          return [bow(v) + mix(-w, w, u), 0.11 + v * L, z * 0.0068 * (1 - e * e)];
        },
        {
          tint: (u, v) => blend(dim(C.steel, 1.35), C.edge, step(0.32, 0.02, u) * 0.9 + step(0.86, 1, u) * 0.5),
          out: [0.12, 0.7, -3 * z],
        },
      ),
    );
    S.add(
      grid(
        2,
        26,
        (u, v) => {
          const w = wide(v);
          return [bow(v) + mix(-w * 0.5, w * 0.72, u), 0.13 + v * L * 0.93, z * 0.0078 * (1 - 0.4 * v)];
        },
        {
          tint: dim(C.steel, 1.1),
          art: (u, v) => [mix(1280 + 20, 1280 + 236, u) / 2048, mix(6, 634, (v * 2) % 1) / 1024],
          out: [0.12, 0.7, -3 * z],
        },
      ),
    );
  }
  S.add(
    tube(
      Array.from({ length: 16 }, (_, i) => {
        const v = i / 15;
        return V(bow(v) + wide(v), 0.11 + v * L, 0);
      }),
      0.0046,
      0.001,
      { seg: 30, sides: 4, tint: C.edge },
    ),
  );
  S.add(
    lathe(
      [
        [-0.2, 0.003],
        [-0.19, 0.02],
        [-0.17, 0.024],
        [-0.15, 0.013],
        [-0.13, 0.0145],
        [-0.04, 0.0165],
        [0.05, 0.0145],
        [0.07, 0.02],
        [0.09, 0.016],
      ],
      (u, v) => (v > 0.4 && v < 0.8 ? dim(C.leather, 0.55 + 0.75 * abs(sin(v * 52 + u * 6))) : C.edge),
      [0.6, 0, 0],
    ),
  );
  S.add(put(rosette(0.03, 6, { open: 0.5 }), T(0, -0.19, 0), RX(PI / 2)));
  for (let i = 0; i < 5; i++)
    S.add(
      put(
        leaf(0.13, 0.078, {
          prof: 'petal', cup: 0.3, curl: 0.35, keel: 0.012, nv: 7, cell: 'vein', tip: TIP, tipAt: 0.75, hi: 1.25,
        }),
        T(0, 0.092, 0),
        RY((i / 5) * PI * 2 + 0.3),
        RX(-1.42),
      ),
    );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2;
    S.add(
      tube([V(0, 0.1, 0), V(cos(a) * 0.026, 0.125, sin(a) * 0.026), V(cos(a) * 0.046, 0.14, sin(a) * 0.046)], 0.0022, 0.0014, {
        seg: 4, sides: 3, tint: BUD,
      }),
    );
    S.add(put(prim(new THREE.SphereGeometry(0.0048, 5, 4), BUD), T(cos(a) * 0.046, 0.141, sin(a) * 0.046)));
  }
};
void smooth;
void tube;
void METAL;
