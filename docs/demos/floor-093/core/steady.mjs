// 鏡頭不跟著她甩（層主 2026-12-23、12-24：她連續出招時鏡頭轉太快，看不到自己，操作方向也沒跟著轉）。
//
// 鏡頭平常站在「她 → 玩家」這條線的延長上。她衝到玩家背後、換位時，這條線一瞬間轉半圈，鏡頭跟著甩就看丟自己。
// 這裡另外記一個「鏡頭以為她站的地方」（at），和玩家的距離照真的，方向慢慢追上去。鏡頭的每個動作都看著 at，
// 所以她怎麼跳，玩家在畫面上的位置都不變，轉的只有四周。眠櫻庭、路上的空甲、山上的野獸共用。
//   玩家自己走動造成的轉動：照跟，不然繞著她走時鏡頭會落後。
//   她移動造成的轉動：限速，起步與停下都是慢慢來。
import { sin, cos, min, max, abs, atan2, hypot, wrap, ease } from './math.mjs';

// 弧度。top：追她，每秒最多轉多少（約 140 度）；most：再加上跟著玩家自己走的，每秒最多多少（約 170 度）；
// soft：越接近越慢；gain：多快加速；flip：快要正對背後時照原本的方向繼續轉，不要來回換邊
export const TURN = { top: 2.45, most: 3, soft: 4.2, gain: 13, flip: 2.6 };
const NEAR = 0.8; // 離她太近時方向不準，先不算

const AXIS = { right: [1, 0], left: [-1, 0], fwd: [0, 1], back: [0, -1] };
// 鏡頭還沒轉到時，把畫面上的方向換成規則用的方向（規則的前後左右以她為準）
export const steerBy = (lag, x, y) => [x * cos(lag) - y * sin(lag), x * sin(lag) + y * cos(lag)];
export function dodgeBy(lag, dir) {
  if (abs(lag) < 0.8) return dir;
  const [x, y] = steerBy(lag, ...AXIS[dir ?? 'back']);
  return abs(x) > abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'fwd' : 'back';
}

// 下一格轉到哪裡。now、want 是角度，v 是上一格的速度；回傳 [角度, 速度]
export function turnTo(now, want, v, dt) {
  let e = wrap(want - now);
  if (abs(e) > TURN.flip && v && e * v < 0) e += e > 0 ? -2 * Math.PI : 2 * Math.PI;
  const aim = max(-TURN.top, min(TURN.top, e * TURN.soft)),
    next = v + max(-TURN.gain * dt, min(TURN.gain * dt, aim - v)),
    // 快到了就剛好停住，不衝過頭
    step = abs(next * dt) > abs(e) && next * e > 0 ? e : next * dt;
  return [wrap(now + step), dt > 0 ? step / dt : v];
}

export function createSteady() {
  let now = null,
    v = 0,
    far = 0,
    lag = 0,
    was = null;
  const at = { x: 0, z: 0 };
  return {
    // 鏡頭以為她站在哪裡
    at,
    // 鏡頭的方向和「正對她」差多少
    get lag() {
      return lag;
    },
    // 畫面上的「往前」是世界的哪個方向。沒有在管鏡頭時是 null
    get face() {
      return now === null ? null : wrap(now + Math.PI);
    },
    // 過場、睡著時不管；回來時從她真正的位置重新開始
    rest() {
      now = was = null;
      v = lag = 0;
    },
    // o：她（或熄燈時她原本站的地方）
    follow(p, o, dt) {
      const r = hypot(p.x - o.x, p.z - o.z),
        dir = r > 0.05 ? atan2(p.x - o.x, p.z - o.z) : (now ?? 0);
      if (now === null) {
        now = dir;
        far = r;
      } else {
        // 她不動的話，玩家這一格走的會讓方向轉多少
        const own =
          was && hypot(was.p.x - was.o.x, was.p.z - was.o.z) > NEAR && hypot(p.x - was.o.x, p.z - was.o.z) > NEAR
            ? wrap(atan2(p.x - was.o.x, p.z - was.o.z) - atan2(was.p.x - was.o.x, was.p.z - was.o.z))
            : 0;
        const [to, u] = turnTo(wrap(now + own), dir, v, dt),
          step = wrap(to - now),
          cap = TURN.most * dt;
        v = u;
        now = wrap(now + max(-cap, min(cap, step)));
        far += (r - far) * ease(7, dt);
      }
      was = { p: { x: p.x, z: p.z }, o: { x: o.x, z: o.z } };
      lag = wrap(now - dir);
      at.x = p.x - sin(now) * far;
      at.z = p.z - cos(now) * far;
      return at;
    },
  };
}
