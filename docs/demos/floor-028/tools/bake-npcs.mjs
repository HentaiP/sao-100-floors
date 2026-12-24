// 第 028 層人物的雕塑身體：離線算好、減面，給 The Seed 的外殼用（直接打開這一層時照舊現場算，不讀這個檔案）。
//   在裝了 playwright-core 與 meshoptimizer（MIT，0.22）的資料夾執行：
//   node <repo>/docs/demos/floor-028/tools/bake-npcs.mjs --three <three 0.170 套件的資料夾> [--chrome /usr/bin/chromium] [--mm 1]
//   → docs/demos/floor-028/models/npc-bodies.bin
//   加 --check：不寫檔，整份重算後和檔案逐位元組比（改了 npcs.js、poi.js、forest-folk.js 的人物之後要重烘）。
// 為什麼：16 個人的身體現場取等值面，手機要算 10 秒左右，出來共 100 萬個三角形。減面以幾何誤差為準（頭與手臂較嚴），
// 法線、顏色、材質種類都算進誤差，臉與補丁的花紋留得住。
// 檔案：u32 標頭長度＋u32 總和（後面全部）＋JSON 標頭＋各個網格的位元組流（差分、低高位元組分開，靠網站的 gzip 再壓）。讀法在 npc-bodies.js。
// AI-assisted；人物原作者：@clktease。human_reviewed: false
import { createRequire } from 'module';
import { createServer } from 'http';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, extname, join, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { VERSION, sum, unpack } from '../npc-bodies.js';

const HERE = dirname(fileURLToPath(import.meta.url)), DOCS = resolve(HERE, '../../..'), OUT = join(HERE, '../models/npc-bodies.bin');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const THREE_DIR = resolve(arg('three', 'three')), MM = +arg('mm', 1), CHECK = process.argv.includes('--check');
const need = createRequire(join(process.cwd(), 'x.js'));
const { chromium } = need('playwright-core');

