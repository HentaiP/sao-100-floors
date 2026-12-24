// 批次 3：第一、二階段的新劍技。看規則對不對；難度的感覺要真人試
import test from 'node:test';
import assert from 'node:assert/strict';
const C = await import('../boss/rules/combat.mjs'),
  { CFG, chainOf, nameOf } = C,
  M = CFG.moves,
  T = 1 / 60,
  NEW = ['triple', 'spin', 'rush', 'stance', 'flurry', 'fall', 'cross'];
const game = (k, { d = 2.6, bar = 0, rnd = () => 0.5 } = {}) => {
  const g = C.newGame(rnd),
    b = g.boss,
    p = g.player;
  if (bar) {
    b.bar = bar;
    b.hp = b.max = CFG.boss.hp[bar];
  }
  Object.assign(b, { state: 'move', t: 0, dur: 0, gap: 0, x: 0, z: 0, f: 0, next: k, forced: k });
  Object.assign(p, { x: 0, z: d, f: Math.PI });
  Object.assign(g.ally, { x: 16, z: 16 });
  g.log = [];
  return g;
};
const run = (g, sec, each) => {
    for (let i = 0; i < sec * 60 && !g.over; i++) {
      if (each?.(g, i) === 'stop') break;
      C.step(g, T);
      for (const e of [...g.events.splice(0), ...g.extra.splice(0)]) g.log.push({ ...e, at: g.time });
    }
    return g;
  },
  of = (g, t) => g.log.filter(e => e.type === t);
const face = g => {
  const b = g.boss;
  return Math.abs(
    Math.atan2(
      Math.sin(Math.atan2(g.player.x - b.x, g.player.z - b.z) - b.f),
      Math.cos(Math.atan2(g.player.x - b.x, g.player.z - b.z) - b.f),
    ),
  );
};

