// 天空設定與音效檔（TC-17、TC-18）。由正式 Demo 的 tests/assets.test.mjs 複製。
// 2026-12-24：原本的兩條配樂測試檢查 audio/music/ 的三首合成器曲子，那三首已經換成 audio/boss-scores.mjs，所以移到 music.test.mjs，
// 規則不變：通過共用校驗、原創、沒有合唱與鐘聲、不能依序奏出完整的 B–D–E–F♯–A。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { check } from '../../../shared/audio/synth/synth.mjs';
import { validatePreset } from '../../../shared/sky/sky-core.js';
import { skyVariant, SKY_VARIANTS } from '../sky/variants.mjs';

const sky = JSON.parse(readFileSync(new URL('../sky/floor-093.json', import.meta.url), 'utf8')),
  SFX = new URL('../audio/sfx/', import.meta.url),
  sfx = readdirSync(SFX)
    .filter(f => f.endsWith('.json'))
    .map(f => [f, JSON.parse(readFileSync(new URL(f, SFX), 'utf8'))]);

test('天空設定與兩個變體都通過共用校驗', () => {
  assert.equal(sky.floor, 93);
  for (const k of SKY_VARIANTS) assert.deepEqual(validatePreset(skyVariant(sky, k)), [], k);
});
test('平常是鎖在深夜的極夜，有綠紫的細線；沒有登記星座', () => {
  const h = sky.time.lock;
  assert.ok(typeof h === 'number' ? h >= 20 || h <= 3 : ['midnight', 'night'].includes(h), '鎖定時刻 ' + h);
  assert.ok(sky.specials.aurora.intensity > 0);
  assert.ok(!('constellations' in sky));
});
test('第三條血沒有細線、幾乎沒有星光；勝利改成黎明', () => {
  const n = skyVariant(sky, 'night'),
    d = skyVariant(sky, 'dawn');
  assert.equal(n.specials.aurora, null);
  assert.ok(n.stars.brightness <= 0.2);
  assert.equal(n.time.lock, sky.time.lock);
  assert.equal(d.specials.aurora, null);
  assert.equal(d.time.lock, 'dawn');
  assert.throws(() => skyVariant(sky, 'noon'));
  assert.equal(skyVariant(sky, 'base').specials.aurora.intensity, sky.specials.aurora.intensity, '衍生時不能改到原本的設定');
});
test('音效：通過校驗，原創，id 與檔名一致', () => {
  assert.ok(sfx.length >= 8);
  for (const [f, e] of sfx) {
    assert.deepEqual(check(e), [], f);
    assert.equal(e.original, true, f);
    assert.ok(Array.isArray(e.layers) && e.layers.length, f);
    assert.equal(e.id, 'f093-' + f.replace('.json', ''), f);
  }
});
test('團長的貼圖：四張都在、是 WebP、每張不超過 500 KB，署名寫在遊戲裡', () => {
  const dir = new URL('../textures/captain/', import.meta.url),
    list = readdirSync(dir).sort();
  assert.deepEqual(list, ['cloth.webp', 'face-low.webp', 'face-open.webp', 'steel.webp']);
  for (const f of list) {
    const b = readFileSync(new URL(f, dir));
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', f);
    assert.ok(statSync(new URL(f, dir)).size <= 500 * 1024, f);
  }
  const text = readFileSync(new URL('../ui/text.mjs', import.meta.url), 'utf8');
  assert.match(text, /團長的臉、盔甲與布料用了四張貼圖，由 AI 繪圖/);
  assert.match(text, /four textures painted by an AI image tool/);
});
