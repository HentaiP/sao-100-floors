// 紋理工作執行緒：下載 WebP、產生 mipmap，並即時壓成 BC3（顏色＋粗糙度）與 BC5（法線）。
// 1024² 的一層從 10.7 MB 降到 2.7 MB 顯示記憶體；不支援 S3TC 的裝置改回傳未壓縮 RGBA。
// ai_assisted: true
const cache = new Map();
function ctxFor(n) { let c = cache.get(n); if (!c) { const v = new OffscreenCanvas(n, n); c = v.getContext('2d', { willReadFrequently: true }); cache.set(n, c); } return c; }
async function pixels(url, n) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${res.status} ${url}`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = ctxFor(n); c.globalCompositeOperation = 'copy'; c.imageSmoothingQuality = 'high'; c.drawImage(bmp, 0, 0, n, n); bmp.close(); return c.getImageData(0, 0, n, n).data;
}
function half(src, n) {
  const m = n >> 1, out = new Uint8ClampedArray(m * m * 4), s = n * 4;
  for (let y = 0; y < m; y++) for (let x = 0, o = y * m * 4, i = y * 2 * s; x < m; x++, i += 8) for (let k = 0; k < 4; k++, o++) out[o] = (src[i + k] + src[i + 4 + k] + src[i + s + k] + src[i + s + 4 + k] + 2) >> 2;
  return out;
}
const px = new Uint8Array(64);
function grab(src, n, bx, by) { for (let y = 0, o = 0; y < 4; y++) { let i = ((by + y) * n + bx) * 4; for (let x = 0; x < 16; x++) px[o++] = src[i++]; } }
function alphaBlock(ch, out, o) {
  let a = 255, b = 0; for (let i = ch; i < 64; i += 4) { const v = px[i]; if (v < a) a = v; if (v > b) b = v; }
  out[o] = b; out[o + 1] = a; if (a === b) { out.fill(0, o + 2, o + 8); return; }
  const s = 7 / (b - a); let lo = 0, hi = 0;
  for (let i = 0; i < 16; i++) { const t = ((b - px[i * 4 + ch]) * s + 0.5) | 0, q = t === 0 ? 0 : t === 7 ? 1 : t + 1; if (i < 8) lo |= q << (3 * i); else hi |= q << (3 * (i - 8)); }
  out[o + 2] = lo; out[o + 3] = lo >> 8; out[o + 4] = lo >> 16; out[o + 5] = hi; out[o + 6] = hi >> 8; out[o + 7] = hi >> 16;
}
const to565 = (r, g, b) => (((r * 31 + 127) / 255 | 0) << 11) | (((g * 63 + 127) / 255 | 0) << 5) | ((b * 31 + 127) / 255 | 0);
function colorBlock(out, o) {
  // 主軸投影取端點，再做一次最小平方修正
  let mr = 0, mg = 0, mb = 0; for (let i = 0; i < 64; i += 4) { mr += px[i]; mg += px[i + 1]; mb += px[i + 2]; } mr /= 16; mg /= 16; mb /= 16;
  let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0; for (let i = 0; i < 64; i += 4) { const r = px[i] - mr, g = px[i + 1] - mg, b = px[i + 2] - mb; rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b; }
  let vr = 0.6, vg = 0.7, vb = 0.5; for (let k = 0; k < 3; k++) { const a = rr * vr + rg * vg + rb * vb, b = rg * vr + gg * vg + gb * vb, c = rb * vr + gb * vg + bb * vb, m = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)); if (m < 1e-3) break; vr = a / m; vg = b / m; vb = c / m; }
  let lo = 1e9, hi = -1e9, li = 0, hiI = 0; for (let i = 0; i < 64; i += 4) { const d = px[i] * vr + px[i + 1] * vg + px[i + 2] * vb; if (d < lo) { lo = d; li = i; } if (d > hi) { hi = d; hiI = i; } }
  let r0 = px[hiI], g0 = px[hiI + 1], b0 = px[hiI + 2], r1 = px[li], g1 = px[li + 1], b1 = px[li + 2], c0 = 0, c1 = 0, bits = 0;
  for (let pass = 0; pass < 2; pass++) {
    c0 = to565(r0, g0, b0); c1 = to565(r1, g1, b1); if (c0 < c1) { let t = c0; c0 = c1; c1 = t; t = r0; r0 = r1; r1 = t; t = g0; g0 = g1; g1 = t; t = b0; b0 = b1; b1 = t; }
    if (c0 === c1) { bits = 0; break; }
    const R0 = (c0 >> 11) * 255 / 31, G0 = ((c0 >> 5) & 63) * 255 / 63, B0 = (c0 & 31) * 255 / 31, R1 = (c1 >> 11) * 255 / 31, G1 = ((c1 >> 5) & 63) * 255 / 63, B1 = (c1 & 31) * 255 / 31, dr = R1 - R0, dg = G1 - G0, db = B1 - B0, s = 3 / (dr * dr + dg * dg + db * db); bits = 0;
    let aa = 0, ab = 0, b2 = 0, xr = 0, xg = 0, xb = 0, yr = 0, yg = 0, yb = 0;
    for (let i = 0, k = 0; i < 64; i += 4, k += 2) { let t = ((px[i] - R0) * dr + (px[i + 1] - G0) * dg + (px[i + 2] - B0) * db) * s + 0.5 | 0; t = t < 0 ? 0 : t > 3 ? 3 : t; bits |= (t === 0 ? 0 : t === 3 ? 1 : t + 1) << k; const w = t / 3, u = 1 - w; aa += u * u; ab += u * w; b2 += w * w; xr += u * px[i]; xg += u * px[i + 1]; xb += u * px[i + 2]; yr += w * px[i]; yg += w * px[i + 1]; yb += w * px[i + 2]; }
    if (pass === 0) { const det = aa * b2 - ab * ab; if (Math.abs(det) < 1e-4) break; const f = 1 / det, q = (v) => v < 0 ? 0 : v > 255 ? 255 : v; r0 = q((b2 * xr - ab * yr) * f); g0 = q((b2 * xg - ab * yg) * f); b0 = q((b2 * xb - ab * yb) * f); r1 = q((aa * yr - ab * xr) * f); g1 = q((aa * yg - ab * xg) * f); b1 = q((aa * yb - ab * xb) * f); }
  }
  out[o] = c0; out[o + 1] = c0 >> 8; out[o + 2] = c1; out[o + 3] = c1 >> 8; out[o + 4] = bits; out[o + 5] = bits >> 8; out[o + 6] = bits >> 16; out[o + 7] = bits >>> 24;
}
function encode(src, n, mode) {
  const b = Math.max(1, n >> 2), out = new Uint8Array(b * b * 16); let o = 0;
  if (n < 4) { const pad = new Uint8ClampedArray(64); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let k = 0; k < 4; k++) pad[(y * 4 + x) * 4 + k] = src[((y % n) * n + (x % n)) * 4 + k]; src = pad; n = 4; }
  for (let y = 0; y < b; y++) for (let x = 0; x < b; x++, o += 16) { grab(src, n, x * 4, y * 4); if (mode === 'bc3') { alphaBlock(3, out, o); colorBlock(out, o + 8); } else { alphaBlock(0, out, o); alphaBlock(1, out, o + 8); } }
  return out;
}
self.onmessage = async ({ data: { id, a, n, size, bc } }) => {
  try {
    const [A, N] = await Promise.all([pixels(a, size), pixels(n, size)]);
    // A.a ← 粗糙度（或高度）；N 只留 xy
    for (let i = 0; i < A.length; i += 4) { A[i + 3] = N[i + 2]; }
    const ma = [], mn = []; let sa = A, sn = N, s = size;
    for (;;) { ma.push(bc ? encode(sa, s, 'bc3') : new Uint8Array(sa.buffer.slice(0))); mn.push(bc ? encode(sn, s, 'bc5') : new Uint8Array(sn.buffer.slice(0))); if (s === 1 || (!bc && ma.length === 1)) break; sa = half(sa, s); sn = half(sn, s); s >>= 1; }
    self.postMessage({ id, ma, mn }, [...ma, ...mn].map((x) => x.buffer));
  } catch (e) { self.postMessage({ id, err: String(e) }); }
};
