// 建場景的共用工具（層內共用）：合併形狀、樹枝、畫布貼圖、黑鋼與薄冰的材質、櫻樹、光幕、花燈與晶燈。
// 做法由櫻並木道的場景抽出來，外觀與它一致。所有亂數都由傳入的 rnd 產生，每次載入的場景相同。
import * as THREE from 'three';
import { sin, cos, PI, min, max, pow, hypot, clamp, mix, smooth, hash } from './math.mjs';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    typeof s === 'number' ? V(s, s, s) : s,
  );

// 合併多個形狀成一個，只要一次繪製。list：[{ g, m?（位置矩陣）, c?（頂點色；沒給就用形狀自己的 color） }]
export function merge(list) {
  const P = [],
    N = [],
    T = [],
    C = [],
    I = [],
    tint = list.some(e => e.c || e.g.attributes.color),
    col = new THREE.Color();
  let o = 0;
  for (const { g, m, c } of list) {
    if (m) g.applyMatrix4(m);
    const p = g.attributes.position,
      n = g.attributes.normal,
      t = g.attributes.uv,
      own = c ? null : g.attributes.color;
    if (tint) col.set(c || '#ffffff');
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      T.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
      if (own) C.push(own.getX(i), own.getY(i), own.getZ(i));
      else if (tint) C.push(col.r, col.g, col.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o);
    else for (let i = 0; i < p.count; i++) I.push(i + o);
    o += p.count;
    g.dispose();
  }
  const g = new THREE.BufferGeometry(),
    f = (a, k) => new THREE.Float32BufferAttribute(a, k);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('normal', f(N, 3));
  g.setAttribute('uv', f(T, 2));
  if (tint) g.setAttribute('color', f(C, 3));
  g.setIndex(I);
  return g;
}
// 收集方塊、圓柱、尖塔，最後一次合併。座標是底部中心
export function kit() {
  const list = [],
    add = (g, x, y, z, ry = 0, rz = 0, c) => {
      list.push({ g, m: at(x, y, z, 0, ry, rz), c });
      return k;
    };
  const k = {
    list,
    box: (w, h, d, x, y, z, ry = 0, rz = 0, c) => add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), x, y, z, ry, rz, c),
    tube: (r0, r1, h, x, y, z, n = 8, c) =>
      add(new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0), x, y, z, 0, 0, c),
    spire: (r, h, x, y, z, n = 4, c) =>
      add(new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0), x, y, z, n === 4 ? PI / 4 : 0, 0, c),
    // 尖拱：兩段弧在頂端相接，黑鋼大教堂的窗框、門框、拱廊都用它
    arch(w, h, t, d, x, y, z, ry = 0, c) {
      const s = new THREE.Shape(),
        a = w / 2,
        r = h - a * 1.5;
      s.moveTo(-a, 0);
      s.lineTo(-a, r);
      s.quadraticCurveTo(-a, r + a * 0.95, 0, h);
      s.quadraticCurveTo(a, r + a * 0.95, a, r);
      s.lineTo(a, 0);
      const b = a - t,
        i = new THREE.Path();
      i.moveTo(-b, 0);
      i.lineTo(-b, r);
      i.quadraticCurveTo(-b, r + b * 0.95, 0, h - t * 1.5);
      i.quadraticCurveTo(b, r + b * 0.95, b, r);
      i.lineTo(b, 0);
      s.lineTo(b, 0);
      s.lineTo(b, r);
      s.quadraticCurveTo(b, r + b * 0.95, 0, h - t * 1.5);
      s.quadraticCurveTo(-b, r + b * 0.95, -b, r);
      s.lineTo(-b, 0);
      return add(
        new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -d / 2),
        x,
        y,
        z,
        ry,
        0,
        c,
      );
    },
    mesh: (material, name) => {
      const o = new THREE.Mesh(merge(list), material);
      o.name = name || '';
      return o;
    },
  };
  return k;
}
export function limb(pts, r0, r1, seg, sides, seed) {
  // 樹幹與樹枝：沿曲線由粗變細，表面有瘤
  const c = new THREE.CatmullRomCurve3(pts),
    g = new THREE.TubeGeometry(c, seg, 1, sides, false),
    p = g.attributes.position;
  for (let i = 0, n = 0; i <= seg; i++) {
    const q = c.getPointAt(i / seg),
      r = mix(r0, r1, pow(i / seg, 0.7));
    for (let j = 0; j <= sides; j++, n++) {
      const a = (j / sides) * PI * 2,
        k = r * (1 + 0.14 * sin(a * 2 + i * 0.8 + seed) + 0.09 * sin(a * 3 - i + seed * 2));
      p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, q.y + (p.getY(n) - q.y) * k, q.z + (p.getZ(n) - q.z) * k);
    }
  }
  g.computeVertexNormals();
  return g;
}
// 一朵五瓣櫻：每瓣兩個三角形，瓣尖往內收
export function flower(r) {
  const P = [0, 0, 0],
    N = [0, 0, 1],
    I = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    for (const [b, k, z] of [
      [-0.52, 0.74, 0.2],
      [-0.16, 1, 0.34],
      [0, 0.88, 0.28],
      [0.16, 1, 0.34],
      [0.52, 0.74, 0.2],
    ]) {
      P.push(cos(a + b) * r * k, sin(a + b) * r * k, z * r);
      N.push(cos(a) * 0.3, sin(a) * 0.3, 0.95);
    }
    const o = 1 + i * 5;
    I.push(0, o, o + 1, 0, o + 1, o + 2, 0, o + 2, o + 3, 0, o + 3, o + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
export function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
export function instances(g, m, list, name) {
  const o = new THREE.InstancedMesh(g, m, list.length);
  list.forEach((x, i) => o.setMatrixAt(i, x));
  o.computeBoundingSphere();
  o.name = name || '';
  return o;
}

export const NOISE =
  'uniform float uT; varying vec3 vW; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }';

// 擋在鏡頭和主角中間的東西用細點透掉。在視角座標裡算，實例化的樹也適用。uFocus 是主角的位置
export const seeThroughAt = uFocus => m => {
  const old = m.onBeforeCompile,
    key = m.customProgramCacheKey?.() ?? '';
  m.onBeforeCompile = (q, r) => {
    old?.call(m, q, r);
    q.uniforms.uFocus = uFocus;
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSee;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSee = mvPosition.xyz;');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSee; uniform vec3 uFocus;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
    { vec3 f = (viewMatrix * vec4(uFocus, 1.)).xyz; float k = dot(vSee, f) / dot(f, f), d = length(vSee - f * k); if (k > 0. && k < .94 && smoothstep(1.5, .75, d / mix(.55, 1.15, k)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }`,
      );
  };
  m.customProgramCacheKey = () => key + 'see';
  return m;
};

// 一張地圖一份：共用的時間與亮度，加上各種材質
export function materials({ env }) {
  const uT = { value: 0 },
    uDim = { value: 1 },
    uFocus = { value: V(0, 1, 0) };
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  // 實例化的東西也要算進位置，所以世界座標在這裡自己乘
  const world = q => {
    q.uniforms.uT = uT;
    q.uniforms.uDim = uDim;
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
    #else
      vW = (modelMatrix * vec4(position, 1.)).xyz;
    #endif`,
    );
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDim; ' + NOISE);
  };
  const emit = (m, code, tag) => {
    m.onBeforeCompile = q => {
      world(q);
      q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + code);
    };
    m.customProgramCacheKey = () => tag;
    return m;
  };
  const seeThrough = seeThroughAt(uFocus);
  // 黑鋼：霧黑；上緣積霜，側緣映著極光
  const black = (o = {}) =>
    emit(
      std('#262b35', { roughness: 0.78, metalness: 0.55, envMap: env, envMapIntensity: 1, ...o }),
      `{ vec3 wn = inverseTransformDirection(normal, viewMatrix), v = normalize(cameraPosition - vW); float rim = pow(1. - abs(dot(wn, v)), 2.5), up = smoothstep(.6, 1., wn.y), fr = n2(vW.xz * 3. + vW.y * 2.) * .6 + n2(vW.xz * 9. + vW.y * 7.) * .4;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .58), smoothstep(.35, .75, fr) * (up * .75 + .12)); totalEmissiveRadiance += mix(vec3(.08, .5, .42), vec3(.26, .2, .6), n2(vW.xz * .13 + uT * .05)) * (rim * .55 + abs(wn.x) * .05 + up * .06); }`,
      'w-black',
    );
  // 路面的薄冰映出往北流的極光
  const ice = (map, o = {}) =>
    emit(
      std('#ffffff', { map, roughness: 0.82, metalness: 0.15, envMap: env, envMapIntensity: 0.3, ...o }),
      `{ float a = smoothstep(.4, .62, n2(vW.xz * vec2(.5, .3)) * .55 + n2(vW.xz * 1.9) * .3 + n2(vW.xz * 6.) * .15), q0 = vW.x + sin(vW.z * .08 + uT * .12) * .7, s = pow(n2(vec2(q0 * 1.3, vW.z * .045 - uT * .05)), 2.) * .9 + pow(n2(vec2(q0 * 7., vW.z * .06 + uT * .07)), 4.) * 2.6;
    vec3 v = normalize(cameraPosition - vW); float f = pow(1. - clamp(v.y, 0., 1.), 2.2); totalEmissiveRadiance += mix(vec3(.10, .78, .62), vec3(.45, .28, .95), n2(vW.xz * vec2(.2, .03) + uT * .03)) * a * s * (.12 + f * .8) * .55 * uDim; }`,
      'w-ice',
    );
  return { uT, uDim, uFocus, std, world, emit, seeThrough, black, ice };
}

// 黑鋼石板路：接縫、鉚釘、刮痕、縫裡積的花瓣
export const slabMap = rnd =>
  canvas(512, 1024, (g, w, h) => {
    const rr = (a, b) => a + rnd() * (b - a);
    g.fillStyle = '#05070b';
    g.fillRect(0, 0, w, h);
    for (let y = 0, n = 0; y < h; y += 128, n++)
      for (let x = n % 2 ? -128 : 0; x < w; x += 256) {
        const v = rr(20, 31) | 0;
        g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
        g.fillRect(x + 3, y + 3, 250, 122);
        g.strokeStyle = 'rgba(120,140,165,.28)';
        g.lineWidth = 2;
        g.strokeRect(x + 6, y + 6, 244, 116);
        g.fillStyle = 'rgba(130,150,175,.5)';
        for (const [a, b] of [
          [16, 16],
          [240, 16],
          [16, 112],
          [240, 112],
          [128, 16],
          [128, 112],
        ]) {
          g.beginPath();
          g.arc(x + a, y + b, 3.6, 0, 7);
          g.fill();
        }
      }
    for (let i = 0; i < 420; i++) {
      g.strokeStyle = `rgba(150,170,195,${rr(0.04, 0.16)})`;
      g.lineWidth = 1;
      const x = rr(0, w),
        y = rr(0, h);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rr(-14, 14), y + rr(-40, 40));
      g.stroke();
    }
    for (let i = 0; i < 900; i++) {
      const e = pow(rnd(), 2.4) * 0.5,
        x = (rnd() < 0.5 ? e : 1 - e) * w;
      g.fillStyle = rnd() < 0.6 ? `rgba(196,158,174,${rr(0.2, 0.6)})` : `rgba(206,218,230,${rr(0.12, 0.4)})`;
      g.beginPath();
      g.ellipse(x, rr(0, h), rr(1.5, 4.5), rr(1, 2.6), rr(0, 3), 0, 7);
      g.fill();
    }
  });

// 櫻樹的樹皮。rnd 由地圖給，同一張地圖每次載入都長得一樣
export function barkMap(rnd) {
  const rr = (a, b) => a + rnd() * (b - a);
  const bark = canvas(128, 256, (g, w, h) => {
    g.fillStyle = '#4a4650';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      const v = rr(34, 96) | 0;
      g.fillStyle = `rgba(${v},${v - 3},${v + 5},.5)`;
      g.fillRect(rr(0, w), rr(0, h), rr(6, 34), rr(1, 3));
    }
  });
  bark.repeat.set(2, 3);
  return bark;
}
// 一叢花：畫一次，樹上每一片都用它
export function bloomMaterial(rnd) {
  const rr = (a, b) => a + rnd() * (b - a);
  const map = canvas(256, 256, g => {
    const lump = Array.from({ length: 9 }, () => [rr(62, 194), rr(62, 194), rr(22, 50)]);
    for (let i = 0; i < 230; i++) {
      const l = lump[i % 9],
        a = rr(0, 6.3),
        r = pow(rnd(), 0.7) * l[2],
        t = clamp(rnd() * 0.7 + 0.3 - (l[1] - 128) / 300);
      g.save();
      g.translate(l[0] + cos(a) * r, l[1] + sin(a) * r);
      g.rotate(rr(0, 6.3));
      g.fillStyle = `rgb(${mix(148, 240, t) | 0},${mix(96, 190, t) | 0},${mix(120, 208, t) | 0})`;
      for (let k = 0; k < 5; k++) {
        g.rotate((PI * 2) / 5);
        g.beginPath();
        g.ellipse(0, -4.6, 3, 5, 0, 0, 7);
        g.fill();
      }
      g.restore();
    }
  });
  return new THREE.MeshStandardMaterial({
    map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, emissive: '#d9b3c0', emissiveMap: map, emissiveIntensity: 0.5,
  });
}
// 兩片交叉的紙，法線朝上，整叢花受光才會一致
export function bloomCard() {
  const card = merge([{ g: new THREE.PlaneGeometry(1, 1) }, { g: new THREE.PlaneGeometry(1, 1).rotateY(PI / 2) }]),
    n = card.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6);
  return card;
}

