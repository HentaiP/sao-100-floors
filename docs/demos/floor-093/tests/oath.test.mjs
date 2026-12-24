// 立誓：四條誓約怎樣算違誓、對手怎麼讓、違誓之後的誓痕。空甲、花影、人偶、團長各測一輪
import test from 'node:test';
import assert from 'node:assert/strict';
const { C } = await import('./finale-bots.mjs'),
  { CFG } = C,
  D = await import('../road/duel.mjs'),
  { SPOTS } = await import('../road/shade.mjs'),
  { OATH, OATHS, createOath, swear, canSwear, keeps, scarred, behind } = await import('../core/oath.mjs'),
  { createGolem } = await import('../field/golem.mjs');
D.setup(CFG);
const T = 1 / 60,
  seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647,
  vow = id => {
    const o = createOath();
    if (id) swear(o, id);
    return o;
  };
// 走到第 i 具空甲面前，等它行完禮
const face = (i, id, seed = 7) => {
  const g = D.newWalk(seeded(seed)),
    e = g.foes[i],
    p = g.player;
  g.oath = vow(id);
  g.foes.slice(0, i).forEach(o => {
    o.state = 'kneel';
    o.x = 2.5;
  });
  g.shades.forEach(s => {
    s.state = 'gone';
  });
  p.x = 0;
  p.z = e.z + 3;
  for (let k = 0; k < 400 && e.state !== 'move'; k++) D.step(g, T);
  assert.equal(e.state, 'move');
  g.log = [];
  return { g, e, p };
};
const run = (f, sec, each) => {
    for (let k = 0; k < sec * 60; k++) {
      each?.(f, k);
      D.step(f.g, T);
      f.g.log.push(...f.g.events.splice(0));
    }
    return f;
  },
  has = (f, t) => f.g.log.some(v => v.type === t);
// 站到對手身邊的某個角度（0 是正面）揮一劍
const cut = (f, deg, state, t = 0, more = {}) => {
  const { g, e, p } = f,
    a = e.f + (deg * Math.PI) / 180;
  Object.assign(e, { state, t, dur: 9, gap: 9, bare: false }, more);
  p.x = e.x + Math.sin(a) * 1.9;
  p.z = e.z + Math.cos(a) * 1.9;
  Object.assign(p, { state: 'free', t: 0, comboT: 0, knock: null });
  D.press(g, 'attack');
  return run(f, 0.25, () => {
    if (state === 'move') e.f = a - (deg * Math.PI) / 180;
  });
};

