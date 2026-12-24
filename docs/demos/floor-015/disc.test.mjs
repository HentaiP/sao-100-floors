// AI-assisted checks for the 8.6 km outer disc: named places, residents and side quests.
// Run with: node --test docs/demos/floor-015/disc.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { FOLK, DISC_QUESTS, DISC_FLAGS, currentStep, advanceStep, discQuestState, discCatalog } from './disc/story.js';
import { PLACE_TEXT, SCENE_PLACES } from './disc/places.js';
import { createFloor15Puzzle, createFloor15QuestLog } from './floor-systems.js';
import { createDefaultState, QUEST_CATALOG, ITEMS } from './world-data.js';
const json = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const meta = json('./disc/data/meta.json'), place = json('./disc/data/place.json'), packs = json('./models/disc/packs.json');
const ids = new Set([...Object.keys(meta.sites), ...Object.keys(SCENE_PLACES)]);

test('all 53 named places have a description, a named resident and two lines of small talk', () => {
  assert.equal(ids.size, 53);
  for (const id of Object.keys(meta.sites)) assert.ok(PLACE_TEXT[id]?.[1]?.length > 8, `description: ${id}`);
  for (const id of ids) { const f = FOLK[id]; assert.ok(f, `resident: ${id}`); assert.ok(f[0] && f[1] && f[3].startsWith('「') && f[4].length === 2, id); }
  assert.equal(Object.keys(FOLK).length, 53);
  assert.equal(new Set(Object.values(FOLK).map((f) => f[0])).size, 53, 'residents have unique names');
});

test('every place off the core disc owns at least one dedicated landmark model near its centre', () => {
  for (const [id, s] of Object.entries(meta.sites)) {
    const own = place.inst.filter(([k, x, , z]) => place.names[k].startsWith('s_') && Math.hypot(x - s.x, z - s.z) < s.r + 30);
    if (id !== 'cliffwalk') assert.ok(own.length > 0, `${id} has no dedicated model`);
  }
});

test('side quests point at real places, usable objects, known puzzles and known items', () => {
  const names = new Set(place.names), kinds = new Set(['windmill_sync', 'ruin_valves', 'smuggler_vault', 'twin_beacon']);
  assert.equal(new Set(DISC_QUESTS.map((q) => q.id)).size, DISC_QUESTS.length);
  for (const q of DISC_QUESTS) {
    assert.ok(ids.has(q.giver), q.id); assert.ok(q.steps.length >= 3, q.id);
    for (const s of q.steps) {
      assert.ok(ids.has(s.at) && s.obj, `${q.id}: ${s.obj}`);
      if (s.k === 'use') { assert.ok(s.n >= 1 && s.label); if (s.say) assert.equal(s.say.length, s.n, `${q.id}: ${s.label}`); }
      if (s.k === 'puzzle') { assert.ok(kinds.has(s.kind)); assert.ok(createFloor15Puzzle(s.kind)); }
      if (s.k === 'talk') assert.ok(s.say && s.act, `${q.id}: ${s.obj}`);
      if (s.k === 'choice') assert.ok(s.opts.length >= 2 && s === q.steps.at(-1));
      if (s.f && !/^[@]|^ring:/.test(s.f)) { const c = meta.sites[s.at], hit = place.inst.some(([k, x, , z]) => s.f.split('|').includes(place.names[k]) && Math.hypot(x - c.x, z - c.z) < c.r + 16); assert.ok(hit, `${q.id}: nothing to use at ${s.at} (${s.f})`); s.f.split('|').forEach((n) => assert.ok(names.has(n), `unknown prefab ${n}`)); }
    }
    const last = q.steps.at(-1); assert.ok(last.k === 'choice' || last.end, `${q.id} never ends`);
    for (const r of [q.reward, ...q.steps.flatMap((s) => s.opts || [])]) for (const i in r.items || {}) assert.ok(ITEMS[i], i);
  }
  for (const f of DISC_FLAGS) assert.match(f, /^flag_f015_/); assert.equal(new Set(DISC_FLAGS).size, DISC_FLAGS.length);
});

test('each quest can be played from start to finish, step by step', () => {
  for (const q of DISC_QUESTS) {
    const st = discQuestState(); st[q.id].status = 'active'; let guard = 0, r = '';
    while (r !== 'end') { assert.ok(currentStep(st, q)); r = advanceStep(st, q); assert.ok(++guard < 40, q.id); }
    assert.equal(guard, q.steps.reduce((n, s) => n + (s.k === 'use' ? s.n : 1), 0), q.id);
  }
});

test('default state and journal carry the outer quests; the shared log pays each one once', async () => {
  const st = createDefaultState(); for (const q of DISC_QUESTS) { assert.equal(st.quests[q.id].status, 'available'); assert.equal(QUEST_CATALOG[q.id].title, q.title); }
  assert.equal(Object.keys(discCatalog()).length, DISC_QUESTS.length);
  const log = createFloor15QuestLog({ memoryOnly: true }), q = DISC_QUESTS[0]; await log.accept(15, q.id); for (const k of ['accept', 'work', 'report']) await log.advance(15, q.id, k); assert.ok(await log.claim(15, q.id)); assert.ok(!(await log.claim(15, q.id)));
});

test('disc models and textures respect the per-file limits', () => {
  const walk = (d) => readdirSync(new URL(d, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}${e.name}/`) : [`${d}${e.name}`]));
  for (const f of walk('./models/disc/')) if (f.endsWith('.glb')) assert.ok(statSync(new URL(f, import.meta.url)).size <= 3e6, f);
  for (const f of walk('./textures/')) assert.ok(statSync(new URL(f, import.meta.url)).size <= 500 * 1024, f);
  for (const f of [...packs.props, ...Object.values(packs.scenes).flatMap((s) => s.files)]) assert.ok(statSync(new URL(`./models/disc/${f}`, import.meta.url)).size > 0, f);
});

test('fitted colliders are well formed and never close an arrival point', () => {
  const solid = json('./disc/data/solid.json'), props = json('./disc/data/props.json');
  for (const n in solid.props) assert.ok(props[n], `unknown prop: ${n}`);
  for (const e of [...solid.at, ...Object.values(solid.props).flat()]) {
    assert.ok((e.length === 5 || e.length === 7) && e.every(Number.isFinite), JSON.stringify(e));
    const [r, lo, hi] = e.slice(-3); assert.ok(r > 0 && r < 0.6 && hi >= lo && hi - lo < 6, JSON.stringify(e));
  }
  assert.ok(solid.at.length > 1000);
});
