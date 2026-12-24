// 庭院的寫法是 me.pose(...fighterPose(p, b, CFG), dt)：多回傳一個值，就會被當成這一格的時間。
// 2026-12-23 層主回報「四方斬時角色消失、斜斬沒有動作」，就是多了第三個值（轉身角度）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export async function resolve(s, c, n) { return s.endsWith('/poses.mjs') ? { url: 'data:text/javascript,' + encodeURIComponent('export const idle = 0, captainPose = 0, pose = 0, PARRIED = t => ({ hy: 3 + t }); export const fighterPose = (a) => a.state === "skill" ? [{ hy: 1 }, 60, -6.28] : [{ hy: 2 }, 9];'), shortCircuit: true } : n(s, c); }`,
    ),
);
const { fighterPose, turn, swat } = await import('../boss/poses/court-poses.mjs');
test('庭院的姿勢函式只回傳兩個值，轉身角度另外記', () => {
  const me = { who: 'player', state: 'skill' },
    r = fighterPose(me, {}, {});
  assert.equal(r.length, 2);
  assert.equal(turn.player, -6.28);
  assert.equal(fighterPose({ who: 'player', state: 'free' }, {}, {}).length, 2);
  assert.equal(turn.player, 0);
});
test('彈開之後撥劍的動作：照真實時間走、一樣只回傳兩個值，時間過了就回到格擋', () => {
  const me = { who: 'player', state: 'guard' };
  swat.t = 0.1;
  const r = fighterPose(me, {}, {});
  assert.equal(r.length, 2);
  assert.equal(r[0].hy, 3.1);
  swat.t = 1;
  assert.equal(fighterPose(me, {}, {})[0].hy, 2);
  assert.equal(fighterPose({ who: 'ally', state: 'guard' }, {}, {})[0].hy, 2);
});
test('隊友的姿勢不會改到玩家的轉身角度', () => {
  fighterPose({ who: 'player', state: 'skill' }, {}, {});
  fighterPose({ who: 'ally', state: 'free' }, {}, {});
  assert.equal(turn.player, -6.28);
});
test('庭院走轉接檔，不直接用 core/poses.mjs', () => {
  const file = f => readFileSync(new URL(f, import.meta.url), 'utf8'),
    map = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(file('../index.html'))[1]);
  // 本機試做靠 import map 換檔；搬成正式 Demo 之後，庭院直接 import 轉接檔（self-docs/tools/ship/）
  if (map.scopes)
    assert.equal(
      map.scopes['../../demos/floor-093/zones/']['../../demos/floor-093/models/poses.mjs'],
      './boss/poses/court-poses.mjs',
    );
  else assert.ok(file('../zones/court.mjs').includes('/boss/poses/court-poses.mjs'));
});
