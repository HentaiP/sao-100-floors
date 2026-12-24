// 劍壓：她每次出劍，把空中與地上的花瓣往外推開一圈，過一會兒才飄回來。
// 做法是在正式 Demo 的花瓣著色器裡多插一段位移（檔案不動），最多同時三道風。
import * as THREE from 'three';
import { cos, max, exp, sin, min } from '../../core/math.mjs';

const MAX = 3,
  HOME = 'vEdge = m * (1. - smoothstep(w, w + .34, nd))';
const PUSH = `
        for (int i = 0; i < ${MAX}; i++) {
          vec4 g = uGust[i]; if (g.w < .01) continue; vec2 q = p.xz - g.xy; float r = length(q) + .001; vec2 out_ = q / r;
          float side = smoothstep(uAim[i].z - .22, uAim[i].z + .05, dot(out_, uAim[i].xy)), front = smoothstep(g.z + .9, g.z - .1, r), push = g.w * side * front * exp(-max(0., g.z - r) * .32) * (.8 + 1.3 * aA.w);
          p.xz += out_ * push; p.y += push * (ground ? .45 * aB.w : .34 * (aB.z - .2));
        }
        `;

export function createGust(petals) {
  const material = petals.material,
    uGust = { value: Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uAim = { value: Array.from({ length: MAX }, () => new THREE.Vector3(0, 1, -1)) };
  if (!material.vertexShader.includes(HOME)) throw new Error('花瓣著色器改過了，boss/fx/gust.mjs 找不到插入點');
  material.vertexShader = material.vertexShader
    .replace('attribute vec4 aA, aB;', `attribute vec4 aA, aB; uniform vec4 uGust[${MAX}]; uniform vec3 uAim[${MAX}];`)
    .replace(HOME, PUSH + HOME);
  Object.assign(material.uniforms, { uGust, uAim });
  material.needsUpdate = true;
  const winds = uGust.value.map(() => ({ t: 9, reach: 4, power: 0 }));
  return {
    // half：往正面兩側多寬（弧度，PI 是四面八方）；power：推開幾公尺
    blow({ x, z, f = 0, half = 1.2, reach = 5, power = 1, delay = 0 }) {
      const i = winds.reduce((old, w, k) => (w.t > winds[old].t ? k : old), 0),
        g = uGust.value[i],
        a = uAim.value[i];
      winds[i] = { t: -delay, reach, power };
      g.x = x;
      g.y = z;
      a.x = sin(f);
      a.y = cos(f);
      a.z = half > 3 ? -2 : cos(half);
    },
    update(dt) {
      winds.forEach((w, i) => {
        w.t += dt;
        const g = uGust.value[i],
          t = max(0, w.t);
        g.z = 0.6 + w.reach * 1.25 * (1 - exp(-t * 7));
        g.w = w.t < 0 || w.t > 2.4 ? 0 : w.power * min(1, t / 0.05) * exp(-t * 1.5);
      });
    },
    clear() {
      winds.forEach((w, i) => {
        w.t = 9;
        uGust.value[i].w = 0;
      });
    },
  };
}
