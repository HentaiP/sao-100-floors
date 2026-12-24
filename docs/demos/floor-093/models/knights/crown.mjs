// 第 4 具・根冠霸主（層主 2026-12-23 指定，其他五具以它為標準）：樹根長成的大角、刀片般的肩甲、霜毛領、暗櫻紅的破披風、裂開的巨盾。
import * as THREE from 'three';
import {
  C, geo, rnd, rr, grid, tube, plate, prim, T, RX, RY, RZ, SC, put, rivet, petal, root, bundle, twig, blade, waist, limbs,
  tassetW, SIDES, V, clamp, mix, step, lin, blend, dim,
} from '../armour-kit.mjs';
import { art } from '../art-atlas.mjs';
import {
  SILVER, PALE, CHERRY, EDGE, DECO, dark, cuirass, gorget, nape, lames, faulds, cape, capeW, ball, strap, kneeStar, gap, hilt,
  engrave,
} from '../knight-parts.mjs';
const { sin, cos, PI, min, max, abs, pow, floor } = Math;

export const name = '根冠霸主',
  scale = 1.22;
export const body = A => {
  const at = cuirass(
    A,
    [
      [1.04, 0.13, 0.11],
      [1.1, 0.142, 0.126, 0.004],
      [1.17, 0.178, 0.156, 0.014],
      [1.25, 0.206, 0.174, 0.02],
      [1.32, 0.208, 0.158, 0.01],
      [1.38, 0.178, 0.126, 0],
      [1.43, 0.12, 0.096, -0.004],
    ],
    { n: 2.3, ridge: 0.02, low: a => 1.1 - 0.1 * pow(max(0, cos(a)), 5), front: 'sakura', span: 0.92 },
  );
  A.add(
    tube(
      Array.from({ length: 13 }, (_, i) => V(...at((i / 12 - 0.5) * 2, 0.06 + 0.3 * pow(abs(i / 6 - 1), 1.4), 0.012))),
      0.011,
      0.011,
      { seg: 22, tint: SILVER },
    ),
    'Chest',
  );
  gorget(A, 0.124, 0.138, 0.07, 0.95);
  nape(A, 0.05);
  waist(
    A,
    [
      [0.88, 0.182, 0.158],
      [0.98, 0.158, 0.136],
      [1.05, 0.134, 0.114],
    ],
    { g: 1.2 },
  );
  // 頭盔：小而尖的喙盔，臉的位置只有樹根
  const H = (a, th, o = 0) => {
      const q = sin(th),
        f = max(0, cos(a));
      return [
        sin(a) * q * (0.1 + o),
        1.6 + cos(th) * (0.115 + o) + 0.055 * pow(max(0, 1 - th), 2),
        -0.004 + cos(a) * q * (0.112 + o) + 0.05 * pow(f, 6) * pow(max(0, q), 2),
      ];
    },
    brim = a => 1.72 - 0.26 * pow(max(0, cos(a)), 2) + 0.4 * pow(max(0, cos(a)), 40) + 0.55 * pow(max(0, -cos(a)), 0.8);
  gap(A, 1.585, 0.086, 0.115, 0.092);
  A.add(bundle([0, 1.47, 0.045], [0, 1.65, 0.062], 6, 0.036, 0.0095, 0.4, { glow: 0.9 }), 'Head');
  A.add(
    plate(40, 12, (u, t) => H((u - 0.5) * PI * 2, mix(0.02, brim((u - 0.5) * PI * 2), t)), {
      wrap: true, on: 'l', tint: dark(1.1),
      art: art('vine', 0, 0, 0.7, 0.5),
      out: [0, 1.6, 0], rim: 0.0065, edge: SILVER,
    }),
    'Head',
  );
  A.add(
    tube(
      Array.from({ length: 9 }, (_, i) => V(...H(0, 0.05 + (i / 8) * 1.75, 0.008))),
      0.008,
      0.006,
      { seg: 14, tint: SILVER },
    ),
    'Head',
  );
  A.add(
    put(
      blade(0, 0.13, 0.017, 0.008, v => 1 - v, SILVER),
      T(0, 1.75, -0.004),
    ),
    'Head',
  );
  // 根冠：左右各一支絞在一起的主幹，每根分岔的尖端包著銀刃
  for (const [, s] of SIDES) {
    const M = [
        [0.06, 1.66, -0.01],
        [0.17, 1.7, -0.04],
        [0.3, 1.73, -0.05],
        [0.41, 1.79, -0.03],
        [0.485, 1.89, 0.02],
        [0.48, 1.99, 0.07],
      ].map(q => V(s * q[0] * 0.93, q[1] - 0.01, q[2])),
      C3 = new THREE.CatmullRomCurve3(M, false, 'centripetal'),
      tip = (p, d, L, w) => {
        const c = V(...d).normalize(),
          e = V(-s * 0.5, 0.85, 0.2).normalize();
        A.add(
          tube(
            [
              p,
              p.clone().addScaledVector(c, L * 0.5),
              p
                .clone()
                .addScaledVector(c, L * 0.8)
                .addScaledVector(e, L * 0.38),
            ],
            w,
            0.0008,
            { seg: 9, sides: 5, tint: v => blend(SILVER, PALE, v) },
          ),
          'Head',
        );
      };
    for (let i = 0; i < 4; i++)
      A.add(
        root(
          Array.from({ length: 9 }, (_, j) => {
            const v = j / 8,
              q = (i / 4) * PI * 2 + v * 7,
              r = 0.021 * (1 - 0.72 * v);
            return C3.getPoint(v).add(V(0, cos(q) * r, sin(q) * r));
          }),
          0.0215,
          0.0075,
          { seg: 26, sides: 6, glow: i ? 0.02 : 0.12 },
        ),
        'Head',
      );
    tip(M[5], [-s * 0.1, 1, 0.2], 0.16, 0.013);
    for (const [v, d, L, w] of [
      [0.2, [s * 0.3, 1, 0.1], 0.13, 0.009],
      [0.34, [s * 0.5, -0.55, 0.4], 0.12, 0.008],
      [0.44, [-s * 0.1, 1, -0.1], 0.24, 0.013],
      [0.58, [s * 0.9, -0.1, 0.3], 0.2, 0.012],
      [0.68, [-s * 0.35, 1, 0.15], 0.2, 0.011],
      [0.8, [s * 1, 0.45, 0], 0.17, 0.011],
      [0.9, [-s * 0.8, 0.6, 0.2], 0.11, 0.008],
    ]) {
      const p = C3.getPoint(v),
        c = V(...d).normalize(),
        e = p
          .clone()
          .addScaledVector(c, L)
          .add(V(0, 0.03, 0));
      A.add(
        root(
          [
            p,
            p
              .clone()
              .addScaledVector(c, L * 0.55)
              .add(V(0, -0.012, 0.008)),
            e,
          ],
          w,
          w * 0.62,
          { seg: 8, glow: 0.03 },
        ),
        'Head',
      );
      tip(e, [c.x * 0.8, c.y + 0.25, c.z], L * 0.62, w * 0.72);
    }
  }
  // 肩甲：一片片長刀片往外張開，像鋼的鬃毛。左肩較大
  for (const [n, s] of SIDES) {
    const big = s > 0 ? 1.12 : 0.94,
      arm = n + 'Arm';
    lames(A, s, {
      x: 0.215, y: 1.385, r: 0.098 * big, n: 2, drop: 0.05, h: 0.07, teeth: 4, tooth: 0.04, flare: 0.03, cap: 0.8, tilt: 0.3,
      k: 1.05,
    });
    for (let row = 0; row < 3; row++)
      for (let i = 0, N = 5 + row; i < N; i++) {
        const q = (i / (N - 1) - 0.5) * (2.5 + row * 0.3),
          L = (0.27 + row * 0.06) * big * (1 - 0.16 * abs(q)),
          W = 0.15 * big;
        A.add(
          put(
            plate(
              6,
              7,
              (u, t) => {
                const x = u * 2 - 1,
                  w = W * 0.5 * pow(max(0, 1 - pow(t, 1.7)), 0.75) * (1 + 0.3 * sin(t * PI));
                return [x * w, -t * L, 0.012 + 0.05 * t * t - 0.32 * x * x * w + 0.008 * (1 - abs(x))];
              },
              {
                on: 'lab', out: [0, null, -9], tint: dark(1.12 - row * 0.07), k: [1, 0, 0.002],
                art: art('vine', (0.12 * i) % 0.6, 0.1, ((0.12 * i) % 0.6) + 0.3, 0.6),
                rim: 0.005, edge: SILVER,
              },
            ),
            T(s * 0.2, 1.478 - row * 0.05, -0.008),
            RZ(s * 0.12),
            RY((s * PI) / 2 - s * q),
            T(0, 0, 0.035 + row * 0.026),
            RX(-0.98 + row * 0.27),
          ),
          () =>
            row
              ? [
                  [arm, 0.55],
                  ['Chest', 0.45],
                ]
              : [
                  [arm, 0.35],
                  ['Chest', 0.65],
                ],
        );
      }
  }
  // 霜毛領：短而密的毛束，繞過後頸，左肩披得最長
  {
    const fur = lin('#B9C2CE'),
      P = [],
      Q = [],
      K = [],
      I = [];
    for (let i = 0; i < 1500; i++) {
      const a = mix(0.62, PI * 2 - 0.62, rnd()),
        l = pow(max(0, sin(a)), 2),
        v = rnd(),
        R = mix(0.12, 0.25 + 0.1 * l, v),
        len = rr(0.075, 0.13) * (1 + 0.5 * l),
        x = sin(a) * R * 1.12,
        z = -0.03 + cos(a) * R * 0.72,
        y = 1.525 - 0.02 * v - 0.03 * v * v,
        dx = sin(a) * 0.55 + rr(-0.25, 0.25),
        dz = cos(a) * 0.4 + rr(-0.25, 0.25),
        t = rr(0.62, 1.1),
        o = P.length / 3,
        wx = cos(a) * 0.0045,
        wz = -sin(a) * 0.0045;
      P.push(
        x - wx,
        y,
        z - wz,
        x + wx,
        y,
        z + wz,
        x + dx * len * 0.55 + wx * 0.7,
        y + 0.022,
        z + dz * len * 0.55 + wz * 0.7,
        x + dx * len,
        y - len * 0.5,
        z + dz * len,
      );
      for (const k of [0.5, 0.5, 0.85, 1.1]) Q.push(...dim(fur, t * k));
      for (const k of [0, 0, 0.04, 0.09]) K.push(0, 0, 0.02 + k);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    A.add(geo(P, Q, K, I), 'Chest');
  }
  // 樹根：從左肩盤過胸前，再往左臂下去
  A.add(
    [
      root(
        [
          [0.17, 1.44, 0.06],
          [0.1, 1.4, 0.13],
          [0.13, 1.31, 0.185],
          [0.08, 1.22, 0.19],
          [0.13, 1.12, 0.165],
          [0.17, 1.03, 0.1],
        ],
        0.02,
        0.011,
        { glow: 0.12, seg: 26 },
      ),
      root(
        [
          [0.2, 1.42, 0.05],
          [0.15, 1.36, 0.15],
          [0.185, 1.26, 0.165],
          [0.14, 1.17, 0.185],
          [0.09, 1.09, 0.17],
        ],
        0.014,
        0.006,
        { glow: 0.3, seg: 22 },
      ),
      root(
        [
          [0.09, 1.43, 0.1],
          [0.02, 1.385, 0.155],
          [-0.05, 1.35, 0.175],
          [-0.1, 1.28, 0.19],
        ],
        0.011,
        0.004,
        { glow: 0.2, seg: 16 },
      ),
    ],
    'Chest',
  );
  for (let i = 0; i < 3; i++)
    A.add(
      root(
        Array.from({ length: 10 }, (_, j) => {
          const v = j / 9,
            q = v * 11 + i * 2.1;
          return [0.2 + sin(q) * 0.062, 1.32 - v * 0.36, -0.005 + cos(q) * 0.066];
        }),
        0.0115,
        0.006,
        { glow: i ? 0.1 : 0.4, seg: 28 },
      ),
      (x, y) => {
        const k = step(1.08, 1.16, y);
        return [
          ['LeftArm', k],
          ['LeftForeArm', 1 - k],
        ];
      },
    );
  // 腰與腿：尖葉裙甲三層、中央長刻板、兩側布條
  faulds(
    A,
    [
      [0.6, 0.19, 0.4],
      [-0.6, 0.19, 0.4],
      [1.4, 0.22, 0.46],
      [-1.4, 0.22, 0.46],
      [2.35, 0.2, 0.4],
      [-2.35, 0.2, 0.4],
    ],
    { r: 0.192, rows: 3, point: 0.55, tilt: 0.3 },
  );
  const strip = (f, w, len, o, m) =>
    A.add(
      put(
        plate(
          6,
          9,
          (u, t) => {
            const q = u * 2 - 1;
            return [
              q * w * 0.5,
              -t * len * (1 - 0.1 * abs(q) * step(0.6, 1, t)) - (o.fork ? 0.07 * (1 - abs(q)) * -t : 0.07 * (1 - abs(q)) * t),
              0.006 + 0.01 * sin(t * 5 + f * 9) * t,
            ];
          },
          { on: 'lab', out: null, rim: 0.0045, ...m },
        ),
        T(sin(f) * 0.204, 0.985, cos(f) * 0.184),
        RY(f),
        RX(-0.05),
      ),
      tassetW,
    );
  for (const f of [0.3, -0.3])
    strip(
      f,
      0.06,
      0.36,
      { fork: 1 },
      { k: (u, t) => [0, 0, 0.02 + 0.12 * t], tint: CHERRY, art: art('hem', 0.1, 0, 0.5, 1), edge: dim(SILVER, 0.8) },
    );
  strip(0, 0.125, 0.56, {}, { k: [1, 0, 0.002], tint: dark(1.1), art: art('sakura', 0.25, 0.02, 0.75, 0.98), edge: SILVER });
  A.add(put(petal(0.13, 0.13, { cup: 0.3, curl: 0.1, edge: SILVER, base: dim(C.steel, 1.4) }), T(0, 1.055, 0.16)), 'Hips');
  A.add(ball(0.02, SILVER, [T(0, 1.015, 0.178)]), 'Hips');
  // 披風：外層及地、內層短一截，下緣撕破；櫻紅底、銀線櫻枝
  const torn = (o, y1) => {
    const n = A.list.length,
      f = cape(A, {
        from: 1, to: PI * 2 - 1, y0: 1.44, r0: 0.2, r1: 0.62, fold: 11, deep: 0.1, tone: CHERRY, edge: 0, hem: 0, y1, ...o,
      }),
      h = i => {
        const v = sin(i * 12.9 + 4) * 43758.5;
        return v - floor(v);
      };
    for (const [g] of A.list.slice(n)) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          k = step(y1 + 0.34, y1, y);
        if (k > 0) {
          const q = Math.atan2(p.getX(i), p.getZ(i)) * 9 + 30,
            m = floor(q);
          p.setY(i, y + k * (0.05 + 0.24 * h(m) * (1 - abs((q - m) * 2 - 1)) + 0.07 * h(m + 40)));
        }
      }
    }
    return f;
  };
  torn({}, 0.02);
  torn({ from: 1.25, to: PI * 2 - 1.25, r0: 0.215, r1: 0.56, fold: 8, y0: 1.45 }, 0.52);
  {
    const m = art('hem');
    A.add(
      grid(
        56,
        10,
        (u, t) => {
          const a = mix(1.02, PI * 2 - 1.02, u),
            v = mix(0.55, 0.86, t),
            k = pow(v, 0.75),
            R = mix(0.2, 0.62, k) + (sin(u * PI * 11) * 0.1 + sin(u * PI * 25.3 + 1) * 0.03) * k + 0.007;
          return [sin(a) * R * 1.25, mix(1.44, 0.02, v), -0.03 + cos(a) * R * mix(0.95, 0.82, k)];
        },
        {
          k: (u, t) => [0, 0, 0.12 + 0.05 * t],
          tint: (u, t) => dim(CHERRY, 0.6 + 1.1 * pow(0.5 + 0.5 * sin(u * PI * 11), 1.6)),
          art: (u, t) => m((u * 4) % 1, t),
        },
      ),
      capeW,
    );
  }
  limbs(A, {
    deco: n => art(DECO, 0.1 * n, 0, 0.1 * n + 0.55, 0.3),
    g: 1.28, dx: 0.03, toe: 1.25,
    wing: {
      ...kneeStar(1.3, 'sakura'),
      elbow: (B, x, s, z, g, b) => {
        for (const [w, y, L] of [
          [2.2, 1.17, 0.17],
          [1.5, 1.15, 0.13],
          [2.9, 1.15, 0.13],
        ])
          B.add(put(petal(L, 0.1, { cup: 0.6, edge: SILVER }), T(x + s * 0.03, y, z - 0.02), RY(s * w), RX(-0.45)), b);
      },
    },
  });
  A.add(
    [
      root(
        [
          [0.12, 1.36, 0.13],
          [0.2, 1.44, 0.08],
          [0.24, 1.51, 0.02],
        ],
        0.013,
        0.01,
        { glow: 0.2 },
      ),
      twig([0.25, 1.51, 0], [1, 0.55, 0.1], 0.27, { n: 8, r: 0.012, bloom: 0.034 }),
    ],
    'Chest',
  );
};

