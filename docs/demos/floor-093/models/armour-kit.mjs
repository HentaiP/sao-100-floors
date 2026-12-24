// 空甲的共用建模工具：捲邊甲片、花瓣、樹根、櫻枝、環狀曲面、四肢、腰甲、刃、材質。
// 由 avenue/armour-look.mjs 抽出；第一版與第二版造型都用這一份。
// 座標：1 單位 1 公尺，站直、雙手下垂，腳底 y = 0，臉朝 +z，它的左手邊是 +x。
import * as THREE from 'three';
import { atlas } from './art-atlas.mjs';
import { clamp, mix, smooth } from '../core/math.mjs';
const { sin, cos, PI, min, max, abs, pow, exp, sqrt, floor, hypot } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  step = (a, b, x) => smooth((x - a) / (b - a));
const lin = hex => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  },
  blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)],
  dim = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
let seed = 7;
const reseed = n => {
    seed = n;
  },
  rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  rr = (a, b) => a + rnd() * (b - a);

const TONE = {
  steel: '#3A424F', deep: '#262B34', edge: '#8C97A6', blade: '#C4CDD8', bark: '#4A3A34', bloom: '#E6B9C6', bloomDeep: '#A9617A',
  rose: '#6F4E59', teal: '#2C4A57', slate: '#3A3E4B', leather: '#5A4A40', glowA: '#3FE0B0', glowB: '#9A6BFF',
};
const C = Object.fromEntries(Object.entries(TONE).map(([k, v]) => [k, lin(v)])),
  VOID = lin('#0B0D11');
// 每個頂點的三個數：金屬、根的光、軟（布與花瓣會飄；大於 0 的背面不塗黑）
const METAL = [1, 0, 0],
  SOFT = [0, 0, 0.02];
const SIDES = [
  ['Left', 1],
  ['Right', -1],
];

/* ---------- 形狀工具 ---------- */
// 細分程度：1 是完整；手機把曲面與捲邊的格數打折。只在 withDetail() 裡面有效，沒有包起來的模型不受影響
let detail = 1;
const withDetail = (k, fn) => {
    detail = k;
    try {
      return fn();
    } finally {
      detail = 1;
    }
  },
  cells = (n, least = 1) => (detail === 1 ? n : max(min(n, least), Math.round(n * detail)));
