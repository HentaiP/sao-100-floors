// 英文介面：整合版的字串兩種語言都要有，空甲與花影的招名、提示都要有英文
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
// 瀏覽器裡 /demos/ 與 /proto/ 在同一層；在磁碟上要換成 docs/demos/
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export async function resolve(s, c, n) { const m = /demos\\/floor-093\\/(.*)/.exec(s); return n(m && s.startsWith('.') && !s.includes('docs/') ? new URL('../' + m[1], ${JSON.stringify(import.meta.url)}).href : s, c); }`,
    ),
);
const WILD = Object.values((await import('../field/wild.mjs')).MOVES),
  GOLEM = Object.values((await import('../field/golem.mjs')).G_MOVES);
const { MOVES } = await import('../road/moves.mjs'),
  { MIMIC } = await import('../road/shade.mjs'),
  { MOVES_EN } = await import('../ui/text.mjs'),
  { LANGS } = await import('../ui/i18n.mjs');
test('招名與提示都有英文', () => {
  const miss = [...MOVES, ...Object.values(MIMIC), ...WILD, ...GOLEM]
    .flatMap(m => [m.move, m.tip])
    .filter(s => s && !MOVES_EN[s]);
  assert.deepEqual(miss, []);
});
test('整合版的字串兩種語言都有', () => {
  const [z, e] = [LANGS['zh-Hant'], LANGS.en];
  assert.deepEqual(
    Object.keys(z).filter(k => k.startsWith('w.') && !(k in e)),
    [],
  );
  assert.deepEqual(
    Object.keys(e).filter(k => k.startsWith('w.') && !(k in z)),
    [],
  );
});
test('程式用到的 w.* 都有定義', () => {
  const src = [
    '../zones/avenue.mjs', '../zones/castle.mjs', '../zones/mountain.mjs', '../scene/mountain-map.mjs', '../core/walk-zone.mjs',
    '../game.mjs', '../ui/walk-hud.mjs', '../scene/castle-map.mjs', '../index.html',
  ]
    .map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))
    .join();
  const used = new Set(src.match(/(?<=['"])w\.[A-Za-z0-9]+(?=['"])/g));
  assert.deepEqual(
    [...used].filter(k => !(k in LANGS['zh-Hant'])),
    [],
  );
});
test('立誓的字串兩種語言都有，每條誓約都有名稱、守法、讓步與違誓的說明', async () => {
  const [z, e] = [LANGS['zh-Hant'], LANGS.en],
    { OATHS } = await import('../core/oath.mjs'),
    own = l =>
      Object.keys(l)
        .filter(k => k.startsWith('oath.'))
        .sort();
  assert.deepEqual(own(z), own(e));
  for (const id of OATHS)
    for (const k of [`oath.${id}`, `oath.${id}.keep`, `oath.${id}.give`, `oath.broke.${id}`]) assert.ok(z[k] && e[k], k);
  const src = [
      '../ui/oath.mjs',
      '../zones/castle.mjs',
      '../zones/avenue.mjs',
      '../zones/mountain.mjs',
      '../boss/court.mjs',
      '../index.html',
    ]
      .map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))
      .join(),
    used = src.match(/(?<=['"])oath\.[A-Za-z]+(?=['"])/g);
  assert.ok(used.length > 15);
  assert.deepEqual(
    [...new Set(used)].filter(k => !(k in z)),
    [],
  );
});
test('團長每一招都有名稱、看法、應對與一句提示，兩種語言都有', async () => {
  const { CFG } = await import('../boss/rules/config.mjs');
  for (const l of ['zh-Hant', 'en'])
    for (const k in CFG.moves) {
      if (CFG.moves[k].of && k !== 'riposte') continue;
      if (!CFG.moves[k].of) for (const h of ['move', 'tell', 'how']) assert.ok(LANGS[l][`${h}.${k}`], `${l} ${h}.${k}`);
      if (!['finale', 'wild'].includes(k)) assert.ok(LANGS[l]['tip.' + k], `${l} tip.${k}`);
    }
});
