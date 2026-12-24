// 空甲出招的那一下：蓄力 → 碰到人 → 揮完（層主 2026-12-24：劍技的真實度）。只動畫面，判定與時間都在 duel.mjs。
//
// 原本只有蓄力（WIND）和結束（HIT）兩個姿勢，判定之後才用彈簧靠過去，兵器離人一到三公尺就算打中（tools/lab/contact-road.mjs）。
// 這裡在中間補上「碰到人」的那一格，放在判定的那一刻；人也提早踏上前，兵器才真的到對手身上。
import { timeline } from '../core/motion.mjs';
import { covered } from '../core/rebound.mjs';
import { clamp, ease, hypot, max, min, PI, pow, smooth } from '../core/math.mjs';

const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, a[n] + ((b[n] ?? a[n]) - a[n]) * k])),
  // 劍（或槍）掃過正前方的那一格：手伸到身前，兵器朝向對手
  FRONT = { hyaw: 0, twist: 0.06, rx: -0.08, rz: 0.56, dx: 0, dz: 1 };
// 每一招碰到人時的樣子。thrust：刺到底就是碰到人；沒寫的是用盾砸、擲盾
const TOUCH = {
  0: 'thrust', 1: { ry: 1.1, dy: 0.04 }, 2: 'thrust', 3: 'thrust', 4: { ry: 1.1, rz: 0.5, dy: 0.04, lean: 0.22 },
  5: { ry: 1.16, dy: 0.12 }, 6: { ry: 1.05, dy: 0.06 }, 7: { hy: -0.14, lean: 0.38, ry: 1.12, dy: 0.06, ly: 1.12, lz: 0.5 },
  8: { ry: 1.14, dy: 0.06 }, 9: { ry: 1.12, dy: 0.12 }, 10: { ry: 0.88, rz: 0.5, dy: -0.1 }, 11: 'thrust', 12: 'thrust',
  13: 'thrust', 14: 'thrust', 15: { ry: 1.16, rz: 0.5, dy: 0.08 }, 17: { ry: 1.1, dy: 0.08 },
};
// 出手前幾秒開始動；揮完再幾秒到底
const RAISE = 0.3,
  SWING = 0.12,
  THROUGH = 0.07;
export function strikeLines(WIND, HIT, make) {
  // 每一格都要有同樣的欄位，才接得起來
  const full = q => make({ hz: 0, hyaw: 0, side: 0, nod: 0, look: 0, lfy: 0, rfy: 0, ...q }),
    W = WIND.map(full),
    H = HIT.map(full),
    touch = i => (TOUCH[i] === 'thrust' ? H[i] : { ...mix(W[i], H[i], 0.5), ...FRONT, ...TOUCH[i] }),
    // 揮之前再往後擰一點，力道才看得出是從哪裡來的
    coil = q => ({ ...q, hy: q.hy - 0.05, twist: q.twist * 1.12, hz: (q.hz ?? 0) - 0.05 }),
    // 揮完身體再往下沉一截
    sink = q => ({ ...q, hy: q.hy - 0.05, lean: q.lean + 0.06, hz: (q.hz ?? 0) + 0.04 }),
    one = i => [
      [-RAISE, W[i]],
      [-SWING, coil(W[i])],
      [0, touch(i)],
      ...(TOUCH[i] === 'thrust' ? [] : [[THROUGH, H[i]]]),
      [0.16, sink(H[i])],
      [0.24, sink(H[i])],
    ],
    L = {};
  for (const i in TOUCH) L[i] = one(i);
  // 迴風連斬：第二刀由右往左，接在第一刀後面
  L[8] = [...L[8].slice(0, -1), [0.3, W[1]], [0.5 - SWING, coil(W[1])], [0.5, touch(1)], [0.57, H[1]], [0.72, sink(H[1])]];
  // 三連點刺：每刺完就抽回來
  const pull = { ...mix(H[14], W[14], 0.8), hz: -0.08 };
  L[14] = [
    [-RAISE, W[14]],
    [-SWING, coil(W[14])],
    [0, H[14]],
    [0.09, sink(H[14])],
    [0.27, pull],
    [0.4, H[14]],
    [0.49, sink(H[14])],
    [0.7, coil(W[14])],
    [0.85, H[14]],
    [0.95, sink(H[14])],
    [1.07, sink(H[14])],
  ];
  for (const i in L) L[i] = timeline(L[i], 'armour' + i);
  return L;
}
// 這一格在出招時間軸上的時間（判定是 0），不在揮的時候就是 null
export const beatOf = e =>
  e.state === 'strike' ? e.t : e.state === 'tele' && e.dur - e.t < RAISE && !e.d.still ? e.t - e.dur : null;
