// 大量靜態物件的批次繪製：同一份幾何、同一個材質，以 multi-draw 一次送出。自行做網格剔除、細節等級與陰影清單。
// ai_assisted: true
import * as THREE from 'three';
import { loadPack } from './pack.js';
const MAXD = 8192;
/** 幾何庫：多個 pack 併成一份 BufferGeometry。models：label → { cls: { off, sc, lods:[{start,count}|null], c:[x,y,z], r } } */
export class KitLibrary {
  constructor(packs) {
    this.urls = packs.map((p) => p.url);
    let nv = 0, ni = 0; for (const p of packs) { nv += p.views[1].length / 4; ni += p.views[5].length; }
    const P = new Uint16Array(nv * 4), N = new Int8Array(nv * 4), U = new Uint16Array(nv * 2), C = new Uint8Array(nv * 4), K = new Uint8Array(nv * 4), I = new Uint32Array(ni); let v = 0, q = 0; this.models = new Map();
    for (const p of packs) {
      P.set(p.views[0], v * 4); N.set(p.views[1], v * 4); U.set(p.views[2], v * 2); C.set(p.views[3], v * 4); K.set(p.views[4], v * 4);
      for (const m of p.items) {
        const a = v + m.v0, s = q + m.i0, src = p.views[5]; for (let k = 0; k < m.ni; k++) I[s + k] = src[m.i0 + k] + a;
        let M = this.models.get(m.label); if (!M) this.models.set(m.label, M = {}); let G = M[m.cls]; if (!G) G = M[m.cls] = { off: m.off, sc: m.sc, lods: [null, null, null], ext: [0, 0, 0] }; G.lods[m.lod] = { start: s * 4, count: m.ni }; for (let k = 0; k < 3; k++) G.ext[k] = Math.max(G.ext[k], m.ext[k] / 65535 * m.sc);
      }
      v += p.views[1].length / 4; q += p.views[5].length;
    }
    for (const M of this.models.values()) for (const G of Object.values(M)) { G.c = G.ext.map((e, k) => G.off[k] + e / 2); G.r = Math.hypot(...G.ext) / 2; }
    const g = this.geometry = new THREE.BufferGeometry(), drop = function () { this.array = null; }; // 上傳後釋放 CPU 副本
    const at = (n, a, s, norm) => { const b = new THREE.BufferAttribute(a, s, norm); b.onUpload(drop); g.setAttribute(n, b); }; at('position', P, 4, true); at('normal', N, 4, true); at('uv', U, 2, true); at('aTint', C, 4, true); at('aKit', K, 4, false); const ix = new THREE.BufferAttribute(I, 1); ix.onUpload(drop); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); this.vertices = nv; this.triangles = ni / 3;
  }
  /** 繪圖環境中斷後 GPU 緩衝會消失，而 CPU 副本已釋放：重新讀檔補回，補好前這個庫的批次不畫。 */
  watch(renderer) {
    if (this.unwatch) return;
    const el = renderer.domElement, on = () => this._reload();
    el.addEventListener('webglcontextrestored', on); this.unwatch = () => el.removeEventListener('webglcontextrestored', on);
  }
  async _reload() {
    const run = this.run = (this.run || 0) + 1; this.loading = true;
    try {
      const fresh = new KitLibrary(await Promise.all(this.urls.map((u) => loadPack(u)))).geometry;
      if (run !== this.run) return;
      for (const [n, a] of Object.entries(this.geometry.attributes)) a.array = fresh.attributes[n].array;
      this.geometry.index.array = fresh.index.array; this.loading = false;
    } catch (err) { console.warn('[Floor015] 外圈模型重新載入失敗', err); }
  }
  dispose() { this.run = (this.run || 0) + 1; this.unwatch?.(); this.geometry.dispose(); }
}
const texSize = (n) => { let s = Math.ceil(Math.sqrt(n * 4) / 4) * 4; return Math.max(s, 4); };
const _m = new THREE.Matrix4(), _q = new THREE.Matrix4(), _v = new THREE.Vector3(), fr = new THREE.Frustum(), _pv = new THREE.Matrix4();
/** 介面與 BatchedMesh 相同的繪製物件；項目於建立時固定，matrix 可逐項更新（dynamic）。 */
export class KitBatch extends THREE.Mesh {
  /** items: [{ m: Matrix4|number[16], n: label, cls, ao, lamp }] */
  constructor(lib, material, items, { cell = 80, cast = true, minPx = 2.6, dynamic = false, name = 'disc-batch' } = {}) {
    super(lib.geometry, material); this.lib = lib; this.name = name; this.isBatchedMesh = true; this.frustumCulled = false; this.castShadow = cast; this.receiveShadow = true; this.matrixAutoUpdate = false; this.dynamic = dynamic; this.minPx = minPx; this.quality = 1; this.shadowR = 90; this.lodBias = 1;
    const n = this.count = items.length, S = texSize(Math.max(1, n)), M = new Float32Array(S * S * 4), cs = Math.ceil(Math.sqrt(Math.max(1, n))), col = new Float32Array(cs * cs * 4);
    this._matricesTexture = new THREE.DataTexture(M, S, S, THREE.RGBAFormat, THREE.FloatType); this._colorsTexture = new THREE.DataTexture(col, cs, cs, THREE.RGBAFormat, THREE.FloatType); this._colorsTexture.colorSpace = THREE.ColorManagement.workingColorSpace;
    this.cx = new Float32Array(n); this.cy = new Float32Array(n); this.cz = new Float32Array(n); this.cr = new Float32Array(n); this.st = new Uint32Array(n * 3); this.ct = new Uint32Array(n * 3); this.items = dynamic ? items : null; this.pre = dynamic ? new Array(n) : null;
    const list = this._list('main'), sh = this._list('shadow'); this.lists = { main: list, shadow: sh }; this._multiDrawInstances = null; this._bind(list); const grid = new Map();
    for (let i = 0; i < n; i++) {
      const it = items[i], G = lib.models.get(it.n)[it.cls]; this._pre(G, i); _m.fromArray(it.m.elements || it.m); this._put(i, G, _m); col[i * 4] = it.ao ?? 1; col[i * 4 + 1] = it.lamp ?? 0; col[i * 4 + 3] = 1; for (let l = 0; l < 3; l++) { const L = G.lods[l] || G.lods[l - 1] || G.lods[l + 1] || G.lods[2] || G.lods[0]; this.st[i * 3 + l] = L.start; this.ct[i * 3 + l] = L.count; }
      const k = Math.floor(this.cx[i] / cell) * 4096 + Math.floor(this.cz[i] / cell); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(i);
    }
    this._matricesTexture.needsUpdate = this._colorsTexture.needsUpdate = true;
    this.cells = [...grid.values()].map((ids) => { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], big = 0; for (const i of ids) { const r = this.cr[i], p = [this.cx[i], this.cy[i], this.cz[i]]; big = Math.max(big, r); for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], p[k] - r); b[k] = Math.max(b[k], p[k] + r); } } ids.sort((x, y) => this.cr[y] - this.cr[x]); return { ids: Uint32Array.from(ids), s: new THREE.Sphere(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2), big, d: 0 }; });
    this.vis = []; this.stats = { draws: 0, tris: 0 };
  }
  _pre(G, i) { if (this.pre) this.pre[i] = G; }
  _put(i, G, m) { const o = G.off, s = G.sc, M = this._matricesTexture.image.data; _q.makeScale(s, s, s).setPosition(o[0], o[1], o[2]).premultiply(m).toArray(M, i * 16); _v.set(G.c[0], G.c[1], G.c[2]).applyMatrix4(m); this.cx[i] = _v.x; this.cy[i] = _v.y; this.cz[i] = _v.z; this.cr[i] = G.r * m.getMaxScaleOnAxis(); }
  setMatrixAt(i, m) { this._put(i, this.pre[i], m); this._matricesTexture.needsUpdate = true; }
  _list() { const S = Math.ceil(Math.sqrt(Math.min(MAXD, Math.max(1, this.count * 1)))), t = new THREE.DataTexture(new Uint32Array(S * S), S, S, THREE.RedIntegerFormat, THREE.UnsignedIntType); return { starts: new Int32Array(S * S), counts: new Int32Array(S * S), n: 0, cap: S * S, ids: t, tris: 0 }; }
  _bind(l) { this._multiDrawStarts = l.starts; this._multiDrawCounts = l.counts; this._multiDrawCount = l.n; this._indirectTexture = l.ids; }
  /** 每幀一次：依相機重建可見清單 */
  update(camera, h, sunPos) {
    if (this.lib.loading) { this.visible = false; return; }
    const L = this.lists.main, S = this.lists.shadow, p = camera.position, e = camera.matrixWorldInverse; void e; _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(_pv);
    const px = (h / 2) * camera.projectionMatrix.elements[5] * this.quality, k0 = 34 / this.lodBias, k1 = 7 / this.lodBias, vis = this.vis; vis.length = 0; L.n = S.n = 0; L.tris = 0; const shr = this.castShadow ? this.shadowR : 0;
    for (const c of this.cells) { const d = Math.max(0, c.s.center.distanceTo(p) - c.s.radius); c.d = d; c.in = c.big * px > d * this.minPx && fr.intersectsSphere(c.s); if (c.in || d < shr) vis.push(c); }
    vis.sort((a, b) => a.d - b.d);
    for (const c of vis) for (const i of c.ids) {
      const dx = this.cx[i] - p.x, dy = this.cy[i] - p.y, dz = this.cz[i] - p.z, r = this.cr[i], d = Math.sqrt(dx * dx + dy * dy + dz * dz), s = r * px / Math.max(0.5, d - r * 0.8);
      if (s < this.minPx && !this.dynamic) { if (d > c.s.radius * 2 + r) break; continue; } const l = s > k0 * 4 ? 0 : s > k1 * 3 ? 1 : 2;
      if (d - r < shr && s > 9 && S.n < S.cap) { const q = Math.min(2, l + 1); S.starts[S.n] = this.st[i * 3 + q]; S.counts[S.n] = this.ct[i * 3 + q]; S.ids.image.data[S.n++] = i; }
      if (!c.in || L.n >= L.cap) continue; const P = fr.planes; let ok = true; for (let q = 0; q < 6; q++) { const a = P[q], nn = a.normal; if (nn.x * this.cx[i] + nn.y * this.cy[i] + nn.z * this.cz[i] + a.constant < -r) { ok = false; break; } } if (!ok) continue;
      L.starts[L.n] = this.st[i * 3 + l]; L.counts[L.n] = this.ct[i * 3 + l]; L.tris += this.ct[i * 3 + l] / 3; L.ids.image.data[L.n++] = i;
    }
    L.ids.needsUpdate = true; if (shr) S.ids.needsUpdate = true; this.main = camera; this.stats.draws = L.n; this.stats.tris = L.tris; this._bind(L); this.visible = L.n + S.n > 0; void sunPos;
  }
  onBeforeRender(renderer, scene, camera) { this.lib.watch(renderer); this._bind(this.lists.main); if (camera !== this.main) this._multiDrawCount = 0; }
  onBeforeShadow() { this._bind(this.lists.shadow); }
  dispose() { this._matricesTexture.dispose(); this._colorsTexture.dispose(); for (const l of Object.values(this.lists)) l.ids.dispose(); }
}