function geo(P, C, K, I) {
  const g = new THREE.BufferGeometry(),
    f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('color', f(C, 3));
  g.setAttribute('aK', f(K, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
// 讓正面朝外：背面會塗黑，當成空甲的內側。o 是中心，y 為 null 時以直軸為中心
function orient(g, [ox, oy, oz]) {
  const p = g.attributes.position,
    n = g.attributes.normal;
  let s = 0;
  for (let i = 0; i < p.count; i++)
    s += n.getX(i) * (p.getX(i) - ox) + (oy === null ? 0 : n.getY(i) * (p.getY(i) - oy)) + n.getZ(i) * (p.getZ(i) - oz);
  if (s < 0) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
    for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
  }
  return g;
}
function grid(nu, nv, f, { wrap = false, tint = C.steel, k = METAL, out = null, art = null, exact = false } = {}) {
  if (!exact) {
    nu = cells(nu, 3);
    nv = cells(nv, 1);
  }
  const seam = wrap && !!art;
  if (seam) wrap = false;
  const w = wrap ? nu : nu + 1,
    P = [],
    Q = [],
    K = [],
    I = []; // 有雕花時接縫要各有一欄頂點，否則整張圖會被壓進最後一欄
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < w; i++) {
      const u = i / nu,
        v = j / nv;
      P.push(...f(u, v));
      Q.push(...(typeof tint === 'function' ? tint(u, v) : tint));
      K.push(...(typeof k === 'function' ? k(u, v) : k));
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * w + i,
        b = j * w + ((i + 1) % w),
        c = a + w,
        d = b + w;
      I.push(a, b, d, a, d, c);
    }
  const g = geo(P, Q, K, I);
  if (seam) {
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * w,
        b = a + nu,
        x = n.getX(a) + n.getX(b),
        y = n.getY(a) + n.getY(b),
        z = n.getZ(a) + n.getZ(b),
        l = hypot(x, y, z) || 1;
      for (const i of [a, b]) n.setXYZ(i, x / l, y / l, z / l);
    }
  }
  if (art) {
    const a = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) a.push(...art(i / nu, j / nv));
    g.setAttribute('aU', new THREE.Float32BufferAttribute(a, 2));
  }
  return out ? orient(g, out) : g; // art：雕花圖集的位置（art-atlas.mjs），沒給就沒有花紋
}
function tube(pts, r0, r1 = r0, { seg = pts.length * 2, sides = 5, closed = false, tint = C.edge, k = METAL, knot = 0 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'),
    F = c.computeFrenetFrames(seg, closed),
    n = V(),
    ph = rnd() * 9,
    row = []; // 每一列的中心點只算一次
  return orientTube(
    grid(
      sides,
      seg,
      (u, v) => {
        const i = Math.round(v * seg),
          p = (row[i] ??= c.getPointAt(min(1, v))),
          r = mix(r0, r1, v) * (1 + knot * (sin(i * 1.7 + ph) * 0.6 + sin(i * 3.1 + ph * 2) * 0.4)),
          a = u * PI * 2;
        n.copy(F.normals[i])
          .multiplyScalar(cos(a) * r)
          .addScaledVector(F.binormals[i], sin(a) * r);
        return [p.x + n.x, p.y + n.y, p.z + n.z];
      },
      {
        wrap: true,
        tint: typeof tint === 'function' ? (u, v) => tint(v) : tint,
        k: typeof k === 'function' ? (u, v) => k(v) : k,
      },
    ),
    c,
  );
}
function orientTube(g, c) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    o = c.getPointAt(0);
  if (n.getX(0) * (p.getX(0) - o.x) + n.getY(0) * (p.getY(0) - o.y) + n.getZ(0) * (p.getZ(0) - o.z) < 0) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
    for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
  }
  return g;
}
// 一片甲：曲面加上捲起來磨亮的邊。on 選哪幾邊有捲邊：t 上（v = 0）、l 下（v = 1）、a 與 b 兩側
function plate(
  nu,
  nv,
  f,
  {
    wrap = false,
    rim = 0.0042,
    on = wrap ? 'tl' : 'tlab',
    tint = sheen(),
    out = [0, null, 0],
    edge = C.edge,
    k = METAL,
    art = null,
    trim: sides = 4,
  } = {},
) {
  nu = cells(nu, 4);
  nv = cells(nv, 1);
  if (detail < 1) sides = 3;
  const list = [grid(nu, nv, f, { wrap, tint, out, k, art, exact: true })],
    E = (n, g, closed) =>
      list.push(
        tube(
          Array.from({ length: closed ? n : n + 1 }, (_, i) => V(...g(i / n))),
          rim,
          rim,
          { seg: n, sides, closed, tint: edge },
        ),
      );
  if (on.includes('t')) E(nu, u => f(u, 0), wrap);
  if (on.includes('l')) E(nu, u => f(u, 1), wrap);
  if (!wrap && on.includes('a')) E(nv, v => f(0, v));
  if (!wrap && on.includes('b')) E(nv, v => f(1, v));
  return list;
}
const sheen =
  (base = C.steel, lo = 0.8, k = 0.4) =>
  (u, v) =>
    blend(dim(base, 0.8 + 0.34 * v), C.edge, step(lo, 1, v) * k + step(0.12, 0, v) * k * 0.5);
const prim = (g, c, k = METAL) => {
  const q = g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]),
    n = q.attributes.position.count,
    a = new Float32Array(n * 3),
    b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a.set(c, i * 3);
    b.set(k, i * 3);
  }
  q.setAttribute('color', new THREE.BufferAttribute(a, 3));
  q.setAttribute('aK', new THREE.BufferAttribute(b, 3));
  q.deleteAttribute('uv');
  return q;
};
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z),
  RX = a => new THREE.Matrix4().makeRotationX(a),
  RY = a => new THREE.Matrix4().makeRotationY(a),
  RZ = a => new THREE.Matrix4().makeRotationZ(a),
  SC = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
