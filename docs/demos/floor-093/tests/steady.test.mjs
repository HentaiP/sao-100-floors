// 鏡頭（core/steady.mjs、boss/wall.mjs）。層主 2026-12-24：她一次接很多劍技時，鏡頭轉太快看不見自己，或操作方向沒轉過來。
// 12-23 的上限是每秒 240 度、1.2 秒內轉到；這次改成約 140 度，轉完半圈要一秒多，換來看得清楚。
import test from 'node:test';
import assert from 'node:assert/strict';
const { TURN, turnTo, steerBy, dodgeBy, createSteady } = await import('../core/steady.mjs'),
  { EDGE, edgeAt, roomTo, back } = await import('../boss/wall.mjs');
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  DT = 1 / 60,
  close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);

test('她衝到背後：不超過上限，兩秒內轉到，不衝過頭', () => {
  for (const jump of [1.2, 2.4, 3.1, -3.1, Math.PI]) {
    let now = 0,
      v = 0,
      t = 0,
      fast = 0,
      over = 0;
    while (Math.abs(wrap(jump - now)) > 0.03 && t < 4) {
      const old = wrap(jump - now);
      [now, v] = turnTo(now, jump, v, DT);
      fast = Math.max(fast, Math.abs(v));
      if (Math.abs(old) < 1 && old * wrap(jump - now) < 0) over = Math.max(over, Math.abs(wrap(jump - now)));
      t += DT;
    }
    assert.ok(fast <= TURN.top + 1e-6, `${jump}：每秒 ${fast}`);
    assert.ok(t < 2, `${jump}：${t.toFixed(2)} 秒`);
    assert.ok(over < 0.05, `${jump}：轉過頭 ${over.toFixed(2)}`);
  }
});
test('在正後方左右晃：不會來回換邊', () => {
  let now = 0,
    v = 0,
    turns = 0;
  for (let i = 0; i < 30; i++) {
    const old = v;
    [now, v] = turnTo(now, Math.PI + (i % 2 ? 0.1 : -0.1), v, DT);
    if (old * v < 0) turns++;
  }
  assert.equal(turns, 0);
});
test('自己繞著她走：鏡頭跟得上，不落後', () => {
  for (const r of [2.2, 3, 6]) {
    const S = createSteady(),
      her = { x: 1, z: -2 };
    let worst = 0;
    for (let i = 0, a = 0; i < 180; i++, a += (4.4 / r) * DT) {
      S.follow({ x: her.x + Math.sin(a) * r, z: her.z + Math.cos(a) * r }, her, DT);
      worst = Math.max(worst, Math.abs(S.lag));
    }
    assert.ok(worst < 0.02, `${r} 公尺：落後 ${worst.toFixed(2)}`);
  }
});
test('她從身邊衝過、來回衝：鏡頭每秒不超過上限；玩家離「鏡頭以為她站的地方」一樣遠，構圖不變', () => {
  const S = createSteady(),
    p = { x: 0, z: 0 },
    her = { x: 0, z: -4 };
  let last = null,
    fast = 0;
  for (let i = 0; i < 400; i++) {
    const k = i % 100;
    // 每 1.7 秒從玩家身邊衝到對面 4.5 公尺外，只用四分之一秒
    if (k >= 40 && k < 55) her.z += ((i % 200 < 100 ? 1 : -1) * 8.5) / 15;
    const at = S.follow(p, her, DT),
      a = Math.atan2(at.x, at.z);
    if (last !== null) fast = Math.max(fast, Math.abs(wrap(a - last)) / DT);
    last = a;
    assert.ok(Math.hypot(at.x, at.z) < 5, '離得太遠');
  }
  assert.ok(fast <= TURN.most + 1e-6, `每秒 ${fast.toFixed(2)}`);
});
test('回到打鬥時從她真正的位置開始，不是從上次的方向慢慢轉', () => {
  const S = createSteady();
  for (let i = 0; i < 20; i++) S.follow({ x: 0, z: 3 }, { x: 0, z: 0 }, DT);
  S.rest();
  assert.equal(S.face, null);
  S.follow({ x: 0, z: -3 }, { x: 0, z: 0 }, DT);
  close(Math.abs(S.lag), 0);
});
test('鏡頭還沒轉到時，搖桿與閃避照畫面走', () => {
  const near = (a, b) => a.forEach((x, i) => close(x, b[i], 1e-9));
  near(steerBy(0, 0.3, 1), [0.3, 1]);
  near(steerBy(Math.PI, 0, 1), [0, -1]);
  assert.equal(dodgeBy(0.3, 'left'), 'left');
  assert.equal(dodgeBy(Math.PI, 'left'), 'right');
  assert.equal(dodgeBy(Math.PI, 'fwd'), 'back');
  assert.equal(dodgeBy(0, undefined), undefined);
});
test('她衝過身邊的那一下，往哪推就往畫面的哪邊走；閃避不會衝到一半反過來', async () => {
  const C = await import('../boss/rules/combat.mjs'),
    { stepPlayer } = await import('../boss/rules/player.mjs');
  const pass = (input, act) => {
    const g = C.newGame(() => 0.5),
      p = g.player,
      b = g.boss;
    // 鏡頭在玩家南邊往北看（face 是 π），她由北往南衝過去
    Object.assign(p, { x: 0, z: 0, state: 'free', safe: 9, rest: 0 });
    Object.assign(b, { state: 'strike', move: 'dash', f: 0, t: 0, dur: 0.28, z: -4 });
    Object.assign(g.input, { ...input, sx: input.x, sy: input.y, face: Math.PI });
    act?.(g);
    for (let i = 0; i < 16; i++) {
      b.z = -4 + (i / 15) * 8.5;
      stepPlayer(g, DT);
    }
    return p;
  };
  assert.ok(pass({ x: 1, y: 0 }).x > 0.6, '右');
  assert.ok(pass({ x: -1, y: 0 }).x < -0.6, '左');
  assert.ok(pass({ x: 0, y: 1 }).z < -0.5, '往前是往北');
  assert.ok(pass({ x: 0, y: -1 }).z > 0.5, '往後是往南');
  assert.ok(pass({ x: 0, y: 0 }, g => C.press(g, 'dodge', 'right')).x > 1.4, '往右閃');
  assert.ok(pass({ x: 0, y: 0 }, g => C.press(g, 'dodge', 'left')).x < -1.4, '往左閃');
});
test('靠牆：鏡頭不穿牆；站近一點就抬高一點', () => {
  assert.equal(edgeAt(2), EDGE.low);
  assert.equal(edgeAt(4), EDGE.high);
  for (let a = 0; a < 6.3; a += 0.3) {
    const p = { x: 0, z: 33 },
      r = roomTo(p, a, EDGE.high);
    close(Math.hypot(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r), EDGE.high);
    const k = back(p, a, 5, 3.65, 3);
    assert.ok(Math.hypot(p.x + Math.sin(a) * k.d, p.z + Math.cos(a) * k.d) < EDGE.high + 0.02);
    if (k.d < 4) assert.ok(k.y > 3.9, '沒有抬高');
  }
  const open = back({ x: 0, z: 0 }, 0, 5, 3.65, 3);
  assert.deepEqual([open.d, open.y], [5, 3.65]);
});
test('隊友不貼在玩家身上', async () => {
  const C = await import('../boss/rules/combat.mjs');
  const g = C.newGame(() => 0.4);
  for (let i = 0; i < 160; i++) C.step(g, DT);
  let near = 0,
    n = 0;
  for (let i = 0; i < 60 * 20; i++) {
    Object.assign(g.player, { hp: 100, safe: 9 });
    if (g.player.state === 'stun') g.player.state = 'free';
    g.input.x = Math.sin(i / 40);
    C.step(g, DT);
    for (const a of [g.ally, g.ally2]) {
      n++;
      if (a.state === 'free' && !a.dashing && Math.hypot(a.x - g.player.x, a.z - g.player.z) < 1) near++;
    }
  }
  assert.ok(near / n < 0.01, `${((near / n) * 100).toFixed(1)}% 的時間貼著玩家`);
});
