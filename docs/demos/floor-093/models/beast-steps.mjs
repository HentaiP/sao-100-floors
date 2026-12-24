// 野獸的腳步（層主 2026-12-24：肢體動作的合理性）：咬人時往前送多遠、平常怎麼讓開、身體朝哪裡走。
// 只算畫面上的位置與方向，規則裡牠站的地方、判定的距離與時間都不變。模型在 beasts.mjs、wolf.mjs、crawlers.mjs。
import { PI, clamp, cos, ease, max, min, mix, sin, smooth, wrap } from '../core/math.mjs';

// 咬、撲、抓的時候往前送到剛好碰到人（量法：tools/lab/contact-beast.mjs）。只動畫面，牠在規則裡的位置不變。
// 規則讓牠停在離人 1～1.5 公尺的地方，撲過去的招判定時也還在半路，所以要補；牠的嘴比這更長時反過來往後讓，頭才不會穿過人。
// 之後規則走多少就收回多少，咬完慢慢回到原位
const SNOUT = { wolf: 1.12, lizard: 1.42, eater: 1.7 }, // 嘴（或爪子）在身體中心前面幾公尺
  // 舉著劍的時候再多退幾公尺：牙咬在劍上，不插進身體（量法：tools/lab/guard-gap.mjs）
  HELD = { wolf: 0.42, lizard: 0.72, eater: 0.5 },
  // 平常嘴尖在身體中心前面幾公尺。人貼到牠嘴前面時，整隻往後讓，頭才不會跟人疊在一起
  TIP = { wolf: 1.15, lizard: 1.84, eater: 1.92 },
  ROOM = 0.3,
  BITES = ['bite', 'burrow', 'leap', 'snap', 'flank', 'claw', 'roll'];
export function surge(v, e, p, dt) {
  const strike = e.state === 'strike',
    on = BITES.includes(e.id) && (e.state === 'tele' || strike),
    t = strike ? e.t : e.t - e.dur,
    next = on ? e.mv.hits.find(([h]) => t < h)?.[0] : undefined,
    // 縮成球滾過來：球的半徑 1.15 公尺；距離遠，早一點起步，撞到人也不會停
    ball = e.id === 'roll',
    k = next === undefined ? 0 : smooth(1 - (next - t) / (ball ? 0.34 : 0.13)),
    went = strike ? Math.hypot(e.x - (v.sx ?? e.x), e.z - (v.sz ?? e.z)) : 0,
    size = e.lead ? 1.2 : 1,
    // 只算牠衝的方向：玩家往旁邊閃時，不會跟著歪
    ahead = (p.x - e.x) * sin(e.f) + (p.z - e.z) * cos(e.f),
    aside = Math.abs((p.x - e.x) * cos(e.f) - (p.z - e.z) * sin(e.f)),
    need = ahead - (ball ? 1.15 : (SNOUT[e.kind] + (p.state === 'guard' ? HELD[e.kind] : 0)) * size),
    awake = !['dead', 'flee', 'return'].includes(e.state) && p.state !== 'down',
    rest = awake && !ball && ahead > 0 ? min(0, ahead - TIP[e.kind] * size - ROOM) * smooth((0.8 - aside) / 0.4) : 0;
  v.sx = e.x;
  v.sz = e.z;
  const back = ball ? 0 : -1.5,
    far = ball ? 3 : 2.2;
  let s = clamp((v.surge ?? rest) - went * (ball ? 0.6 : 1), back, far);
  if (!k) s += (max(rest, back) - s) * ease(5, dt);
  return (v.surge = s + (clamp(need, back, far) - s) * k);
}

// 走的方向和面向不同時（繞著人打轉、往後退）：身體轉向走的方向，頭留著看人；後退就倒著走。
// 規則裡牠一直面對人，直接用的話，腳往前跑、身體卻往旁邊滑
const VEER = 1.38;
export function stroll(v, e, dt) {
  const h = max(dt, 0.001),
    q = ease(10, dt);
  v.vx = mix(v.vx ?? 0, clamp((e.x - v.px) / h, -9, 9), q);
  v.vz = mix(v.vz ?? 0, clamp((e.z - v.pz) / h, -9, 9), q);
  v.px = e.x;
  v.pz = e.z;
  v.speed = Math.hypot(v.vx, v.vz);
  const a = Math.atan2(v.vx * cos(e.f) - v.vz * sin(e.f), v.vx * sin(e.f) + v.vz * cos(e.f));
  v.back = Math.abs(a) > (v.back ? 1.75 : 2.1);
  const want = clamp(v.back ? wrap(a - PI) : a, -VEER, VEER) * smooth((v.speed - 0.3) / 0.7) * (e.state === 'dead' ? 0 : 1);
  v.veer = (v.veer ?? 0) + (want - (v.veer ?? 0)) * ease(e.state === 'strike' ? 18 : 8, dt);
}
export { BITES };