const put = (g, ...ms) => {
  const m = new THREE.Matrix4();
  for (const q of ms) m.multiply(q);
  return [g].flat(9).map(q => q.applyMatrix4(m));
};
const rivet = (p, r = 0.006, c = C.edge) => prim(new THREE.SphereGeometry(r, 6, 4).translate(p[0], p[1], p[2]), c);
// 花瓣形甲片：根部在原點，往 -y 長，正面朝 +z，中央一道葉脈
function petal(
  len,
  wid,
  { cup = 0.35, curl = 0.25, vein = 0.007, rim = 0.0034, base = C.steel, k = [1, 0, 0.002], nu = 6, nv = 7, edge = C.edge } = {},
) {
  const w = v =>
      wid * 0.5 * pow(max(0, sin(PI * pow(v * 0.9 + 0.1, 0.72))), 0.8) * (v > 0.5 ? 1 - pow((v - 0.5) / 0.5, 2) * 0.3 : 1),
    f = (u, v) => {
      const s = u * 2 - 1,
        q = w(v);
      return [s * q, -v * len, curl * len * v * v * 0.5 - cup * s * s * q + vein * exp((-s * s) / 0.03) * sin(PI * v)];
    };
  const list = [
    grid(nu, nv, f, {
      k,
      tint: (u, v) => {
        const s = abs(u * 2 - 1);
        return blend(
          dim(base, 0.74 + 0.46 * v),
          edge,
          clamp(step(0.62, 1, s) * 0.3 + step(0.8, 1, v) * 0.35 + exp((-s * s) / 0.012) * 0.3),
        );
      },
      out: [0, null, -9],
    }),
  ];
  if (rim)
    list.push(
      tube(
        [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1]
          .map(v => V(...f(0, v)))
          .concat([0.88, 0.75, 0.6, 0.45, 0.3, 0.15, 0].map(v => V(...f(1, v)))),
        rim,
        rim,
        { seg: 18, sides: 4, tint: edge },
      ),
    );
  return list;
}
// 樹根：沿著點走，由粗變細，表面有瘤；glow 是裡面透出的光
const root = (pts, r0, r1, { seg = pts.length * 3, glow = 0, sides = 5, tint, soft = 0.02 } = {}) =>
  tube(
    pts.map(p => (p.isVector3 ? p : V(...p))),
    r0,
    r1,
    {
      seg,
      sides,
      knot: 0.22,
      tint: tint || (v => dim(C.bark, 0.75 + 0.5 * sin(v * 9) * sin(v * 9))),
      k: v => [0, typeof glow === 'function' ? glow(v) : glow, typeof soft === 'function' ? soft(v) : soft],
    },
  );
// 一束絞在一起的根，從 a 到 b，n 條，半徑 R，轉 turns 圈
function bundle(a, b, n, R, r, turns, { glow = 0.5, seg = 10, bulge = 0.3 } = {}) {
  a = V(...a);
  b = V(...b);
  const d = b.clone().sub(a).normalize(),
    x = V(0, 0, 1).cross(d).lengthSq() < 0.01 ? V(1, 0, 0) : V(0, 0, 1).cross(d).normalize(),
    y = d.clone().cross(x);
  return Array.from({ length: n }, (_, i) => {
    const ph = (i / n) * PI * 2 + rr(-0.3, 0.3),
      k = rr(0.8, 1.2);
    return root(
      Array.from({ length: 6 }, (_, j) => {
        const t = j / 5,
          q = ph + t * turns * PI * 2 * k,
          s = R * (1 + bulge * sin(t * PI)) * rr(0.85, 1.1);
        return a
          .clone()
          .lerp(b, t)
          .addScaledVector(x, cos(q) * s)
          .addScaledVector(y, sin(q) * s);
      }),
      r * rr(0.8, 1.2),
      r * rr(0.7, 1),
      { seg, sides: 4, glow: i % 2 ? glow : glow * 0.35 },
    );
  });
}
// 一朵五瓣櫻：每瓣兩個三角形
function flower(r) {
  const P = [],
    Q = [],
    K = [],
    I = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2,
      at = (b, k, z) => [cos(a + b) * r * k, sin(a + b) * r * k, z * r],
      t = rr(0.75, 1.08),
      o = P.length / 3;
    P.push(0, 0, 0, ...at(-0.5, 0.74, 0.22), ...at(0, 1, 0.3), ...at(0.5, 0.74, 0.22));
    Q.push(...C.bloomDeep, ...dim(C.bloom, t), ...dim(C.bloom, t * 1.06), ...dim(C.bloom, t));
    for (let j = 0; j < 4; j++) K.push(0, 0.05, 0.02);
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return geo(P, Q, K, I);
}
// 從甲縫長出來的櫻枝，枝頭開花
function twig(from, dir, len, { n = 5, r = 0.008, bloom = 0.024, spread = 0.6 } = {}) {
  const o = V(...from),
    d = V(...dir).normalize(),
    list = [],
    q = new THREE.Quaternion(),
    Z = V(0, 0, 1),
    grow = (p0, dd, L, R, depth) => {
      const side = V(rr(-1, 1), rr(-0.3, 1), rr(-1, 1)).multiplyScalar(spread * L * 0.5),
        p1 = p0
          .clone()
          .addScaledVector(dd, L * 0.5)
          .add(side.clone().multiplyScalar(0.5)),
        p2 = p0.clone().addScaledVector(dd, L).add(side);
      list.push(root([p0, p1, p2], R, R * 0.4, { seg: 5, sides: 4, glow: 0.12 }));
      const put1 = p => {
        const nn = V(rr(-1, 1), rr(-0.4, 1), rr(-1, 1)).add(dd).normalize();
        q.setFromUnitVectors(Z, nn);
        list.push(
          flower(bloom * rr(0.8, 1.25)).applyMatrix4(
            new THREE.Matrix4().compose(p.clone().addScaledVector(nn, 0.006), q, V(1, 1, 1)),
          ),
        );
      };
      put1(p2);
      put1(p2.clone().add(V(rr(-0.02, 0.02), rr(-0.02, 0.02), rr(-0.02, 0.02))));
      put1(p1);
      if (depth > 0)
        for (let i = 0; i < 2; i++)
          grow(
            p1.clone().lerp(p2, i * 0.6),
            dd
              .clone()
              .add(V(rr(-0.9, 0.9), rr(-0.2, 0.9), rr(-0.9, 0.9)))
              .normalize(),
            L * 0.62,
            R * 0.6,
            depth - 1,
          );
    };
  for (let i = 0; i < Math.ceil(n / 5); i++)
    grow(
      o,
      d
        .clone()
        .add(V(rr(-0.3, 0.3), rr(-0.2, 0.3), rr(-0.3, 0.3)))
        .normalize(),
      len,
      r,
      1,
    );
  return list;
}
// 上下疊起來的環狀曲面。每圈由下往上：[y, 半寬, 半深, 前後中心]
const cat = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function shell(R, { n = 2.2, ridge = 0, keel = 0.5, flute = 0 } = {}) {
  const at = y => {
    let i = 0;
    while (i < R.length - 2 && y > R[i + 1][0]) i++;
    const t = clamp((y - R[i][0]) / (R[i + 1][0] - R[i][0])),
      g = k => R[clamp(k, 0, R.length - 1)];
    return [1, 2, 3].map(k => cat(g(i - 1)[k] || 0, g(i)[k] || 0, g(i + 1)[k] || 0, g(i + 2)[k] || 0, t));
  };
  return (a, y, off = 0) => {
    const [w, d, cz] = at(y),
      s = sin(a),
      c = cos(a),
      k = pow(pow(abs(s), n) + pow(abs(c), n), -1 / n),
      q = abs(Math.atan2(s, c));
    return [
      s * k * (w + off),
      y,
      cz + c * k * (d + off) + ridge * max(0, 1 - q / keel) + flute * cos(q * 26) * step(1.1, 0.3, q),
    ];
  };
}

