import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIM_LOCK, BODY, FLASH_LEAD, MINIONS, PARRY_TIME, PARRY_WINDOW, POSES, STRIKE,
  aimAt, attackShape, chargeTouches, createDuelCamera, hitDelay, inShape, parryOpen, phaseData, pushOut, waveHits,
} from '../boss-fight.js';

const KINDS = ['cleave', 'charge', 'slam'];
const contact = BODY.boss + BODY.hero;
const pillars = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
  return { x: Math.cos(a) * 16.8, z: Math.sin(a) * 16.8, r: 1.25 };
});
const SCREENS = { laptop: 1440 / 810, portrait: 540 / 1090, landscape: 844 / 390 };

test('the hero slides around the boss but never ends inside him', () => {
  const hero = { x: 0.3, z: 4 }, boss = { x: 0, z: 0 };
  for (let i = 0; i < 90; i++) {
    hero.z -= 13.8 / 60;
    pushOut(hero, BODY.hero, boss, BODY.boss);
    assert.ok(Math.hypot(hero.x, hero.z) >= contact - 1e-9);
  }
  assert.ok(Math.abs(hero.x) >= contact - 0.05, 'an off-centre dodge slides to the side and past');
  assert.equal(pushOut({ x: 0, z: 0 }, BODY.hero, boss, BODY.boss), true, 'exactly on the centre still resolves');
});

test('every attack has its own mark, windup time and pose', () => {
  assert.equal(new Set(KINDS.map(k => attackShape(k, 1).type)).size, 3);
  for (const phase of [1, 2]) for (const k of KINDS) {
    const w = phaseData(phase).windup[k];
    assert.ok(w >= 0.8 && w <= 1.3, `${k} ${phase}: ${w}`);
  }
  assert.equal(new Set(KINDS.map(k => JSON.stringify(POSES[k]))).size, 3);
});

test('the hit area is the drawn shape', () => {
  const o = { x: 0, z: 0 };
  const arc = attackShape('cleave', 1), lane = attackShape('charge', 1), circle = attackShape('slam', 1);
  assert.ok(inShape(arc, o, 0, { x: 0, z: 4.4 }));
  assert.ok(!inShape(arc, o, 0, { x: 0, z: -2 }), 'behind the boss is safe from the cleave');
  assert.ok(inShape(lane, o, 0, { x: 1.6, z: 4 }));
  assert.ok(!inShape(lane, o, 0, { x: 1.8, z: 4 }), 'a step aside is safe from the charge');
  assert.ok(inShape(circle, o, 0, { x: 0, z: -4 }), 'the slam hits all around');
  // The yaw convention matches the game: forward is (sin, cos).
  assert.ok(inShape(lane, o, Math.PI / 2, { x: 4, z: 0 }));
  assert.ok(!inShape(lane, o, Math.PI / 2, { x: -4, z: 0 }));
});

test('all attacks reach from the nearest distance and from where the boss stops', () => {
  for (const phase of [1, 2]) for (const z of [contact, 4.4]) for (const k of KINDS) {
    const shape = attackShape(k, phase), p = { x: 0, z };
    assert.ok(inShape(shape, { x: 0, z: 0 }, 0, p), `${k} ${phase} ${z}`);
    if (k === 'charge') assert.ok(chargeTouches(shape, { x: 0, z: 0 }, 0, phaseData(phase).speed * STRIKE, p));
  }
});

test('pressing parry on the flash always catches the hit', () => {
  assert.ok(PARRY_WINDOW > FLASH_LEAD && PARRY_TIME >= PARRY_WINDOW);
  for (const phase of [1, 2]) for (const k of KINDS) for (const d of [contact, 3, 4.4]) {
    let left = phaseData(phase).windup[k];
    while (!parryOpen(k, phase, d, left)) left -= 1 / 60;
    assert.ok(left > 0, 'the flash comes before the strike');
    const toHit = left + hitDelay(k, phase, d);
    assert.ok(toHit <= PARRY_WINDOW && toHit >= 0.38, `${k} ${phase} ${d}: ${toHit}`);
  }
});

test('walking sideways after the aim locks leaves the charge lane', () => {
  for (const phase of [1, 2]) assert.ok(7.4 * AIM_LOCK > attackShape('charge', phase).half);
});

const points = (h, b) => [[h.x, 0.1, h.z], [h.x, 1.8, h.z], [b.x, 0.2, b.z], [b.x, 4.5, b.z]];
test('the camera frames hero and boss at every fighting distance on every screen', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) for (const d of [contact, 3, 4.4, 7]) for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, cam = createDuelCamera({ pillars });
    const boss = { x: 3, z: -2 }, hero = { x: 3 + Math.sin(a) * d, z: -2 + Math.cos(a) * d };
    let v;
    for (let k = 0; k < 90; k++) v = cam.update(hero, boss, { fov: 46, aspect, dt: 1 / 60 });
    assert.ok(aimAt(v.position, points(hero, boss), Math.tan(23 * Math.PI / 180), aspect).ok, `${name} ${d} ${i}`);
    assert.ok(Math.hypot(v.position.x - boss.x, v.position.z - boss.z) > BODY.boss + 1);
    assert.ok(Math.hypot(v.position.x, v.position.z) < 21, 'inside the wall');
  }
});

test('the camera does not jump when the hero runs around the boss or along the wall', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) for (const locked of [true, false]) for (const [centre, r] of [[0, 1.9], [0, 18.5], [12, 4]]) {
    const cam = createDuelCamera({ pillars }), boss = { x: centre, z: 0 };
    let prev = null, worst = 0;
    for (let i = 0; i < 900; i++) {
      const a = i / 60 * 7.4 / r, hero = { x: centre + Math.sin(a) * r, z: Math.cos(a) * r };
      const p = cam.update(hero, boss, { fov: 46, aspect, locked, dt: 1 / 60 }).position;
      if (prev) worst = Math.max(worst, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z));
      assert.ok(Math.hypot(p.x, p.z) < 21, 'inside the wall');
      prev = { ...p };
    }
    assert.ok(worst < 1, `${name} ${centre} ${r} moved ${worst.toFixed(2)} m in one frame`);
  }
});

test('the two sentinels stand where they can block', () => {
  for (const m of MINIONS) assert.ok(Math.hypot(m.x, m.z) < 20);
});

test('the shock wave never hurts outside its outer ring, at any step size', () => {
  const maxR = attackShape('slam', 1).wave;
  for (const rate of [24, 30, 60, 144]) {
    const hurts = (d) => { for (let r = 0; r < maxR;) if (waveHits(r += 12.5 / rate, maxR, d)) return true; return false; };
    for (const d of [0.5, 5, maxR - 0.05]) assert.ok(hurts(d), `${rate}/s: ${d} m is inside`);
    for (const d of [maxR + 0.05, maxR + 1.1]) assert.ok(!hurts(d), `${rate}/s: ${d} m is outside`);
  }
});
