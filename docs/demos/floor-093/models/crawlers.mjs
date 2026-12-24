// 櫻花山兩種貼地走的野獸：熔渣蜥（渣殼底下透著火）、噬鋼獸（全身疊著黑鋼甲片）。這裡只有造型與骨架，動作在 beasts.mjs。
// 骨架是一節一節的群組，不蒙皮，所以每個關節都用一塊肌肉蓋住接縫。座標：頭朝 +z，牠的左邊是 +x。
import * as THREE from 'three';
import { V, at, merge, limb, NOISE } from '../core/build.mjs';
import { sin, cos, PI, min, max, abs, pow, mix, smooth, hash } from '../core/math.mjs';

/* ---------- 形狀 ---------- */
const lin = hex => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const ball = (r, sx, sy, sz, x, y, z, c, n = 12) => ({
  g: new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz).translate(x, y, z),
  c,
});
const cone = (r, h, x, y, z, rx, ry, rz, c, n = 4) => ({
  g: new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0),
  m: at(x, y, z, rx, ry, rz),
  c,
});
// 渣片、背棘：壓扁的尖片，順著身體往後倒
const shard = (w, h, x, y, z, lean, roll, c, thick = 0.34) => ({
  g: new THREE.ConeGeometry(w, h, 5, 1).scale(thick, 1, 1).translate(0, h * 0.42, 0),
  m: at(x, y, z, lean, 0, roll),
  c,
});
// 半顆壓扁的球：甲片
const scute = (r, x, y, z, rx, rz, c, long = 1.35, tall = 0.32) => ({
  g: new THREE.SphereGeometry(r, 9, 5, 0, PI * 2, 0, PI / 2).scale(1, tall, long),
  m: at(x, y, z, rx, 0, rz),
  c,
});
// 一段身體：沿著 z 走的環，兩端收口。R：[z, 中心高, 半寬, 半高]。肚子壓平、顏色較淺；wart 是表面起伏
function hull(R, back, under, { nu = 18, nv = 22, belly = 0.74, ridge = 0.06, wart = 0.02, seed = 1 } = {}) {
  const P = [],
    C = [],
    I = [],
    a0 = lin(back),
    b0 = lin(under),
    n = R.length - 1,
    near = i => R[min(n, max(0, i))];
  const at1 = t => {
    const x = min(n - 1e-6, t * n),
      i = Math.floor(x),
      f = x - i,
      [a, b, c, d] = [near(i - 1), near(i), near(i + 1), near(i + 2)];
    return [0, 1, 2, 3].map(
      k =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * f +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f),
    );
  };
  for (let j = 0; j <= nv; j++) {
    const t = j / nv,
      [z, y, w, h] = at1(t),
      shut = j === 0 || j === nv ? 0.02 : 1;
    for (let i = 0; i < nu; i++) {
      const a = (i / nu) * PI * 2,
        s = sin(a),
        c = cos(a),
        k = 1 + wart * (hash(i + seed * 31, j) - 0.5) * 2,
        up = c > 0 ? 1 + ridge * pow(c, 6) : belly;
      P.push(s * w * k * shut, y + c * h * k * up * shut, z);
      const m = smooth((c + 0.55) / 0.7),
        q = 0.82 + 0.36 * hash(i, j + seed * 17);
      C.push(...[0, 1, 2].map(e => mix(b0[e], a0[e], m) * q));
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * nu + i,
        b = j * nu + ((i + 1) % nu),
        c = a + nu,
        d = b + nu;
      if (R[0][0] > R[n][0]) I.push(a, c, b, b, c, d);
      else I.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return { g };
}
// 眼睛：眼球、直的瞳孔、上眼瞼。s 是左右
const eye = (r, s, x, y, z, iris, lid) => [
  ball(r, 1, 1, 1, s * x, y, z, iris, 10),
  ball(r * 0.62, 0.3, 1.35, 0.7, s * (x + r * 0.55), y, z + r * 0.42, '#0a0708', 8),
  {
    g: new THREE.SphereGeometry(r * 1.22, 10, 5, 0, PI * 2, 0, PI * 0.42).scale(1, 1, 1.25),
    m: at(s * x, y - r * 0.04, z, -0.25, 0, -s * 0.55),
    c: lid,
  },
];
// 腳掌：幾根趾頭往前張開，尖端是爪
function paw(x, y, r, n, len, c, claw, fan = 0.55) {
  const out = [ball(r * 1.25, 1.15, 0.55, 1.35, x, y + r * 0.35, r * 0.5, c, 10)];
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 2 * fan,
      d = V(sin(a), 0, cos(a)),
      p = k => V(x + d.x * k, y + r * 0.3 * (1 - k / len), r * 0.4 + d.z * k);
    out.push({ g: limb([p(0), p(len * 0.55).setY(y + r * 0.55), p(len)], r * 0.48, r * 0.3, 5, 6, i), c });
    const e = p(len * 0.94);
    out.push({
      g: new THREE.ConeGeometry(r * 0.24, len * 0.62, 5).translate(0, len * 0.31, 0),
      m: new THREE.Matrix4().compose(
        e.setY(y + r * 0.22),
        new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(d.x, -0.22, d.z).normalize()),
        V(1, 1, 1),
      ),
      c: claw,
    });
  }
  return out;
}