/* ---------- 合成一個網格 ---------- */
class Soup {
  constructor() {
    this.list = [];
  }
  add(g, bone = 'Hips') {
    for (const q of [g].flat(9)) this.list.push([q, bone]);
    return this;
  }
  merge(index) {
    const P = [],
      N = [],
      Q = [],
      K = [],
      S = [],
      W = [],
      I = [],
      U = [];
    let base = 0;
    for (const [g, bone] of this.list) {
      const p = g.attributes.position,
        n = g.attributes.normal,
        c = g.attributes.color,
        k = g.attributes.aK,
        a = g.attributes.aU;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        P.push(x, y, z);
        N.push(n.getX(i), n.getY(i), n.getZ(i));
        Q.push(c.getX(i), c.getY(i), c.getZ(i));
        K.push(k.getX(i), k.getY(i), k.getZ(i));
        if (a) U.push(a.getX(i), a.getY(i));
        else U.push(-1, -1);
        if (index) {
          const w = typeof bone === 'string' ? [[bone, 1]] : bone(x, y, z);
          for (let j = 0; j < 4; j++) {
            S.push(w[j] ? index[w[j][0]] : 0);
            W.push(w[j] ? w[j][1] : 0);
          }
        }
      }
      for (const i of g.index.array) I.push(base + i);
      base += p.count;
      g.dispose();
    }
    const g = new THREE.BufferGeometry(),
      f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(P, 3));
    g.setAttribute('normal', f(N, 3));
    g.setAttribute('color', f(Q, 3));
    g.setAttribute('aK', f(K, 3));
    g.setAttribute('aU', f(U, 2));
    if (index) {
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S, 4));
      g.setAttribute('skinWeight', f(W, 4));
    }
    g.setIndex(I);
    return g;
  }
}
// 關節附近的根要跟著兩段骨頭彎
const bend = (hi, lo, y0, y1) => (x, y) => {
  const k = step(y0, y1, y);
  return k > 0.999
    ? [[hi, 1]]
    : k < 0.001
      ? [[lo, 1]]
      : [
          [hi, k],
          [lo, 1 - k],
        ];
};
const trunkW = (x, y) =>
  y > 1.13
    ? [
        ['Chest', step(1.13, 1.2, y)],
        ['Spine', 1 - step(1.13, 1.2, y)],
      ]
    : [
        ['Spine', step(1, 1.08, y)],
        ['Hips', 1 - step(1, 1.08, y)],
      ];
const neckW = (x, y) =>
  y > 1.455
    ? [
        ['Head', step(1.455, 1.5, y)],
        ['Neck', 1 - step(1.455, 1.5, y)],
      ]
    : [
        ['Neck', step(1.4, 1.45, y)],
        ['Chest', 1 - step(1.4, 1.45, y)],
      ];