test('一次只能立一條；「信念不可動搖」立了就不能改，違誓後才能重新立', () => {
  const o = createOath();
  assert.equal(o.id, null);
  assert.ok(!swear(o, 'nothing'));
  for (const id of OATHS) {
    assert.ok(swear(o, id), id);
    assert.ok(keeps({ oath: o }, id));
  }
  assert.ok(!canSwear(o));
  assert.ok(!swear(o, 'back'));
  assert.equal(o.id, 'resolve');
  o.broken = true;
  assert.ok(scarred({ oath: o }));
  assert.ok(swear(o, 'back'));
  assert.ok(!o.broken);
});
test('沒有立誓：什麼都不算違誓，也沒有讓步', () => {
  const f = face(0, null);
  cut(f, 180, 'move');
  assert.ok(!has(f, 'oathBroken'));
  assert.ok(has(f, 'damage'));
  assert.equal(f.g.oath.id, null);
  run(f, 20, ({ g, p, e }) => {
    p.hp = 100;
    p.knock = null;
    e.hp = e.max;
  });
  assert.ok(!has(f, 'sign'));
});
test('不背擊：砍背後就違誓；正面、側面不會；它自己轉過去的不算', () => {
  for (const [deg, bad] of [
    [0, false],
    [70, false],
    [100, false],
    [120, true],
    [180, true],
  ]) {
    const f = cut(face(0, 'back'), deg, 'move');
    assert.ok(has(f, 'damage'), deg + ' 沒砍到');
    assert.equal(has(f, 'oathBroken'), bad, String(deg));
    assert.equal(scarred(f.g), bad);
  }
  const f = face(0, 'back'),
    { g, e, p } = f;
  Object.assign(e, {
    state: 'strike', t: 0, dur: 0.3, stepAt: 0, m: 2, hitN: 9, f: 0, from: { x: 0, z: 85 }, goal: { x: 0, z: 88.6 }, x: 0, z: 85,
  });
  Object.assign(p, { x: 1.3, z: 87, state: 'free' });
  run(f, 0.15);
  assert.ok(behind(e, p) && e.bare, '衝過頭');
  D.press(g, 'attack');
  run(f, 0.3, () => {
    p.x = e.x;
    p.z = e.z - 1.5;
  });
  assert.ok(has(f, 'damage'));
  assert.ok(!has(f, 'oathBroken'));
});
test('不背擊：每次出招前先舉劍示意，前兆多四分之一，不會拖慢', () => {
  const f = face(0, 'back'),
    seen = [];
  let sign = 0;
  run(f, 60, ({ e, p, g }) => {
    p.hp = 100;
    p.knock = null;
    e.hp = e.max * 0.4;
    e.risen = true;
    if (e.state === 'sign') sign += T;
  });
  const L = f.g.log.filter(v => v.type === 'sign' || v.type === 'tele');
  for (let i = 1; i < L.length; i++)
    if (L[i].type === 'tele') {
      assert.equal(L[i - 1].type, 'sign');
      assert.ok(!L[i].slow);
      seen.push(L[i]);
    }
  assert.ok(seen.length > 6);
  assert.ok(sign / seen.length > 0.2 && sign / seen.length < 0.45, String(sign / seen.length));
});
test('不追退者：它後退之後才揮的劍算追砍；之前揮出去的不算', () => {
  for (const s of ['hop', 'return']) {
    const f = face(0, 'retreat');
    f.e.f = 0;
    f.e.z += 4;
    /* 離開原位，它才會走回去 */ cut(f, 0, s, 0.05);
    assert.ok(has(f, 'damage') && has(f, 'oathBroken'), s);
  }
  const f = face(0, 'retreat'),
    { g, e, p } = f;
  Object.assign(e, { state: 'recover', t: 0, dur: 9 });
  p.x = e.x;
  p.z = e.z + 1.8;
  D.press(g, 'attack');
  run(f, 0.1);
  Object.assign(e, { state: 'hop', t: 0, dur: 0.32 });
  run(f, 0.1, () => {
    e.x = 0;
    e.z = p.z - 1.8;
  });
  assert.ok(has(f, 'damage'));
  assert.ok(!has(f, 'oathBroken'));
});
test('不追退者：退到 5 公尺外它就停下來等，走回去才繼續', () => {
  const f = face(0, 'retreat'),
    { e, p } = f;
  run(f, 0.2);
  Object.assign(e, { state: 'move', gap: 0, t: 0 });
  p.x = e.x;
  p.z = e.z + 6;
  const z = e.z;
  run(f, 6);
  assert.ok(Math.abs(e.z - z) < 0.01);
  assert.ok(e.waits && !has(f, 'tele'));
  assert.equal(f.g.log.filter(v => v.type === 'oathWait').length, 1);
  p.z = e.z + 3;
  run(f, 4, () => {
    p.hp = 100;
  });
  assert.ok(has(f, 'tele'));
});
test('信念不可動搖：離開空甲 10 公尺就違誓，之前先提醒；倒下不算', () => {
  const f = face(0, 'resolve'),
    { e, p } = f;
  run(f, 0.1);
  Object.assign(e, { state: 'recover', t: 0, dur: 99 });
  p.z = e.z + 8;
  run(f, 0.1);
  assert.ok(has(f, 'oathWarn') && !has(f, 'oathBroken'));
  p.z = e.z + 10.5;
  run(f, 0.1);
  assert.equal(f.g.log.find(v => v.type === 'oathBroken').id, 'resolve');
  const h = face(0, 'resolve');
  h.p.hp = 1;
  run(h, 12);
  assert.ok(has(h, 'down') && has(h, 'respawn'));
  assert.ok(!has(h, 'oathBroken'));
});
test('信念不可動搖：格擋後破綻多半秒，彈反的破綻長四分之一', () => {
  const open = (id, parry) => {
    const f = face(0, id),
      { g, e, p } = f;
    Object.assign(e, { gap: 0, next: 0, seen: 5, queue: [] });
    p.x = e.x;
    p.z = e.z + 2.4;
    for (let k = 0; k < 400 && !['recover', 'stagger'].includes(e.state); k++) {
      if (e.state === 'tele' && e.dur - e.t < (parry ? 0.12 : 0.6) && p.state !== 'guard') {
        D.press(g, 'guard');
      }
      D.step(g, T);
    }
    return [e.state, e.dur];
  };
  const a = open(null, false),
    b = open('resolve', false),
    c = open(null, true),
    d = open('resolve', true);
  assert.equal(a[0], 'recover');
  assert.ok(Math.abs(b[1] - a[1] - 0.5) < 1e-6, `${a} ${b}`);
  assert.equal(c[0], 'stagger');
  assert.ok(Math.abs(d[1] / c[1] - 1.25) < 1e-6, `${c} ${d}`);
});
test('不以眾凌寡：北端兩道花影一次只來一道', () => {
  const most = id => {
    const g = D.newWalk(seeded(5)),
      p = g.player;
    g.oath = vow(id);
    g.foes.forEach(e => {
      e.state = 'kneel';
      e.x = 2.5;
    });
    p.x = 1;
    p.z = SPOTS[2].z + 2;
    let n = 0,
      met = new Set();
    for (let k = 0; k < 60 * 40; k++) {
      p.hp = 100;
      p.knock = null;
      D.step(g, T);
      const live = g.shades.filter(e => !['hide', 'gone'].includes(e.state));
      n = Math.max(n, live.length);
      live.forEach(e => met.add(e.i));
      if (k === 60 * 15 && live[0]) {
        live[0].state = 'gone';
        g.shade = null;
      }
    }
    return [n, met.size];
  };
  assert.equal(most(null)[0], 2);
  const [n, met] = most('crowd');
  assert.equal(n, 1);
  assert.equal(met, 2, '散了一道，另一道才出來');
});
test('誓痕：受傷多四分之一、不回血、空甲不行禮', () => {
  const hurt = broken => {
    const f = face(0, 'back'),
      { g, e, p } = f;
    g.oath.broken = broken;
    p.hp = 100;
    run(f, 8, () => {
      p.knock = null;
      e.hp = e.max;
      if (p.hp < 100) e.gap = 9;
    });
    return f.g.log.find(v => v.type === 'hit').dmg;
  };
  assert.equal(hurt(true), Math.round(hurt(false) * OATH.scar));
  const calm = broken => {
    const g = D.newWalk(seeded(3));
    g.oath = vow('back');
    g.oath.broken = broken;
    g.player.hp = 40;
    for (let k = 0; k < 60 * 3; k++) D.step(g, T);
    return g.player.hp;
  };
  assert.ok(calm(false) > 60);
  assert.equal(calm(true), 40);
  const g = D.newWalk(seeded(3));
  g.oath = vow('back');
  g.oath.broken = true;
  g.player.z = 91;
  let n = 0;
  while (g.foes[0].state !== 'move' && n++ < 200) D.step(g, T);
  assert.ok(n < 8, '行禮 ' + n);
  assert.ok(g.events.find(v => v.type === 'greet').rude);
});

