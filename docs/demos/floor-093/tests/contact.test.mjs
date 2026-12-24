// 劍要真的碰到人（層主 2026-12-24：劍技的真實度）。判定的那一刻，畫面上的人要踏到劍搆得到的地方，劍要正好掃過正前方，而且那一格最快。
// 這裡只算姿勢與位置；模型上實際差幾公分，用 self-docs/tools/lab/ 的 contact*.mjs 量。
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-stub.mjs';
const { timeline } = await import('../core/motion.mjs'),
  { fighterPose } = await import('../core/poses.mjs'),
  { captainPose } = await import('../boss/poses/poses.mjs'),
  { createLunge, createMateLunge } = await import('../boss/lunge.mjs'),
  C = await import('../boss/rules/combat.mjs'),
  D = await import('../road/duel.mjs'),
  { createAhead } = await import('../road/armour-strike.mjs'),
  { armourPose } = await import('../road/armour.mjs'),
  { artPose } = await import('../boss/poses/arts-pose.mjs'),
  { thirteenPose } = await import('../boss/poses/thirteen.mjs'),
  { FINALE } = await import('../boss/rules/config.mjs'),
  { guarding } = await import('../boss/ward.mjs'),
  { CFG } = C;
D.setup(CFG);
const DT = 1 / 60,
  { hypot, acos, atan2, min, max, abs, PI } = Math,
  unit = q => {
    const l = hypot(q.dx, q.dy, q.dz);
    return [q.dx / l, q.dy / l, q.dz / l];
  },
  between = (a, b) => acos(max(-1, min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

test('時間軸：關鍵格的時間與姿勢不變，中間不亂跳', () => {
  const list = [
      [0, { rx: 0, twist: 0, dx: -1, dy: 0, dz: -0.4 }],
      [0.1, { rx: 0.3, twist: 0.5, dx: 0, dy: 0.1, dz: 1 }],
      [0.16, { rx: 0.5, twist: 0.9, dx: 1, dy: 0, dz: 0 }],
      [0.4, { rx: 0.4, twist: 0.8, dx: 0.9, dy: -0.4, dz: 0.2 }],
    ],
    f = timeline(list, 'x');
  for (const [t, q] of list) {
    assert.ok(between(unit(f(t)), unit(q)) < 1e-3, `${t} 秒的劍尖方向`);
    assert.ok(abs(f(t).rx - q.rx) < 1e-6, `${t} 秒的手`);
  }
  for (let t = 0; t < 0.4; t += 0.002)
    assert.ok(between(unit(f(t)), unit(f(t + 0.002))) < 0.12, `${t.toFixed(3)} 秒劍突然翻過去`);
});

test('主角的每一劍：碰到人的那一刻最快，不是先煞車', () => {
  const list = [
    ...Object.entries(CFG.skills).map(([k, v]) => [
      k,
      v.hits.map(h => h[0]),
      t => ({ who: 'player', state: 'skill', skill: k, t }),
    ]),
    ...CFG.attack.combo.map((c, i) => [
      `普通攻擊第 ${i + 1} 劍`,
      [c.hit],
      t => ({ who: 'player', state: 'attack', combo: i, t }),
    ]),
  ];
  for (const [name, hits, at] of list)
    for (const h of hits) {
      // 劍尖每一小步走多遠：手的位置加上劍身
      const tip = t => {
          const [q] = fighterPose(at(t), {}, CFG),
            v = unit(q);
          return [q.rx + v[0] * 1.15, q.ry + v[1] * 1.15, q.rz + v[2] * 1.15];
        },
        turn = t => {
          const [a, b] = [tip(t), tip(t + 0.004)];
          return hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        };
      let top = 0;
      for (let t = max(0, h - 0.11); t < h - 0.004; t += 0.004) top = max(top, turn(t));
      const now = turn(h - 0.0045);
      // 改之前是兩成到五成五
      assert.ok(now > top * 0.75, `${name} ${h} 秒：命中時只有最快的 ${((now / top) * 100).toFixed(0)}%`);
    }
});

// 揮的招：判定的那一刻劍朝向對手。刺與砸另外算
const SWING = ['refuse', 'salute', 'spin', 'triple', 'triple2', 'flurry', 'flurry2', 'flurry3', 'riposte', 'aurora', 'shadow'];
test('團長的每一劍：判定的那一刻，劍正好在正前方', () => {
  for (const move of SWING) {
    const b = {
        ...C.newGame(() => 0.5).boss,
        move,
        bar: ['aurora', 'shadow'].includes(move) ? 2 : 0,
        state: 'strike', t: 0, dur: 0.2,
      },
      [q] = captainPose(b),
      [x, , z] = unit(q),
      a = atan2(x, z) + (q.spin ?? 0);
    assert.ok(abs(atan2(Math.sin(a), Math.cos(a))) < 0.45, `${CFG.moves[move].name}：偏 ${((a * 180) / PI).toFixed(0)} 度`);
  }
});

// 照真的規則打一招，回傳判定那一刻與之後每一格：畫面上的她離目標多遠
// guard：玩家全程舉著劍
function play(move, bar = 0, guard = false) {
  const g = C.newGame(() => 0.5),
    b = g.boss,
    p = g.player,
    step = createLunge({ game: () => g }),
    far = (CFG.moves[move].start ?? 3) - 0.3,
    L = [];
  b.bar = bar;
  b.hp = b.max = CFG.boss.hp[bar];
  g.duelled = [1, 2];
  Object.assign(b, { state: 'move', t: 0, dur: 0, gap: 0, x: 0, z: 0, f: 0, next: move, forced: move, target: 'player' });
  Object.assign(p, { x: 0, z: far, f: PI, state: 'free' });
  for (const a of [g.ally, g.ally2]) Object.assign(a, { x: 20, z: 20 });
  let hit = null,
    was = '';
  for (let i = 0; i < 400; i++) {
    const at = { x: p.x, z: p.z };
    p.hp = p.max;
    p.safe = 9;
    if (guard) Object.assign(p, { state: 'guard', t: 0 });
    C.step(g, DT);
    const rule = [b.x, b.z],
      o = step.step(DT);
    assert.deepEqual([b.x, b.z], rule, '踏步不可以改到規則裡的位置');
    const d = hypot(at.x - b.x - o.x, at.z - b.z - o.z);
    L.push({ d, off: hypot(o.x, o.z), state: b.state, t: b.t, left: b.dur - b.t });
    if (hit === null && was === 'tele' && b.state === 'strike') hit = L.length - 1;
    was = b.state;
    if (hit !== null && L.length > hit + 75) break;
  }
  assert.ok(hit !== null, `${move} 沒有出劍`);
  return { L, hit };
}
const NEAR = { 1: ['petal', 'dash', 'echo'], 2: ['shadow', 'aurora'] };
test('團長出劍：判定的那一刻，人已經踏到劍搆得到的地方；之前不提早洩漏，之後退回原位', () => {
  const bars = k => +(Object.keys(NEAR).find(b => NEAR[b].includes(k)) ?? 0);
  for (const move of ['refuse', 'salute', 'petal', 'dash', 'echo', 'shadow', 'triple', 'spin', 'rush', 'flurry']) {
    const { L, hit } = play(move, bars(move)),
      name = CFG.moves[move].name;
    // 手臂加劍 1.9 公尺，身體半徑 0.25
    if (!['aurora'].includes(move)) assert.ok(L[hit].d < 2.2, `${name}：判定時她離人還有 ${L[hit].d.toFixed(2)} 公尺`);
    for (const r of L.slice(0, hit)) if (r.state === 'tele' && r.left > 0.21) assert.ok(r.off < 1e-6, `${name}：太早動`);
    assert.ok(L[hit + 70].off < 0.06, `${name}：一秒多之後還沒退回來（${L[hit + 70].off.toFixed(2)}）`);
    for (let i = 1; i < L.length; i++) assert.ok(abs(L[i].off - L[i - 1].off) < 1.6, `${name}：第 ${i} 格突然跳開`);
  }
});

test('隊友出劍：踏到她面前才砍，砍完退回來', () => {
  for (const who of ['ally', 'ally2']) {
    const every = (who === 'ally' ? CFG.ally : CFG.mate).every,
      a = { x: 0, z: 2.3, f: PI, state: 'free', swing: 0.3 },
      g = { over: false, boss: { x: 0, z: 0, state: 'dim' }, [who]: a },
      step = createMateLunge({ game: () => g, who });
    let at = null;
    for (let i = 0; i < 70; i++) {
      a.swing -= DT;
      if (a.swing <= 0 && at === null) {
        a.swing = every;
        at = i;
      }
      const o = step(DT);
      if (i === at) assert.ok(2.3 + o.z < 1.75, `${who}：砍的時候離她 ${(2.3 + o.z).toFixed(2)} 公尺`);
      // 下一劍起手之前要退回原位
      if (at !== null && i === at + Math.floor((every - 0.2) * 60) - 1) assert.ok(abs(o.z) < 0.12, `${who}：砍完沒有退回來`);
    }
  }
});

test('空甲的十八招：判定的那一刻踏到位，不會穿過對手', () => {
  const skip = [11, 12, 16]; // 從天上刺下來、砸地、丟盾
  D.MOVES.forEach((m, i) => {
    if (skip.includes(i)) return;
    const g = D.newWalk(() => 0.5),
      e = g.foes[m.foe],
      p = g.player,
      ahead = createAhead();
    // 前面沒讓路的空甲會擋住玩家
    for (const o of g.foes.slice(0, m.foe)) o.state = 'kneel';
    g.cur = m.foe;
    Object.assign(e, { state: 'move', x: 0, gap: 0, next: i, first: true, met: true, f: 0 });
    Object.assign(p, { x: 0, z: e.z + m.start - 0.5, state: 'free' });
    let hit = null,
      was = '';
    for (let k = 0; k < 260 && (hit === null || k < hit + 40); k++) {
      const at = { x: p.x, z: p.z };
      p.hp = 100;
      p.knock = null;
      Object.assign(p, { state: 'free', x: 0 });
      D.step(g, DT, () => {});
      const go = ahead(e, m, at, DT),
        rule = hypot(at.x - e.x, at.z - e.z),
        d = hypot(at.x - e.x - Math.sin(e.f) * go, at.z - e.z - Math.cos(e.f) * go);
      if (was === 'tele' && e.state === 'strike' && hit === null) {
        hit = k;
        const reach = e.d.kind === '槍' ? 2.7 : 2;
        assert.ok(d < reach, `${m.move}：判定時離人 ${d.toFixed(2)} 公尺`);
      }
      // 直線衝的招，規則自己會衝過去（對手平常會被推開），這裡只看畫面有沒有衝得更過頭
      if (hit !== null) assert.ok(d > min(0.75, rule - 0.02), `${m.move}：穿到對手身上（${d.toFixed(2)}）`);
      was = e.state;
    }
    assert.ok(hit !== null, `${m.move} 沒有出手`);
  });
});

test('空甲的姿勢：十八招每一格都算得出來，揮的招在判定那一刻朝向對手', () => {
  D.MOVES.forEach((m, i) => {
    for (const [state, t] of [
      ...Array.from({ length: 24 }, (_, k) => ['tele', m.tele - k * DT]),
      ...Array.from({ length: 14 }, (_, k) => ['strike', k * DT]),
      ['recover', 0.1],
    ]) {
      const [q] = armourPose({ d: D.FOES[m.foe], m: i, state, t, dur: state === 'tele' ? m.tele : 0.22, hitN: 1, stepAt: 0 });
      for (const k in q)
        if (typeof q[k] === 'number') assert.ok(Number.isFinite(q[k]), `${m.move} ${state} ${t.toFixed(2)}：${k}`);
      if (state === 'strike' && !t && ![3, 11, 12, 16].includes(i)) {
        const [x, , z] = unit(q);
        assert.ok(abs(atan2(x, z)) < 0.3, `${m.move}：兵器偏 ${((atan2(x, z) * 180) / PI).toFixed(0)} 度`);
      }
    }
  });
});

test('被擋住的一劍：停在碰到的地方、彈回去，不會穿過人掃到另一邊', () => {
  const side = q => {
    const [x, , z] = unit(q);
    return atan2(x, z);
  };
  const check = (name, at) => {
    // 揮過來的那一側是正的
    const from = Math.sign(side(at(-0.05, false))) || 1,
      free = side(at(0.1, false)) * from,
      stops = Array.from({ length: 12 }, (_, i) => side(at(i * DT, true)) * from);
    assert.ok(free < -0.3, `${name}：沒被擋住時應該揮到另一邊（${free.toFixed(2)}）`);
    assert.ok(min(...stops) > -0.12, `${name}：被擋住還是掃過去了（${min(...stops).toFixed(2)}）`);
    assert.ok(max(...stops) > 0.25, `${name}：沒有彈回去（${max(...stops).toFixed(2)}）`);
  };
  const boss = { ...C.newGame(() => 0.5).boss, bar: 0, dur: 0.2 };
  for (const move of ['refuse', 'triple', 'triple2', 'flurry', 'flurry2'])
    check(
      CFG.moves[move].name,
      (t, met) => artPose({ ...boss, move, met, ...(t < 0 ? { state: 'tele', dur: 1, t: 1 + t } : { state: 'strike', t }) })[0],
    );
  // 空甲的橫斬、斜斬
  for (const i of [1, 9, 17]) {
    const m = D.MOVES[i];
    check(
      m.move,
      (t, guarded) =>
        armourPose({
          d: D.FOES[m.foe], m: i,
          guarded,
          hitN: 1,
          ...(t < 0 ? { state: 'tele', dur: m.tele, t: m.tele + t } : { state: 'strike', t, dur: 0.22 }),
        })[0],
    );
  }
  // 主角砍在盾上：第一、二劍
  CFG.attack.combo
    .slice(0, 2)
    .forEach((c, combo) =>
      check(
        `普通攻擊第 ${combo + 1} 劍`,
        (t, met) =>
          fighterPose({ who: 'player', state: 'attack', combo, t: c.hit + t, stopped: met && t >= 0 ? c.hit : null }, {}, CFG)[0],
      ),
    );
});

test('舉著劍的人：團長與空甲少踏一步，兵器交在劍上，不插進身體', () => {
  for (const move of ['refuse', 'salute', 'triple', 'flurry', 'riposte', 'spin']) {
    // 劍加手臂大約 1.9 公尺：離 2 公尺時，劍尖停在舉起的劍後面一點，還沒碰到身體
    const held = play(move, 0, true),
      d = held.L[held.hit].d;
    assert.ok(d > 1.98, `${CFG.moves[move].name}：舉著劍時踏到只剩 ${d.toFixed(2)} 公尺`);
  }
  // 空甲：同一個距離，舉劍時站遠一點
  D.MOVES.forEach((m, i) => {
    if ([3, 11, 12, 16].includes(i)) return;
    const at = state => {
      const ahead = createAhead(),
        e = { m: i, state: 'tele', dur: 1, x: 0, z: 0, f: 0, hitN: 0, d: D.FOES[m.foe] },
        p = { who: 'player', state, x: 0, z: 2 };
      let go = 0;
      for (let k = 0; k <= 60; k++) go = ahead({ ...e, t: k * DT }, m, p, DT);
      return 2 - go;
    };
    assert.ok(at('guard') > at('free') + 0.3, `${m.move}：舉劍 ${at('guard').toFixed(2)}，沒舉劍 ${at('free').toFixed(2)}`);
  });
});

test('被擋住之後的收勢：每一招都直接收回架式，不把剩下的半劍補完', () => {
  const boss = { ...C.newGame(() => 0.5).boss, dur: 1 },
    home = bar => unit(artPose({ ...boss, bar, state: 'move', move: 'refuse' })[0]),
    after = b => artPose(b)?.[0];
  for (const move of [...SWING, 'petal'])
    for (const state of ['recover', 'link', 'dim'])
      for (const t of [0, 0.1, 0.3, 0.6]) {
        const bar = ['aurora', 'shadow'].includes(move) ? 2 : 0,
          q = after({ ...boss, move, bar, state, t, met: true, petal: { ang: 0.6 } });
        // 回傳空的：交給喘息的姿勢，也不會補完
        if (!q) continue;
        const a = between(unit(q), home(bar));
        assert.ok(a < 0.35, `${CFG.moves[move].name} ${state} ${t} 秒：離架式 ${((a * 180) / PI).toFixed(0)} 度`);
      }
});

test('十三劍：擋下的每一劍都停住、彈回來，再順勢接下一劍，中間不跳', () => {
  // 劍在畫面上指的方向。轉身的那一劍，要算上整個人轉了多少
  const point = q => {
      const [x, y, z] = unit(q),
        s = q.spin ?? 0;
      return [x * Math.cos(s) + z * Math.sin(s), y, z * Math.cos(s) - x * Math.sin(s)];
    },
    at = (n, t, met, dur = 0.7) => {
      const phase = n % 4 ? 'swords' : 'gap';
      return point(thirteenPose({ state: 'finale', f: 0, x: 0, z: 0, fin: { phase, n, t, dur, met, vx: 0, vz: 0 } })[0]);
    };
  for (let n = 1; n <= 12; n++) {
    const hit = at(n, 0, true),
      free = at(n, 0.1, false),
      swing = between(hit, free);
    for (let i = 0; i <= 9; i++) {
      const q = at(n, i * DT, true),
        far = between(q, hit);
      assert.ok(far < 0.95, `第 ${n} 劍：彈得太遠（${far.toFixed(2)}）`);
      // 直刺與推劍的方向本來就不變，不用比
      if (swing > 0.3) assert.ok(between(q, free) > swing - 0.12, `第 ${n} 劍：被擋住還是掃過去了`);
    }
    if (swing > 0.3) assert.ok(between(at(n, 0.16, true), hit) > 0.25, `第 ${n} 劍：沒有彈回來`);
    // 接到下一劍蓄滿（落下前 0.12 秒）之前，轉得不可以比沒擋住時更急。節奏用設定裡最快與最慢的
    const rush = (met, dur) => {
      let most = 0;
      for (let t = 0.17; t < dur - 0.12 - DT; t += DT) most = max(most, between(at(n, t, met, dur), at(n, t + DT, met, dur)));
      return most;
    };
    for (const dur of [FINALE.least, 1.3])
      assert.ok(rush(true, dur) < rush(false, dur) + 0.12, `第 ${n} 劍之後：接下一劍時跳了一下`);
  }
});

test('砍樹根：三劍都往低處砍，劍尖停在隊友身體中線之前', () => {
  CFG.attack.combo.forEach((c, combo) => {
    const at = roots => fighterPose({ who: 'player', state: 'attack', combo, t: c.hit, roots }, {}, CFG)[0],
      normal = at(false),
      low = at(true),
      // 手伸到身前多遠，加上劍身（主角的劍 0.96 公尺）往前的部分
      tip = low.hz + low.rz + 0.96 * unit(low)[2];
    assert.ok(low.ry < normal.ry - 0.35, `第 ${combo + 1} 劍：手沒有放低`);
    assert.ok(tip < CFG.aid.stop - 0.1, `第 ${combo + 1} 劍：劍尖伸到 ${tip.toFixed(2)} 公尺，隊友站在 ${CFG.aid.stop} 公尺`);
  });
  // 規則：砍斷樹根之後 aid 會清掉，這個記號要留到這一劍收完
  const g = C.newGame(() => 0.5);
  g.duelled = [1, 2];
  Object.assign(g.boss, { state: 'move', gap: 9, x: 12, z: 0 });
  Object.assign(g.ally, { x: 0, z: 0, state: 'bound', t: 1, bindT: 9, rootMax: 5, rootHp: 5, sealed: false });
  Object.assign(g.ally2, { x: 20, z: 20 });
  Object.assign(g.player, { x: 0, z: 1.5, f: PI });
  C.press(g, 'attack');
  for (let i = 0; i < 12; i++) C.step(g, DT);
  assert.notEqual(g.ally.state, 'bound', '沒有砍斷');
  assert.equal(g.player.roots, true);
});

test('隊友被鎖定時：從前兆到劍落下、被撞退為止，劍一直舉著', () => {
  const guard = unit(fighterPose({ who: 'player', state: 'guard', t: 1 }, {}, CFG)[0]),
    up = (a, b) =>
      between(unit(fighterPose({ who: 'ally', state: 'free', plan: 'guard', swing: 0, ...a }, b, CFG)[0]), guard) < 0.05,
    her = o => ({ target: 'ally', state: 'tele', t: 1, dur: 1.2, ...o });
  assert.ok(up({}, her()), '前兆');
  assert.ok(up({}, her({ state: 'strike', t: 0.05, dur: 0.2 })), '劍落下的那一刻把劍放下來了');
  assert.ok(up({ knock: { f: 0, left: 1, v: 6 } }, her({ state: 'recover', t: 0 })), '被撞退時');
  assert.ok(up({}, her({ state: 'finale', fin: { phase: 'swords' } })), '十三劍');
  assert.ok(!up({}, her({ target: 'player' })), '砍的不是自己，不用舉');
  assert.ok(!up({ plan: 'dodge' }, her()), '要閃的時候不舉');
});

test('翼護：規則說會被擋的那一劍，雙翼在劍到之前就合攏；打得痛的時候不合', () => {
  // from：玩家站在她的哪個方向（0 是正面）；回傳那一劍的結果，和劍到前一格雙翼合攏幾成
  const cut = (from, state = 'move', bar = 0) => {
    const g = C.newGame(() => 0.5),
      b = g.boss,
      p = g.player;
    g.duelled = [1, 2];
    for (const a of [g.ally, g.ally2]) Object.assign(a, { x: 20, z: 20 });
    b.bar = bar;
    b.hp = b.max = CFG.boss.hp[bar];
    const hold = () =>
      Object.assign(b, { state, t: 0, dur: 9, gap: 9, x: 0, z: 0, f: 0, move: 'refuse', next: 'refuse', target: 'player' });
    hold();
    Object.assign(p, { x: Math.sin(from) * 2, z: Math.cos(from) * 2, f: from + PI, state: 'free' });
    C.press(g, 'attack');
    let k = 0;
    for (let i = 0; i < 40; i++) {
      hold();
      const before = guarding(g);
      C.step(g, DT);
      const hit = g.events.splice(0).find(e => e.type === 'damage' && e.who === 'player');
      if (hit) return { kind: hit.kind, k };
      k = max(before, guarding(g));
    }
    assert.fail('沒有砍中');
  };
  const front = cut(0);
  assert.equal(front.kind, 'block');
  assert.ok(front.k > 0.85, `劍到的時候雙翼只合了 ${(front.k * 100).toFixed(0)}%`);
  for (const [name, r] of [
    ['側面', cut(PI / 2)],
    ['背後', cut(PI)],
    ['光環轉暗', cut(0, 'dim')],
    ['第四階段', cut(0, 'move', 3)],
  ]) {
    assert.notEqual(r.kind, 'block', name);
    assert.equal(r.k, 0, `${name}：不會擋，雙翼卻合起來了`);
  }
});

test('規則：她的目標擋住了才算被擋住，下一劍重新算', () => {
  const g = C.newGame(() => 0.5),
    b = g.boss,
    p = g.player;
  g.duelled = [1, 2];
  for (const a of [g.ally, g.ally2]) Object.assign(a, { x: 20, z: 20 });
  const one = guard => {
    Object.assign(b, {
      state: 'move', t: 0, dur: 0, gap: 0, x: 0, z: 0, f: 0, next: 'refuse', forced: 'refuse', queue: [], chain: 0,
      target: 'player',
    });
    Object.assign(p, { x: 0, z: 2.6, f: PI, state: 'free', hp: p.max, safe: 0, knock: null });
    C.release(g, 'guard');
    for (let i = 0; i < 200 && b.state !== 'strike'; i++) {
      if (guard && b.state === 'tele' && b.dur - b.t < 0.5 && !g.input.guard) C.press(g, 'guard');
      C.step(g, DT);
    }
    return b.met;
  };
  assert.equal(one(true), true);
  assert.equal(one(false), false);
});