test('每一劍從劍路畫出來到落下，至少 0.8 秒', () => {
  for (const k of NEW) {
    let t = 0;
    for (const s of chainOf(k)) {
      t += M[s].tele;
      assert.ok(t >= 0.8, `${s} ${t}`);
      t += 0.16;
    }
  }
  assert.ok(M.riposte.tele >= 0.8);
});
test('連斬照順序一劍接一劍，中間不回到走位', () => {
  for (const [k, n] of [
    ['triple', 3],
    ['flurry', 5],
  ]) {
    const g = run(game(k, { bar: 1 }), 5.2, g => {
      g.player.hp = 100;
      g.player.state = 'free';
      if (of(g, 'strike').length === n) return 'stop';
    });
    const L = of(g, 'strike').map(e => e.move);
    assert.deepEqual(L, chainOf(k));
    assert.equal(of(g, 'tele').filter(e => e.of === k).length, n);
  }
});
test('照節奏連彈三劍：途中不打斷她，最後一劍的破綻比只彈一劍長', () => {
  const g = run(game('triple'), 6, g => {
    const b = g.boss,
      left = b.dur - b.t;
    if (b.state === 'tele' && b.teleId !== g.done && left < 0.12) {
      g.done = b.teleId;
      C.press(g, 'guard');
      C.release(g, 'guard');
    }
    if (b.state === 'stagger') return 'stop';
  });
  assert.equal(of(g, 'parry').length, 3);
  assert.equal(g.boss.state, 'stagger');
  assert.ok(g.boss.dur > M.triple3.parried, g.boss.dur);
  assert.equal(g.player.hp, 100);
  assert.equal(g.stats.moves.triple.parry, 3);
  assert.ok(!g.stats.moves.triple2);
});
test('散華：一直舉著劍擋得住前四劍，第五劍幾乎擋不住', () => {
  const g = game('flurry', { bar: 1 }),
    hp = [];
  run(g, 6, g => {
    if (g.player.state !== 'guard') C.press(g, 'guard');
    if (of(g, 'strike').length > hp.length) hp.push(g.player.hp);
    if (hp.length === 5) return 'stop';
  });
  const lost = hp.map((v, i) => (i ? hp[i - 1] : 100) - v);
  assert.ok(
    lost.slice(0, 4).every(v => v < 7),
    lost.join(),
  );
  assert.ok(lost[4] > 25, lost.join());
});
test('靜心：砍了會被彈開並反斬；不砍就露出最大的破綻', () => {
  const a = run(game('stance'), 4, g => {
    if (g.boss.state === 'tele' && g.boss.move === 'stance' && g.boss.t > 0.7) C.press(g, 'attack');
    if (of(g, 'strike').length) return 'stop';
  });
  assert.equal(of(a, 'counter').length, 1);
  assert.deepEqual(
    of(a, 'strike').map(e => e.move),
    ['riposte'],
  );
  assert.equal(of(a, 'damage').length, 0);
  const tele = of(a, 'tele').at(-1),
    hit = of(a, 'strike')[0];
  assert.ok(hit.at - tele.at >= 0.8);
  const w = run(game('stance'), 4, g => (g.boss.state === 'recover' ? 'stop' : null));
  assert.ok(of(w, 'lowered').length);
  assert.equal(of(w, 'strike').length, 0);
  assert.ok(w.boss.dur >= 1.4);
  assert.equal(C.strength(w, w.player), CFG.attack.open);
});
test('靜心：架式出現之前就揮出去的劍，照樣打得中', () => {
  const g = game('stance');
  C.press(g, 'attack');
  run(g, 0.02);
  run(g, 0.3);
  assert.equal(of(g, 'counter').length, 0);
  assert.ok(of(g, 'damage').length);
});
test('墜櫻：空中打不到；圓停下之後離開就沒事，留在原地會中', () => {
  const stay = run(game('fall', { bar: 1, d: 6 }), 3, g => (of(g, 'strike').length ? 'stop' : null));
  assert.ok(of(stay, 'hit').length);
  const g = game('fall', { bar: 1, d: 6 });
  let up = 0;
  run(g, 3, g => {
    const b = g.boss;
    if (C.aloft(b)) {
      up = Math.max(up, b.air);
    }
    if (b.state === 'tele' && b.t > M.fall.lock + 0.05 && g.player.state === 'free') C.press(g, 'dodge', 'back');
    g.input.y = b.t > M.fall.lock ? -1 : 0;
    if (of(g, 'strike').length) return 'stop';
  });
  assert.ok(up > 3.5, up);
  assert.equal(of(g, 'hit').length, 0);
  const h = game('fall', { bar: 1, d: 2 }),
    hp = h.boss.hp;
  run(h, 1.3, g => {
    if (C.aloft(g.boss)) C.press(g, 'attack');
  });
  assert.equal(h.boss.hp, hp);
});
test('十字霜：站在兩線之間沒事，站在線上會中；兩次都從正面起步', () => {
  const g = game('cross', { bar: 1, d: 5 });
  let front = [];
  run(g, 5, g => {
    const b = g.boss;
    g.player.hp = 100;
    if (b.state === 'tele' && b.dur - b.t < 0.03) front.push([b.move, face(g), b.z]);
    if (b.state === 'dim') return 'stop';
  });
  assert.equal(of(g, 'strike').length, 2);
  assert.equal(of(g, 'hit').length, 1);
  assert.ok(front.length >= 2 && front.every(([, f, z]) => f < 0.75 && z < 5), JSON.stringify(front)); // 被第一劍推開，第二劍就不在線上
  const s = game('cross', { bar: 1, d: 5 });
  run(s, 5, g => {
    const b = g.boss;
    if (b.state === 'tele' && b.lines) {
      g.player.x = 2.2;
      g.player.z = 5;
    }
    if (b.state === 'dim') return 'stop';
  });
  assert.equal(of(s, 'hit').length, 0);
  assert.equal(s.boss.state, 'dim');
});
test('空檔不超過半秒，等的時候她會橫移', () => {
  for (const bar of [0, 1]) assert.ok(CFG.boss.gap[bar][1] <= 0.5);
  const g = game('refuse');
  g.boss.gap = 0.5;
  const x = g.boss.x;
  run(g, 0.4);
  assert.ok(Math.abs(g.boss.x - x) > 0.3);
  assert.ok(face(g) < 0.3);
});
test('看玩家怎麼打：拉遠就突進，貼太久就迴斬，一直擋就翼壓，亂砍就等反斬', async () => {
  const { lean } = await import('../boss/rules/arts.mjs'),
    w = f => {
      const g = game('refuse');
      f(g);
      return lean(g, { ...CFG.boss.pick[0] });
    },
    base = w(() => {});
  const more = (f, k) => assert.ok((w(f)[k] || 0) > (base[k] || 0) + 1, k);
  more(g => {
    g.player.z = 7;
  }, 'rush');
  more(g => {
    g.habit.close = 3;
    g.player.z = 2;
  }, 'spin');
  more(g => {
    g.player.x = 3;
    g.player.z = 0;
  }, 'spin');
  more(g => {
    g.habit.guard = 2;
  }, 'wing');
  more(g => {
    g.habit.mash = 5;
  }, 'stance');
});
test('連斬到一半換人：Switch 立刻打斷', () => {
  const g = game('triple');
  Object.assign(g.ally, { x: 3, z: 3 });
  run(g, 4, g => {
    const b = g.boss;
    if (b.state === 'tele' && b.dur - b.t < 0.12 && of(g, 'parry').length === 0) {
      C.press(g, 'guard');
    }
    if (of(g, 'parry').length && C.canSwitch(g)) {
      C.press(g, 'switch');
      return 'stop';
    }
  });
  run(g, 0.1);
  assert.equal(g.boss.state, 'stagger');
  assert.equal(g.boss.target, 'ally');
});
test('連斬的每一劍都算在同一招；沒有落單的名字', () => {
  for (const k in M)
    if (M[k].of) {
      assert.ok(M[nameOf(k)] && !M[nameOf(k)].of, k);
      assert.ok(M[k].name);
    }
  const g = C.newGame();
  for (const k in g.stats.moves) assert.ok(!M[k].of, k);
});
test('她的步調：接得穩就壓緊，被打中就放慢；起點剛好是 1；前兆與破綻不變', () => {
  const { tempo } = C,
    H = CFG.boss.heat,
    g = C.newGame(() => 0.5);
  for (const k of ['gap', 'recover', 'dmg']) {
    g.heat = H.start;
    assert.equal(tempo(g, k), 1, k);
    g.heat = 0;
    assert.equal(tempo(g, k), H[k][0]);
    g.heat = 1;
    assert.ok(Math.abs(tempo(g, k) - H[k][1]) < 1e-9);
  }
  const after = r => {
      const g = game('refuse');
      run(g, 4, g => {
        const b = g.boss;
        if (r === 'parry' && b.state === 'tele' && b.dur - b.t < 0.12) C.press(g, 'guard');
        if (b.state !== 'tele' && b.state !== 'move') return 'stop';
      });
      return g;
    },
    up = after('parry'),
    down = after('hit');
  assert.ok(of(up, 'parry').length && up.heat > H.start, 'parry ' + up.heat);
  assert.ok(of(down, 'hit').length && down.heat < H.start, 'hit ' + down.heat);
  for (const heat of [0, 1]) {
    const g = game('salute');
    g.heat = heat;
    run(g, 3, g => (g.boss.state === 'tele' ? 'stop' : undefined));
    assert.equal(g.boss.dur, M.salute.tele);
  }
});
