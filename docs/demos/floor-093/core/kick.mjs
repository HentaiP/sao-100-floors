// 野獸挨打、咬在劍上的身體反應（層主 2026-12-24：肢體動作的合理性）：頭往劍走的方向甩、身體往後一頓，再晃回來。
// 只動畫面，規則裡的位置、時間與傷害都不變。人形對手（團長、空甲、人偶、隊友）用 core/motion.mjs 的 jolt 與 armour.mjs 的 nudge。
import { clamp, sin, cos, min, hypot } from './math.mjs';

// 彈簧：大約 0.1 秒到最遠，0.4 秒內停下來。PUSH 讓「給多少」等於「最遠到多少」
const STIFF = 190,
  DAMP = 17,
  PUSH = 30;
// 最多甩到哪裡：往後（公尺）、往側面（弧度）、往上（弧度）。連續技一下接一下也不會越甩越遠
const MOST = [0.45, 1, 0.7];
// 體重：帶頭的狼、蜥蜴、噬鋼獸越來越推不動
const LIGHT = { wolf: 1, lizard: 0.6, eater: 0.42 };
// 每一種碰撞：往後幾公尺、頭甩幾弧度
const BLOW = {
  normal: [0.09, 0.62], strong: [0.16, 0.95], block: [0.015, 0.06],
  // 咬在舉起的劍上：頭被頂起來，整隻往後退
  guard: [0.26, 0.42], parry: [0.38, 0.6],
};

export function createKick(kind, lead = false) {
  const x = [0, 0, 0],
    v = [0, 0, 0],
    k = LIGHT[kind] * (lead ? 0.75 : 1);
  const give = (i, d) => {
    v[i] += d * PUSH;
  };
  return {
    // [往後幾公尺, 頭往牠的左邊甩幾弧度, 頭往上抬幾弧度]
    x,
    // 被砍中。f：牠面向哪裡；way：劍尖走的方向 { x, y, z }
    struck(how, f, way) {
      const [back, turn] = BLOW[how] ?? BLOW.normal,
        l = hypot(way.x, way.y, way.z) || 1,
        side = (way.x * cos(f) - way.z * sin(f)) / l;
      give(0, back * k);
      give(1, turn * side * k);
      give(2, (turn * 0.7 * way.y * k) / l);
    },
    // 咬在劍上被擋下、被彈開。side：往哪一邊偏
    stopped(how, side) {
      const [back, up] = BLOW[how];
      give(0, back * k);
      give(1, 0.3 * side * k);
      give(2, up * k);
    },
    step(dt) {
      const h = min(dt, 0.04);
      for (let i = 0; i < 3; i++) {
        v[i] -= (x[i] * STIFF + v[i] * DAMP) * h;
        x[i] = clamp(x[i] + v[i] * h, -MOST[i], MOST[i]);
      }
    },
    clear() {
      x.fill(0);
      v.fill(0);
    },
  };
}
