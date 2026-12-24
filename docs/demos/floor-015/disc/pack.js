// 讀取 disc 專用 GLB（EXT_meshopt_compression＋KHR_mesh_quantization）：多個模型共用同一組緩衝，直接併成一份幾何供批次繪製。
// ai_assisted: true
import { MeshoptDecoder } from '../../floor-010/vendor/libs/meshopt_decoder.module.js';
/** 回傳 { views: [P,N,U,C,K,I], items: [{ label, cls, lod, v0, nv, i0, ni, off, sc, ext }] } */
export async function loadPack(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const buf = await r.arrayBuffer(); await MeshoptDecoder.ready;
  const dv = new DataView(buf), n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), base = 28 + n;
  const views = j.bufferViews.map((v) => { const e = v.extensions.EXT_meshopt_compression, out = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, new Uint8Array(buf, base + e.byteOffset, e.byteLength), e.mode, e.filter || 'NONE'); return out; });
  const items = j.nodes.map((nd) => { const p = j.meshes[nd.mesh].primitives[0], a = j.accessors[p.attributes.POSITION], i = j.accessors[p.indices], [label, cls, lod] = nd.name.split('|'); return { label, cls, lod: +lod, v0: (a.byteOffset || 0) / 8, nv: a.count, i0: (i.byteOffset || 0) / 4, ni: i.count, off: nd.translation, sc: nd.scale[0], ext: a.max }; });
  return { views: [new Uint16Array(views[0].buffer), new Int8Array(views[1].buffer), new Uint16Array(views[2].buffer), views[3], views[4], new Uint32Array(views[5].buffer)], items, url };
}
