// 地圖外圍的地：低矮的雪原與兩道山脊，固定在世界座標上，四張地圖共用。
// 本層的地面本來就一直延伸到幾公里外，只是地圖沒有做那麼遠；城門外、裂谷、南城牆望台會看到缺口。
// 缺口後面是共用天空的外緣（塔外真正的雲海），照塔鐘走，白天是亮的。上游規定樓層不能改它（docs/shared/sky/README.md、#305），
// 所以這裡只補上自己的地形擋住視線，不動天空。
import * as THREE from 'three';
import { sin, cos, PI, min, max, mix, hash } from '../core/math.mjs';

// [近地平線的地面, 腳下深處, 遠的山脊, 近的山脊]
const TONES = {
  night: ['#0b1421', '#05080f', '#0d1826', '#09111b'], dark: ['#070c14', '#030508', '#080e17', '#050910'],
  dawn: ['#3a3231', '#1c1a1d', '#4a3f3d', '#322b2b'],
};
const FAR = 3200,
  NEAR = 2750,
  DEEP = 160, // 地面在多低的地方；要比裂谷還深
  SIDES = 220;
// 山脊的高低：幾個波疊起來，再加一點碎的
const ridge = (i, seed, low, high) => {
  const a = (i / SIDES) * PI * 2,
    w = 0.5 + 0.22 * sin(a * 3 + seed) + 0.16 * sin(a * 7 + seed * 2.3) + 0.12 * sin(a * 17 + seed * 0.7);
  return mix(low, high, min(1, max(0, w + (hash(i % SIDES, seed) - 0.5) * 0.22)));
};
export function createFarLand(scene) {
  const P = [],
    K = [],
    R = [],
    I = [];
  // k：往下看多深（0 是地平線）；r：是哪一道山脊（0 地面、1 遠、2 近）
  const put = (r, a, y, k, kind) => {
    P.push(sin(a) * r, y, cos(a) * r);
    K.push(k);
    R.push(kind);
  };
  const ring = (rows, radius) => {
    const o = P.length / 3,
      n = rows.length;
    for (let i = 0; i <= SIDES; i++)
      for (const [y, k, kind] of rows.map(f => f(i))) put(radius, (i / SIDES) * PI * 2, y, k, kind);
    for (let i = 0; i < SIDES; i++)
      for (let j = 0; j < n - 1; j++) {
        const a = o + i * n + j,
          b = a + n;
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
  };
  ring([() => [-DEEP, 0.2, 0], () => [0, 0, 0], i => [ridge(i, 5, 44, 104), 0, 1]], FAR);
  ring([() => [-DEEP, 0.23, 0], () => [-20, 0.03, 2], i => [ridge(i, 11, 14, 62), 0, 2]], NEAR);
  // 地面：由外往內一圈圈，越靠近腳下越暗
  const o = P.length / 3,
    steps = [FAR, 1600, 900, 640, 0.1];
  for (const r of steps) for (let i = 0; i <= SIDES; i += 4) put(r, (i / SIDES) * PI * 2, -DEEP, min(1, 640 / max(1, r)), 0);
  const m = SIDES / 4 + 1;
  for (let j = 0; j < steps.length - 1; j++)
    for (let i = 0; i < m - 1; i++) {
      const a = o + j * m + i,
        b = a + m;
      I.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry(),
    f = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('aK', f(K, 1));
  g.setAttribute('aR', f(R, 1));
  g.setIndex(I);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: Object.fromEntries(['uA', 'uB', 'uC', 'uD'].map(k => [k, { value: new THREE.Color() }])),
    vertexShader:
      'attribute float aK, aR; varying float vK, vR; void main(){ vK = aK; vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader:
      'uniform vec3 uA, uB, uC, uD; varying float vK, vR; void main(){ vec3 c = mix(uA, uB, vK); c = mix(c, uC, clamp(vR, 0., 1.)); c = mix(c, uD, clamp(vR - 1., 0., 1.)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}',
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'far-land';
  mesh.frustumCulled = false;
  mesh.renderOrder = -70;
  scene.add(mesh);
  let now = '';
  return {
    mesh,
    update(tone = 'night') {
      if (tone === now) return;
      now = tone;
      ['uA', 'uB', 'uC', 'uD'].forEach((k, i) => material.uniforms[k].value.set(TONES[tone][i]));
    },
  };
}
