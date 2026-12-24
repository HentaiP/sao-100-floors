// 被擋住的一劍（層主 2026-12-24：劍技的真實度）：劍停在對方的劍或盾上，順著來的方向彈回去一點，不會穿過去掃到底。
// 團長與空甲被格擋、主角砍在盾牌或硬殼上，都用這一份。只管姿勢，判定與時間不變。
import { sin, clamp, PI } from './math.mjs';

// 舉著劍的人，劍擋在身前。對手的劍、兵器要提早這麼多公尺停下來，交在舉起的劍上，不可以插進身體（量法：tools/lab/guard-gap.mjs）。
// 隊友沒有「格擋」這個狀態：她鎖定誰、那個人又沒有要閃，就是舉著劍等
export const COVER = 0.32;
export const covered = a =>
  a.state === 'guard' || (a.who !== undefined && a.who !== 'player' && a.state === 'free' && a.plan !== 'dodge');

// stop：停住幾秒；back：往回退多少秒的動作（大約四十度）；rise：彈到最遠要幾秒
const STOP = 0.035,
  BACK = 0.036,
  RISE = 0.19;
const swell = (t, hit) => sin(PI * 0.62 * clamp((t - hit - STOP) / RISE));
// line：這一招的時間軸；hit：碰到的那一刻在時間軸上是幾秒；t：現在幾秒
export function rebound(line, t, hit = 0) {
  if (t <= hit) return line(t);
  const k = swell(t, hit),
    q = line(hit - BACK * k);
  // 劍被頂高一點，上身往後退。exact 換個名字：接回原本的時間軸時，動作層才會補過渡，不會跳一下
  return {
    ...q,
    exact: q.exact + '!',
    hz: q.hz - 0.05 * k, lean: q.lean - 0.07 * k, ry: q.ry + 0.05 * k, dy: q.dy + 0.16 * k, at: t,
  };
}
