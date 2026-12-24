// 自己跑過去再動手（層主 2026-12-24）：按下攻擊時對手還搆不到，人就跑到他面前出劍，不必先推搖桿走過去。
// 團長戰（boss/rules/seek.mjs）與路上的對手（avenue/duel.mjs）共用。不碰畫面，可以用 Node 測。
const { hypot } = Math;

// from：比這遠才需要跑；reach：跑到這麼近就出劍；run、aid：跑向對手、跑去救人時每秒幾公尺；most：最多跑幾秒
export const SEEK = { from: 3, reach: 2.6, run: 7.5, aid: 8.5, most: 4 };

// 搖桿原本的方向。規則用的 x、y 會跟著鏡頭換算（boss/court.mjs），所以要看換算之前的
const stick = g => [g.input.sx ?? g.input.x, g.input.sy ?? g.input.y];
export const mark = g => {
  const [x, y] = stick(g);
  return { x, y };
};
// 按下之後搖桿才推動，或換了方向：玩家想自己走，取消。一直推著同一個方向不算
export function moved(g, s) {
  const [x, y] = stick(g);
  if (hypot(x, y) < 0.3) {
    s.x = s.y = 0;
    return false;
  }
  return hypot(x - s.x, y - s.y) > 0.75;
}
// 正在往後拉開：這時按攻擊只在原地揮劍，不要被拉回去
export const leaving = g => g.input.y < -0.5;
