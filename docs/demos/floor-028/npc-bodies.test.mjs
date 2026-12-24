// 烘好的人物會不會過期卻沒人知道：產生網格的程式改了任何一個函式，指紋都要不同（npc-body.js 的 MAKER）。
// 也真的把這一層的人物做一遍，看現有的檔案是不是每一個都用得上。執行：node docs/demos/floor-028/npc-bodies.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import vm from 'node:vm';

const source = readFileSync(new URL('npc-body.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n').split('// ---------------- 材質')[0];      // 後面是材質與動作，和網格無關
/** 跑一次這支程式，拿到 MAKER。three 只要有版本號。 */
function maker(text, revision = '170') {
  const context = vm.createContext({ THREE: { REVISION: revision } });
  vm.runInContext(`${text.replace(/^import .*$/m, '').replace(/^export /gm, '')}\n;globalThis.out = MAKER;`, context);
  return context.out;
}
const now = maker(source);
assert.match(now, /^[0-9a-f]+$/);
assert.equal(maker(source), now);

// 最外層的每一段：名字 → 程式
const lines = source.split('\n'), parts = new Map();
lines.forEach((line, i) => {
  const name = line.match(/^(?:export )?(?:const|function|class) (\w+)/)?.[1];
  if (!name) return;
  let j = i + 1;
  if (!/;\s*(\/\/.*)?$/.test(line)) while (j < lines.length && !/^[}\]`]/.test(lines[j])) j += 1; else j -= 1;
  parts.set(name, lines.slice(i, j + 1).join('\n'));
});
// 從 Sculpt 的 sculpt、_layers、_push 與基本形出發，往下用到的每一個
const method = (name) => source.match(new RegExp(`^  ${name}\\([^\\n]*\\{(?:[^\\n]*\\}$|[\\s\\S]*?^  \\}$)`, 'm'))[0];
const used = new Set(), visit = (text) => { for (const [name] of parts) if (!used.has(name) && !['Sculpt', 'K', 'MAKER'].includes(name) && new RegExp(`(?<![.\\w'"])${name}(?![\\w'"]|\\s*:)`).test(text)) { used.add(name); visit(parts.get(name)); } };
const roots = ['sculpt', '_layers', '_push'].map(method); roots.forEach(visit); visit('PR');
for (const name of ['PR', 'rotInv', 'clamp', 'smin', 'smax', 'surfaceNets']) assert.ok(used.has(name), `${name} 是產生網格用的`);

for (const name of used) {
  if (name === 'PR') continue;                                 // 一個一個基本形，在下面
  const text = parts.get(name);
  const other = text.startsWith('const') ? text.replace('=> ', '=> /* 改過 */ ') : text.replace('{', '{ /* 改過 */');
  assert.notEqual(other, text, name);
  assert.notEqual(maker(source.replace(text, other)), now, `改了 ${name}，烘好的人物還在用：把它加進 npc-body.js 的 MAKER`);
}
for (const text of [...roots, ...['sph(c, r)', 'ell(c, r, rot)', 'cap(a, b, ra, rb = ra)', 'box(c, h, r = 0.01, rot)'].map((head) => { assert.equal(source.split(`\n  ${head} {`).length, 2, head); return `\n  ${head} {`; })]) {
  assert.notEqual(maker(source.replace(text, text.replace('{', '{ /* 改過 */'))), now, text.slice(0, 40));
}
// 最容易漏的一種：只把轉的方向反過來，形狀的參數都沒變
const back = source.replace('new THREE.Euler(r[0], r[1], r[2])', 'new THREE.Euler(-r[0], r[1], r[2])');
assert.notEqual(back, source); assert.notEqual(maker(back), now);
assert.notEqual(maker(source, '171'), now, '換了 three 的版本');

// 塗色函式：臉上的細花紋取樣取不到，所以程式與它用到的東西都要算進指紋
const people = readFileSync(new URL('npcs.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PAINT = /\(x, y, z, c\) => (\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\})/g;
const paints = ['npcs.js', 'poi.js', 'forest-folk.js'].flatMap((file) => [...readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(PAINT)].map((m) => ({ file, text: m[0], before: m.input.slice(0, m.index), after: m.input.slice(m.index + m[0].length) })));
assert.ok(paints.length > 0);
const from = (text) => new Set((text ?? '').match(/[A-Za-z_$][\w$]*(?:\.\w+)?/g) ?? []), whole = from(people.match(/skinPaint\.from = \[([^\]]*)\]/)?.[1]);
assert.ok(whole.has('o.paint'), '臉的塗色要帶著每個人自己的那一段');
for (const { file, text, before, after } of paints) {
  const name = before.match(/const (\w+) = $/)?.[1], own = from(name && after.match(new RegExp(`\\b${name}\\.from = \\[([^\\]]*)\\]`))?.[1]);
  const inside = new Set(['x', 'y', 'z', 'c', 'Math', 'const', 'if', 'else', ...[...text.matchAll(/(?:const |, )(\w+) = /g)].map((m) => m[1])]);
  for (const [used] of text.replace(/\/\/.*$/gm, '').matchAll(/(?<![\w.$])[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?/g)) {
    const [head] = used.split('.'); if (inside.has(head) || head === '0x') continue;
    assert.ok([used, head].some((u) => own.has(u) || whole.has(u)), `${file}：塗色函式用到 ${used}，要寫進它的 from，不然改了它，烘好的人物還在用`);
  }
}
{ // 只改塗色函式裡的一個數字：不管花紋多細都要認得出來。先用一段固定的，確認光靠取樣是認不出來的；再看現在每個人臉上的
  const Color = class { constructor(v = 0) { this.v = typeof v === 'number' ? v : 0; this.r = this.g = this.b = 0.5; } copy(o) { Object.assign(this, { r: o.r, g: o.g, b: o.b }); return this; } getHex() { return this.v; } setHex() { return this; } offsetHSL() { return this; } lerp(o, t) { this.r += (o.v / 0xffffff - this.r) * t; return this; } multiplyScalar(k) { this.r *= k; this.g *= k; this.b *= k; return this; } };
  const Matrix4 = class { makeRotationFromEuler() { return this; } invert() { return { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] }; } }, one = (name) => people.match(new RegExp(`^function ${name}\\([\\s\\S]*?^\\}|^const ${name} = .*$`, 'm'))[0];
  const key = (paint, headText = one('head')) => { const context = vm.createContext({ THREE: { REVISION: '170', Color, Matrix4, Euler: class {} } });
    vm.runInContext(`${source.replace(/^import .*$/m, '').replace(/^export /gm, '')}\n{ ${one('mixHex')}\n${headText}\nglobalThis.out = head({ skin: 1, brow: 2, paint: ${paint} }).key(0.01); }`, context); return context.out; };
  const fine = '(x, y, z, c) => { if (Math.abs(Math.abs(x) - 0.055) < 0.01 && y > 0.085 && y < 0.105 && z > 0.07) c.multiplyScalar(0.85); }', moved = fine.replace('0.055', '0.05');
  assert.equal(key(fine), key(fine)); assert.notEqual(key(moved), key(fine)); const blind = one('head').replace(/^ *skinPaint\.from.*$/m, ''); assert.equal(key(moved, blind), key(fine, blind), '（少了 from 就認不出來：取樣取不到這麼細的）');
  for (const { text, before } of paints.filter((p) => p.file === 'npcs.js')) {
    const other = text.replace(/\d+\.\d+/, (n) => String(Number(n) + 0.001)); if (other === text || /const (?:skinPaint|patch) = $/.test(before)) continue;      // 這兩個有自己的 from，上面看過了
    assert.notEqual(key(other), key(text), `改了一個數字，烘好的人物還在用：${text.slice(0, 80)}`);
  }
}

// 現有的 npc-bodies.bin 每一個都用得上。各家瀏覽器的 sin、cos 最後一位不同，所以把它撥動一下再做一遍，也要全部用得上
const three = new URL('../floor-041/three.module.min.js', import.meta.url).href;      // 倉庫裡的 three，版本要和這一層用的相同
registerHooks({ resolve: (name, context, next) => (name === 'three' ? { url: three, shortCircuit: true } : name.startsWith('three/addons/') ? { shortCircuit: true,
  url: `data:text/javascript,import * as T from '${three}'; export const mergeGeometries = () => new T.BufferGeometry(), mergeVertices = (g) => g, clone = (o) => o, MeshoptDecoder = {}; export class RGBELoader {} export class GLTFLoader { setMeshoptDecoder() {} loadAsync() { return new Promise(() => {}); } }` } : next(name, context)) });
const picture = { data: new Uint8ClampedArray(4 * 1024 * 1024), width: 1024, height: 1024 }, nothing = () => undefined, paper = new Proxy({}, { set: (t, k, v) => { t[k] = v; return true; },
  get: (t, k) => (k in t ? t[k] : /^(get|create)ImageData$/.test(String(k)) ? () => picture : k === 'measureText' ? () => ({ width: 10 }) : /^create/.test(String(k)) ? () => ({ addColorStop: nothing }) : nothing) });
const tag = () => ({ width: 1, height: 1, style: {}, getContext: () => paper, addEventListener() {}, removeEventListener() {} });
Object.assign(globalThis, { document: { createElement: tag, createElementNS: tag }, location: { search: '' } });
const [T, B, W, N, P, F] = await Promise.all(['three', './npc-body.js', './world.js', './npcs.js', './poi.js', './forest-folk.js'].map((name) => import(name)));
assert.equal(T.REVISION, '170', '第 28 層用 three 0.170');
/** 把這一層的人物都做一遍（和 tools/bake-npcs.mjs 相同），回傳指紋。 */
function everybody() {
  const keys = new Set(), scene = new T.Scene(); B.Sculpt.prototype.mesh = function (step) { keys.add(this.key(step)); return new T.BoxGeometry(); };
  const w = W.buildWorld(scene, { pbrBase: './' }); N.createNpcs(scene, { town: w.town, heightAt: W.heightAt, colliders: w.colliders, boxes: w.boxes, bounds: W.TOWN, onUI() {} });
  P.buildPOI(scene, { colliders: w.colliders, boxes: w.boxes, uTime: { value: 0 } }); F.buildForestFolk(scene, { colliders: w.colliders, boxes: w.boxes });
  return keys;
}
const file = readFileSync(new URL('models/npc-bodies.bin', import.meta.url)), baked = new Set(JSON.parse(file.subarray(8, 8 + file.readUInt32LE(0))).meshes.map((m) => m.key));
const missed = (keys) => [...keys].filter((k) => !baked.has(k)).length, { sin, cos } = Math, bits = new Float64Array(1), raw = new BigInt64Array(bits.buffer);
const nudge = (f) => (x) => { bits[0] = f(x); if (bits[0] !== 0 && Math.abs(bits[0]) < 1) raw[0] += raw[0] & 1n ? 1n : -1n; return bits[0]; };
const all = everybody(); assert.deepEqual([all.size, missed(all)], [baked.size, 0], '有身體用不上烘好的：重烘（tools/bake-npcs.mjs）');
try { Object.assign(Math, { sin: nudge(sin), cos: nudge(cos) }); assert.notEqual(Math.sin(1), sin(1)); assert.equal(missed(everybody()), 0, '換一家瀏覽器就用不上'); } finally { Object.assign(Math, { sin, cos }); }
console.log(`npc-bodies：全部通過（${used.size} 個函式與基本形都算進指紋，${baked.size} 個身體都用得上）`);
process.exit(0);
