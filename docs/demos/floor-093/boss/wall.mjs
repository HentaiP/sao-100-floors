// 背靠牆的鏡頭。正式 Demo 在這裡把鏡頭壓低、貼到玩家背後 2 公尺多，她一跳起來或繞到旁邊就出框（層主 2026-12-23）。
// 根壁上緣大約 4 公尺，它上面的東西最近在 36.3 公尺（tools/lab/wall-geo.mjs 繞一圈量的），留 0.4 公尺，
// 再靠抬高補回距離。貼太近時根壁會變成兩側的一大片綠牆。
import { sin, cos, min, max, sqrt, smooth } from '../core/math.mjs';

export const EDGE = { low: 35, high: 35.9, over: 3 }; // 鏡頭離庭院中心最遠多少：低的時候、高過 over 公尺的時候
export const edgeAt = y => (y >= EDGE.over ? EDGE.high : EDGE.low);
// 從 p 往 a 的方向，走多遠會碰到半徑 R 的圓
export function roomTo(p, a, R) {
  const k = p.x * sin(a) + p.z * cos(a);
  return sqrt(max(0, k * k + R * R - p.x * p.x - p.z * p.z)) - k;
}
// 鏡頭想站在玩家背後 want 公尺（方向 a）、高 y：背後是牆就站近一點、抬高一點。回傳 { d 多遠, y 多高, w 有多靠牆 0～1 }
// r 是玩家離她多遠：她近才需要抬高往下看；她遠的話放平，不然她會被擠到上緣的血條底下
export function back(p, a, want, y, r) {
  const out = sqrt((p.x + sin(a) * want) ** 2 + (p.z + cos(a) * want) ** 2),
    w = smooth((out - EDGE.low) / 1.4);
  if (w < 0.004) return { d: want, y, w: 0 };
  const d = min(want, max(2.6, roomTo(p, a, EDGE.high))),
    high = max(y, 3.1 + (0.55 + (want - d) * 0.5) * (1 - smooth((r - 5) / 7)));
  return { d: want + (d - want) * w, y: y + (high - y) * w, w };
}
