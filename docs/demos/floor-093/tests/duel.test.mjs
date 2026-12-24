import test from 'node:test';
import assert from 'node:assert/strict';
import { CFG } from '../rules/config.mjs';
import { FOES, MOVES, KIT, RULE, setup, newWalk, press, step, dist, fighting, enterAt } from '../road/duel.mjs';
setup(CFG);
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// 走到第 i 具面前，停在它的前兆剛開始
function face(i, seed = 7) {
  const g = newWalk(seeded(seed));
  for (const e of g.foes) if (e.i < i) ((e.state = 'kneel'), (e.x = 2.5));
  const e = g.foes[i];
  g.player.z = e.d.z + FOES[i].start - 0.2;
  for (let k = 0; k < 900 && e.state !== 'tele'; k++) step(g, 1 / 60);
  assert.equal(e.state, 'tele');
  return { g, e, p: g.player };
}
const land = ({ g, e }, at, act) => {
  let done = false;
  for (let k = 0; k < 200 && e.state === 'tele'; k++) {
    if (!done && e.dur - e.t <= at) {
      done = true;
      act?.();
    }
    step(g, 1 / 60);
  }
  return ['avoid', 'dodge', 'guard', 'parry', 'hit'].find(r => g.stats.foes[e.i][r]);
};
const dodge = (i, k, at = 0.2) => {
  const f = face(i);
  return land(f, at, () => press(f.g, 'dodge', k));
};

