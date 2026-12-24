// 遠景空氣透視：外圈材質共用。核心場景的 FogExp2 會在 400 m 內全白，外圈改用自己的濃度；顏色、日暈與貼水霧沿用 world-grade.js 的共用參數，兩側畫面一致。
// ai_assisted: true
import * as THREE from 'three';
export const airUniforms = { uAir: { value: 1 / 4300 }, uAirMist: { value: 0.5 }, uAirSun: { value: new THREE.Vector3(0.4, 0.5, 0.3).normalize() }, uAirGlow: { value: new THREE.Color(1.0, 0.92, 0.8) }, uAirGlowK: { value: 0.25 }, uCloudT: { value: 0 }, uCloudK: { value: 1 }, uCloudS: { value: [new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0), new THREE.Vector2(1e6, 0)] } };
const pars = (graded) => /* glsl */`uniform float uAir, uAirGlowK, uAirMist; uniform vec3 uAirSun, uAirGlow; uniform float uCloudT, uCloudK; uniform vec2 uCloudS[4];
float cH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1, 0)), f.x), mix(cH(i + vec2(0, 1)), cH(i + vec2(1, 1)), f.x), f.y); }
/** 雲影：大片陽光與陰影掃過高地。核心區與四個主場景保持原本的打光。 */
vec3 cloudShade(vec3 c, vec3 wp) {
  float k = uCloudK * smoothstep(350.0, 700.0, length(wp.xz)); for (int i = 0; i < 4; i++) k *= smoothstep(130.0, 330.0, distance(wp.xz, uCloudS[i])); if (k < 0.01) return c;
  vec2 q = (wp.xz - uAirSun.xz / max(uAirSun.y, 0.2) * wp.y) * 0.00235 + vec2(uCloudT, uCloudT * 0.23); float n = cN(q) * 0.62 + cN(q * 2.7 + 5.1) * 0.27 + cN(q * 7.1 + 2.3) * 0.11, l = smoothstep(0.40, 0.60, n);
  return c * mix(vec3(1.0), mix(vec3(0.70, 0.75, 0.83), vec3(1.16, 1.09, 0.98), l), k);
}
vec3 discAir(vec3 c, vec3 wp, vec3 fogC) {
  vec3 v = wp - cameraPosition; float d = length(v); vec3 r = v / max(d, 1e-3); float low = exp(-max(0.0, wp.y - 18.0) * 0.0035); float f = 1.0 - exp(-pow(d * uAir * mix(0.50, 1.20, low), 1.12));
  #ifdef FOG_EXP2
  float lk = max(0.0, fogDensity - 0.0016) * d; f = 1.0 - (1.0 - f) * exp(-lk * lk); // 鹽沼濃霧：核心區加濃時外圈一起淹沒
  #endif
  ${graded ? `if (fogMist.x > 0.0) { float k = v.y / (fogMist.z * 1.6), run = abs(k) > 0.001 ? (1.0 - exp(-k)) / k : 1.0; float a = fogMist.x * uAirMist * min(d, 1400.0) * exp(-max(cameraPosition.y - fogMist.y, 0.0) / (fogMist.z * 1.6)) * run; f = 1.0 - (1.0 - f) * exp(-min(a, 1.35)); }
  float s = max(dot(r, fogSunDir), 0.0); return mix(c, fogC + fogSunCol * s * s * s, clamp(f, 0.0, 0.97)); }` : `float s = pow(max(dot(r, uAirSun), 0.0), 6.0) * uAirGlowK; return mix(c, mix(fogC, uAirGlow, s), clamp(f, 0.0, 0.96)); }`}
`;
/** 把 three 的霧換成空氣透視；wp 為世界座標變數名稱 */
export function applyAir(shader, wp) {
  Object.assign(shader.uniforms, airUniforms); const graded = Boolean(shader.uniforms.fogSunCol && THREE.ShaderChunk.fog_pars_fragment.includes('fogMist'));
  shader.fragmentShader = shader.fragmentShader.replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>\n${pars(graded)}`).replace('#include <fog_fragment>', `#ifdef USE_FOG\n gl_FragColor.rgb = discAir(cloudShade(gl_FragColor.rgb, ${wp}), ${wp}, fogColor);\n#endif`);
}