// 黑鋼騎士人偶
const pit = id => {
  const memory = { golem: null },
    G = createGolem(memory),
    g = D.newWalk(seeded(4));
  g.foes = [];
  g.shades = [];
  g.oath = vow(id);
  const p = g.player,
    e = G.foe;
  p.x = e.x + Math.sin(e.f) * 3;
  p.z = e.z + Math.cos(e.f) * 3;
  g.log = [];
  const go = (sec, each) => {
    for (let k = 0; k < sec * 60; k++) {
      each?.(k);
      g.time += T;
      p.t += T;
      G.wait = 9;
      G.step(g, T, { answer: () => 'avoid', land() {}, say: (_, type, o) => g.log.push({ type, ...o }) });
    }
  };
  return { g, G, e, p, go, memory };
};
test('人偶：立了「不背擊」，站定兩秒就讓路，也不會把人推開；攻擊過它、或立別條都不行', () => {
  const a = pit('back');
  a.go(1.5);
  assert.ok(!a.memory.golem);
  a.go(5);
  assert.equal(a.memory.golem, 'yielded');
  assert.ok(a.g.log.some(v => v.type === 'golemYield' && v.oath));
  assert.ok(!a.g.log.some(v => v.type === 'tele'));
  assert.ok(a.G.open());
  const b = pit('crowd');
  b.go(8);
  assert.ok(!b.memory.golem);
  assert.ok(b.g.log.some(v => v.type === 'tele'));
  const c = pit('back');
  c.go(4, () => {
    c.e.hurtAt = c.g.time;
  });
  assert.ok(!c.memory.golem);
  const d = pit('back');
  d.go(8, () => {
    d.p.v = 3;
  });
  assert.ok(!d.memory.golem, '走來走去不算');
});