/* ---------- 皮膚 ---------- */
// 一塊一塊的鱗：熔渣蜥的縫裡透著火（uHeat 越高越亮），噬鋼獸是磨亮的鋼邊與積霜
const CELL = `vec2 h22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
  vec2 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = g + h22(i + g) * .8 + .1 - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else b = min(b, d); } return vec2(sqrt(a), sqrt(b)); }`;
function skin({ env, uT, ember }) {
  const uHeat = { value: 0 },
    m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: ember ? 0.85 : 0.5,
      metalness: ember ? 0.1 : 0.72,
      envMap: env,
      envMapIntensity: ember ? 0.5 : 1.1,
    });
  m.onBeforeCompile = q => {
    q.uniforms.uT = uT;
    q.uniforms.uHeat = uHeat;
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uHeat; ' + NOISE + CELL)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      vec2 grid = vec2(vW.x * 1.1 + vW.y * .9, vW.z - vW.y * .25) * ${ember ? '11.' : '9.'}, ce = cells(grid); float seam = smoothstep(.02, .3, ce.y - ce.x); vec3 plain = normal;      // plain：還沒加上鱗片起伏的法線，邊光用它才不會變成虛線
      { float hgt = seam * .8 + n2(grid * 3.) * .35; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2) * ${ember ? '.016' : '.008'}); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
          (ember
            ? `{ diffuseColor.rgb *= mix(.45, 1.15, seam); vec2 p = vec2(vW.x * 5. + vW.y * 4., vW.z * 5. - vW.y * 2.); float vein = smoothstep(.26, .04, abs(n2(p) - .5) + abs(n2(p * 2.3 + 7.) - .5) * .5), glow = vein * (.35 + .65 * smoothstep(.35, .0, ce.y - ce.x)) + (1. - seam) * smoothstep(.42, .78, n2(p * .7 + 3.)) * (.35 + uHeat);
        totalEmissiveRadiance += mix(vec3(.5, .05, .01), vec3(2.2, .8, .18), uHeat) * glow * (.16 + uHeat * 1.5) * (.75 + .25 * sin(uT * 3. + vW.z * 5.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .12, .04), uHeat * .4); }`
            : `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); diffuseColor.rgb *= mix(.55, 1.1, seam) * mix(.75, 1.2, n2(grid * .8)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .58), smoothstep(.5, 1., wn.y) * n2(vW.xz * 9.) * .45); totalEmissiveRadiance += vec3(.06, .4, .34) * pow(1. - abs(dot(plain, normalize(vViewPosition))), 3.) * .45; }`),
      );
  };
  m.customProgramCacheKey = () => 'crawler-' + ember;
  return { m, uHeat };
}

