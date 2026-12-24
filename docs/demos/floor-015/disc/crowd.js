// 外圈居民：約九百個站位，只畫玩家附近的數十人。骨架動作先烘成貼圖，同一種人一次繪製。
// 模型沿用第 24 層鎮民與共用 NPC（tools 減面後打包成 data/people.bin），不另外下載原始檔。
// ai_assisted: true
import * as THREE from 'three';
import { loadTextureArray } from './tex-array.js';
import { gunzip, walkHeight, fieldHeight, pushOut } from './field.js';
import { treeBlocks } from './flora.js';
import { applyAir } from './air.js';
const SC = 4 / 32767, JW = 54, _p = new Float64Array(2), T2 = Math.PI * 2;
const GUARD = ['gateguard', 'spearman', 'gateguard'], FOLK = ['crowd_f1', 'crowd_m1', 'crowd_f2', 'crowd_m2', 'ferry', 'crowd_m1', 'herbalist', 'crowd_f1'];
const ROLE = { guard: GUARD, merchant: ['merchant', 'alchemist', 'matron', 'merchant', 'baker'], buyer: FOLK, crowd: FOLK, walk: ['crowd_f1', 'crowd_m1', 'ferry', 'crowd_f2', 'crowd_m2', 'merchant', 'herbalist'], porter: ['porter'], farmer: ['crowd_m1', 'herbalist', 'crowd_f1', 'fisher', 'crowd_m2'], elder: ['elder'], matron: ['matron'], fisher: ['fisher'], kid: ['child'], cook: ['baker'], salter: ['crowd_m2', 'fisher', 'crowd_m1', 'crowd_f2'] };
const RAID = new Set(['vanguard', 'southgate', 'northpass', 'beaconhill', 'rivetpost']), RAIDERS = { guard: ['gateguard', 'knight', 'spearman'], crowd: ['knight', 'ranger', 'smith', 'knight'], buyer: ['ranger', 'knight'], walk: ['spearman'], elder: ['knight'], merchant: ['alchemist'] };
const SCENES = new Set(['market', 'plaza', 'saltworks', 'cave']); // 場景模型到齊才放人，免得站在半空中
const CLOTH = [[1, 1, 1], [0.86, 0.80, 0.70], [0.72, 0.78, 0.86], [0.92, 0.74, 0.62], [0.74, 0.82, 0.68], [0.82, 0.72, 0.80], [0.66, 0.66, 0.68], [1.0, 0.90, 0.72]];
const hash = (a, b) => { let h = Math.imul((a * 91) | 0, 374761393) ^ Math.imul((b * 91) | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const VERT = /* glsl */`
attribute vec4 aJ, aW, iP, iA, iB; uniform highp sampler2D uBones; uniform float uJ, uH0, uTime; varying vec2 vUv2; varying vec3 vPw, vCl; varying float vSk;
mat4 bone(float j, float f) { int x = int(j) * 3, y = int(f); vec4 a = texelFetch(uBones, ivec2(x, y), 0), b = texelFetch(uBones, ivec2(x + 1, y), 0), c = texelFetch(uBones, ivec2(x + 2, y), 0); return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0); }
mat4 pose(float f) { return bone(aJ.x, f) * aW.x + bone(aJ.y, f) * aW.y + bone(aJ.z, f) * aW.z + bone(aJ.w, f) * aW.w; }
void person(inout vec3 p, inout vec3 n) {
  p *= ${SC.toExponential(8)};
  if (uJ > 0.5) { mat4 m = pose(iA.x) * (1.0 - iA.z) + pose(iA.y) * iA.z; p = (m * vec4(p, 1.0)).xyz; n = normalize(mat3(m) * n); }
  else { // 沒有骨架的寫實角色：呼吸、重心轉移與轉頭
    float t = uTime + iB.w * 40.0, u = clamp(p.y / uH0, 0.0, 1.0), hd = smoothstep(0.83, 0.90, u), ch = smoothstep(0.55, 0.72, u) * (1.0 - smoothstep(0.80, 0.86, u)); p.z += ch * 0.006 * sin(t * 1.5); p.x += sin(t * 0.43) * 0.022 * u * u; p.z += sin(t * 0.31 + 1.0) * 0.010 * u * u; float a = (sin(t * 0.37) * 0.6 + sin(t * 0.83 + 2.0) * 0.4) * 0.42 * hd, c = cos(a), s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; }
  float c = cos(iP.w), s = sin(iP.w); p *= iB.y; p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; p += iP.xyz; vPw = p; vUv2 = uv; vCl = iB.x < 0.5 ? vec3(1.0) : uCloth[int(iB.x + 0.5)]; vSk = 0.0;
}
`;
export class DiscCrowd {
  constructor(engine, npcs, base, tex) {
    this.engine = engine; this.base = base; this.tex = tex; this.group = new THREE.Group(); this.group.name = 'disc-crowd'; this.ready = false; this.list = npcs.map((q) => Object.assign(q, { r: hash(q.x, q.z), r2: hash(q.z, q.x + 7) })); this.active = []; this._t = -1; this.uPA = { value: null }; this.uPN = { value: null }; this.cap = 44; this.u = { uTime: { value: 0 }, uBones: { value: null }, uCloth: { value: CLOTH.map((c) => new THREE.Vector3(...c)) } };
  }
  async load() {
    const buf = (await gunzip(new URL('people.bin', this.base))).buffer, dv = new DataView(buf), n = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = 4 + n; let rows = 0; for (const h of head) { h.row = rows; rows += h.frames; }
    const bones = new Uint16Array(JW * rows * 4); for (const h of head) if (h.F) { const s = new Uint16Array(buf, B + h.F[0], h.F[1]), w = h.joints * 12; for (let f = 0; f < h.frames; f++) bones.set(s.subarray(f * w, f * w + w), (h.row + f) * JW * 4); }
    const bt = new THREE.DataTexture(bones, JW, rows, THREE.RGBAFormat, THREE.HalfFloatType); bt.needsUpdate = true; this.u.uBones.value = bt; this.names = head.map((h) => `people/${h.name}`); await this._maps(512);
    this.types = {}; head.forEach((h, layer) => { this.types[h.name] = this._type(h, buf, B, layer); }); for (const q of this.list) this._cast(q); this.ready = true; return this;
  }
  async _maps(size) { const tx = await loadTextureArray({ renderer: this.engine.renderer, base: this.tex, names: this.names, size, threads: 3 }), old = this.maps; this.maps = tx; this.uPA.value = tx.albedo; this.uPN.value = tx.normal; old?.albedo.dispose(); old?.normal.dispose(); }
  sharpen() { return this._maps(1024); }
  _cast(q) {
    const raid = RAID.has(q.site) && RAIDERS[q.role], pool = (q.site === 'quenchyard' && (q.role === 'merchant' || q.role === 'crowd') ? ['smith', 'crowd_m2'] : raid) || ROLE[q.role] || FOLK; q.type = q.look || pool[Math.floor(q.r * pool.length) % pool.length]; q.sc = 0.94 + 0.11 * q.r2; q.cloth = q.type.startsWith('crowd') ? Math.floor(q.r2 * CLOTH.length) : 0; q.yaw = q.ry || 0;
  }
  _type(h, buf, B, layer) {
    const A = (T, k, s, norm) => new THREE.BufferAttribute(new T(buf, B + h[k][0], h[k][1]), s, norm), big = h.n > 65535, attrs = { position: A(Int16Array, 'P', 4, false), normal: A(Int8Array, 'N', 4, true), uv: A(Uint16Array, 'U', 2, true), aJ: A(Uint8Array, 'J', 4, false), aW: A(Uint8Array, 'W', 4, true) };
    const uni = { ...this.u, uJ: { value: h.joints }, uH0: { value: h.h }, uPA: this.uPA, uPN: this.uPN, uLayer: { value: layer } }, mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); mat.name = 'disc-crowd'; const real = !h.joints;
    const vs = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uCloth[${CLOTH.length}];\n${VERT}`); };
    mat.onBeforeCompile = (s) => { vs(s); applyAir(s, 'vPw'); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, pp = position; person(pp, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = pp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uPA, uPN; uniform float uLayer, uJ; varying vec2 vUv2; varying vec3 vPw, vCl; float gR2;')
        .replace('#include <map_fragment>', /* glsl */`{ vec4 a = texture(uPA, vec3(vUv2, uLayer)); vec3 c = a.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / max(mx, 0.001), skin = step(c.b, c.g) * step(c.g, c.r) * smoothstep(0.30, 0.42, c.r) * smoothstep(0.12, 0.22, sat) * (1.0 - smoothstep(0.62, 0.78, sat)); float l = dot(c, vec3(0.3, 0.59, 0.11));
          if (uJ > 0.5) { vec3 k = mix(vec3(l), c, 0.62) * vCl * 0.74; k = mix(k, k * 0.72, smoothstep(0.55, 0.9, l)); c = mix(k, c * 0.80, skin); } diffuseColor.rgb = c; gR2 = clamp(a.a, 0.2, 1.0); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR2;')
        .replace('#include <normal_fragment_maps>', real ? /* glsl */`{ vec2 nx = texture(uPN, vec3(vUv2, uLayer)).rg * 2.0 - 1.0; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUv2), s1 = dFdy(vUv2); vec3 a1 = cross(q1, normal), b1 = cross(normal, q0), Tn = a1 * s0.x + b1 * s1.x, Bn = a1 * s0.y + b1 * s1.y; float d1 = max(dot(Tn, Tn), dot(Bn, Bn)), k1 = d1 == 0.0 ? 0.0 : inversesqrt(d1); normal = normalize(Tn * nx.x * k1 - Bn * nx.y * k1 + normal * sqrt(max(0.05, 1.0 - dot(nx, nx)))); }` : ''); };
    mat.customProgramCacheKey = () => `f015-disc-crowd-${real ? 1 : 0}-1`;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (s) => { vs(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, pn = vec3(0.0, 1.0, 0.0); person(transformed, pn);'); if (!/attribute vec2 uv|USE_UV/.test(s.vertexShader)) s.vertexShader = s.vertexShader; }; dm.customProgramCacheKey = () => 'f015-disc-crowd-d-1';
    const cap = 24, lods = ['I0', 'I1'].map((k) => { const g = new THREE.InstancedBufferGeometry(); for (const a in attrs) g.setAttribute(a, attrs[a]); g.setIndex(new THREE.BufferAttribute(new (big ? Uint32Array : Uint16Array)(buf, B + h[k][0], h[k][1]), 1)); const mk = (s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(s, a); return a; }; const o = { P: mk('iP'), A: mk('iA'), B: mk('iB'), n: 0 }; g.instanceCount = 0; const me = o.mesh = new THREE.Mesh(g, mat); me.customDepthMaterial = dm; me.frustumCulled = false; me.castShadow = true; me.receiveShadow = true; me.visible = false; me.name = `disc-crowd-${h.name}-${k}`; me.matrixAutoUpdate = false; this.group.add(me); return o; });
    return { h, lods, cap, mat, dm };
  }
  _free(x, y, z) { const h = walkHeight(x, z, y + 0.7); if (Math.abs(h - y) > 0.55 || (h < 19 && fieldHeight(x, z) < 19 && h - fieldHeight(x, z) < 0.3)) return null; if (pushOut(x, z, h, 0.35, _p) || treeBlocks(x, z, 0.5)) return null; return h; }
  /** 找一段走得通的直線當作巡邏路線 */
  _route(q) {
    q.y0 = walkHeight(q.x, q.z, q.y + 1.0); if (Math.abs(q.y0 - q.y) > 1.6) q.y0 = q.y; q.path = null; if (q.named || q.role !== 'walk' && !(q.role === 'kid' && q.r > 0.4) && !(q.role === 'porter' && q.r2 > 0.5)) return; if (!this.types[q.type].h.clips.Walk) return; let best = null;
    for (let k = 0; k < 8; k++) { const a = (q.ry || 0) + (k * Math.PI) / 8, c = Math.sin(a), s = Math.cos(a), end = [0, 0]; for (const [i, dir] of [[0, 1], [1, -1]]) { let y = q.y0, d = 0; while (d < 11) { const h = this._free(q.x + c * dir * (d + 0.6), y, q.z + s * dir * (d + 0.6)); if (h === null) break; y = h; d += 0.6; } end[i] = Math.max(0, d - 0.6); } const L = end[0] + end[1]; if (!best || L > best.L + 1) best = { L, c, s, e: end }; if (L > 14) break; }
    if (best.L > 3) { q.path = best; q.u = -best.e[1] + q.r * best.L; q.dir = q.r2 > 0.5 ? 1 : -1; q.wait = 0; q.spd = q.role === 'kid' ? 1.9 : 0.95 + 0.35 * q.r2; q.cy = q.y0; }
  }
  _select(px, py, pz) {
    const A = this._cand ??= [], S = this.engine.disc.placer.scenes; A.length = 0; for (const q of this.list) { const d = (q.x - px) ** 2 + (q.z - pz) ** 2; if (d < 5200 && Math.abs(q.y - py) < 40 && (!SCENES.has(q.site) || S[q.site]?.near)) { q.d = d; A.push(q); } else q.on = false; } A.sort((a, b) => a.d - b.d); if (A.length > this.cap) { for (let i = this.cap; i < A.length; i++) A[i].on = false; A.length = this.cap; }
    for (const q of A) if (!q.on) { q.on = true; if (q.path === undefined) this._route(q); q.clip = 'Idle'; q.ct = q.r * 9; } this.active = A;
  }
  update(dt, cam) {
    if (!this.ready) return; const e = this.engine, p = e.playerPos, now = e.elapsed; this.u.uTime.value = now; if (now - this._t > 0.35 || now < this._t) { this._t = now; this._select(p.x, p.y, p.z); } const m = cam.matrixWorldInverse.elements;
    for (const k in this.types) for (const l of this.types[k].lods) l.n = 0;
    for (const q of this.active) {
      const T = this.types[q.type], C = T.h.clips; let x = q.x, y = q.y0, z = q.z, yaw = q.ry || 0, clip = 'Idle', rate = 1; const dx = p.x - (q.wx ?? x), dz = p.z - (q.wz ?? z), pd = Math.hypot(dx, dz), close = pd < 3.2 && Math.abs(p.y - y) < 2.2;
      if (q.path) { const P = q.path; if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) q.dir = -q.dir; } else if (!close || pd > 3) { q.u += q.dir * q.spd * dt; if (q.u > P.e[0]) { q.u = P.e[0]; q.wait = 1.5 + 4 * q.r; } else if (q.u < -P.e[1]) { q.u = -P.e[1]; q.wait = 1.5 + 4 * q.r2; } clip = 'Walk'; rate = q.spd / 1.15; } x = q.x + P.c * q.u; z = q.z + P.s * q.u; const h = walkHeight(x, z, q.cy + 0.8); q.cy += (Math.abs(h - q.cy) < 1.5 ? h - q.cy : 0) * Math.min(1, dt * 12); y = q.cy; yaw = Math.atan2(P.c * q.dir, P.s * q.dir); }
      if (clip === 'Idle' && (close || ((q.role === 'merchant' || q.role === 'crowd' || q.role === 'buyer') && Math.sin(now * 0.21 + q.r * 40) > 0.1)) && C.Talk) clip = 'Talk'; if (close && C.Wave && q.role !== 'guard' && Math.sin(now * 0.5 + q.r * 9) > 0.55) clip = 'Wave'; if (close) yaw = Math.atan2(dx, dz);
      let dy = yaw - q.yaw; dy -= Math.round(dy / T2) * T2; q.yaw += dy * Math.min(1, dt * 5); q.wx = x; q.wz = z; q.wy = y; if (clip !== q.clip && C[clip]) { q.clip = clip; q.ct = clip === 'Idle' ? q.r * 4 : 0; }
      const vz = m[2] * x + m[6] * (y + 1) + m[10] * z + m[14]; if (vz > 4) continue; // 相機後方不送繪製
      const d = Math.hypot(x - cam.position.x, z - cam.position.z), L = T.lods[d < 17 ? 0 : 1]; if (L.n >= T.cap) continue; const o = L.n++ * 4, F = C[q.clip] || C.Idle; let f0 = 0, f1 = 0, fr = 0; if (F) { q.ct += dt * rate; const f = ((q.ct % F[2]) / F[2]) * F[1]; f0 = Math.floor(f); fr = f - f0; f1 = (f0 + 1) % F[1]; f0 += T.h.row + F[0]; f1 += T.h.row + F[0]; }
      const a = L.P.array, b = L.A.array, c = L.B.array; a[o] = x; a[o + 1] = y - 0.01; a[o + 2] = z; a[o + 3] = q.yaw; b[o] = f0; b[o + 1] = f1; b[o + 2] = fr; b[o + 3] = 0; c[o] = q.cloth; c[o + 1] = q.sc; c[o + 2] = 0; c[o + 3] = q.r;
    }
    for (const k in this.types) for (const l of this.types[k].lods) { l.mesh.visible = l.n > 0; l.mesh.geometry.instanceCount = l.n; if (l.n) for (const a of [l.P, l.A, l.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.n * 4); a.needsUpdate = true; } }
  }
  /** 玩家不會穿過人 */
  push(x, z, y, r, out) { let hit = false; for (const q of this.active) { if (q.d > 40 && !q.path) break; const dx = x - (q.wx ?? q.x), dz = z - (q.wz ?? q.z), d = Math.hypot(dx, dz), R = r + 0.30; if (d < R && Math.abs(y - (q.wy ?? q.y)) < 1.4) { const k = d < 1e-3 ? 1 : R / d; out[0] = (q.wx ?? q.x) + (d < 1e-3 ? R : dx * k); out[1] = (q.wz ?? q.z) + dz * k; x = out[0]; z = out[1]; hit = true; } } return hit; }
  setQuality(mode) { this.cap = mode === 'cinema' ? 64 : mode === 'fast' ? 18 : 44; for (const k in this.types || {}) for (const l of this.types[k].lods) l.mesh.castShadow = mode !== 'fast'; }
  dispose() { for (const k in this.types || {}) { const t = this.types[k]; t.mat.dispose(); t.dm.dispose(); for (const l of t.lods) l.mesh.geometry.dispose(); } this.maps?.albedo.dispose(); this.maps?.normal.dispose(); this.u.uBones.value?.dispose(); this.group.removeFromParent(); }
}
