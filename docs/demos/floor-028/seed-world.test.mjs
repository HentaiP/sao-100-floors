// 世界的時段與天氣（seed-world.js）。執行：node docs/demos/floor-028/seed-world.test.mjs
import assert from 'node:assert/strict';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { DESIGN, buildStormSchedule, stormPhaseAt } from './scent-rules.js';
import { createDay, createSky, worldStep } from './seed-world.js';

const HOUR = 3600000, DT = 1 / 30;
function day() {
  const clock = new AincradClock({ nowMs: () => Date.UTC(2026, 11, 24, 3) }); clock.setHours(12); clock.setSpeed(0);
  const s = { clock, arranged: 0 }; s.day = createDay({ clock, arrange: () => { s.arranged += 1; } });
  /** 走 sec 秒，回傳一格最多走了幾個小時。 */
  s.run = (sec) => { let most = 0; for (let t = 0; t < sec; t += DT) { const a = clock.ms; s.day.tick(DT); most = Math.max(most, Math.abs(clock.ms - a) / HOUR); } return most; };
  s.at = () => Math.round(clock.time.hours * 1000) / 1000;
  return s;
}

{ // 進場前第一次聽到：直接到位，大家也站好
  const s = day(); s.day.hear('night', false);
  assert.deepEqual([s.at(), s.arranged, s.day.label()], [23, 1, '夜晚']);
  s.day.hear(null, true); s.day.hear('toString', true); s.day.hear('tea_time', true); s.run(40); assert.deepEqual([s.at(), s.day.label()], [23, '夜晚'], '不知道、認不得：維持原樣');
}
{ // 一整天，每個時段走完再換下一個：一直往前、沒有一格跳超過 5 分鐘，最後剛好過一天
  const s = day(); s.day.hear('morning', false); const from = s.clock.ms;
  for (const [id, hour] of [['afternoon', 14.5], ['evening', 17], ['night', 23], ['morning', 9]]) {
    s.day.hear(id, true); const a = s.clock.ms; s.day.tick(DT); assert.ok(s.clock.ms >= a && s.clock.ms - a < HOUR / 60, '剛換時段：不會跳');
    const most = s.run(31); assert.ok(most < 5 / 60 * 6, `${id} 一格走了 ${most} 小時`); assert.equal(s.at(), hour);
  }
  assert.ok(Math.abs(s.clock.ms - from - 24 * HOUR) < 5); assert.equal(s.arranged, 1, '玩家看得到的時候，大家用走的');
}
{ // 還在走就又換了（時鐘變快、離開分頁很久才回來）：從現在的樣子接著走
  const s = day(); s.day.hear('afternoon', false); s.day.hear('evening', true); s.run(10); const a = s.clock.ms;
  s.day.hear('night', true); s.day.tick(DT); assert.ok(s.clock.ms >= a && s.clock.ms - a < HOUR / 60); s.run(31); assert.equal(s.at(), 23);
}
{ // 同一個時刻的兩個名字、差一點點的捨入：不會繞一整天
  const s = day(); s.day.hear('dusk', false); const a = s.clock.ms; s.clock.setMs(a + 1); s.day.hear('evening', true); s.run(31); assert.ok(Math.abs(s.clock.ms - a) < 5);
  s.day.hear('afternoon', true); s.run(31); assert.ok(Math.abs(s.clock.ms - a + 2.5 * HOUR) < 5, '往回撥：直接回去');
}
{ // 進場以後才第一次知道（例如剛登入）：慢慢過去，不會一下子天黑
  const s = day(); s.day.hear('night', true); s.day.tick(DT); assert.ok(s.at() < 12.1); s.run(31); assert.deepEqual([s.at(), s.arranged], [23, 0]);
}