/* ---------- 骨架 ---------- */
// high：腰高；body、skull、jaw：各部位的形狀；legs：r 粗細、spread 膝蓋離身體多遠、at 前後腳的位置；tail(i)：第 i 節尾巴
function crawler({ env, uT, ember, high, body, neck: [ny, nz], skull, jaw, legs, tail }) {
  const root = new THREE.Group(),
    core = new THREE.Group();
  root.add(core);
  const { m, uHeat } = skin({ env, uT, ember }),
    part = (parent, list, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      if (list.length) g.add(new THREE.Mesh(merge(list), m));
      return g;
    };
  core.position.y = high;
  part(core, body);
  const neck = part(core, [], 0, ny, nz),
    head = part(neck, skull),
    chin = part(neck, jaw, 0, -0.04, 0.06),
    chain = [];
  let p = core,
    z = tail.from;
  for (let i = 0; i < tail.n; i++) {
    const g = part(p, tail.part(i), 0, 0, z);
    chain.push(g);
    p = g;
    z = -tail.len / tail.n;
  }
  const { r, spread, tone } = legs,
    feet = [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].map(([s, f]) => {
      const hip = part(
        core,
        [
          ball(r * 1.28, 0.95, 1.12, 1.4, s * r * 0.1, 0.01, 0, tone[0], 16),
          {
            g: limb([V(0, 0, 0), V(s * spread * 0.5, 0.07, 0.02 * f), V(s * spread, -0.03, 0)], r * 1.3, r * 0.88, 8, 9, s),
            c: tone[0],
          },
          ball(r * 0.98, 1, 1, 1.05, s * spread, -0.035, 0, tone[0], 10),
          ...(legs.plate ? legs.plate(s, f) : []),
        ],
        s * legs.wide,
        -0.04,
        legs.at * f,
      );
      const shin = part(
        hip,
        [
          {
            g: limb(
              [V(0, 0, 0), V(s * 0.035, -high * 0.45, 0.04 * f), V(s * 0.03, -high + 0.1, 0.01)],
              r * 0.86,
              r * 0.6,
              8,
              9,
              f,
            ),
            c: tone[1],
          },
          ...paw(s * 0.03, -high + 0.045, r * 0.62, legs.toes, legs.toe, tone[1], tone[2], legs.fan),
        ],
        s * spread,
        -0.04,
        0,
      );
      return { hip, shin, s, f };
    });
  return { root, core, neck, skull: head, jaw: chin, chain, feet, uHeat, m, walk: 0, high };
}