export const weapon = S => {
  S.add(
    blade(
      0.1,
      1.0,
      0.064,
      0.01,
      v => (v > 0.82 ? 0.97 * pow(max(0, 1 - (v - 0.82) / 0.18), 0.85) : 1 - 0.1 * v),
      dim(C.blade, 0.72),
    ),
  );
  engrave(S, 0.12, 0.64, 0.066, 0.0108, 'vein');
  hilt(S, 0.06, 0.017);
  for (const s of [-1, 1]) {
    S.add(
      plate(
        4,
        8,
        (u, t) => {
          const q = u * 2 - 1,
            w = 0.03 * (1 - 0.8 * pow(t, 1.5));
          return [s * t * 0.17, 0.095 + 0.02 * sin(t * PI) - 0.05 * t * t * t + q * w, 0.014 * (1 - q * q)];
        },
        { rim: 0.004, edge: SILVER, out: null, tint: dark(1.4), k: [1, 0, 0.002] },
      ),
    );
    S.add(tube([V(s * 0.15, 0.062, 0), V(s * 0.178, 0.04, 0), V(s * 0.172, 0.008, 0)], 0.009, 0.001, { tint: SILVER }));
  }
  S.add(put(petal(0.14, 0.07, { cup: 0.2, edge: SILVER, base: dim(C.steel, 1.3) }), T(0, 0.115, 0.015), RZ(PI)));
  S.add(ball(0.026, dim(C.steel, 1.3), [T(0, 0.095, 0), SC(1, 1.1, 0.8)]));
};

