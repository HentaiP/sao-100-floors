// 紋理陣列：把一組「顏色＋法線」WebP 併成兩張 2D array texture，全部建築與道具共用一個材質、一次繪製。
// ai_assisted: true
import * as THREE from 'three';
export async function loadTextureArray({ renderer, base, names, size = 1024, onProgress = null, anisotropy = 8, threads = 4 }) {
  const ext = renderer.extensions, bc = !!(ext.has('WEBGL_compressed_texture_s3tc') && ext.has('WEBGL_compressed_texture_s3tc_srgb') && ext.has('EXT_texture_compression_rgtc'));
  const px = bc ? size : Math.min(size, 512), n = names.length, workers = Math.max(1, Math.min(threads, (navigator.hardwareConcurrency || 4) - 2)), out = new Array(n);
  // 所有工作一次排進各執行緒的佇列，主執行緒忙著建場景或編譯著色器時壓縮仍會繼續
  const pool = Array.from({ length: Math.min(workers, n) }, () => new Worker(new URL('./tex-worker.js', import.meta.url), { type: 'module' }));
  try {
    await new Promise((resolve, reject) => {
      let done = 0;
      for (const w of pool) { w.onerror = (e) => reject(new Error(e.message || 'texture worker failed')); w.onmessage = ({ data }) => { if (data.err) { reject(new Error(data.err)); return; } out[data.id] = data; done++; onProgress?.(done / n); if (done === n) resolve(); }; }
      names.forEach((name, id) => pool[id % pool.length].postMessage({ id, a: new URL(`${name}_a.webp`, base).href, n: new URL(`${name}_n.webp`, base).href, size: px, bc }));
    });
  } finally { for (const w of pool) w.terminate(); }
  const build = (key, format, colorSpace) => {
    const levels = out[0][key].length, mips = [];
    for (let l = 0; l < levels; l++) { const len = out[0][key][l].length, d = new Uint8Array(len * n), s = Math.max(1, px >> l); for (let i = 0; i < n; i++) { d.set(out[i][key][l], len * i); out[i][key][l] = null; } mips.push({ data: d, width: s, height: s }); }
    let t; if (bc) { t = new THREE.CompressedArrayTexture(mips, px, px, n, format, THREE.UnsignedByteType); } else { t = new THREE.DataArrayTexture(mips[0].data, px, px, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.generateMipmaps = true; }
    t.colorSpace = colorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
  };
  const albedo = build('ma', THREE.RGBA_S3TC_DXT5_Format, THREE.SRGBColorSpace), normal = build('mn', THREE.RED_GREEN_RGTC2_Format, THREE.NoColorSpace);
  albedo.name = 'disc-albedo-rough'; normal.name = 'disc-normal'; return { albedo, normal, compressed: bc, size: px, count: n };
}
