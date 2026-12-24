// 圓盤新增內容的共用材質：一張 texture array 涵蓋木、石、布、金屬，靜態建築與道具可整批繪製。
// 頂點屬性：aTint（色調／2、AO）、aKit（層、鹽霜、燈光烘焙、自發光）。uv 為 u16 正規化，範圍 ±32 tile。
// ai_assisted: true
import * as THREE from 'three';
import { KIT_LAYERS, KIT_INDEX, KIT_CLASS } from './kit-layers.js';
import { applyAir } from './air.js';
export const KIT_UV_RANGE = 64;
export function createKitUniforms() {
  return {
    uKitA: { value: null }, uKitN: { value: null }, uTide: { value: 0.25 }, uLampPower: { value: 0.35 }, uLampColor: { value: new THREE.Color(1.0, 0.56, 0.24) }, uGlow: { value: 1.0 }, uWindowGlow: { value: 0.25 }, uWet: { value: 0 }, uTime: { value: 0 }, uLampP: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uCaveP: { value: new THREE.Vector4(0, -1e4, 0, 1) },
    uKitP: { value: KIT_LAYERS.map((l, i) => new THREE.Vector4(l[2], l[3], l[4], KIT_CLASS[i])) },
  };
}
const VERT_PARS = /* glsl */`
attribute vec4 aTint; attribute vec4 aKit;
varying vec2 vKUv; varying vec4 vKTint; varying vec3 vKMix; flat varying float vKLayer; varying vec3 vKPos; varying vec3 vKNrm;
`;
const VERT_MAIN = /* glsl */`
vKUv = uv * ${KIT_UV_RANGE.toFixed(1)} - ${(KIT_UV_RANGE / 2).toFixed(1)}; vKTint = vec4(aTint.rgb * 2.0, aTint.a); vKMix = aKit.yzw / 255.0; vKLayer = aKit.x;
{ vec4 kp = vec4(transformed, 1.0); vec3 kn = objectNormal;
#ifdef USE_BATCHING
  kp = batchingMatrix * kp; kn = mat3(batchingMatrix) * kn;
#endif
#ifdef USE_INSTANCING
  kp = instanceMatrix * kp; kn = mat3(instanceMatrix) * kn;
#endif
  kp = modelMatrix * kp; vKPos = kp.xyz; vKNrm = mat3(modelMatrix) * kn; }
`;
const FRAG_PARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uKitA; uniform sampler2DArray uKitN; uniform vec4 uKitP[${KIT_LAYERS.length}]; uniform vec3 uLampColor; uniform float uTide, uLampPower, uGlow, uWindowGlow, uWet, uTime; uniform vec4 uLampP[6], uCaveP;
varying vec2 vKUv; varying vec4 vKTint; varying vec3 vKMix; flat varying float vKLayer; varying vec3 vKPos; varying vec3 vKNrm;
float kHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float kNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kHash(i), kHash(i + vec2(1, 0)), f.x), mix(kHash(i + vec2(0, 1)), kHash(i + vec2(1, 1)), f.x), f.y); }
vec3 kPerturb(vec3 eye, vec3 n, vec2 st, vec3 t) {
  vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 s0 = dFdx(st), s1 = dFdy(st); vec3 a = cross(q1, n), b = cross(n, q0); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)); float k = d == 0.0 ? 0.0 : inversesqrt(d);
  return normalize(T * (t.x * k) + B * (t.y * k) + n * t.z);
}
vec4 kAlb; vec3 kTn; float kSalt, kWet, kThin = 0.0; vec3 kGlowC = vec3(0.0); vec2 kInst = vec2(1.0, 0.0); // 逐實例：環境遮蔽、燈光
`;
const FRAG_MAP = /* glsl */`
{
  float kl = floor(vKLayer + 0.5); kAlb = texture(uKitA, vec3(vKUv, kl)); vec2 nxy = texture(uKitN, vec3(vKUv, kl)).rg * 2.0 - 1.0; kTn = vec3(nxy.x, -nxy.y, sqrt(max(0.04, 1.0 - dot(nxy, nxy))));
  vec4 kp = uKitP[int(kl)]; float kr = mix(kp.x, kp.y, kAlb.a); vec3 c = kAlb.rgb * vKTint.rgb;
  float kd = distance(cameraPosition, vKPos), kcl = kp.w; vec3 kN = normalize(vKNrm); vec2 kws = abs(kN.y) > 0.6 ? vKPos.xz : vec2(vKPos.x + vKPos.z, vKPos.y); vec2 kdx = dFdx(vKUv), kdy = dFdy(vKUv);
  // 風化：大尺度明暗、縫隙積垢、石牆雨痕與苔；近看時疊一層細部法線
  if (kcl > 0.5 && kcl < 2.5) {
    float big = kNoise(kws * 0.11 + 3.7) * 0.6 + kNoise(kws * 0.47 + 11.0) * 0.4 - 0.5; c *= 1.0 + big * (kcl < 1.5 ? 0.62 : 0.42); kr = clamp(kr - big * 0.16, 0.05, 1.0); c *= mix(vec3(0.60, 0.57, 0.53), vec3(1.0), smoothstep(0.10, 0.75, vKTint.a));
    if (kcl < 1.5) {
      float side = 1.0 - smoothstep(0.25, 0.65, abs(kN.y)), run = kNoise(vec2((vKPos.x + vKPos.z) * 1.7, vKPos.y * 0.085)) * 0.6 + kNoise(vec2((vKPos.x + vKPos.z) * 4.9, vKPos.y * 0.21)) * 0.4; c *= 1.0 - side * smoothstep(0.46, 0.80, run) * 0.42;
      float mn = kNoise(kws * 1.15 + 7.0) * 0.5 + kNoise(kws * 4.7) * 0.3 + kNoise(kws * 17.0) * 0.2, ms = smoothstep(0.50, 0.74, mn + (1.0 - vKTint.a) * 0.22 + (kN.y - 0.55) * 0.12) * smoothstep(0.15, 0.85, kN.y) * smoothstep(17.8, 20.0, vKPos.y); c = mix(c, vec3(0.062, 0.070, 0.030) * (0.55 + 0.9 * mn), ms * 0.62); kr = mix(kr, 0.95, ms * 0.7); c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.86);
    }
  }
  // 全體色調：石材偏暖、暗部更沉，鉛條窗降低天空藍
  if (kcl > 0.5 && kcl < 1.5) c *= vec3(0.90, 0.855, 0.79); else if (kcl > 1.5 && kcl < 2.5) c *= vec3(0.93, 0.90, 0.87);
  if (vKLayer > 35.5 && vKLayer < 38.5) { float gl = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(gl), c, 0.62) * vec3(0.86, 0.80, 0.70); } // 岩頂草皮壓到和地形草地同一個色調
  if (kl == ${KIT_INDEX.window_leaded.toFixed(1)}) { c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.35) * vec3(0.62, 0.60, 0.54); kr = max(kr, 0.30); }
  if (kd < 9.0 && kcl > 0.5) { vec2 dn = textureGrad(uKitN, vec3(vKUv * 5.3, kl), kdx * 5.3, kdy * 5.3).rg * 2.0 - 1.0; kTn.xy += vec2(dn.x, -dn.y) * 0.42 * (1.0 - kd / 9.0); }
  if (kl == ${KIT_INDEX.crystal.toFixed(1)}) {
    // 水晶：沿視線折射偏移取第二層當作內部紋理，邊緣與內部裂面透光
    vec3 kv = normalize(cameraPosition - vKPos); float nv = clamp(dot(kv, kN), 0.0, 1.0); vec2 off = (kv.xz * vec2(1.0, 0.4) + vec2(0.0, kv.y)) * 0.16; vec3 in1 = textureGrad(uKitA, vec3(vKUv * 0.62 - off, kl), kdx, kdy).rgb, in2 = textureGrad(uKitA, vec3(vKUv * 0.31 - off * 2.2 + 0.37, kl), kdx, kdy).rgb; float depthK = dot(in1 * in2, vec3(0.5)); vec3 tn = vKTint.rgb;
    c = mix(kAlb.rgb, in1, 0.5 * nv) * tn * mix(0.42, 0.80, depthK); kr = mix(0.07, 0.42, kAlb.a); kThin = 0.6; kGlowC = tn * (0.10 + pow(depthK, 2.4) * 1.5 + pow(1.0 - nv, 2.5) * 0.55) * (0.85 + 0.15 * sin(uTime * 0.7 + vKPos.x * 0.21 + vKPos.z * 0.17));
  }
  if (kl == ${KIT_INDEX.fallen_plate.toFixed(1)}) { float on = smoothstep(0.52, 0.66, kNoise(kws * 0.13 + 5.0) * 0.7 + kNoise(kws * 0.031) * 0.3); kGlowC = vec3(0.20, 0.68, 1.0) * (1.0 - smoothstep(0.05, 0.16, kAlb.a)) * on * (0.75 + 0.25 * sin(uTime * 1.3 + vKPos.y * 0.8)); }
  if (kl == ${KIT_INDEX.crest_cloth.toFixed(1)}) c = mix(kAlb.rgb * 0.9, c, smoothstep(0.38, 0.62, kAlb.a));
  // 鹽晶：白色與琥珀色晶塊交錯，表面較亮
  if (kl == ${KIT_INDEX.salt_rock.toFixed(1)}) { vec3 w = vKPos; float a = kNoise(w.xz * 0.31 + w.y * 0.23) * 0.6 + kNoise(vec2(w.x + w.y, w.z - w.y) * 0.83) * 0.4; c = mix(c * vec3(1.06, 1.05, 1.03), c * vec3(1.12, 0.80, 0.55), smoothstep(0.55, 0.8, a) * 0.6); kr = mix(0.16, 0.6, kAlb.a); kThin = 1.0; }
  float up = smoothstep(-0.2, 0.75, kN.y); kSalt = 0.0;
  if (vKMix.x > 0.004) { vec2 sp = abs(vKNrm.y) > 0.6 ? vKPos.xz : vec2(vKPos.x + vKPos.z, vKPos.y); float sn = kNoise(sp * 2.3) * 0.55 + kNoise(sp * 7.1) * 0.3 + kNoise(sp * 19.0) * 0.15; kSalt = smoothstep(1.0 - vKMix.x * 1.15, 1.12 - vKMix.x * 0.95, sn * 0.72 + up * 0.28); vec4 s = texture(uKitA, vec3(sp * 0.42, ${KIT_INDEX.salt_granular.toFixed(1)})); c = mix(c, s.rgb * 0.94, kSalt * 0.92); kr = mix(kr, 0.78, kSalt); kTn = mix(kTn, vec3(0.0, 0.0, 1.0), kSalt * 0.6); }
  // 潮間帶：目前水位以下及飛濺帶變深變亮，18 m 高潮線以下有藻痕
  float wl = uTide + 0.35 + (kNoise(vKPos.xz * 0.9 + vKPos.y) - 0.5) * 0.5; kWet = 1.0 - smoothstep(wl - 0.15, wl + 0.75, vKPos.y); float zone = 1.0 - smoothstep(17.4, 18.9, vKPos.y + (kNoise(vKPos.xz * 1.7) - 0.5) * 0.9); c = mix(c, c * vec3(0.50, 0.55, 0.42), zone * 0.72); kWet = max(kWet, uWet * up * 0.8); c *= mix(1.0, 0.62, kWet); kr = mix(kr, 0.26, kWet * 0.75);
  diffuseColor.rgb = c; kAlb.a = clamp(kr, 0.06, 1.0);
}
`;
export function createKitMaterial(uniforms, { name = 'disc-kit', side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side }); m.name = name;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); applyAir(s, 'vKPos');
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <project_vertex>', `${VERT_MAIN}\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`).replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <color_fragment>', `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )\n kInst = vColor.rg;\n#endif`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kAlb.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uKitP[int(floor(vKLayer + 0.5))].z * (1.0 - kSalt);')
      .replace('#include <normal_fragment_maps>', 'normal = kPerturb(-vViewPosition, normal, vKUv, kTn);')
      .replace('#include <emissivemap_fragment>', /* glsl */`totalEmissiveRadiance += diffuseColor.rgb * uLampColor * (min(1.0, vKMix.y + kInst.y * 0.4) * uLampPower * (3.2 + kThin * 2.4));
        totalEmissiveRadiance += (floor(vKLayer + 0.5) == ${KIT_INDEX.window_leaded.toFixed(1)} ? kAlb.rgb * vec3(1.0, 0.62, 0.26) * uWindowGlow * 3.0 * step(kAlb.a, 0.45) : floor(vKLayer + 0.5) == ${KIT_INDEX.stained_glass.toFixed(1)} ? kAlb.rgb * vec3(1.0, 0.86, 0.66) * (0.10 + uWindowGlow * 2.6) * step(kAlb.a, 0.45) : kThin == 0.6 ? kGlowC * uGlow * 1.15 : diffuseColor.rgb * uGlow * 6.0) * vKMix.z;
        if (kThin != 0.6) totalEmissiveRadiance += kGlowC * uGlow * 1.8;
        { vec3 ln = normalize(vKNrm); float ls = 0.0; for (int i = 0; i < 6; i++) { vec3 ld = uLampP[i].xyz - vKPos; float r2 = dot(ld, ld); if (r2 < 225.0 && uLampP[i].w > 0.0) { float f = 1.0 - r2 / 225.0; ls += uLampP[i].w * f * f / (1.0 + r2 * 0.22) * (0.25 + 0.75 * max(0.0, dot(ln, ld) * inversesqrt(r2 + 0.01))); } } totalEmissiveRadiance += diffuseColor.rgb * uLampColor * ls * uLampPower * 2.4;
          float cw = 1.0 - smoothstep(0.62, 1.0, distance(vKPos, uCaveP.xyz) / uCaveP.w); if (cw > 0.0) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.34, 0.27, 0.21) * cw * mix(vKTint.a, 1.0, 0.7 * smoothstep(0.8, 0.95, ln.y)) * kInst.x * (0.75 + 1.25 * max(ln.y, 0.0)); }`)
      .replace('#include <aomap_fragment>', /* glsl */`{ float ao = vKTint.a * mix(1.0, 0.55, kThin * (1.0 - vKTint.a)) * kInst.x; reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);
        #if defined( USE_ENVMAP ) && defined( STANDARD )
          reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), ao, material.roughness);
        #endif
      }`);
  };
  m.customProgramCacheKey = () => 'f015-disc-kit-10'; return m;
}
/** 將 kit GLB 的一個 mesh 轉成執行期幾何：位置還原成 float32，其餘維持壓縮格式。 */
export function toKitGeometry(mesh) {
  const g = mesh.geometry, src = g.attributes, out = new THREE.BufferGeometry(); mesh.updateWorldMatrix(true, false); const n = src.position.count, p = new Float32Array(n * 3), v = new THREE.Vector3(), M = mesh.matrixWorld;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.position, i).applyMatrix4(M); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; }
  out.setAttribute('position', new THREE.BufferAttribute(p, 3)); const nr = new Int8Array(n * 4); for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.normal, i).normalize(); nr[i * 4] = Math.round(v.x * 127); nr[i * 4 + 1] = Math.round(v.y * 127); nr[i * 4 + 2] = Math.round(v.z * 127); }
  out.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true));
  const u = new Uint16Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = Math.round(src.uv.getX(i) * 65535); u[i * 2 + 1] = Math.round(src.uv.getY(i) * 65535); } out.setAttribute('uv', new THREE.BufferAttribute(u, 2, true));
  const C = src.color, K = src._kit, c = new Uint8Array(n * 4), k = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = Math.round(C.getX(i) * 255); c[i * 4 + 1] = Math.round(C.getY(i) * 255); c[i * 4 + 2] = Math.round(C.getZ(i) * 255); c[i * 4 + 3] = Math.round(C.getW(i) * 255); k[i * 4] = K.getX(i); k[i * 4 + 1] = K.getY(i); k[i * 4 + 2] = K.getZ(i); k[i * 4 + 3] = K.getW(i); }
  out.setAttribute('aTint', new THREE.BufferAttribute(c, 4, true)); out.setAttribute('aKit', new THREE.BufferAttribute(k, 4, false));
  out.setIndex(g.index ? new THREE.BufferAttribute(new Uint32Array(g.index.array), 1) : null); out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}