// 整個人轉身的角度。回身斜切：背對著等，判定前轉回來；掃雪迴桿：桿子掃過正面之後，人跟著轉完一整圈
export function turnOf(e, i) {
  if (i === 5) return e.state === 'tele' ? PI * smooth(e.t / (e.dur * 0.45)) + PI * smooth(1 - (e.dur - e.t) / 0.17) : 0;
  if (i === 10 && (e.state === 'strike' || e.state === 'recover')) {
    const t = e.state === 'strike' ? e.t : e.t + 0.22;
    return t < 0.42 ? PI * 2 * smooth(t / 0.42) : 0;
  }
  return 0;
}

// 每一招碰到人的那一刻，該站在離對手幾公尺：劍尖（槍尖）正好伸過身體中心 20 公分。量法：tools/lab/contact-road.mjs 的「尖端」。
// 原本只分「劍、槍、盾」三種距離，長槍刺出去會整支穿過身體一公尺。3 是用盾撞、12 是砸地
const STAND = {
    0: 1.56, 1: 1.84, 2: 2.48, 3: 0.9, 4: 2.37, 5: 1.35, 6: 1.6, 7: 1.59, 8: 1.75, 9: 1.83, 10: 2.47, 12: 0.9, 13: 1.79, 14: 2.38,
    15: 2.37, 17: 1.38,
  },
  // 對方舉著劍時再退幾公尺：兵器交在舉起的劍上，不插進身體。用盾撞的只退一點
  HOLD = 0.45,
  BASH = [3, 12],
  LEAD = 0.13;
// 人往前踏多少（公尺）。規則在判定之後才踏上去，畫面提早 LEAD 秒開始，判定那一刻正好踏到對手面前（meet），
// 之後規則走多少就收回多少。踏完還搆不到的部分另外多送一點（more），揮完慢慢退回來；對方舉著劍又站得太近時，more 是負的（往後讓）
export function createAhead() {
  let more = 0,
    meet = 0;
  return (e, m, p, dt) => {
    if (e.state !== 'strike') more -= more * ease(5, dt);
    if (Math.abs(more) < 0.004) more = 0;
    if ((e.state !== 'tele' && e.state !== 'strike') || m.thrown || m.shift?.mark) return more;
    const hits = m.hits ?? [[0]],
      t = e.state === 'tele' ? e.t - e.dur : e.t,
      next = e.state === 'tele' ? 0 : hits[e.hitN]?.[0],
      k = next === undefined ? 0 : pow(clamp(1 - (next - t) / LEAD), 1.5);
    if (!k) return more + (e.state === 'strike' && e.from ? max(0, meet - hypot(e.x - e.from.x, e.z - e.from.z)) : 0);
    const held = covered(p),
      d = hypot(p.x - e.x, p.z - e.z),
      go = max(0, m.lane ? m.step : min(m.step, d - 1.4)),
      want = STAND[e.m] + (held ? (BASH.includes(e.m) ? 0.2 : HOLD) : 0);
    meet = clamp(d - want, 0, go);
    const off = d - meet - want;
    if (off > 0) more = max(more, k * min(off, 0.9));
    else if (held) more = min(more, k * max(off, -0.5));
    return meet * k + more;
  };
}