/* ---------- 熔渣蜥 ---------- */
export function lizard(o) {
  const HIDE = '#2c2623',
    BELLY = '#4a3a31',
    CRUST = '#171413',
    BONE = '#cfc3b0',
    W = [
      [0.86, 0.03, 0.15, 0.12],
      [0.66, 0.035, 0.25, 0.2],
      [0.36, 0.02, 0.325, 0.265],
      [0, 0.0, 0.345, 0.275],
      [-0.36, 0, 0.305, 0.245],
      [-0.66, 0.0, 0.225, 0.195],
      [-0.88, 0, 0.19, 0.165],
    ],
    wide = z => {
      let i = 0;
      while (i < W.length - 2 && z < W[i + 1][0]) i++;
      const k = (W[i][0] - z) / (W[i][0] - W[i + 1][0]);
      return [mix(W[i][2], W[i + 1][2], k), mix(W[i][3], W[i + 1][3], k)];
    };
  const spines = [];
  for (let i = 0; i < 15; i++) {
    const k = i / 14,
      z = mix(0.74, -0.84, k),
      [w, h] = wide(z),
      big = 0.55 + 0.6 * sin(PI * k);
    spines.push(shard(0.075 * big + 0.02, 0.17 + 0.17 * big, 0, h * 0.96, z, -0.62, 0, CRUST, 0.3));
    for (const s of [-1, 1]) {
      spines.push(shard(0.06 * big + 0.02, 0.1 + 0.11 * big, s * w * 0.46, h * 0.84, z - 0.05, -0.7, -s * 0.5, CRUST, 0.36));
      if (i % 2) spines.push(shard(0.05 * big + 0.015, 0.07 + 0.06 * big, s * w * 0.8, h * 0.5, z, -0.75, -s * 1.05, CRUST, 0.4));
    }
  }
  const teeth = (n, x0, x1, z0, z1, y, h, down) =>
    Array.from({ length: n * 2 }, (_, i) => {
      const s = i % 2 ? 1 : -1,
        k = (i >> 1) / (n - 1);
      return cone(
        0.0125,
        h * (0.7 + 0.5 * hash(i, 5)),
        s * mix(x0, x1, k),
        y,
        mix(z0, z1, k),
        down ? PI : 0,
        0,
        s * (down ? 0.16 : -0.16),
        BONE,
        5,
      );
    });
  return crawler({
    ...o,
    ember: true, high: 0.42, neck: [0.035, 0.8], body: [hull(W, HIDE, BELLY, { nu: 22, nv: 26, wart: 0.035 }), ...spines],
    skull: [
      hull(
        [
          [-0.1, 0.0, 0.15, 0.12],
          [0.06, 0.035, 0.195, 0.135],
          [0.2, 0.045, 0.185, 0.118],
          [0.34, 0.02, 0.128, 0.08],
          [0.48, 0.0, 0.1, 0.06],
          [0.6, -0.005, 0.082, 0.05],
          [0.68, -0.012, 0.045, 0.03],
        ],
        HIDE,
        '#3a2d27',
        { nu: 20, nv: 22, belly: 0.5, wart: 0.03, seed: 2 },
      ),
      ...[-1, 1].flatMap(s => [
        ...eye(0.034, s, 0.135, 0.108, 0.235, '#ffab4a', HIDE),
        ball(0.05, 0.9, 0.6, 2.1, s * 0.115, 0.142, 0.2, CRUST, 8),
        ball(0.013, 1, 0.8, 1.2, s * 0.036, 0.035, 0.625, '#0b0908', 6),
        shard(0.05, 0.22, s * 0.13, 0.1, -0.03, -1.15, -s * 0.42, CRUST),
        shard(0.036, 0.14, s * 0.175, 0.05, 0.02, -1.2, -s * 0.9, CRUST),
      ]),
      ...teeth(7, 0.118, 0.05, 0.3, 0.64, -0.018, 0.062, true),
    ],
    jaw: [
      hull(
        [
          [-0.14, -0.03, 0.13, 0.07],
          [0.05, -0.03, 0.155, 0.062],
          [0.2, -0.022, 0.118, 0.046],
          [0.36, -0.015, 0.086, 0.036],
          [0.5, -0.01, 0.06, 0.026],
          [0.56, -0.008, 0.025, 0.014],
        ],
        CRUST,
        BELLY,
        { nu: 16, nv: 16, belly: 1, wart: 0.03, seed: 3 },
      ),
      ball(0.06, 1, 0.3, 3.2, 0, 0.012, 0.2, '#b8482a', 8),
      ...teeth(5, 0.1, 0.042, 0.2, 0.48, 0.012, 0.042, false),
    ],
    legs: {
      r: 0.1, spread: 0.3, wide: 0.22, at: 0.5, toes: 4, toe: 0.15, fan: 0.7, tone: [HIDE, '#211c1a', '#0c0a0a'],
      plate: (s, f) => [
        shard(0.045, 0.12, s * 0.1, 0.1, 0, -0.4, -s * 0.7, CRUST),
        shard(0.036, 0.1, s * 0.2, 0.08, -0.02, -0.5, -s * 0.9, CRUST),
      ],
    },
    tail: {
      n: 7, len: 2, from: -0.82,
      part(i) {
        const r = k => 0.2 * pow(1 - (i + k) / 7.25, 0.92),
          l = 2 / 7;
        return [
          hull(
            [
              [0.06, 0, r(0) * 0.98, r(0) * 0.86],
              [-l * 0.3, 0, r(0.3), r(0.3) * 0.88],
              [-l * 0.75, 0, r(0.75), r(0.75) * 0.88],
              [-l - 0.05, 0, r(1.1), r(1.1) * 0.88],
            ],
            HIDE,
            BELLY,
            { nu: 16, nv: 8, wart: 0.04, seed: 5 + i },
          ),
          ...[0.25, 0.75].flatMap(k => [
            shard(r(k) * 0.36, r(k) * 1.1 + 0.03, 0, r(k) * 0.82, -l * k, -0.85, 0, CRUST, 0.34),
            ...[-1, 1].map(s => shard(r(k) * 0.3, r(k) * 0.62, s * r(k) * 0.66, r(k) * 0.5, -l * k, -0.9, -s * 0.8, CRUST, 0.4)),
          ]),
        ];
      },
    },
  });
}