const skirtW = (x, y, z) => {
  const k = step(0.95, 0.4, y),
    L = step(-0.1, 0.1, x),
    leg = k * 0.55;
  return [
    ['Hips', 1 - k],
    ['LeftUpLeg', leg * L],
    ['RightUpLeg', leg * (1 - L)],
    [z > 0 ? 'SkirtF' : 'SkirtB', k - leg],
  ];
};
// 正中央的長刻板：不分左右腿，跨步時才不會被拉寬
const frontW = (x, y) => {
  const k = step(0.95, 0.55, y) * 0.9;
  return [
    ['Hips', 1 - k],
    ['SkirtF', k],
  ];
};
const tassetW = (x, y) => {
  const k = step(0.95, 0.76, y) * 0.5,
    L = step(-0.05, 0.05, x);
  return [
    ['Hips', 1 - k],
    ['LeftUpLeg', k * L],
    ['RightUpLeg', k * (1 - L)],
  ];
};

/* ---------- 四肢 ---------- */
function limbs(A, { g = 1, dx = 0, wing, toe = 1, deco = null }) {
  // deco(i)：四肢甲片的雕花
  const ring = (x, z, list, bone, o = {}) => {
    const sh = shell(
        list.map(([y, r, d = r, c = 0]) => [y, r, d, c]),
        { n: o.n || 2.1, ridge: o.ridge || 0, keel: 0.7 },
      ),
      y0 = list[0][0],
      y1 = list.at(-1)[0];
    A.add(
      put(
        plate(16, max(2, list.length), (u, v) => sh((u - 0.5) * PI * 2, mix(y1, y0, v)), {
          wrap: true,
          on: o.on || 'tl',
          art: deco && deco(list.length),
          rim: o.rim || 0.0036,
          tint: o.tint || sheen(C.steel, 0.75, 0.45),
          out: [0, null, 0],
        }),
        T(x, 0, z),
        ...(o.m || []),
      ),
      bone,
    );
  };
  for (const [n, s] of SIDES) {
    const x = s * (0.178 + dx),
      z = -0.005,
      arm = n + 'Arm',
      fore = n + 'ForeArm',
      hand = n + 'Hand',
      up = n + 'UpLeg',
      leg = n + 'Leg',
      foot = n + 'Foot',
      q = s * (0.09 + dx * 0.5);
    // 手臂：上臂甲、肘、前臂甲、外翻的護手，中間是根
    A.add(
      bundle([x, 1.39, z], [x, 0.885, z], 4, 0.017 * g, 0.0095 * g, 2.2, { glow: 0.55, seg: 14 }),
      bend(arm, fore, 1.08, 1.16),
    );
    ring(
      x,
      z,
      [
        [1.19, 0.046 * g],
        [1.24, 0.049 * g],
        [1.31, 0.051 * g],
      ],
      arm,
    );
    ring(
      x,
      z,
      [
        [1.165, 0.042 * g],
        [1.2, 0.045 * g],
      ],
      arm,
      { on: 't' },
    );
    A.add(
      put(
        prim(new THREE.SphereGeometry(0.045 * g, 14, 9, 0, PI * 2, 0, PI * 0.62), dim(C.steel, 1.15)),
        T(x, 1.125, z - 0.004),
        RX(-1.75),
      ),
      fore,
    );
    wing.elbow(A, x, s, z, g, fore);
    ring(
      x,
      z,
      [
        [0.94, 0.035 * g],
        [0.99, 0.04 * g],
        [1.05, 0.046 * g],
        [1.085, 0.044 * g],
      ],
      fore,
      { ridge: 0 },
    );
    ring(
      x,
      z,
      [
        [0.885, 0.052 * g, 0.05 * g],
        [0.91, 0.043 * g],
        [0.955, 0.037 * g],
      ],
      fore,
      { rim: 0.0045, tint: sheen(C.steel, 0.55, 0.55) },
    );
    const G = blend(C.steel, C.edge, 0.22),
      hx = s * 0.178;
    if (s < 0) {
      A.add(put(prim(new THREE.SphereGeometry(0.036, 10, 8), G), T(hx, 0.858, -0.005), SC(0.86, 1.05, 1.2)), hand);
      for (let i = 0; i < 4; i++)
        A.add(
          put(
            prim(new THREE.TorusGeometry(0.0245, 0.0125, 5, 8, 4.6), blend(C.steel, C.edge, 0.3)),
            T(hx, 0.807, -0.038 + i * 0.022),
            RZ(-0.3),
          ),
          hand,
        );
    } else {
      A.add(put(prim(new THREE.SphereGeometry(0.038, 10, 8), G), T(hx, 0.846, -0.005), SC(0.66, 1.25, 1.1)), hand);
      for (let i = 0; i < 4; i++) {
        const zz = -0.036 + i * 0.0215,
          L = [0.027, 0.033, 0.035, 0.031][i];
        A.add(
          tube([V(hx - 0.002, 0.812, zz), V(hx - 0.006, 0.812 - L, zz), V(hx - 0.02, 0.812 - L * 1.85, zz)], 0.0118, 0.007, {
            seg: 5, sides: 5, tint: G,
          }),
          hand,
        );
      }
      A.add(
        tube([V(hx - 0.008, 0.85, 0.026), V(hx - 0.016, 0.82, 0.046), V(hx - 0.02, 0.79, 0.05)], 0.0125, 0.008, {
          seg: 4, tint: G,
        }),
        hand,
      );
    }
    // 腿：大腿甲、膝、脛甲、鐵靴
    A.add(bundle([q, 0.93, 0], [q, 0.07, 0], 4, 0.024 * g, 0.012 * g, 3, { glow: 0.5, seg: 18 }), (X, y) =>
      y > 0.3 ? bend(up, leg, 0.43, 0.52)(X, y) : bend(leg, foot, 0.07, 0.13)(X, y),
    );
    ring(
      q,
      0.002,
      [
        [0.565, 0.056 * g, 0.061 * g, 0.006],
        [0.65, 0.066 * g, 0.073 * g, 0.006],
        [0.75, 0.075 * g, 0.082 * g, 0.003],
        [0.83, 0.076 * g, 0.08 * g],
      ],
      up,
      { ridge: 0.008 },
    );
    ring(
      q,
      0.002,
      [
        [0.532, 0.052 * g, 0.056 * g, 0.005],
        [0.58, 0.056 * g, 0.061 * g, 0.006],
      ],
      up,
      { on: 't' },
    );
    A.add(
      put(
        prim(new THREE.SphereGeometry(0.056 * g, 16, 9, 0, PI * 2, 0, PI * 0.6), dim(C.steel, 1.18)),
        T(q, 0.478, 0.01),
        RX(1.35),
      ),
      leg,
    );
    wing.knee(A, q, s, g, leg);
    ring(
      q,
      0,
      [
        [0.13, 0.035 * g, 0.041 * g, 0.004],
        [0.2, 0.038 * g, 0.046 * g, 0],
        [0.29, 0.05 * g, 0.06 * g, -0.01],
        [0.37, 0.055 * g, 0.064 * g, -0.012],
        [0.435, 0.05 * g, 0.056 * g, -0.004],
      ],
      leg,
      { ridge: 0.014, n: 2 },
    );
    ring(
      q,
      0.002,
      [
        [0.08, 0.049 * g, 0.062 * g, 0.01],
        [0.115, 0.04 * g, 0.049 * g, 0.006],
        [0.15, 0.037 * g, 0.043 * g, 0.003],
      ],
      leg,
      { on: 't' },
    );
    const boot = (u, v) => {
      const zz = -0.072 * g + (0.2 + 0.075 * toe) * g * v,
        w =
          0.052 *
            g *
            pow(max(0, sin(PI * clamp(v * 0.84 + 0.14))), 0.5) *
            (v > 0.5 ? 1 - pow((v - 0.5) / 0.5, 2) * (0.2 + 0.3 * toe) : 1) +
          0.002,
        cap = sqrt(clamp(v / 0.1)),
        h = mix(0.1, 0.026, pow(v, 0.75)) * mix(0.55, 1, cap),
        t = u * PI * 2;
      return [q + cos(t) * w * cap, max(0, h * 0.5 + sin(t) * h * 0.62 * cap), zz];
    };
    A.add(
      grid(14, 15, boot, {
        wrap: true, out: [q, 0.04, 0.03],
        tint: (u, v) => blend(dim(C.steel, 1 - 0.15 * v), C.edge, 0.7 * pow(abs(sin(v * 19)), 18)),
      }),
      foot,
    );
    for (const v of [0.42, 0.58, 0.74])
      A.add(
        tube(
          Array.from({ length: 8 }, (_, i) => V(...boot(i / 14, v))),
          0.0034,
          0.0034,
          { seg: 8, sides: 4 },
        ),
        foot,
      );
  }
}
// 腰帶、腰甲，以及腰間露出的根
function waist(A, R, { g = 1, rows = 2 } = {}) {
  A.add(bundle([0, 1.2, 0], [0, 0.95, 0], 8, 0.058 * g, 0.012 * g, 0.55, { glow: 0.75, bulge: 0.12, seg: 9 }), trunkW);
  const sh = shell(R, { n: 2.2 });
  for (let i = 0; i < rows; i++)
    A.add(
      plate(
        30,
        2,
        (u, v) => {
          const a = (u - 0.5) * PI * 2;
          return sh(a, 1.032 - 0.04 * i - 0.056 * v - 0.012 * pow(max(0, cos(a)), 6) * v, 0.003 + 0.004 * v);
        },
        { wrap: true, on: 'l', tint: sheen(C.steel, 0.6, 0.5) },
      ),
      'Hips',
    );
  A.add(
    plate(30, 1, (u, v) => sh((u - 0.5) * PI * 2, 1.045 - 0.022 * v, 0.006), {
      wrap: true, rim: 0.003, tint: C.leather, k: [0.2, 0, 0],
    }),
    'Hips',
  );
  {
    const p = sh(0, 1.034, 0.014);
    A.add(put(prim(new THREE.TorusGeometry(0.017, 0.005, 5, 4), C.edge), T(p[0], p[1], p[2]), RZ(PI / 4)), 'Hips');
  }
}
// 布：一片片開衩，下緣破掉
function cloth(A, list, tone, { r = 0.15, dz = 0.94, y = 0.985 } = {}) {
  const hash = n => {
    const v = sin(n * 12.9) * 43758.5;
    return v - floor(v);
  };
  for (const [c, half, len, k, flare = 0.1] of list)
    A.add(
      grid(
        10,
        10,
        (u, v) => {
          const q = u * 6 + k * 3.7,
            f = q - floor(q),
            tear = mix(hash(floor(q)), hash(floor(q) + 1), f) * 0.65 + abs(f - 0.5) * 0.5 * hash(floor(q) + 9),
            a = c + (u * 2 - 1) * (half - 0.1 * v),
            fold = (sin(u * PI * 4 + k * 2.1) * 0.022 + sin(u * PI * 9 + k) * 0.006) * pow(v, 1.2),
            R = r + flare * pow(v, 0.9) + fold + (k % 2) * 0.006;
          return [sin(a) * R * 1.05, y - v * (len - (tear * 0.16 + 0.03) * step(0.45, 1, v)), cos(a) * R * dz];
        },
        {
          k: (u, v) => [0, 0, 0.02 + 0.3 * v * v],
          tint: (u, v) =>
            blend(dim(tone, 0.72 + 0.5 * (0.5 + 0.5 * sin(u * PI * 4 + k * 2.1 + 0.6))), C.edge, step(0.93, 1, v) * 0.25),
        },
      ),
      skirtW,
    );
}
const hang = (A, list, w = tassetW) => {
  for (const [f, R, y, len, wid, tilt, o = {}] of list)
    A.add(put(petal(len, wid, { cup: 0.5, curl: 0.2, ...o }), T(sin(f) * R * 1.02, y, cos(f) * R * 0.84), RY(f), RX(-tilt)), w);
};

