// 致命攻擊前兆至少 0.8 秒、每條血都有 Switch 窗口。2026-12-24 由舊正式 Demo 移過來。
// 連斬（霜華三疊、散華、十字霜）的整段劍路在第一劍的前兆就全部畫在地上（boss.md §6），所以後面幾劍從整段開始算起。
import test from 'node:test';
import assert from 'node:assert/strict';
const { CFG, chainOf, newGame, step, canSwitch } = await import('../boss/rules/combat.mjs');
const { seeded, person, PEOPLE } = await import('./bots.mjs');

const MIN_TELE = 0.8;
// 打一場，逐幀交給 each(g)；種子 100–159 和平衡測試相同
function run(seed, who, each) {
  const g = newGame(seeded(seed)),
    bot = person(PEOPLE[who], seeded(seed + 7777));
  while (!g.over && g.time < 600) {
    bot(g, 1 / 60);
    step(g, 1 / 60);
    each(g);
    g.events.length = 0;
  }
  return g;
}

test('設定表：每一招的前兆都至少 0.8 秒', () => {
  for (const [k, m] of Object.entries(CFG.moves)) if (!m.of) assert.ok(m.tele >= MIN_TELE, `${k} 前兆 ${m.tele} 秒`);
  for (const k of Object.keys(CFG.moves).filter(k => CFG.moves[k].then && !CFG.moves[k].of)) {
    let t = 0;
    for (const q of chainOf(k)) assert.ok((t += CFG.moves[q].tele) >= MIN_TELE, `${q} 只提前 ${t} 秒畫出來`);
  }
});

test('實際打 60 場：每次從前兆到出劍都至少 0.8 秒，連招、Switch 後、花眠中都一樣', t => {
  let n = 0,
    low = 9;
  for (let s = 100; s < 160; s++) {
    let at = null,
      prev = null;
    run(s, 'normal', g => {
      const st = g.boss.state;
      // 接續的一劍（of）沿用整段開始的時間；靜心的反斬是另外起手
      const next = CFG.moves[g.boss.move]?.of && g.boss.move !== 'riposte';
      if (st === 'tele' && prev !== 'tele' && !next) at = g.time;
      if (st === 'strike' && prev === 'tele') {
        const d = g.time - at;
        n++;
        low = Math.min(low, d);
        assert.ok(d >= MIN_TELE - 1e-6, `種子 ${s} ${g.boss.move} 只有 ${d.toFixed(3)} 秒`);
      }
      prev = st;
    });
  }
  t.diagnostic(`量了 ${n} 次出劍，最短前兆 ${low.toFixed(2)} 秒`);
  assert.ok(n > 1000, '出劍次數太少：' + n);
});

test('每條血都出現過 Switch 窗口；每條血的出招池都有能打開窗口的招', t => {
  const seen = [0, 0, 0];
  for (let s = 100; s < 160; s++)
    run(s, 'skilled', g => {
      if (canSwitch(g)) seen[g.boss.bar]++;
    });
  t.diagnostic(`可以 Switch 的幀數，第一到第三條血：${seen.join('、')}`);
  for (const k of [0, 1, 2]) assert.ok(seen[k] > 0, `第 ${k + 1} 條血沒有 Switch 窗口`);
  // 格擋成功會打開窗口；每條血至少要有一招可以格擋（不是只能閃）
  for (const [k, pool] of CFG.boss.pick.entries())
    assert.ok(
      Object.keys(pool).some(m => CFG.moves[m].guard < 1),
      `第 ${k + 1} 條血沒有可格擋的招`,
    );
});
