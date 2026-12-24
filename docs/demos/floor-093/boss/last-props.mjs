// 最後一擊用的東西：從樹那邊伸過來的主根、根上的裂口、留在裂口前的那把劍。她跪在哪裡每一場不同，所以主根的路線等那一刻才算（lay）。
import * as THREE from 'three';
import { CFG, FINALE } from './rules/config.mjs';
import { PI, sin, cos, atan2, hypot, max, round } from '../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  TRUNK = FINALE.trunk,
  SEGS = 120;
export const ARCH = 1.86; // 裂口離地多高：她跪著，要比她高才看得到

export function createLastProps({ add, cap }) {
  /* ---------- 主根上的裂口、回來找她的主根 ---------- */
  const crack = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 4.2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uP: { value: 0 }, uT: { value: 0 }, uEnd: { value: 0 } },
        vertexShader:
          'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uP, uT, uEnd; varying vec2 vU; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } float n(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
    void main(){ float y = vU.y, x = (vU.x - .5) * 2.6 + (n(y * 7.) - .5) * .55 + (n(y * 23.) - .5) * .16, w = .34 * uP * pow(max(0., sin(3.1416 * y)), .7) * (.7 + .5 * n(y * 11. + 3.)), d = abs(x) - w, core = smoothstep(.02, -.1, d), rim = smoothstep(.1, 0., abs(d)), beat = .75 + .25 * sin(uT * 5.);
      float vein = .45 + .55 * n(y * 31. + x * 9. - uT * .8); vec3 c = mix(vec3(.12, .62, .5), vec3(.62, .95, .78), core * vein) * (core * .85 * beat * vein + rim * .7 + exp(-max(d, 0.) * 5.) * .2 * beat) + uEnd * vec3(1., .85, .7) * exp(-max(d, 0.) * 4.); float edge = smoothstep(.5, .26, abs(vU.x - .5)) * smoothstep(.5, .32, abs(vU.y - .5)); gl_FragColor = vec4(c, clamp(core + rim + exp(-max(d, 0.) * 5.) * .4 + uEnd * exp(-max(d, 0.) * 4.), 0., 1.) * edge * smoothstep(0., .1, uP)); }`,
      }),
    ),
  );
  crack.name = 'root-crack';
  crack.matrixAutoUpdate = false;
  crack.renderOrder = 3;
  // 五條絞在一起的根
  const woodMap = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const q = c.getContext('2d');
    q.fillStyle = '#6b564b';
    q.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 150; i++) {
      const v = (40 + Math.random() * 80) | 0;
      q.strokeStyle = `rgba(${v + 14},${v},${v - 6},.5)`;
      q.lineWidth = 1 + Math.random() * 2.5;
      const y = Math.random() * 128,
        x = Math.random() * 128;
      q.beginPath();
      q.moveTo(x, y);
      q.quadraticCurveTo(x + 25, y + Math.random() * 8 - 4, x + 55, y);
      q.stroke();
    }
    const m = new THREE.CanvasTexture(c);
    m.wrapS = m.wrapT = THREE.RepeatWrapping;
    m.repeat.set(26, 1);
    m.colorSpace = THREE.SRGBColorSpace;
    return m;
  })();
  const boughMat = new THREE.MeshStandardMaterial({
      map: woodMap, bumpMap: woodMap, bumpScale: 3, roughness: 0.9, emissive: '#2f8f80', emissiveMap: woodMap,
      emissiveIntensity: 0.5,
    }),
    bough = add(new THREE.Group()),
    strands = Array.from({ length: 5 }, () => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), boughMat);
      m.frustumCulled = false;
      bough.add(m);
      return m;
    });
  bough.name = 'returning-root';
  // 她跪下的那一刻：主根從樹幹貼著地鑽過來，在她背後拱起，撞進背甲。frame 記住她的位置與朝向，之後的劍、鏡頭都照它擺
  const frame = { x: 0, z: 0, f: 0, spine: null, count: 0 };
  function lay(b) {
    const f = atan2(b.x - TRUNK.x, b.z - TRUNK.z),
      long = hypot(b.x - TRUNK.x, b.z - TRUNK.z),
      // back：她背後幾公尺；side：往旁邊偏多少
      at = (back, y, side = 0) => V(b.x - sin(f) * back + cos(f) * side, y, b.z - cos(f) * back - sin(f) * side),
      n = max(1, round((long - 5) / 3)),
      pts = [at(long + 0.4, 0.5), at(long - 1.1, 1.35, 0.3)];
    for (let i = 0; i < n; i++) {
      const v = (i + 0.5) / n;
      pts.push(at(long - 2.4 - v * (long - 6), 0.16 + 0.3 * (i % 2), 0.55 * sin(i * 2.3 + 1)));
    }
    pts.push(at(3.2, 0.42, 0.24), at(2.4, 1.42, 0.08), at(CFG.root.back, ARCH), at(0.8, 1.55), at(0.16, 1));
    const spine = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    strands.forEach((m, k) => {
      const path = Array.from({ length: 48 }, (_, i) => {
        const v = i / 47,
          a = (k / 5) * PI * 2 + v * long * 1.15,
          d = k ? (0.17 + 0.05 * sin(v * 23 + k)) * (1 - v * 0.35) : 0;
        return spine.getPointAt(v).add(V(cos(a) * d * cos(f), sin(a) * d, -cos(a) * d * sin(f)));
      });
      m.geometry.dispose();
      m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), SEGS, k ? 0.085 + 0.016 * (k % 3) : 0.14, 7);
    });
    Object.assign(frame, { x: b.x, z: b.z, f, spine, count: strands[0].geometry.index.count });
  }
  // 以她為中心、面向天亮那一邊（背對樹）的座標：right 右、front 前
  const spot = (right, y, front, out = V()) =>
    out.set(frame.x + cos(frame.f) * right + sin(frame.f) * front, y, frame.z - sin(frame.f) * right + cos(frame.f) * front);
  const relic = add(cap.second.group.clone());
  relic.name = 'relic-sword';
  relic.traverse(o => {
    o.visible = true;
    if (o.isMesh) o.material = o.material.clone();
  });
  // 破曉色：光從劍格沿著劍身亮到劍尖（uRise 0～1），中線最亮，劍身仍是黑的。這把劍原本的發光貼圖是全黑的，調 emissive 看不到
  const dawn = { uRise: { value: 0 }, uDawn: { value: new THREE.Color('#ff9a5c') } };
  relic.traverse(o => {
    if (!o.isMesh || !o.material.emissiveMap) return;
    o.material.emissiveMap = null;
    o.material.emissive.set('#000000');
    o.material.onBeforeCompile = s => {
      Object.assign(s.uniforms, dawn);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uRise; uniform vec3 uDawn;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float along = vMapUv.y, mid = abs(vMapUv.x * 2. - 1.), lit = smoothstep(along - .02, along + .16, uRise * 1.2);
          totalEmissiveRadiance += lit * (uDawn * (.05 + .75 * exp(-mid * mid * 11.)) + vec3(1., .86, .7) * exp(-mid * mid * 70.) * .8);`,
        );
    };
    o.material.customProgramCacheKey = () => 'relic-dawn';
  });
  const halo = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: dawn,
    vertexShader:
      'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader:
      'uniform float uRise; uniform vec3 uDawn; varying vec2 vUv; void main(){ float x = abs(vUv.x * 2. - 1.), y = vUv.y, on = smoothstep(y - .02, y + .16, uRise * 1.2); gl_FragColor = vec4(uDawn * .2 * exp(-x * x * 7.) * smoothstep(0., .1, y) * smoothstep(1., .8, y) * on, 1.); }',
  });
  for (const r of [0, PI / 2]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.24), halo);
    m.position.y = 0.68;
    m.rotation.y = r;
    m.renderOrder = 1;
    relic.add(m);
  }
  return { bough, strands, frame, lay, spot, crack, relic, dawn };
}