const TYPES = { '.js': 'text/javascript', '.html': 'text/html' };
const server = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/bake.html') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'); return; }
  const f = u.startsWith('/three/') ? join(THREE_DIR, u.slice(7)) : join(DOCS, u);
  if (u.includes('..') || !existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch({ executablePath: arg('chrome', '/usr/bin/chromium'), headless: true, args: ['--disable-gpu'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${server.address().port}/bake.html`);
const list = await page.evaluate(async () => {
  const at = (n) => import(`/demos/floor-028/${n}.js`);
  const T = await import('three'), [B, W, N, P, F] = await Promise.all(['npc-body', 'world', 'npcs', 'poi', 'forest-folk'].map(at));
  const out = new Map(), real = B.Sculpt.prototype.sculpt;
  B.Sculpt.prototype.sculpt = function (step) { const k = this.key(step), g = real.call(this, step); if (!out.has(k)) out.set(k, [step, g]); return g; };
  const scene = new T.Scene(), w = W.buildWorld(scene, { pbrBase: '../floor-001/textures/pbr/' });
  N.createNpcs(scene, { town: w.town, heightAt: W.heightAt, colliders: w.colliders, boxes: w.boxes, bounds: W.TOWN, onUI() {} });
  P.buildPOI(scene, { colliders: w.colliders, boxes: w.boxes, uTime: { value: 0 } });
  F.buildForestFolk(scene, { colliders: w.colliders, boxes: w.boxes });
  const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
  return [...out].map(([key, [step, g]]) => ({ key, step, pos: b64(g.attributes.position.array), nrm: b64(g.attributes.normal.array), col: b64(g.attributes.color.array), kind: b64(g.attributes.aKind.array), idx: b64(new Uint32Array(g.index.array)) }));
});
await browser.close(); server.close();

const lib = (n) => import(pathToFileURL(join(dirname(need.resolve('meshoptimizer/package.json')), n)).href);
const { MeshoptSimplifier: S } = await lib('meshopt_simplifier.module.js'), { MeshoptEncoder: E } = await lib('meshopt_encoder.module.js');
await S.ready; await E.ready; S.useExperimentalFeatures = true;
const arr = (t, C) => { const b = Buffer.from(t, 'base64'); return new C(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const zig = (v) => (v << 1) ^ (v >> 31), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const meshes = [], parts = []; let before = 0, after = 0, size = 0;
for (const e of list) {
  const pos = arr(e.pos, Float32Array), nrm = arr(e.nrm, Float32Array), col = arr(e.col, Float32Array), kind = arr(e.kind, Float32Array), idx = arr(e.idx, Uint32Array), n = pos.length / 3;
  const at = new Float32Array(n * 7), g = (c) => Math.max(0, c) ** 0.45;          // 顏色照人眼的尺度算誤差：縫線、嘴唇、圍裙的邊都是一個一個頂點塗出來的
  for (let i = 0; i < n; i++) at.set([nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], g(col[i * 3]), g(col[i * 3 + 1]), g(col[i * 3 + 2]), kind[i] * 0.3], i * 7);
  const err = MM / 1000 * (e.step < 0.01 ? 0.6 : 1) / S.getScale(pos, 3);
  const [less] = S.simplifyWithAttributes(idx, pos, 3, at, 7, [0.02, 0.02, 0.02, 2, 2, 2, 2], null, 0, err, []);
  const [remap, v] = E.reorderMesh(less, true, true), from = new Uint32Array(v);        // less 也換成新的編號
  remap.forEach((to, i) => { if (to !== 0xffffffff) from[to] = i; });
  before += idx.length / 3; after += less.length / 3;
  const min = [0, 1, 2].map((a) => Math.min(...from.map ? Array.from(from, (i) => pos[i * 3 + a]) : [])), ext = Math.max(...[0, 1, 2].map((a) => Math.max(...Array.from(from, (i) => pos[i * 3 + a])) - min[a]));
  const lo = [], hi = [], small = [];
  for (let a = 0; a < 3; a++) { let last = 0; for (const i of from) { const q = Math.round((pos[i * 3 + a] - min[a]) / ext * 65535), d = zig(q - last) & 0x1ffff; last = q; lo.push(d & 255); hi.push(d >> 8 & 255); small.push(d >> 16); } }
  const oct = [[], []], rgb = [[], [], []], kinds = []; const was = [0, 0, 0, 0, 0];
  for (const i of from) {
    let [x, y, z] = [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l;
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    [x, y].forEach((c, k) => { const q = Math.round(clamp(c, -1, 1) * 127) + 128; oct[k].push((q - was[k]) & 255); was[k] = q; });
    for (let k = 0; k < 3; k++) { const q = Math.round(clamp(col[i * 3 + k], 0, 1) ** (1 / 2.2) * 255); rgb[k].push((q - was[k + 2]) & 255); was[k + 2] = q; }
    kinds.push(kind[i]);
  }
  const tri = []; let top = 0;                                     // 索引：離「目前最大的編號」多遠，變長整數
  for (const i of less) { let d = top - i; if (d === 0) top++; do { tri.push((d & 127) | (d > 127 ? 128 : 0)); d >>>= 7; } while (d); }
  const body = Buffer.from([...lo, ...hi, ...small, ...oct[0], ...oct[1], ...rgb[0], ...rgb[1], ...rgb[2], ...kinds, ...tri]);
  meshes.push({ key: e.key, v, i: less.length, min, ext, at: size, n: body.length }); parts.push(body); size += body.length;
}
const head = Buffer.from(JSON.stringify({ v: VERSION, meshes })), rest = Buffer.concat([head, ...parts]), len = Buffer.alloc(8); len.writeUInt32LE(head.length); len.writeUInt32LE(sum(rest), 4);
const file = Buffer.concat([len, rest]), back = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
if (unpack(back).size !== list.length) throw new Error('讀不回來');
if (CHECK) {                                                   // 整份重算一次，和檔案逐位元組比：形狀、塗色、減面有一點不同都看得出來
  const old = readFileSync(OUT), same = old.equals(file);
  let changed = ''; if (!same) try { const was = unpack(old.buffer.slice(old.byteOffset, old.byteOffset + old.length)), is = unpack(back); changed = `：${[...is].filter(([k, g]) => !was.has(k) || ['position', 'normal', 'color', 'kind', 'index'].some((n) => Buffer.compare(Buffer.from(g[n].buffer), Buffer.from(was.get(k)[n].buffer)))).length} 個雕塑不一樣`; } catch (err) { changed = `：${err.message}`; }
  console.log(same ? `相符：${list.length} 個雕塑` : `要重烘${changed}`);
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, file);
console.log(`${list.length} 個雕塑：${before} → ${after} 個三角形，${(file.length / 1e6).toFixed(2)} MB → ${OUT}`);
