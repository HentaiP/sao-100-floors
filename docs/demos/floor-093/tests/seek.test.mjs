// 自己跑過去打、救人（層主 2026-12-24）：
//   「普通攻擊預設往 boss 身上打，而不是一定要走到旁邊普攻，當你按下就會自動往 boss 身邊走，但需考量幫助隊友脫離花眠的問題」
//   「有隊友進入花眠時要去救人，現在還是會遇到無法快速救隊友的問題，方向會很亂」
// 取代 12-23 的規則（攻擊鍵看距離與走向，猜要救人還是打她）：現在救人是另一顆鍵。
import test from 'node:test';
import assert from 'node:assert/strict';
const C = await import('../boss/rules/combat.mjs'),
  { CFG, FINALE, newGame, press, step } = C,
  { SEEK } = await import('../core/seek.mjs'),
  { stepPlayer } = await import('../boss/rules/player.mjs');
const T = 1 / 60,
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// 她站在原地不動、不出招；玩家與隊友照指定的位置
function arena({ me = {}, boss = {}, ally = {}, ally2 = {}, bar = 1 } = {}) {
  const g = newGame(seeded(5));
  for (let i = 0; i < 160; i++) step(g, T);
  for (let i = 0; i < bar; i++) C.nextBar(g);
  Object.assign(g.boss, { state: 'recover', t: 0, dur: 99, x: 0, z: 0, f: 0, target: 'player', bored: 0, queue: [], ...boss });
  Object.assign(g.player, { x: 0, z: 10, state: 'free', t: 0, hp: 100, safe: 99, rest: 0, comboT: 0, ...me });
  Object.assign(g.ally, { state: 'free', x: 15, z: 15, ...ally });
  Object.assign(g.ally2, { state: 'free', x: -15, z: 15, ...ally2 });
  Object.assign(g.input, { x: 0, y: 0, guard: false });
  g.buf = null;
  return g;
}
const asleep = o => ({ state: 'sleep', t: 1, sleepT: 60, rootHp: 60, rootMax: 60, sealed: false, ...o }),
  // 走 sec 秒；她與睡著的人釘在原地。each 每一步先執行，回傳 true 就停
  run = (g, sec, each) => {
    const at = { x: g.boss.x, z: g.boss.z };
    for (let i = 0; i < sec / T; i++) {
      if (each?.(g, i * T)) return i * T;
      Object.assign(g.boss, { ...at, t: Math.min(g.boss.t, 1), bored: 0 });
      for (const a of [g.ally, g.ally2]) if (a.state === 'free') a.swing = 9;
      step(g, T);
    }
    return null;
  };