// 櫻樹：n 種樹形、一片花、兩種材質。grow() 把一棵樹的位置加進清單，build() 一次建立
export function cherries({ mats, rnd, kinds = 3 }) {
  const rr = (a, b) => a + rnd() * (b - a),
    bark = barkMap(rnd);
  const wood = mats.seeThrough(mats.std('#a39aa6', { map: bark, emissive: '#2b2a33', emissiveIntensity: 0.5 })),
    shapes = Array.from({ length: kinds }, (_, n) => {
      const list = [],
        tips = [],
        h = rr(2.8, 3.6),
        top = V(rr(-0.4, 0.4), h, rr(-0.4, 0.4));
      list.push({ g: limb([V(0, -0.3, 0), V(-0.15, h * 0.4, 0.1), top], rr(0.38, 0.48), 0.24, 9, 8, n) });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2 + rr(-0.3, 0.3),
          len = rr(2.8, 3.8),
          e = V(top.x + cos(a) * len, h + rr(1.4, 2.9), top.z + sin(a) * len),
          m = V(top.x + cos(a) * len * 0.45, h + rr(1.3, 2.4), top.z + sin(a) * len * 0.4);
        list.push({ g: limb([top, m, e], 0.2, 0.05, 8, 5, i + n) });
        tips.push(m, e, m.clone().lerp(e, 0.5));
        for (let k = 0; k < 2; k++) {
          const b = a + rr(-1, 1),
            l = rr(1, 1.9),
            q = V(m.x + cos(b) * l, m.y + rr(0.3, 1.3), m.z + sin(b) * l);
          list.push({ g: limb([m, q], 0.08, 0.03, 3, 4, k) });
          tips.push(q);
        }
      }
      return { g: merge(list), tips, trees: [] };
    });
  const bloom = mats.seeThrough(bloomMaterial(rnd));
  const card = bloomCard();
  const blooms = [],
    q = V(0, 0, 0);
  let canopy = null;
  return {
    grow(x, z, size = 1, thick = 4.5, y = 0) {
      const s = shapes[Math.floor(rnd() * kinds)],
        m = at(x, y, z, 0, rr(0, 6.3), 0, size);
      s.trees.push(m);
      for (const t of s.tips)
        for (let i = 0; i < thick; i++) {
          q.set(t.x + rr(-0.95, 0.95), t.y + rr(-0.6, 0.7), t.z + rr(-0.95, 0.95)).applyMatrix4(m);
          blooms.push(at(q.x, q.y, q.z, rr(-0.35, 0.35), rr(0, 3), rr(0, 6.3), rr(1.05, 1.85) * size));
        }
    },
    // 遠處的山坡：只有一團花，沒有樹幹
    puff(x, y, z, s) {
      blooms.push(at(x, y, z, rr(-0.3, 0.3), rr(0, 3), rr(0, 6.3), s));
    },
    build(parent) {
      for (const s of shapes) if (s.trees.length) parent.add(instances(s.g, wood, s.trees, 'trees'));
      blooms.sort((a, b) => hash(a.elements[12], a.elements[14]) - hash(b.elements[12], b.elements[14]));
      canopy = instances(card, bloom, blooms, 'blooms');
      parent.add(canopy);
    },
    setBloom(k) {
      if (canopy) canopy.count = Math.floor(canopy.instanceMatrix.count * { bare: 0, low: 0.5, mid: 0.85, high: 1 }[k]);
    },
  };
}

