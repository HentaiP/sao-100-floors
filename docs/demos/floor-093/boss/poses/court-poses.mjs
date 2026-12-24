// 眠櫻庭用的姿勢。index.html 的 import map 把正式 Demo 的 models/poses.mjs 換成本檔。
// 庭院的寫法是 me.pose(...fighterPose(p, b, CFG), dt)，所以這裡一定只能回傳兩個值：多一個，就會被當成這一格的時間。
// 額外的轉身角度另外記在 turn，由 boss/court.mjs 加到玩家身上。
import { fighterPose as full, PARRIED } from '../../core/poses.mjs';
export { idle, pose } from '../../core/poses.mjs';
export { captainPose } from './poses.mjs';
export const turn = { player: 0 };
// 彈開之後過了幾秒（真實時間，由 boss/court.mjs 更新）。那段時間遊戲放慢，撥劍的動作不能跟著慢
export const swat = { t: 9 };
export function fighterPose(a, b, CFG) {
  if (a.who === 'player' && a.state === 'guard' && swat.t < 0.42) return [{ ...PARRIED(swat.t), blend: 140 }, 60];
  const [to, rate, spin = 0] = full(a, b, CFG);
  if (a.who === 'player') turn.player = spin;
  return [to, rate];
}