test('攻擊：離她很遠時按一下，就跑過去砍到她', () => {
  for (const z of [4, 7, 12, 20]) {
    const g = arena({ me: { z } }),
      hp = g.boss.hp;
    press(g, 'attack');
    const t = run(g, 4, () => g.boss.hp < hp);
    assert.ok(t !== null, `${z} 公尺：沒有砍到`);
    assert.ok(t < (z - SEEK.reach) / SEEK.run + 0.45, `${z} 公尺花了 ${t.toFixed(2)} 秒`);
    assert.equal(g.player.save, null);
  }
});
test('攻擊：她在劍的範圍內就直接揮，不會先跑', () => {
  const g = arena({ me: { z: 2.5 } });
  press(g, 'attack');
  step(g, T);
  assert.equal(g.player.state, 'attack');
  assert.equal(g.player.seek, null);
});
test('跑到一半：推搖桿、閃避、格擋、喝藥、Switch 都會停下來；一直推著同一個方向不算', () => {
  const start = (x = 0, y = 0) => {
    const g = arena({ me: { z: 14, hp: 50 } });
    Object.assign(g.input, { x, y });
    press(g, 'attack');
    run(g, 0.2);
    assert.ok(g.player.seek, '沒有跑起來');
    return g;
  };
  for (const [x, y] of [
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    const g = start();
    Object.assign(g.input, { x, y });
    step(g, T);
    assert.equal(g.player.seek, null, `推 ${x},${y} 還在跑`);
  }
  for (const key of ['dodge', 'guard', 'potion']) {
    const g = start();
    press(g, key, 'left');
    run(g, 0.1);
    assert.equal(g.player.seek, null, key);
    assert.equal(g.player.state, { dodge: 'dodge', guard: 'guard', potion: 'use' }[key]);
  }
  const g = start(1, 0),
    hp = g.boss.hp;
  assert.ok(run(g, 3, () => g.boss.hp < hp) !== null, '一直推著右邊，也要跑得到');
});
test('正在往後退時按攻擊：原地揮劍，不會被拉回去', () => {
  const g = arena({ me: { z: 9 } });
  g.input.y = -1;
  press(g, 'attack');
  step(g, T);
  assert.equal(g.player.state, 'attack');
});
test('她現在打不到、或不該洩漏位置時，不自己跑：過場、在空中、無光之影熄燈', () => {
  for (const boss of [
    { state: 'oath', dur: 8 },
    { state: 'claim', dur: 2 },
    { state: 'tele', move: 'fall', t: 0.8, dur: 1.5 },
    { state: 'tele', move: 'shadow', t: 0.4, dur: 1.7, veil: { x: 0, z: 0, side: 1, off: 0, feint: 0, d: 5, n: 0 } },
  ]) {
    const g = arena({ me: { z: 12 } });
    Object.assign(g.boss, boss);
    press(g, 'attack');
    // 只走玩家這一步，她的劇本不往下跑
    const was = g.player.z;
    stepPlayer(g, T);
    assert.equal(g.player.seek, null, JSON.stringify(boss.state + (boss.move ?? '')));
    assert.ok(Math.abs(g.player.z - was) < 0.3);
  }
});
test('花影齊斬：往最近的一個跑，不會直接指出誰是本體', () => {
  const g = arena({ me: { z: 9 } });
  Object.assign(g.boss, {
    state: 'tele', move: 'echo', t: 0.5, dur: 1.3, x: -6, z: 0, goal: { x: -6, z: 0 }, veil: { x: 0, z: 0, side: 0 },
    echo: [
      { x: 1, z: 4, f: 0, dead: false },
      { x: 6, z: 0, f: 0, dead: false },
    ],
  });
  press(g, 'attack');
  const p = g.player,
    was = far(p, g.boss.echo[0]);
  for (let i = 0; i < 12; i++) step(g, T);
  assert.ok(was - far(p, { x: 1, z: 4 }) > 0.8, '沒有往最近的分身跑');
});
test('斬她的主根：站在她正面按攻擊，會繞到背後去砍，不會從她身上穿過', () => {
  const g = arena({ me: { z: 5 } });
  Object.assign(g.boss, { state: 'root', t: 0, dur: 12, locked: true, rootHp: 300, rootMax: 300 });
  press(g, 'attack');
  let near = 9;
  const t = run(g, 4, () => {
    near = Math.min(near, far(g.player, g.boss));
    return g.boss.rootHp < 300;
  });
  assert.ok(t !== null && t < 2, '砍到主根花了 ' + t);
  assert.ok(near > 1.5, '離她最近 ' + near.toFixed(2));
});
// 2026-12-24 層主改的規則：裂口在她背後那截主根上，她跪在哪裡就在哪裡；以前固定在樹幹
test('最後一擊：站在她面前按攻擊，會繞到她背後的裂口砍下去', () => {
  const g = arena({ me: { x: 0.4, z: 2.2 } });
  Object.assign(g.boss, { bar: 3, state: 'crack', t: 0, dur: 10, x: 0, z: 0, f: 0 });
  press(g, 'attack');
  for (let i = 0; i < 60 * 6 && !g.over; i++) {
    if (g.player.state === 'free' && !g.player.seek && !g.buf) press(g, 'attack');
    step(g, T);
  }
  assert.equal(g.over, 'win');
});
test('最後一擊：從庭院的另一頭按一次攻擊，也會一路跑到裂口前砍下去', () => {
  // 不釘住她，讓十秒的倒數照真的走
  const g = arena({ bar: 3, me: { x: 0, z: 31 } });
  Object.assign(g.boss, { bar: 3, state: 'crack', t: 0, dur: FINALE.crack, x: 0, z: -24, f: 0 });
  press(g, 'attack');
  let t = 0;
  for (; t < FINALE.crack + 1 && !g.over; t += T) step(g, T);
  assert.equal(g.over, 'win', `跑了 ${t.toFixed(1)} 秒，停在離她 ${far(g.player, g.boss).toFixed(1)} 公尺`);
});

/* ---------- 救人 ---------- */
test('救人：按一下就跑過去，一路砍到醒，不用再按', () => {
  for (const [x, z] of [
    [6, 12],
    [-14, 3],
    [2, 8],
    [0, -12],
  ]) {
    const g = arena({ ally: asleep({ x, z }) }),
      hp = g.boss.hp,
      p = g.player,
      way = far(p, g.ally);
    press(g, 'aid');
    let near = 9;
    const t = run(g, 8, () => {
      near = Math.min(near, far(p, g.boss));
      return g.ally.state === 'free';
    });
    assert.ok(t !== null, `(${x}, ${z}) 沒救到`);
    // 跑過去的時間，加上三劍一輪砍掉 60：兩輪不到
    assert.ok(t < (way * 1.45) / SEEK.aid + 2.6, `(${x}, ${z}) 離 ${way.toFixed(1)} 公尺，花了 ${t.toFixed(2)} 秒`);
    assert.equal(g.boss.hp, hp, '救人的途中砍到她了');
    assert.ok(near > 1.5, `從她身上穿過：最近 ${near.toFixed(2)}`);
    run(g, 0.1);
    assert.equal(p.save, null, '救完要停下來');
  }
});
test('救人：她就在旁邊也不會打錯人；途中按攻擊或劍技都還是砍樹根', () => {
  for (const key of [null, 'attack', 'skill']) {
    const g = arena({ me: { z: 3 }, ally: asleep({ x: 1.2, z: 1.6, rootHp: 90, rootMax: 90 }) }),
      hp = g.boss.hp;
    press(g, 'aid');
    let n = 0;
    const t = run(g, 6, () => {
      if (key && ++n % 14 === 0) press(g, key, 'slant');
      return g.ally.state === 'free';
    });
    assert.ok(t !== null, key + ' 沒救到');
    assert.equal(g.boss.hp, hp, key + '：砍到她了');
  }
});
test('救人途中被打中，硬直完繼續；推搖桿、閃避、格擋就停', () => {
  const go = () => {
    const g = arena({ ally: asleep({ x: 8, z: 14 }) });
    press(g, 'aid');
    run(g, 0.3);
    return g;
  };
  let g = go();
  Object.assign(g.player, { state: 'stun', t: 0 });
  assert.ok(run(g, 6, () => g.ally.state === 'free') !== null, '硬直之後沒有接著救');
  for (const stop of [g => (g.input.x = -1), g => press(g, 'dodge', 'left'), g => press(g, 'guard')]) {
    g = go();
    stop(g);
    run(g, 0.05);
    assert.equal(g.player.save, null);
    assert.equal(g.player.seek, null);
  }
});
test('救誰：最近的先；差不多遠就先救時間快到的；封著的不算，沒有人要救就沒反應', () => {
  let g = arena({ ally: asleep({ x: 3, z: 10 }), ally2: asleep({ x: -12, z: 10 }) });
  assert.equal(C.rescueOf(g), g.ally);
  g = arena({ ally: asleep({ x: 4, z: 10, sleepT: 18 }), ally2: asleep({ x: -5, z: 10, sleepT: 3 }) });
  assert.equal(C.rescueOf(g), g.ally2, '一樣遠時先救快要沉下去的');
  g = arena({ ally: asleep({ x: 3, z: 10, sealed: true }) });
  assert.equal(C.rescueOf(g), null);
  press(g, 'aid');
  run(g, 0.2);
  assert.equal(g.player.save, null);
  assert.ok(
    g.extra.some(e => e.type === 'rootSealed'),
    '封著時要告訴玩家',
  );
  g = arena();
  press(g, 'aid');
  assert.equal(g.buf, null);
});
test('攻擊鍵：打她。隊友睡在附近也不會被拉過去；只有他就在腳邊、又比她近時才砍樹根', () => {
  const hit = o => {
    const g = arena(o),
      root = g.ally.rootHp,
      hp = g.boss.hp;
    press(g, 'attack');
    run(g, 3, () => g.boss.hp < hp || g.ally.rootHp < root);
    return g.boss.hp < hp ? '她' : g.ally.rootHp < root ? '樹根' : '沒有';
  };
  assert.equal(hit({ me: { z: 8 }, ally: asleep({ x: 3, z: 9 }) }), '她', '隊友比較近，但搆不到');
  assert.equal(hit({ me: { z: 2 }, ally: asleep({ x: 2.2, z: 2 }) }), '她', '兩個都搆得到，她比較近');
  assert.equal(hit({ me: { z: 6 }, ally: asleep({ x: 1, z: 6.5 }) }), '樹根', '隊友就在腳邊，她搆不到');
  assert.equal(hit({ me: { z: 6 }, ally: asleep({ x: 1, z: 6.5, sealed: true }) }), '她', '封著的不砍');
});
test('藥水 5 罐、回復結晶 1 顆', () => {
  const g = newGame(seeded(1));
  assert.deepEqual(g.items, { potion: 5, crystal: 1 });
  assert.equal(CFG.items.potion.n, 5);
});