// 巨盾：一整塊黑鋼從上裂到下，兩道銀箍與樹根把它綁回來，裂縫裡透出冷光
export function shield(S) {
  const W = 0.84,
    crack = y => 0.075 + 0.045 * sin(y * 9 + 1) + 0.022 * sin(y * 23),
    J = [0.62, 0.58, 0.66, 0.61, 0.73, 0.69, 0.78, 0.74],
    top = x => {
      const q = clamp((x / W + 0.5) * 7, 0, 6.999),
        i = floor(q);
      return mix(J[i], J[i + 1], pow(q - i, 0.8));
    },
    bot = x => -0.7 + 0.1 * pow(abs(x) / 0.42, 2),
    edge = y => W / 2 - 0.016 * abs(sin(y * 7 + 2)) - 0.05 * step(-0.4, -0.7, y),
    bulge = x => 0.085 - 0.3 * x * x;
  for (const [a, b, z0] of [
    [y => -edge(y), y => crack(y) - 0.024, 0.0],
    [y => crack(y) + 0.024, y => edge(y), -0.014],
  ]) {
    const face = o => (u, t) => {
        let y = mix(-0.7, 0.7, t),
          x = mix(a(y), b(y), u);
        y = mix(bot(x), top(x), t);
        x = mix(a(y), b(y), u);
        return [x, y, bulge(x) + z0 + o];
      },
      f = face(0),
      g = face(-0.045),
      m = art('sakura', z0 ? 0.55 : 0.02, 0.02, z0 ? 0.98 : 0.98, 0.98),
      uv = (u, t) => (t > 0.36 && t < 0.9 ? m(u, 1 - (t - 0.36) / 0.54) : [-1, -1]);
    void uv;
    S.add(grid(12, 26, f, { out: [0, null, -3], tint: (u, t) => dim(C.steel, 0.62 + 0.22 * abs(sin(t * 13 + u * 5))) }));
    S.add(grid(12, 26, g, { out: [0, null, 3], tint: dim(C.steel, 0.55), k: [1, 0, 0.002] }));
    S.add(
      grid(
        10,
        12,
        (u, t) => {
          const p = f(z0 ? mix(0.12, 0.9, u) : mix(0.08, 0.86, u), mix(0.4, 0.9, t));
          p[2] += 0.004;
          return p;
        },
        { out: [0, null, -3], tint: dim(C.steel, 0.8), art: art('sakura', z0 ? 0.4 : 0, 1, z0 ? 1 : 0.95, 0) },
      ),
    );
    const loop = [...Array(14)]
      .map((_, i) => f(i / 13, 1))
      .concat(
        [...Array(18)].map((_, i) => f(1, 1 - (i + 1) / 19)),
        [...Array(9)].map((_, i) => f(1 - i / 8, 0)),
        [...Array(18)].map((_, i) => f(0, (i + 1) / 19)),
      )
      .map(p => V(p[0], p[1], p[2] - 0.022));
    S.add(
      tube(loop, 0.02, 0.02, {
        seg: 120, sides: 6, closed: true,
        tint: v => blend(dim(C.steel, 1.2), SILVER, 0.45 + 0.4 * abs(sin(v * 40))),
      }),
    );
  }
  // 裂縫裡的冷光
  S.add(
    root(
      Array.from({ length: 12 }, (_, i) => {
        const y = -0.62 + (i / 11) * 1.28;
        return [crack(y), y, bulge(0.08) - 0.03];
      }),
      0.016,
      0.013,
      { glow: 1.1, seg: 40, sides: 5 },
    ),
  );
  for (const [y0, tilt] of [
    [0.2, 0.16],
    [-0.32, -0.13],
  ]) {
    const p = (u, t, o) => {
      const x = (u - 0.5) * (W + 0.03);
      return [x, y0 + tilt * x * 1.6 + (t - 0.5) * 0.115 + 0.02 * cos(u * PI * 2), bulge(x) + o];
    };
    S.add(
      plate(26, 2, (u, t) => p(u, t, 0.017), {
        on: 'tl', rim: 0.007, edge: SILVER,
        tint: dim(C.steel, 1.5),
        art: art('border', 0, 0, 0.8, 1),
        out: [0, null, -3],
      }),
    );
    for (let i = 0; i < 6; i++) S.add(rivet(p(0.05 + i * 0.18, 0.5, 0.024), 0.011, SILVER));
  }
  // 樹根：從右上纏到左下，再往下分兩條
  for (const [pts, r0, r1] of [
    [
      [
        [0.4, 0.5, 0.0],
        [0.3, 0.44, 0.085],
        [0.16, 0.3, 0.115],
        [0.08, 0.12, 0.12],
        [-0.08, -0.02, 0.118],
        [-0.26, -0.12, 0.1],
        [-0.42, -0.2, 0.02],
      ],
      0.03,
      0.015,
    ],
    [
      [
        [0.41, 0.28, 0.0],
        [0.3, 0.27, 0.09],
        [0.17, 0.16, 0.11],
        [0.12, -0.06, 0.115],
        [0.2, -0.26, 0.105],
        [0.14, -0.44, 0.1],
        [0.2, -0.62, 0.08],
      ],
      0.024,
      0.009,
    ],
    [
      [
        [-0.42, 0.06, 0.0],
        [-0.32, 0.1, 0.085],
        [-0.2, 0.02, 0.108],
        [-0.24, -0.18, 0.1],
        [-0.34, -0.36, 0.085],
        [-0.3, -0.52, 0.08],
      ],
      0.018,
      0.006,
    ],
    [
      [
        [0.42, -0.14, 0.0],
        [0.33, -0.12, 0.08],
        [0.2, -0.24, 0.105],
        [0.04, -0.36, 0.11],
        [-0.1, -0.5, 0.108],
      ],
      0.017,
      0.006,
    ],
    [
      [
        [0.16, 0.3, 0.12],
        [0.02, 0.42, 0.115],
        [-0.06, 0.54, 0.1],
      ],
      0.012,
      0.005,
    ],
  ])
    S.add(root(pts, r0, r1, { seg: 34, sides: 7, glow: 0.06 }));
  S.add(twig([0.17, 0.32, 0.13], [0.35, 0.6, 0.8], 0.1, { n: 5, bloom: 0.026 }));
  S.add(
    tube(
      [
        [-0.085, 0.1, 0.02],
        [-0.075, 0.1, -0.055],
        [0, 0.1, -0.068],
        [0.075, 0.1, -0.055],
        [0.085, 0.1, 0.02],
      ].map(p => V(...p)),
      0.0135,
      0.0135,
      { seg: 12, sides: 6, tint: C.leather, k: [0.1, 0, 0.002] },
    ),
  );
  strap(S, 0.16, 0.025, 0.24);
  strap(S, 0.04, 0.025, 0.24);
}
