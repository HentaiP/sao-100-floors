// 難度：模擬玩家各打 108 場，不等於真人。要跑二十幾秒，所以單獨一個檔案，和其他規則測試平行跑
import test from 'node:test';
import assert from 'node:assert/strict';
const { play, PEOPLE } = await import('./finale-bots.mjs');

// 及格的比例從一開始就沒變：新手贏六分之一以上、熟練贏四分之三以上。2026-12-23 只加場數（12 → 36 → 108）：
// 目標是新手 26%、熟練 82%，36 場的抽樣誤差有 13% 的機率讓同一組數值不及格；改規則只要動到亂數順序就會重抽一次
const GAMES = 108,
  wins = who => {
    let n = 0;
    for (let seed = 1; seed <= GAMES; seed++) if (play(PEOPLE[who], seed).over === 'win') n++;
    return n;
  };
test('新手贏得了', () => {
  const n = wins('novice');
  assert.ok(n >= GAMES / 6, `新手 ${n}／${GAMES}`);
});
test('熟練的人贏得多', () => {
  const n = wins('skilled');
  assert.ok(n >= GAMES * 0.75, `熟練 ${n}／${GAMES}`);
});