const L = DESIGN.stormWarningLeadS, on = (s) => { let shown = null; const { hear, now } = s; s.hear = (id) => hear(id); s.now = (dt) => { const w = now(dt, shown); shown = w ? w.phase : shown ?? 'clear'; return w; }; return s; }, look = (s, dt = DT) => { const w = s.now(dt); return w && [w.phase, w.gray, w.mist]; };      // on：像 main.js 那樣，每格把上一格的樣子交回去
{ // 沒有聽說：這一層自己的時程
  const s = on(createSky(L)); assert.equal(s.now(DT), null); s.hear(null); s.hear('sunshower'); assert.equal(s.now(DT), null);
}
{ // 三種不下雨的
  const s = on(createSky(L));
  for (const [id, gray, mist] of [['clear_cold_wind', 0, 0], ['cold_fog', 1, 1], ['overcast', 1, 0]]) { s.hear(id, true); assert.deepEqual(look(s), ['clear', gray, mist]); assert.equal(s.now(DT).until, Infinity); }
  s.hear('sunshower'); assert.equal(look(s), null, '這裡沒有的代號：照這一層自己的時程');
  for (const odd of ['snow', '__proto__', 'constructor', 7, {}, undefined]) { s.hear('sudden_storm'); while (look(s)[0] !== 'storm'); s.hear(odd); assert.equal(look(s), null, `正在下的時候送 ${String(odd)}：不會一直下`); s.hear('overcast'); assert.deepEqual(look(s), ['clear', 1, 0]); }
}
{ // 玩家在場時開始下：先預警滿 90 秒才下，外殼重複說也不會重來；雨停就停
  const s = on(createSky(L)); s.hear('overcast'); look(s); s.hear('sudden_storm'); let warned = 0;
  while (look(s)[0] === 'warning') { warned += DT; if (warned > 30 && warned < 30.1) s.hear('sudden_storm'); assert.ok(warned < L + 1); assert.ok(s.now(0).until <= L); }
  assert.ok(Math.abs(warned - L) < 0.1, `預警 ${warned} 秒`); for (let i = 0; i < 9000; i++) assert.equal(look(s)[0], 'storm');
  s.hear('clear_cold_wind'); assert.equal(look(s)[0], 'clear');
  s.hear('sudden_storm'); assert.equal(look(s)[0], 'warning'); s.hear('cold_fog'); assert.deepEqual(look(s), ['clear', 1, 1], '還沒下就轉晴：不下了');
  s.hear('sudden_storm'); assert.ok(s.now(0).until === L, '下一場重新數');
}
{ // 一進來就在下：已經在下，而且不用慢慢變；snap 只說一次。這一層自己的時程正在下時才知道：接著下
  const s = on(createSky(L)); s.hear('clear_cold_wind'); s.hear('sudden_storm'); assert.deepEqual([s.now(DT).phase, s.now(DT).snap], ['storm', false]);
  const f = on(createSky(L)); f.hear('cold_fog'); assert.deepEqual([f.now(DT).snap, f.now(DT).snap], [true, false]); f.hear(null); assert.equal(f.now(DT), null, '不知道了：交還');
  const g = createSky(L); assert.equal(g.now(DT, null), null); g.hear('sudden_storm'); assert.equal(g.now(DT, 'storm').phase, 'storm');
  const h = createSky(L); assert.equal(h.now(DT, null), null); h.hear('sudden_storm'); assert.equal(h.now(DT, 'clear').phase, 'warning', '玩了一陣子才登入：看過晴天，要預警');
}
{ // 手機一秒十格、兩格：90 秒的預警與 30 秒的天色照真的時間；切走十分鐘再回來，預警還在
  for (const fps of [60, 10, 2]) {
    const s = on(createSky(L)), d = day(); s.hear('overcast'); s.now(0); d.day.hear('afternoon', false); s.hear('sudden_storm'); d.day.hear('night', true); let t = 0, dark = 0;
    while (s.now(worldStep(1 / fps)).phase === 'warning') { t += 1 / fps; d.day.tick(worldStep(1 / fps)); if (!dark && d.at() === 23) dark = t; }
    assert.ok(Math.abs(t - L) <= 1 / fps + 0.01, `${fps} 格：預警 ${t} 秒`); assert.ok(Math.abs(dark - 30) <= 1 / fps + 0.2, `${fps} 格：天色 ${dark} 秒`);
  }
  const s = on(createSky(L)); s.hear('overcast'); s.now(0); s.hear('sudden_storm'); s.now(worldStep(20)); const left = s.now(worldStep(600)).until; assert.ok(left > 87 && left < 90, `切回來還剩 ${left} 秒`);
}
{ // 欄位和這一層自己的時程對得上
  const own = stormPhaseAt(0, buildStormSchedule(28)), s = createSky(L); s.hear('sudden_storm'); const w = s.now(DT, 'clear'); for (const k of ['phase', 'until']) assert.equal(typeof w[k], typeof own[k]);
}
console.log('seed-world：全部通過');
