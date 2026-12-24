// 場景水體：滷水池（半透明、鹽殼斑、漣漪）與落水（捲動條紋）。噴泉、水槽、階梯鹽田與崖頂瀑布共用。
// ai_assisted: true
import * as THREE from 'three';
import { applyAir } from './air.js';
import { waveTexture } from './water.js';
let shared = null; const wv = () => (shared ??= waveTexture(256, 11));
const VTX = (s, extra = '') => s.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec3 vP; varying vec3 vCol; varying vec2 vU;').replace('#include <project_vertex>', /* glsl */`{ vec4 kp = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  kp = batchingMatrix * kp;
#endif
#ifdef USE_INSTANCING
  kp = instanceMatrix * kp;
#endif
  vP = (modelMatrix * kp).xyz; } vCol = aTint.rgb * 2.0; vU = uv * 64.0 - 32.0; ${extra}
#include <project_vertex>`);
/** 滷水池面。頂點色＝水色；uSaltK 控制浮鹽殼 */
export function createPoolMaterial(kitU, { salt = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.07, metalness: 0, transparent: true, depthWrite: false }); m.name = 'disc-pool';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWv: { value: wv() }, uTime: kitU.uTime, uSaltK: { value: salt } }); applyAir(s, 'vP'); s.vertexShader = VTX(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWv; uniform float uTime, uSaltK; varying vec3 vP; varying vec3 vCol; varying vec2 vU; vec3 pN; float pS;')
      .replace('#include <color_fragment>', '').replace('#include <map_fragment>', /* glsl */`{ vec2 w = vP.xz; vec4 a = texture2D(uWv, w * 0.13 + uTime * vec2(0.012, 0.009)), b = texture2D(uWv, w * 0.37 - uTime * vec2(0.021, 0.013)); vec2 q = (a.rg + b.rg - 1.0) * 0.16; pN = normalize(vec3(q.x, 1.0, q.y));
        float n = texture2D(uWv, w * 0.021 + 0.3).b * 0.55 + texture2D(uWv, w * 0.083 + 0.7).b * 0.3 + texture2D(uWv, w * 0.31).b * 0.15; pS = smoothstep(0.55, 0.66, n) * uSaltK; float rim = smoothstep(0.42, 0.56, n) * uSaltK; vec3 deep = vCol * vec3(0.24, 0.38, 0.36), shal = vCol * vec3(0.62, 0.68, 0.64);
        diffuseColor.rgb = mix(mix(deep, shal, rim), vec3(0.78, 0.77, 0.74), pS * 0.9); diffuseColor.a = mix(mix(0.66, 0.60, rim), 0.90, pS); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.07, 0.6, pS);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(mix(pN, vec3(0.0, 1.0, 0.0), pS), 0.0)).xyz);');
  }; m.customProgramCacheKey = () => `f015-disc-pool-${salt}`; return m;
}
/** 落水：uv.y 為沿流向的公尺數 */
export function createFallMaterial(kitU) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'disc-fall';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWv: { value: wv() }, uTime: kitU.uTime }); applyAir(s, 'vP'); s.vertexShader = VTX(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uWv; uniform float uTime; varying vec3 vP; varying vec3 vCol; varying vec2 vU;').replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', /* glsl */`{ float sp = uTime * 0.62; float a = texture2D(uWv, vec2(vU.x * 0.31, vU.y * 0.035 - sp * 0.10)).b, b = texture2D(uWv, vec2(vU.x * 0.93 + 0.4, vU.y * 0.09 - sp * 0.19)).b; float k = smoothstep(0.30, 0.68, a * 0.6 + b * 0.4); diffuseColor.rgb = mix(vCol * vec3(0.42, 0.62, 0.62), vec3(0.93, 0.96, 0.97), k); diffuseColor.a = mix(0.34, 0.95, k); }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.55));');
  }; m.customProgramCacheKey = () => 'f015-disc-fall-1'; return m;
}