// 頭頂的光幕：一道道往北流。bands：[x, 高度, 幕高, 亮度]
export function auroraRiver({ mats, from, to, squeeze = 0.22, bands }) {
  const { uT, uDim } = mats,
    m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT, uDim },
      vertexShader: `attribute vec2 aR; uniform float uT; varying vec2 vUv; varying vec2 vR; varying float vD;
    void main(){ vUv = uv; vR = aR; vec3 p = position; float k = smoothstep(0., .25, uv.x) * smoothstep(1., .7, uv.x); p.x += (sin(p.z * .021 + uT * .10 + aR.x * 17.) * 15. + sin(p.z * .057 - uT * .16 + aR.x * 5.) * 5.) * k; p.y += sin(p.z * .017 + uT * .07 + aR.x * 9.) * 5. * k; vD = length(p - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader:
        NOISE.replace('varying vec3 vW;', '') +
        `uniform float uDim; varying vec2 vUv, vR; varying float vD; void main(){ float x = vUv.x * 620., y = vUv.y, fine = smoothstep(260., 60., vD);
      float fold = n2(vec2(x * .035 - uT * .09, vR.x * 40.)), ray = mix(.5, n2(vec2(x * .55 + uT * .12, vR.x * 70.)), .35 + .65 * fine), foot = .05 + .14 * n2(vec2(x * .09 + uT * .1, vR.x * 20.));
      float a = smoothstep(foot - .05, foot + .05, y) * (exp(-(y - foot) * 3.4) + .1) * smoothstep(1., .6, y) * (.22 + fold * fold * 1.7) * (.35 + ray * 1.1); a *= smoothstep(0., .05, vUv.x) * smoothstep(1., .93, vUv.x) * smoothstep(14., 45., vD);
      vec3 c = mix(vec3(.12, 1., .68), vec3(.55, .26, 1.), smoothstep(.12, .62, y + (fold - .5) * .3)); gl_FragColor = vec4(c * a * vR.y * mix(.45, 1., uDim), 1.); }`,
    });
  const g = [],
    R = [];
  bands.forEach(([x, y, h, power], i) => {
    const q = new THREE.PlaneGeometry(1, 1, 150, 1),
      p = q.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j) + 0.5;
      p.setXYZ(j, x * mix(1, squeeze, smooth(u)), y + (p.getY(j) + 0.5) * h, mix(from, to, u));
      R.push(hash(i, 77), power);
    }
    g.push({ g: q });
  });
  const G = merge(g);
  G.setAttribute('aR', new THREE.Float32BufferAttribute(R, 2));
  const o = new THREE.Mesh(G, m);
  o.name = 'aurora-river';
  o.frustumCulled = false;
  return o;
}

/* ---------- 可走的範圍：形狀的聯集。在裡面就不動，走出去就推回最近的邊 ---------- */
// 形狀：{ x0, x1, z0, z1, y?(x,z) } 或 { x, z, r, y? }；障礙：[x, z, r]
export function walkable(shapes, blocks = [], pad = 0.35) {
  const near = (s, x, z, k) => {
    if (s.r) {
      const dx = x - s.x,
        dz = z - s.z,
        d = hypot(dx, dz),
        r = s.r - k;
      return d <= r ? [x, z, 0] : [s.x + (dx / d) * r, s.z + (dz / d) * r, d - r];
    }
    const a = clamp(x, s.x0 + k, s.x1 - k),
      b = clamp(z, s.z0 + k, s.z1 - k);
    return [a, b, hypot(a - x, b - z)];
  };
  const push = p => {
    let hit = null;
    for (const s of shapes) {
      const n = near(s, p.x, p.z, pad);
      if (!hit || n[2] < hit[2]) hit = n;
      if (!hit[2]) break;
    }
    p.x = hit[0];
    p.z = hit[1];
  };
  const limit = p => {
    push(p);
    for (const [x, z, r] of blocks) {
      const R = r + 0.3;
      let dx = p.x - x,
        dz = p.z - z,
        d = hypot(dx, dz);
      if (d >= R) continue;
      const k = R / (d || 1);
      p.x = d ? x + dx * k : x + R;
      p.z = z + dz * k;
      const ox = p.x,
        oz = p.z;
      push(p);
      const ex = p.x - ox,
        ez = p.z - oz,
        e = hypot(ex, ez);
      if (e < 1e-6) continue; // 障礙緊貼邊界：兩邊互推會卡住，改沿著邊界滑出去
      dx = p.x - x;
      dz = p.z - z;
      let tx = -ez / e,
        tz = ex / e,
        c = dx * tx + dz * tz;
      if (c < 0) {
        tx = -tx;
        tz = -tz;
        c = -c;
      }
      d = dx * dx + dz * dz;
      if (d < R * R) {
        const s = -c + Math.sqrt(R * R - d + c * c);
        p.x += tx * s;
        p.z += tz * s;
      }
    }
    push(p);
    return p;
  };
  const inside = (x, z, k = 0) => shapes.some(s => near(s, x, z, k)[2] === 0),
    stand = (x, z) => {
      for (const s of shapes) if (s.y && near(s, x, z, 0)[2] === 0) return s.y(x, z);
      return 0;
    };
  // 鏡頭退到牆裡時往主角縮：沿著主角到鏡頭的線，找最遠還在範圍內的點
  const reach = (px, pz, ex, ez, spare = 1.2) => {
    let k = 1;
    for (; k > 0.3; k -= 0.05) {
      const x = px + (ex - px) * k,
        z = pz + (ez - pz) * k;
      if (shapes.some(s => near(s, x, z, -spare)[2] === 0)) break;
    }
    return k;
  };
  return { limit, inside, stand, reach, shapes };
}
