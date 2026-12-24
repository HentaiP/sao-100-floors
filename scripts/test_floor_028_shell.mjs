// 第 028 層在 The Seed 外殼裡用的檔案：預先下載的網址與真正讀的一致、烘好的人物讀得回來。node scripts/test_floor_028_shell.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import assert from 'node:assert/strict';
const DEMO = new URL('../docs/demos/floor-028/', import.meta.url).pathname, read = (p) => readFileSync(resolve(DEMO, p), 'utf8');
const boot = read('seed-boot.js'), asked = [...boot.matchAll(/'(\.\.?\/[^']+)'/g)].map((m) => m[1]);
for (const u of asked) assert.ok(existsSync(resolve(DEMO, u.split('?')[0])), `預先下載的檔案不存在：${u}`);
const ver = read('../floor-001/glb-rig-loader.js').match(/ASSET_VER\s*=\s*['"]?(\w+)/)[1];      // 第 1 層的模型都帶這個版本號：不一致就會下載兩次
for (const u of asked.filter((x) => /floor-001\/models/.test(x))) assert.ok(u.endsWith(`?v=${ver}`), `${u} 要是 ?v=${ver}`);
// 層主加了模型，載入畫面也要等它（seed-lite.js 的 MODELS）
const glbs = (text, re) => [...text.matchAll(re)].map((m) => m[1]).sort();
assert.deepEqual(glbs(read('seed-lite.js').match(/const MODELS = \[(.*?)\]/s)[1], /'([\w-]+)'/g), glbs(read('tripo-models.js'), /models\/([\w-]+)\.glb'/g));
const { unpack, sum, VERSION } = await import(new URL('npc-bodies.js', new URL('../docs/demos/floor-028/', import.meta.url)));
const file = readFileSync(resolve(DEMO, 'models/npc-bodies.bin')), buf = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const all = unpack(buf(file)), n = file.readUInt32LE(0), head = JSON.parse(file.subarray(8, 8 + n).toString());
assert.equal(all.size, head.meshes.length); let tris = 0;
for (const g of all.values()) { tris += g.index.length / 3; assert.ok(Math.max(...g.index) < g.position.length / 3 && [g.position, g.normal, g.color].every((a) => a.every(Number.isFinite))); }
// 壞掉的檔案：一律丟例外（seed-lite.js 就整批改成現算），不會拿到一半壞的
const make = (change) => {
  const h = structuredClone(head); let d = Buffer.from(file.subarray(8 + n)); d = change(h, d) ?? d;
  const t = Buffer.concat([Buffer.from(JSON.stringify(h)), d]), l = Buffer.alloc(8); l.writeUInt32LE(t.length - d.length); l.writeUInt32LE(sum(t), 4); return Buffer.concat([l, t]);
};
assert.equal(unpack(buf(make(() => {}))).size, all.size);
const bad = { 空的: Buffer.alloc(0), 標頭太長: Buffer.from([255, 255, 255, 127, 0, 0, 0, 0, 0]), 不是JSON: Buffer.from([4, 0, 0, 0, 1, 2, 3, 4, 5]), 截斷: file.subarray(0, file.length - 1000), 標頭改一位: (() => { const x = Buffer.from(file), i = x.indexOf('"ext":') + 6; x[i] ^= 1; return x; })(),
  位元錯: (() => { const x = Buffer.from(file); x[x.length >> 1] ^= 1; return x; })(),
  舊版本: make((h) => { h.v = VERSION - 1; }), 不是陣列: make((h) => { h.meshes = {}; }), 沒有網格: make((h) => { h.meshes = []; }), 多出來: make((h, d) => Buffer.concat([d, Buffer.alloc(9)])) };
for (const [k, v] of [['v', -5], ['v', 1.5], ['v', 1e9], ['i', -3], ['i', 4], ['i', 3e9], ['min', undefined], ['min', [0, null, 0]], ['ext', 0], ['ext', 9.8], ['min', [0, 40, 0]], ['ext', NaN], ['at', 1], ['n', 1e9], ['n', 10], ['key', 7], ['key', head.meshes[1].key]]) bad[`${k}=${v}`] = make((h) => { h.meshes[0][k] = v; });
bad.索引超出 = make((h, d) => { const m = h.meshes[0]; d[m.at + m.v * 15] = 5; });
for (const [name, x] of Object.entries(bad)) assert.throws(() => unpack(buf(x)), undefined, `壞掉的檔案沒有被擋下：${name}`);
// 外殼 10 秒聽不到就當作壞了：接上外殼是第一件要等的事
const main = read('main.js'); const first = main.split('\n').find((l) => !l.startsWith('//') && /\bawait\b/.test(l)); assert.match(first, /seed-link\.js/, '第一個 await 要是接上外殼');
assert.ok(main.indexOf('seedLink.connect(') < main.indexOf("await import('./seed-lite.js')"));
for (const page of ['index.html', 'boss.html']) assert.match(read(page), /<body[^>]*>\n<script src="\.\/seed-boot\.js"><\/script>/, `${page}：seed-boot.js 要是 <body> 裡的第一個`);
console.log(`通過：${asked.length} 個預先下載的檔案、${all.size} 個人物網格（${tris} 個三角形）、${Object.keys(bad).length} 種壞掉的檔案`);