/* ---------- 噬鋼獸 ---------- */
export function eater(o) {
  const HIDE = '#2a2d33',
    BELLY = '#4c4a4d',
    A = ['#3b424d', '#4a525e', '#343a44'],
    CLAW = '#98a2ae',
    W = [
      [1.12, 0.02, 0.3, 0.28],
      [0.86, 0.05, 0.5, 0.46],
      [0.4, 0.06, 0.65, 0.56],
      [-0.1, 0.05, 0.68, 0.58],
      [-0.6, 0.0, 0.58, 0.5],
      [-1, -0.04, 0.42, 0.38],
      [-1.2, -0.05, 0.34, 0.3],
    ],
    wide = z => {
      let i = 0;
      while (i < W.length - 2 && z < W[i + 1][0]) i++;
      const k = min(1, max(0, (W[i][0] - z) / (W[i][0] - W[i + 1][0])));
      return [1, 2, 3].map(q => mix(W[i][q], W[i + 1][q], k));
    };
  // 背甲：一排壓一排，每排錯開半片，後緣翹起磨亮
  const plates = [];
  for (let row = 0; row < 12; row++) {
    const z = mix(-1.14, 1.06, row / 11),
      [y, w, h] = wide(z),
      n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 3.3 + (row % 2 ? 0.19 : 0) * (i < n - 1 ? 1 : 0),
        r = 0.2 * (0.8 + (0.4 * w) / 0.68) * (1 - 0.12 * abs(a));
      plates.push(scute(r, sin(a) * w * 1.01, y + cos(a) * h * 1.0, z, -0.36, -a, A[(row * 2 + i) % 3], 1.5, 0.3));
    }
  }
  return curl(
    crawler({
      ...o,
      ember: false, high: 0.78, neck: [0.06, 1.06],
      body: [hull(W, HIDE, BELLY, { nu: 20, nv: 22, belly: 0.82, wart: 0.02 }), ...plates],
      // 尖長的嘴、額頭一片盾、兩側小耳
      skull: [
        hull(
          [
            [-0.16, 0.02, 0.28, 0.25],
            [0.08, 0.04, 0.29, 0.24],
            [0.28, 0.02, 0.23, 0.185],
            [0.48, -0.03, 0.16, 0.125],
            [0.66, -0.06, 0.115, 0.09],
            [0.82, -0.075, 0.09, 0.07],
            [0.88, -0.08, 0.045, 0.036],
          ],
          HIDE,
          BELLY,
          { nu: 20, nv: 22, belly: 0.8, wart: 0.02, seed: 2 },
        ),
        scute(0.26, 0, 0.16, 0.08, 0.12, 0, A[1], 1.35, 0.36),
        scute(0.17, 0, 0.12, 0.34, 0.3, 0, A[0], 1.4, 0.34),
        scute(0.1, 0, 0.03, 0.56, 0.28, 0, A[2], 1.6, 0.32),
        ...[-1, 1].flatMap(s => [
          ...eye(0.036, s, 0.205, 0.07, 0.36, '#9af3e6', A[2]),
          scute(0.12, s * 0.2, 0.12, 0.12, 0.1, -s * 0.9, A[2], 1.3),
          ball(0.02, 1, 0.8, 1, s * 0.045, -0.045, 0.85, '#0b0c0e', 6),
          {
            g: new THREE.SphereGeometry(0.075, 9, 6, 0, PI * 2, 0, PI * 0.55).scale(1, 1.2, 0.5),
            m: at(s * 0.24, 0.15, -0.04, -0.5, s * 0.5, -s * 0.8),
            c: HIDE,
          },
        ]),
      ],
      jaw: [
        hull(
          [
            [-0.12, -0.1, 0.2, 0.1],
            [0.12, -0.1, 0.2, 0.09],
            [0.34, -0.105, 0.14, 0.062],
            [0.56, -0.115, 0.095, 0.045],
            [0.74, -0.12, 0.07, 0.034],
            [0.8, -0.12, 0.03, 0.016],
          ],
          '#1c1e23',
          BELLY,
          { nu: 16, nv: 14, belly: 1, seed: 3 },
        ),
        ball(0.05, 0.8, 0.35, 5, 0, -0.055, 0.5, '#7d3f3c', 8),
      ],
      legs: {
        r: 0.2, spread: 0.22, wide: 0.45, at: 0.72, toes: 3, toe: 0.3, fan: 0.42, tone: [HIDE, '#24272d', CLAW],
        plate: s => [
          scute(0.2, s * 0.1, 0.13, 0.02, -0.2, -s * 0.8, A[0], 1.25),
          scute(0.17, s * 0.24, 0.06, 0.02, -0.25, -s * 1.2, A[1], 1.2),
        ],
      },
      tail: {
        n: 5, len: 1.9, from: -1.12,
        part(i) {
          const r = k => 0.36 * pow(1 - (i + k) / 5.7, 0.8),
            l = 1.9 / 5;
          return [
            hull(
              [
                [0.1, 0, r(0), r(0) * 0.85],
                [-l * 0.4, 0, r(0.4), r(0.4) * 0.85],
                [-l - 0.06, 0, r(1.1), r(1.1) * 0.85],
              ],
              HIDE,
              BELLY,
              { nu: 16, nv: 7, belly: 0.8, seed: 5 + i },
            ),
            ...[0.85, 0.35].flatMap((k, j) =>
              [-1.4, -0.7, 0, 0.7, 1.4].map(a =>
                scute(r(k) * 0.74, sin(a) * r(k) * 0.98, cos(a) * r(k) * 0.84, -l * k, -0.42, -a, A[(i + j) % 3], 1.5, 0.32),
              ),
            ),
          ];
        },
      },
    }),
  );
}
// 縮成一顆球滾過去時換上的形狀
function curl(b) {
  const L = [{ g: new THREE.SphereGeometry(0.82, 14, 10), c: '#23262c' }],
    n = 74;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.39996,
      r = Math.sqrt(1 - y * y),
      d = V(cos(a) * r, y, sin(a) * r),
      q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
    L.push({
      g: new THREE.SphereGeometry(0.26, 8, 5, 0, PI * 2, 0, PI / 2).scale(1, 0.62, 1.25),
      m: new THREE.Matrix4().compose(d.multiplyScalar(0.84), q, V(1, 1, 1)),
      c: i % 2 ? '#3a414c' : '#4b5460',
    });
  }
  b.ball = new THREE.Mesh(merge(L), b.m);
  b.ball.visible = false;
  b.root.add(b.ball);
  return b;
}