/* ---------- 兵器與盾 ---------- */
// 菱形斷面的刃：中央一道稜，兩側斜面
function blade(y0, L, w, t, prof, tone = C.blade) {
  return [1, -1].flatMap(z =>
    [1, -1].map(x =>
      grid(
        1,
        14,
        (u, v) => {
          const q = prof(v) * w;
          return [x * u * q, y0 + v * L, z * t * (1 - u) * (v > 0.97 ? (1 - v) / 0.03 : 1)];
        },
        { out: [0, null, 0], tint: (u, v) => blend(dim(tone, 0.62), tone, 0.25 + 0.75 * u) },
      ),
    ),
  );
}
const lathe = (list, tint, k = METAL, n = 10) =>
  grid(
    n,
    list.length * 2,
    (u, v) => {
      const x = v * (list.length - 1),
        i = min(list.length - 2, floor(x)),
        r = mix(list[i][1], list[i + 1][1], x - i),
        a = u * PI * 2;
      return [cos(a) * r, mix(list[i][0], list[i + 1][0], x - i), sin(a) * r * (list[i][2] || 1)];
    },
    { wrap: true, out: [0, null, 0], tint, k },
  );
/* ---------- 材質 ---------- */
function material(env, U) {
  U.uArt ??= { value: atlas() };
  U.uHue ??= { value: 1 };
  U.uInk ??= { value: V(1, 1, 1) };
  U.uCool ??= { value: 1 }; // uHue：根的光混多少紫，第二版只留冷綠；uInk：雕花線的顏色（第 6 具是古金）；uCool：邊緣的冷綠光，重繪的五具調低，鋼色才會是暖灰
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 1, roughness: 0.5, envMap: env, envMapIntensity: 1.15, side: THREE.DoubleSide,
  });
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, U);
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aK; attribute vec2 aU; varying vec2 vA; varying vec3 vK, vRaw; uniform float uT;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvK = aK; vA = aU; vRaw = position; { float s = max(0., aK.z - .02); transformed.x += (sin(uT * 1.1 + position.y * 5. + position.z * 9.) * .05 + sin(uT * 2.3 + position.y * 11.) * .016) * s; transformed.z += (sin(uT * .9 + position.y * 4. + position.x * 8.) * .05 - .015) * s; }',
      );
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      #define VEIN_ON clamp(vK.x, 0., 1.)      // 反天使的發光紋路只長在金屬上（boss/fx/ascend.mjs）
      varying vec2 vA; uniform sampler2D uArt; varying vec3 vK; varying vec3 vRaw; uniform float uT, uLife, uFrost, uLift, uFlat, uRim, uHue, uCool; uniform vec3 uInk; float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float ns(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      { float metal = max(0., vK.x), rag = max(0., -vK.x); if (rag > .004 && ns(vec3(vRaw.x * 30., vRaw.y * 6.5, vRaw.z * 30.)) * .6 + ns(vRaw * vec3(78., 19., 78.)) * .4 < rag * .94) discard;      // 布的下緣破成一絲一絲
        bool hollow = !gl_FrontFacing && vK.z < .001; vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float far = smoothstep(3.5, 8., length(vViewPosition)), n1 = mix(ns(vRaw * 24.), .5, far * .7), n2 = mix(ns(vRaw * 85.), .5, far), grime = n1 * .6 + n2 * .4, worn = smoothstep(.2, .34, dot(vColor.rgb, vec3(.333))), scr = smoothstep(.86, .97, ns(vec3(vRaw.x * 120. + vRaw.y * 150., vRaw.y * 22. - vRaw.x * 26., vRaw.z * 60.))) * smoothstep(.5, .75, ns(vRaw * 9. + 4.)) * metal * (1. - far);
        diffuseColor.rgb *= mix(1., mix(.66, 1.2, grime), metal); diffuseColor.rgb *= mix(1., .55 + .75 * n1, worn * metal); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .33, .37), scr * .45);
        vec4 ar = vA.x < 0. || hollow ? vec4(0.) : texture2D(uArt, vA); diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .3 * step(0., vA.x) * metal), dot(diffuseColor.rgb, vec3(.333)) > .22 ? vec3(.05, .045, .05) : mix(vec3(.2, .225, .25), vec3(.34, .37, .4), n1) * uInk, ar.r * .85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .42, .5), ar.b * .9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .05, .048), ar.g); metal *= 1. - ar.g * .8 - ar.b * .9; metal = max(metal, ar.r * .85);      // 雕花：紅＝銀線、綠＝花窗、藍＝鑲嵌的花
        float fr = smoothstep(.5, 1.02, wn.y + (n2 - .5) * .35) * smoothstep(.2, .75, mix(ns(vRaw * 30. + 2.), .52, far) * .5 + n2 * .5) * uFrost; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .54, .63), fr * .6);      // 朝上的面積霜
        metalnessFactor = metal * mix(.62, .08, fr); roughnessFactor = mix(.88, clamp(.47 + (grime - .45) * .55 + fr * .4 - scr * .1, .24, .95), metal);
        if (hollow) { diffuseColor.rgb = vec3(.006, .008, .011); metalnessFactor = 0.; roughnessFactor = 1.; }
        vec3 aur = mix(vec3(.09, .78, .56), vec3(.42, .26, .95), smoothstep(-.5, .9, sin(vRaw.y * 4.2 + vRaw.x * 3. + uT * .5)) * uHue); float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
        totalEmissiveRadiance += hollow ? vec3(0.) : (aur * .5 * uCool + mix(vec3(.23, .22, .25), vec3(.16, .22, .28), uCool)) * rim * uRim * (.4 + .6 * metal) + diffuseColor.rgb * uLift; totalEmissiveRadiance += vec3(.015, .26, .2) * ar.g * (.2 + .55 * uLife) * (.12 + 1.5 * pow(ns(vRaw * vec3(34., 11., 34.) + vec3(0., -uT * .12, 0.)), 2.)) * (1. - .75 * smoothstep(.1, .0, abs(ns(vRaw * vec3(42., 15., 42.) + 7.) - .5))) + vec3(.8, .42, .5) * ar.b * .1; totalEmissiveRadiance += (vK.x < 0. ? diffuseColor.rgb * 2.6 : aur * uLife) * vK.y * (.5 + .9 * pow(.5 + .5 * sin(vRaw.y * 15. + vRaw.x * 11. - uT * 2.6), 3.));
      }`,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (uFlat > .5) gl_FragColor = vec4(vec3(.02), 1.);');
  };
  return m;
}

export {
  withDetail, cells, TONE, C, VOID, METAL, SOFT, SIDES, geo, orient, grid, tube, plate, sheen, prim, T, RX, RY, RZ, SC, put,
  rivet, petal, root, bundle, flower, twig, shell, Soup, bend, trunkW, neckW, skirtW, frontW, tassetW, limbs, waist, cloth, hang,
  blade, lathe, material, V, clamp, mix, smooth, step, lin, blend, dim, rnd, rr, reseed,
};