// 團長
const court = (id, setup) => {
    const g = C.newGame(seeded(9));
    g.oath = vow(id);
    g.log = [];
    Object.assign(g.boss, { state: 'move', t: 0, dur: 0, gap: 0 });
    Object.assign(g.ally, { x: 14, z: 14 });
    setup?.(g);
    return g;
  },
  play = (g, sec, each) => {
    for (let k = 0; k < sec * 60 && !g.over; k++) {
      each?.(g, k);
      C.step(g, T);
      g.log.push(...g.events.splice(0), ...g.extra.splice(0));
    }
    return g;
  },
  got = (g, t) => g.log.some(v => v.type === t);
const slash = (id, deg, o = {}) => {
  const g = court(id),
    b = g.boss,
    p = g.player;
  Object.assign(b, { x: 0, z: 0, f: 0, state: 'recover', t: 0, dur: 9, ...o.boss });
  play(g, 0.05);
  const a = (deg * Math.PI) / 180;
  p.x = Math.sin(a) * 1.9;
  p.z = Math.cos(a) * 1.9;
  C.press(g, 'attack');
  return play(g, 0.3, o.each);
};
test('團長・不背擊：砍她的背算，側面不算；她轉身對付隊友時露出的背也不能砍；斬主根不算', () => {
  assert.ok(!got(slash('back', 0), 'oathBroken'));
  assert.ok(!got(slash('back', 95), 'oathBroken'));
  const g = slash('back', 170);
  assert.ok(got(g, 'damage') && got(g, 'oathBroken'));
  assert.ok(got(slash('back', 170, { boss: { target: 'ally' } }), 'oathBroken'));
  const r = court('back'),
    b = r.boss,
    p = r.player;
  Object.assign(b, { x: 0, z: 0, f: 0, state: 'root', t: 0, dur: 12, rootHp: 99, rootMax: 99, locked: true });
  play(r, 0.05);
  p.x = 0;
  p.z = -2.6;
  C.press(r, 'attack');
  play(r, 0.3);
  assert.ok(got(r, 'cut') && !got(r, 'oathBroken'));
});
// 批次 3 的連斬（霜華三疊、散華、十字霜）與靜心的反斬算在同一招裡：示意一次，整段劍路在第一劍前就畫出來，中間不再停下來示意
test('團長・不背擊：每次出招前都先舉劍示意', () => {
  const g = court('back');
  play(g, 40, g => {
    g.player.hp = g.ally.hp = 100;
    g.boss.hp = g.boss.max;
  });
  const L = g.log.filter(v => v.type === 'sign' || (v.type === 'tele' && v.of === v.move));
  assert.ok(L.filter(v => v.type === 'tele').length > 5);
  L.forEach((v, i) => {
    if (v.type === 'tele') assert.equal(L[i - 1]?.type, 'sign');
  });
});
test('團長・不以眾凌寡：她對付隊友時砍中她就違誓；換人之前揮出去的不算；隊友不趁她的破綻出手', () => {
  assert.ok(got(slash('crowd', 80, { boss: { target: 'ally' } }), 'oathBroken'));
  assert.ok(!got(slash('crowd', 80), 'oathBroken'));
  const g = slash('crowd', 60, {
    each: (g, k) => {
      if (k === 4) g.boss.target = 'ally';
    },
  });
  assert.ok(got(g, 'damage') && !got(g, 'oathBroken'));
  const hits = id => {
    const g = court(id);
    Object.assign(g.boss, { state: 'dim', t: 0, dur: 99 });
    Object.assign(g.ally, { x: 0, z: -8 });
    play(g, 5, g => {
      g.player.x = 0;
      g.player.z = 12;
    });
    return g.log.filter(v => v.type === 'damage' && v.who === 'ally').length;
  };
  assert.ok(hits(null) > 2);
  assert.equal(hits('crowd'), 0);
});
test('團長・不以眾凌寡：花影齊斬只有一具分身', () => {
  const n = (id, bar) => {
    const g = court(id, g => {
      g.boss.bar = bar;
      g.boss.hp = g.boss.max = CFG.boss.hp[bar];
    });
    g.forceNext = 'echo';
    g.boss.next = null;
    g.boss.forced = 'echo';
    g.boss.next = 'echo';
    play(g, 4, g => {
      g.player.hp = 100;
    });
    return g.log.find(v => v.type === 'echo')?.n;
  };
  assert.equal(n(null, 1), 2);
  assert.equal(n(null, 2), 3);
  assert.equal(n('crowd', 1), 1);
  assert.equal(n('crowd', 2), 1);
});
test('團長・不追退者：退到 8 公尺外她停下來等，不會改追隊友', () => {
  const far = id => {
    const g = court(id),
      b = g.boss;
    Object.assign(b, { x: 0, z: 0 });
    play(g, 12, g => {
      g.player.x = b.x;
      g.player.z = b.z + 9.5;
    });
    return g;
  };
  const a = far('retreat');
  assert.ok(got(a, 'oathWait') && !got(a, 'bored') && !got(a, 'tele'));
  assert.ok(Math.hypot(a.boss.x, a.boss.z) < 0.1);
  assert.ok(got(far(null), 'bored'));
});
test('團長・信念不可動搖：退到外圈兩秒就違誓，先提醒；她追過來的不算；倒數前回來就沒事', () => {
  const at = (sec, near) => {
    const g = court('resolve'),
      b = g.boss;
    return play(g, sec, g => {
      g.player.x = 0;
      g.player.z = 28;
      g.player.hp = 100;
      Object.assign(b, { state: 'recover', t: 0, dur: 9, x: 0, z: near ? 25 : 0 });
    });
  };
  assert.ok(got(at(1.5), 'oathWarn') && !got(at(1.5), 'oathBroken'));
  assert.ok(got(at(2.3), 'oathBroken'));
  assert.ok(!got(at(4, true), 'oathWarn'));
});
test('團長・信念不可動搖：格擋後破綻多半秒，彈反的破綻長四分之一', () => {
  const open = (id, parry) => {
    const g = court(id),
      b = g.boss,
      p = g.player;
    Object.assign(b, { x: 0, z: 0, next: 'refuse', forced: 'refuse' });
    p.x = 0;
    p.z = 2.6;
    for (let k = 0; k < 500 && !['recover', 'stagger'].includes(b.state); k++) {
      b.queue = [];
      if (b.state === 'tele' && b.dur - b.t < (parry ? 0.12 : 0.6) && p.state !== 'guard') C.press(g, 'guard');
      C.step(g, T);
    }
    return [b.state, b.dur];
  };
  const a = open(null, false),
    b = open('resolve', false),
    c = open(null, true),
    d = open('resolve', true);
  assert.equal(a[0], 'recover');
  assert.ok(Math.abs(b[1] - a[1] - 0.5) < 1e-6, `${a} ${b}`);
  assert.equal(c[0], 'stagger');
  assert.ok(Math.abs(d[1] / c[1] - 1.25) < 1e-6, `${c} ${d}`);
});
test('團長・誓痕：玩家受傷多四分之一，隊友不受影響', () => {
  const hit = (broken, who) => {
    const g = court('back');
    g.oath.broken = broken;
    const b = g.boss,
      a = g[who];
    Object.assign(b, { x: 0, z: 0, next: 'refuse', forced: 'refuse', target: who });
    a.x = 0;
    a.z = 2.6;
    if (who === 'ally') {
      g.player.x = 20;
      Object.assign(a, { tank: true, tankT: 99 });
      g.rnd = () => 0.999;
    }
    play(g, 3, () => {
      b.queue = [];
    });
    return g.log.find(v => v.type === 'hit' && v.who === who)?.dmg;
  };
  assert.equal(hit(true, 'player'), Math.round(hit(false, 'player') * OATH.scar));
  assert.equal(hit(true, 'ally'), hit(false, 'ally'));
});