test('每招前兆至少 0.8 秒', () => {
  for (const f of MOVES) assert.ok(f.tele >= 0.8, f.move);
});
test('站著不動六招都會被打中', () => {
  for (let i = 0; i < 6; i++) assert.equal(land(face(i), 0), 'hit', FOES[i].move);
});
test('橫斬只能後退；槍刺只能往旁邊', () => {
  assert.notEqual(dodge(1, 'back'), 'hit');
  assert.equal(dodge(1, 'left'), 'hit');
  assert.equal(dodge(1, 'right'), 'hit');
  assert.notEqual(dodge(2, 'left'), 'hit');
  assert.notEqual(dodge(2, 'right'), 'hit');
  assert.equal(dodge(2, 'back'), 'hit');
});
test('回身斜切：只有往空的一側閃才算', () => {
  for (let s = 1; s < 12; s++)
    for (const k of ['left', 'right']) {
      const f = face(5, s),
        r = land(f, 0.4, () => press(f.g, 'dodge', k));
      assert.equal(r, f.e.safe === k ? 'dodge' : 'hit', `${s} ${k}`);
    }
});
test('彈反：第 1、5 具換到破綻，其他只算格擋', () => {
  for (let i = 0; i < 6; i++) {
    const f = face(i);
    assert.equal(
      land(f, 0.12, () => press(f.g, 'guard')),
      i === 0 || i === 4 ? 'parry' : 'guard',
      FOES[i].move,
    );
  }
});
// 層主 2026-12-24：普通攻擊按下就自動往對手身邊走，不必先走到旁邊
test('按攻擊會自己跑過去砍；推搖桿、閃避就停；往後退時不會被拉回去', () => {
  const far = (stick = [0, 0]) => {
    const f = face(0),
      { g, e, p } = f;
    Object.assign(e, { state: 'recover', t: 0, dur: 9 });
    Object.assign(p, { x: e.x, z: e.z + 8 });
    [g.input.x, g.input.y] = stick;
    press(g, 'attack');
    return f;
  };
  let { g, e, p } = far(),
    hp = e.hp,
    n = 0;
  for (; n < 120 && e.hp === hp; n++) step(g, 1 / 60);
  assert.ok(e.hp < hp && n < 75, '八公尺外花了 ' + (n / 60).toFixed(2) + ' 秒');
  for (const stop of [g => (g.input.x = 1), g => press(g, 'dodge', 'left')]) {
    ({ g, e, p } = far());
    for (let k = 0; k < 10; k++) step(g, 1 / 60);
    assert.ok(p.seek, '沒有跑起來');
    stop(g);
    step(g, 1 / 60);
    assert.equal(p.seek, null);
  }
  ({ g, p } = far([0, -1]));
  step(g, 1 / 60);
  assert.equal(p.state, 'attack');
});
test('盾：正面砍不動，側面和收招時有效', () => {
  const hit = (x, z, state) => {
    const { g, e, p } = face(3);
    e.state = state;
    e.dur = 9;
    e.t = 0;
    e.f = 0;
    e.gap = 9;
    e.d = { ...e.d, turn: 0.001, recover: 9 };
    p.x = e.x + x;
    p.z = e.z + z;
    const h = e.hp;
    press(g, 'attack');
    for (let k = 0; k < 14; k++) step(g, 1 / 60);
    return h - e.hp;
  };
  assert.ok(hit(0, 1.8, 'move') < 2);
  assert.ok(hit(1.8, 0, 'move') > 9);
  assert.ok(hit(0, 1.8, 'recover') > 9);
});
test('沒打贏過不去；打贏後它讓路跪下', () => {
  const { g, e, p } = face(0);
  g.input.y = 1;
  p.hp = p.max = 1e9;
  for (let k = 0; k < 400; k++) step(g, 1 / 60);
  assert.ok(p.z >= e.d.z - RULE.block - 0.01);
  e.hp = 1;
  g.input.y = 0;
  for (let k = 0; k < 600 && e.state !== 'kneel'; k++) {
    g.input.y = dist(p, e) > 2 ? 1 : 0;
    press(g, 'attack');
    step(g, 1 / 60);
  }
  assert.equal(e.state, 'kneel');
  assert.ok(!fighting(g));
  g.input.y = 1;
  for (let k = 0; k < 200; k++) step(g, 1 / 60);
  assert.ok(p.z < e.d.z - 5);
});
test('倒下後回城門，打贏的不重來，沒打贏的回滿血', () => {
  const { g, e, p } = face(1);
  e.hp = 100;
  p.hp = 1;
  for (let k = 0; k < 900 && !(p.state === 'free' && p.z > 110); k++) step(g, 1 / 60);
  assert.equal(p.z, RULE.spawn);
  assert.equal(p.hp, p.max);
  assert.equal(g.foes[0].state, 'kneel');
  for (let k = 0; k < 400; k++) step(g, 1 / 60);
  assert.equal(e.state, 'wait');
  assert.equal(e.hp, e.max);
});
test('退遠了它不追', () => {
  const { g, e, p } = face(0);
  p.z = e.z + 20;
  p.hp = 1e9;
  for (let k = 0; k < 600; k++) step(g, 1 / 60);
  assert.equal(e.state, 'wait');
});
test('繞著盾跑，它還是會出招', () => {
  for (const i of [3, 5]) {
    const { g, e, p } = face(i);
    p.hp = p.max = 1e9;
    const n = e.teleId;
    for (let k = 0; k < 60 * 12; k++) {
      g.input.x = 1;
      g.input.y = dist(p, e) > 2.4 ? 1 : 0;
      step(g, 1 / 60);
    }
    assert.ok(e.teleId - n >= 2, FOES[i].move + ' ' + (e.teleId - n));
  }
});
test('打鬥時的移動、閃避、突進和團長戰逐格相同', async () => {
  // 比對的是新的團長戰規則：按攻擊會自己跑過去，兩邊要跑得一模一樣
  const C = await import('../boss/rules/combat.mjs');
  const acts = [
    [0, 'move', 1, 0],
    [30, 'move', 0, 1],
    [45, 'dodge', 'left'],
    [80, 'dodge', 'back'],
    [120, 'move', -1, 0],
    [130, 'attack'],
    [150, 'attack'],
    [172, 'attack'],
    [230, 'guard'],
    [250, 'release'],
    [300, 'skill', 'sonic_leap'],
    [360, 'skill', 'horizontal_square'],
    [440, 'run', true],
    [480, 'move', 0, -1],
    [500, 'move', 1, 1],
    [520, 'dodge', 'fwd'],
    [524, 'steer', 'right'],
  ];
  const run = (g, api, foe, p) => {
    const out = [];
    for (let k = 0; k < 600; k++) {
      for (const [at, what, a, b] of acts)
        if (at === k) {
          if (what === 'move') {
            g.input.x = a;
            g.input.y = b;
          } else if (what === 'run') g.input.run = a;
          else if (what === 'release') api.release(g, 'guard');
          else if (what === 'steer') api.steer(g, a);
          else api.press(g, what, a);
        }
      hold(g);
      api.step(g, 1 / 60);
      hold(g);
      out.push([p.state, Math.hypot(p.x - foe.x, p.z - foe.z), Math.atan2(p.x - foe.x, p.z - foe.z)]);
    }
    return out;
  };
  let hold;
  const D = await import('../road/duel.mjs');
  const w = newWalk(seeded(3)),
    e = w.foes[0];
  w.cur = 0;
  w.player.x = 0;
  w.player.z = e.z + 4;
  hold = () => {
    e.state = 'greet';
    e.t = 0;
    e.dur = 99;
    e.x = 0;
    e.z = 85;
  };
  const mine = run(w, D, e, w.player);
  const g = C.newGame(seeded(3));
  g.player.x = 0;
  g.player.z = 4;
  g.ally.x = 25;
  g.ally2.x = -25;
  hold = () => {
    Object.assign(g.boss, { state: 'recover', move: 'refuse', t: 0, dur: 99, x: 0, z: 0, f: 0 });
  };
  const boss = run(g, C, g.boss, g.player);
  for (let k = 0; k < 600; k++) {
    assert.equal(mine[k][0], boss[k][0], `第 ${k} 格狀態`);
    for (const i of [1, 2])
      assert.ok(Math.abs(mine[k][i] - boss[k][i]) < 1e-6, `第 ${k} 格 ${i === 1 ? '距離' : '角度'} ${mine[k][i]} ${boss[k][i]}`);
  }
});
// 站著挨打的玩家，看它 90 秒內做了什麼
const watch = (i, sec = 90) => {
  const f = face(i),
    { g, e, p } = f,
    seen = [];
  p.max = p.hp = 1e9;
  e.hp = e.max * 0.4;
  e.risen = true;
  for (let k = 0; k < sec * 60; k++) {
    step(g, 1 / 60);
    p.knock = null;
    for (const v of g.events)
      if (v.type === 'tele') seen.push({ ...v, dur: e.dur });
      else if (v.type === 'hop') seen.push(v);
    g.events.length = 0;
  }
  return seen;
};
test('每具會用自己的三招與連段，實際前兆都不短於 0.8 秒', () => {
  for (let i = 0; i < 6; i++) {
    const S = watch(i),
      T = S.filter(v => v.type === 'tele');
    assert.ok(
      T.every(v => v.dur >= 0.8),
      FOES[i].move,
    );
    assert.ok(
      T.every(v => KIT[i].moves.includes(v.m)),
      '用了別具的招',
    );
    assert.equal(new Set(T.slice(0, 3).map(v => v.m)).size, 3, '前三次沒有看完三招');
    assert.ok(
      T.some(v => v.link),
      '沒有連段',
    );
    assert.ok(
      watch(i, 360).some(v => v.slow),
      '沒有拖長',
    );
  }
});
test('從正面一直砍會被架開；破綻中不會', () => {
  const { g, e, p } = face(0);
  let n = 0;
  e.hp = 1e9;
  e.max = 2e9;
  e.risen = true;
  for (let k = 0; k < 600; k++) {
    Object.assign(e, { state: 'move', gap: 9, t: 0 });
    p.x = e.x;
    p.z = e.z + 1.8;
    e.f = 0;
    press(g, 'attack');
    step(g, 1 / 60);
    n += g.events.filter(v => v.type === 'repel').length;
    g.events.length = 0;
  }
  assert.ok(n >= 3);
  n = 0;
  for (let k = 0; k < 300; k++) {
    Object.assign(e, { state: 'recover', dur: 9, t: 0 });
    p.x = e.x;
    p.z = e.z + 1.8;
    press(g, 'attack');
    step(g, 1 / 60);
    n += g.events.filter(v => v.type === 'repel').length;
    g.events.length = 0;
  }
  assert.equal(n, 0);
});
/* ---------- 花影 ---------- */
const { SHADE, SPOTS, MIMIC } = await import('../road/shade.mjs');
// 走到第 i 具花影面前，等它開始模仿
function meet(i, skill, seed = 5) {
  const g = newWalk(seeded(seed)),
    p = g.player,
    e = g.shades[i];
  for (const f of g.foes) ((f.state = 'kneel'), (f.x = 2.5));
  g.lastSkill = skill;
  p.x = 0;
  p.z = SPOTS[i].z + 5;
  p.max = p.hp = 1000;
  for (let k = 0; k < 900 && e.state !== 'tele'; k++) step(g, 1 / 60);
  assert.equal(e.state, 'tele');
  return { g, e, p };
}
const reply = (f, at, act) => {
  const { g, e } = f;
  let done = false;
  for (let k = 0; k < 260 && (e.state === 'tele' || e.state === 'strike'); k++) {
    if (!done && e.state === 'tele' && e.dur - e.t <= at) {
      done = true;
      act?.();
    }
    step(g, 1 / 60);
  }
  return g.stats.shades;
};
const ids = [null, 'slant', 'sonic_leap', 'vertical_arc', 'horizontal_square'];
test('花影：模仿玩家剛用過的劍技，沒用過就用橫斬；前兆至少 0.8 秒', () => {
  for (const id of ids) {
    const { e } = meet(0, id);
    assert.equal(e.copy, id || 'none');
    assert.ok(e.dur >= 0.8);
  }
  assert.ok(min2(SHADE.tele, SHADE.first) >= 0.8);
});
const min2 = Math.min;
test('花影：站著不動每招都會被打中', () => {
  for (const id of ids) assert.equal(reply(meet(0, id), 0).hit, 1, String(id));
});
test('花影：突進與二連斬往旁邊閃，四連斬往後退', () => {
  for (const id of ['sonic_leap', 'vertical_arc'])
    for (const k of ['left', 'right']) {
      const f = meet(0, id);
      assert.equal(reply(f, 0.12, () => press(f.g, 'dodge', k)).hit, 0, id + k);
    }
  {
    const f = meet(0, 'sonic_leap');
    assert.equal(reply(f, 0.12, () => press(f.g, 'dodge', 'back')).hit, 1);
  }
  {
    const f = meet(0, 'horizontal_square');
    f.g.input.y = 0;
    assert.equal(
      reply(f, 0.2, () => {
        press(f.g, 'dodge', 'back');
        f.g.input.y = -1;
      }).hit,
      0,
    );
  }
});
test('花影：模仿時打中就散開；彈反也會散開；散掉的不再出現', () => {
  const hit = meet(0, 'slant');
  for (let k = 0; k < 60 && hit.e.state !== 'gone'; k++) {
    hit.p.x = hit.e.x;
    hit.p.z = hit.e.z + 1.9;
    press(hit.g, 'attack');
    step(hit.g, 1 / 60);
  }
  assert.equal(hit.e.state, 'gone');
  assert.equal(hit.g.shade, null);
  const f = meet(0, 'slant'),
    s = reply(f, 0.12, () => press(f.g, 'guard'));
  assert.equal(s.parry, 1);
  assert.equal(f.e.state, 'gone');
  for (let k = 0; k < 300; k++) step(f.g, 1 / 60);
  assert.equal(f.e.state, 'gone');
});
test('花影：繞著走的時候打它，它會散到背後再聚起來', () => {
  const { g, e, p } = meet(0, 'slant');
  Object.assign(e, { state: 'move', gap: 9, t: 0 });
  p.x = e.x;
  p.z = e.z + 1.8;
  press(g, 'attack');
  let slipped = false;
  for (let k = 0; k < 40; k++) {
    step(g, 1 / 60);
    slipped ||= e.state === 'slip';
  }
  assert.ok(slipped);
  assert.notEqual(e.state, 'gone');
});
test('花影：兩具一起出現時輪流出招；走遠就藏回去，不擋路', () => {
  const { g, p } = meet(2, 'slant');
  let both = 0;
  for (let k = 0; k < 60 * 25; k++) {
    step(g, 1 / 60);
    p.knock = null;
    both += g.shades.filter(e => ['tele', 'strike'].includes(e.state)).length > 1;
  }
  assert.equal(both, 0);
  assert.ok(g.shades[2].n > 1 && g.shades[3].n > 1);
  p.z = -380;
  for (let k = 0; k < 5; k++) step(g, 1 / 60);
  assert.equal(g.shades[2].state, 'hide');
  assert.equal(g.shade, null);
});
test('花影：倒下回城門，散掉的不重來，其他藏回去', () => {
  const { g, e, p } = meet(2, 'slant');
  g.shades[0].state = 'gone';
  p.hp = 1;
  for (let k = 0; k < 1500 && !g.stats.falls; k++) step(g, 1 / 60);
  assert.equal(g.stats.falls, 1);
  for (let k = 0; k < 300; k++) step(g, 1 / 60);
  assert.equal(p.z, RULE.spawn);
  assert.equal(e.state, 'hide');
  assert.equal(g.shades[0].state, 'gone');
});
/* ---------- 每個敵人至少三招、不重複、至少一招位移（層主 2026-12-22） ---------- */
test('空甲：每具三招以上，全部不重複，至少一招位移', () => {
  const all = KIT.flatMap(k => k.moves);
  assert.equal(new Set(all).size, all.length);
  assert.equal(new Set(all.map(k => MOVES[k].move)).size, all.length);
  KIT.forEach((k, i) => {
    assert.ok(k.moves.length >= 3);
    assert.ok(
      k.moves.some(m => MOVES[m].shift || MOVES[m].dash),
      FOES[i].move,
    );
    assert.ok(k.moves.every(m => MOVES[m].foe === i));
    assert.ok(k.chains.flat().every(m => k.moves.includes(m)));
  });
});
// 直接讓第 i 具用某一招
const cast = (k, seed = 7) => {
  const f = face(MOVES[k].foe, seed),
    { g, e, p } = f;
  p.max = p.hp = 1000;
  Object.assign(e, { state: 'move', t: 0, gap: 0, next: k, queue: [] });
  p.x = 0;
  p.z = e.z + MOVES[k].start - 0.5;
  e.f = 0;
  const n = e.teleId;
  for (let j = 0; j < 200 && e.teleId === n; j++) step(g, 1 / 60);
  assert.equal(e.m, k);
  g.stats.foes[e.i] = { n: 0, avoid: 0, dodge: 0, guard: 0, parry: 0, hit: 0 };
  return f;
};
const after = (f, at, act) => {
  const { g, e } = f;
  let done = false;
  for (let j = 0; j < 400 && (e.state === 'tele' || e.state === 'strike'); j++) {
    if (!done && e.state === 'tele' && e.dur - e.t <= at) {
      done = true;
      act?.();
    }
    step(g, 1 / 60);
  }
  const s = g.stats.foes[e.i];
  return ['hit', 'parry', 'guard', 'dodge', 'avoid'].find(r => s[r]);
};
test('十八招站著不動都會被打中，而且一套只中一下', () => {
  MOVES.forEach((m, k) => {
    const f = cast(k),
      hp = f.p.hp;
    assert.equal(after(f, 0), 'hit', m.move);
    assert.ok(hp - f.p.hp <= Math.max(m.dmg, ...(m.hits || []).map(h => h[1])), m.move);
  });
});
test('十八招照提示應對都不會被打中', () => {
  MOVES.forEach((m, k) => {
    for (let s = 3; s < 9; s++) {
      const f = cast(k, s),
        way = m.evade === 'gap' ? f.e.safe : m.evade === 'back' ? 'back' : 'right';
      const r = after(f, 0.18, () => {
        press(f.g, 'dodge', way);
        if (way === 'back') f.g.input.y = -1;
        else if (m.hits) f.g.input.x = 1;
      });
      assert.notEqual(r, 'hit', m.move + ' ' + s);
    }
  });
});
test('標了彈反的招都彈得到，沒標的都彈不到', () => {
  MOVES.forEach((m, k) => {
    const f = cast(k);
    assert.equal(
      after(f, 0.12, () => press(f.g, 'guard')),
      m.parried ? 'parry' : 'guard',
      m.move,
    );
  });
});
test('位移招真的會移動；位移結束到出手至少還有 0.4 秒（落點招例外，起跳就鎖定）', () => {
  MOVES.forEach((m, k) => {
    if (!m.shift && !m.dash) return;
    const { g, e, p } = cast(k),
      at = { x: e.x, z: e.z };
    let far = 0;
    for (let j = 0; j < 200 && ['tele', 'strike'].includes(e.state); j++) {
      step(g, 1 / 60);
      far = Math.max(far, dist(e, at));
    }
    assert.ok(far > 1.5, m.move + ' ' + far);
    if (m.shift && !m.shift.mark) assert.ok(m.tele * (1 - m.shift.to) >= 0.4, m.move);
    if (m.shift?.mark) assert.ok(m.tele * (1 - m.shift.from) >= 0.7);
  });
});
test('掃雪迴桿貼近掃不到；擲盾時正面也砍得動', () => {
  {
    const f = cast(10);
    assert.equal(
      after(f, 0.3, () => {
        f.p.x = f.e.x;
        f.p.z = f.e.z + 1.4;
      }),
      'avoid',
    );
  }
  {
    const { g, e, p } = cast(16);
    for (let j = 0; j < 200 && e.state === 'tele'; j++) step(g, 1 / 60);
    p.x = e.x + 0;
    p.z = e.z + 1.8;
    p.state = 'free';
    const h = e.hp;
    Object.assign(p, { state: 'attack', t: 0, combo: 0, hitDone: false });
    e.hitN = 9;
    for (let j = 0; j < 14; j++) step(g, 1 / 60);
    assert.ok(h - e.hp > 5, String(h - e.hp));
  }
});
test('花影：模仿和自己的兩招輪流用，共三招以上，含一招位移', () => {
  const { g, e, p } = meet(0, 'slant');
  const seen = new Set();
  for (let k = 0; k < 60 * 30; k++) {
    step(g, 1 / 60);
    p.knock = null;
    p.hp = 1000;
    if (e.state === 'tele') {
      seen.add(e.copy);
      assert.ok(e.dur >= 0.8);
    }
  }
  assert.deepEqual([...seen].sort(), ['behind', 'ring', 'slant']);
});
// #836 的回饋：新開遊戲直接挑戰團長，結束後按「回櫻並木道」，會被還沒讓路的空甲直接拉到第一具面前
test('從庭院回來：六具都讓過路才從北口出現，否則從南口開始', () => {
  const all = new Set(FOES.map((_, i) => i));
  assert.equal(enterAt('north', new Set()), 'south');
  assert.equal(enterAt('north', new Set([0, 1, 2])), 'south');
  assert.equal(enterAt('north', all), 'north');
  assert.equal(enterAt('south', all), 'south');
  assert.equal(enterAt(undefined, new Set()), undefined);
  // 南口與北口都不會被限制拉走
  for (const [who, z] of [
    [new Set(), 114],
    [all, -432],
  ]) {
    const g = newWalk(seeded(3));
    for (const i of who) Object.assign(g.foes[i], { state: 'kneel', x: 2.5, z: FOES[i].z });
    Object.assign(g.player, { x: 0, z });
    for (let i = 0; i < 30; i++) step(g, 1 / 60);
    assert.ok(Math.abs(g.player.z - z) < 0.5, `${z} → ${g.player.z}`);
  }
});
