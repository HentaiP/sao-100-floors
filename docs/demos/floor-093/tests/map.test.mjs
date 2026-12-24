// 平面與動作的規則檢查。node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, BLOCKS, TOMBS, LAMPS, GUARDS, PLACES } from '../scene/castle-map.mjs';
// 和 core/build.mjs 的 walkable 同一套算法的入口：build.mjs 要用 three，這裡用最小替身載入
import { register } from 'node:module';
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export async function resolve(s, c, n) { if (s === 'three') return { url: 'data:text/javascript,export class Vector3{} export class Matrix4{} export class Quaternion{} export class Euler{}', shortCircuit: true }; const m = /^((?:\\.\\.\\/)+)(demos|shared)\\/(.*)$/.exec(s); if (m && c.parentURL?.includes('/self-docs/prototypes/')) return n(new URL('docs/' + m[2] + '/' + m[3], c.parentURL.split('self-docs/')[0]).href, c); return n(s, c); }`,
    ),
  import.meta.url,
);
const { walkable } = await import('../core/build.mjs'),
  area = walkable(SHAPES, BLOCKS);
const reach = (from, to) => {
  const key = (x, z) => x + ',' + z,
    seen = new Set(),
    q = [from.map(Math.round)];
  while (q.length) {
    const [x, z] = q.pop(),
      k = key(x, z);
    if (seen.has(k)) continue;
    seen.add(k);
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (area.inside(x + a, z + b, 0.35)) q.push([x + a, z + b]);
  }
  return seen.has(key(...to.map(Math.round)));
};
test('從階梯出口走得到每個地點', () => {
  for (const [n, p] of Object.entries({ 廣場: [0, 340], 北門: [0, 121], 鍛造區: [-120, 320], 墓園: [95, 210], 望台: [50, 503] }))
    assert.ok(reach([0, 536], p), n);
});
test('走出邊界會被推回範圍內', () => {
  for (let i = 0; i < 4000; i++) {
    const p = { x: Math.sin(i * 12.9) * 160, z: 320 + Math.sin(i * 78.2) * 220 };
    area.limit(p);
    assert.ok(area.inside(p.x, p.z, 0.3), `${p.x},${p.z}`);
  }
});
test('從兩側慢慢走，不會穿過障礙', () => {
  for (const [x, z, r] of BLOCKS)
    for (let a = 0; a < 6.28; a += 0.5) {
      const p = { x: x + Math.cos(a) * (r + 1), z: z + Math.sin(a) * (r + 1) };
      area.limit(p);
      for (let i = 0; i < 40; i++) {
        p.x += (x - p.x) * 0.05;
        p.z += (z - p.z) * 0.05;
        area.limit(p);
      }
      assert.ok(Math.hypot(p.x - x, p.z - z) >= r + 0.1, `${x},${z}`);
    }
});
test('望台走上去會變高，而且沒有落差超過 30 公分', () => {
  let y = area.stand(6, 497);
  assert.equal(y, 0);
  for (let x = 6; x < 60; x += 0.5) {
    const n = area.stand(x, 497);
    assert.ok(Math.abs(n - y) < 0.3, 'x=' + x);
    y = n;
  }
  assert.equal(y, 7);
});
test('十二座碑：六座刻字、六座空白；燈與守軍都不擋在路中央', () => {
  assert.equal(TOMBS.length, 12);
  assert.equal(TOMBS.filter(t => t.carved).length, 6);
  for (const [x, z] of LAMPS) if (Math.abs(x) < 7 && (z > 352 || z < 288)) assert.ok(Math.abs(x) > 4.5);
  for (const [x, z] of GUARDS) assert.ok(area.inside(x, z), `${x},${z}`);
});
test('每個形狀都有地名', () => {
  const ids = new Set(PLACES.map(p => p[0]));
  for (const s of SHAPES) if (!['gate', 'step'].includes(s.id)) assert.ok(ids.has(s.id), s.id);
});
