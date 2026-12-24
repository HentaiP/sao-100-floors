// 野獸的身體反應與腳步（層主 2026-12-24：肢體動作的合理性）：咬在哪裡、挨打怎麼甩頭、繞圈時身體朝哪裡。只算畫面，規則不變。
import test from 'node:test';
import assert from 'node:assert/strict';
const { createKick } = await import('../core/kick.mjs'),
  { surge, stroll } = await import('../models/beast-steps.mjs'),
  { MOVES } = await import('../field/wild.mjs');
const DT = 1 / 60,
  { abs, PI, cos, sin } = Math;

// 牠在原點、面向 +z；人在正前方 d 公尺。回傳判定那一刻，牠的中心離人幾公尺
function bite(kind, id, state, d, lead = false) {
  const mv = MOVES[id],
    e = { kind, lead, id, mv, state: 'tele', t: 0, dur: mv.tele, x: 0, z: 0, f: 0 },
    p = { x: 0, z: d, state },
    v = {},
    at = mv.hits[0][0];
  let go = 0;
  for (; e.t < e.dur; e.t += DT) go = surge(v, e, p, DT);
  Object.assign(e, { state: 'strike', t: 0 });
  for (; e.t < at; e.t += DT) go = surge(v, e, p, DT);
  return d - go;
}
test('咬人：沒舉劍時咬到身上，舉著劍時停在劍上', () => {
  for (const [kind, id, lead] of [
    ['wolf', 'snap'],
    ['wolf', 'snap', true],
    ['wolf', 'flank'],
    ['lizard', 'bite'],
    ['eater', 'claw'],
  ])
    for (const d of [1.6, 2.4]) {
      const free = bite(kind, id, 'free', d, lead),
        held = bite(kind, id, 'guard', d, lead);
      assert.ok(held - free > 0.35, `${kind} ${id} ${d} 公尺：舉劍 ${held.toFixed(2)}，沒舉劍 ${free.toFixed(2)}`);
    }
});

test('人貼到嘴前面：整隻往後讓；站在側面就不讓；倒下的不動', () => {
  const run = (kind, x, z, state = 'move') => {
    const e = { kind, id: '', mv: null, state, t: 0, dur: 0, x: 0, z: 0, f: 0 },
      v = {};
    let go = 0;
    for (let i = 0; i < 120; i++) go = surge(v, e, { x, z, state: 'free' }, DT);
    return go;
  };
  for (const kind of ['wolf', 'lizard', 'eater']) {
    assert.ok(run(kind, 0, 1.2) < -0.2, `${kind}：人就在嘴前面，卻沒有讓開`);
    assert.ok(abs(run(kind, 0, 4)) < 0.01, `${kind}：人在遠處，不用讓`);
    assert.ok(abs(run(kind, 1.4, 0.4)) < 0.01, `${kind}：人在側面，不用讓`);
    assert.ok(abs(run(kind, 0, 1.2, 'dead')) < 0.01, `${kind}：倒下了還會動`);
  }
});

test('繞著人走：身體轉向走的方向；後退時倒著走；停下來出招就轉回來', () => {
  // way：往哪裡走（相對於面向的角度）；回傳最後的 { veer, back }
  const e = { x: 0, z: 0, f: 0.7, state: 'move' },
    v = { px: 0, pz: 0 },
    go = (way, speed, n, state = 'move') => {
      e.state = state;
      for (let i = 0; i < n; i++) {
        e.x += sin(e.f + way) * speed * DT;
        e.z += cos(e.f + way) * speed * DT;
        stroll(v, e, DT);
      }
    };
  go(PI / 2, 2.6, 60);
  assert.ok(v.veer > 1.2 && !v.back, `往左繞：身體只轉了 ${v.veer.toFixed(2)}`);
  go(-PI / 2, 2.6, 80);
  assert.ok(v.veer < -1.2 && !v.back, `往右繞：身體只轉了 ${v.veer.toFixed(2)}`);
  go(PI, 1.2, 80);
  assert.ok(v.back && abs(v.veer) < 0.2, `後退：${v.back} ${v.veer.toFixed(2)}`);
  go(PI / 2, 2.6, 60);
  // 起手最短 0.95 秒，咬之前要已經正對著人
  go(0, 0, 40, 'tele');
  assert.ok(abs(v.veer) < 0.08, `出招前還沒轉回來：${v.veer.toFixed(2)}`);
});

test('挨打：頭往劍走的方向甩，身體往後一頓，很快回到原位；重的甩得少', () => {
  const run = (k, n) => {
    const top = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      k.step(DT);
      k.x.forEach((x, j) => {
        if (abs(x) > abs(top[j])) top[j] = x;
      });
    }
    return top;
  };
  // 牠面向 -z（對著玩家）時，畫面上往 +x 的劍，把牠的頭帶往 +x
  const wolf = createKick('wolf');
  wolf.struck('normal', PI, { x: 1, y: 0, z: 0 });
  const [back, side] = run(wolf, 45);
  assert.ok(back > 0.04, '身體沒有往後');
  assert.ok(side < -0.25, `頭甩錯邊：${side.toFixed(2)}`);
  assert.ok(
    wolf.x.every(x => abs(x) < 0.02),
    '0.75 秒後還在晃',
  );
  const other = createKick('wolf');
  other.struck('normal', PI, { x: -1, y: 0, z: 0 });
  assert.ok(run(other, 45)[1] > 0.25, '反手砍，頭要往另一邊');
  const big = createKick('eater');
  big.struck('normal', PI, { x: 1, y: 0, z: 0 });
  assert.ok(abs(run(big, 45)[1]) < abs(side) * 0.6, '噬鋼獸不該和狼甩得一樣多');
  // 連續十下也有上限
  const many = createKick('wolf');
  for (let i = 0; i < 10; i++) {
    many.struck('strong', 0, { x: 1, y: 1, z: 0 });
    run(many, 4);
  }
  assert.ok(abs(many.x[1]) <= 1 && many.x[0] <= 0.45, '越甩越遠');
});

test('咬在劍上：頭被頂起來，整隻往後退，比挨一劍更重', () => {
  const peak = f => {
    const k = createKick('wolf');
    f(k);
    let back = 0,
      up = 0;
    for (let i = 0; i < 30; i++) {
      k.step(DT);
      back = Math.max(back, k.x[0]);
      up = Math.max(up, k.x[2]);
    }
    return [back, up];
  };
  const cut = peak(k => k.struck('strong', 0, { x: 1, y: 0, z: 0 })),
    guard = peak(k => k.stopped('guard', 1)),
    parry = peak(k => k.stopped('parry', 1));
  assert.ok(guard[0] > cut[0] && guard[1] > 0.2);
  assert.ok(parry[0] > guard[0] && parry[1] > guard[1]);
});
