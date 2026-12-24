// 團長第一、二階段的新劍技（批次 3）：霜華三疊、回雪、踏雪、靜心、散華、墜櫻、十字霜。數值在 config.mjs。
// 不碰畫面。combat.mjs 在選招、前兆、出劍、判定時呼叫這裡。座標與角度的約定同 combat.mjs。
import { CFG } from './config.mjs';
const { sin, cos, atan2, hypot, min, max, abs, PI } = Math,
  rad = d => (d * PI) / 180,
  wrap = a => atan2(sin(a), cos(a)),
  dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  toward = (a, b) => atan2(b.x - a.x, b.z - a.z),
  smooth = x => {
    x = min(1, max(0, x));
    return x * x * (3 - 2 * x);
  };
export const nameOf = k => CFG.moves[k]?.of || k; // 連斬的每一劍都算在同一招底下

/* ---------- 看玩家怎麼打 ---------- */
export const habit = () => ({ close: 0, guard: 0, mash: 0 });
export function watch(g, dt) {
  // 每一步記一點，慢慢淡忘
  const h = g.habit,
    b = g.boss,
    p = g.player,
    R = CFG.boss.read,
    near = dist(b, p) < R.close;
  h.close = near ? h.close + dt : max(0, h.close - dt * 2);
  h.guard = p.state === 'guard' ? h.guard + dt : max(0, h.guard - dt / R.sec);
  h.mash = max(0, h.mash - (dt * R.mash) / R.sec / 2);
}
export function lean(g, w) {
  // 依習慣調整每一招的權重
  const b = g.boss,
    h = g.habit,
    R = CFG.boss.read,
    t = g[b.target],
    add = k => {
      for (const m in R.add[k]) if (m in w || m === 'spin' || m === 'rush') w[m] = (w[m] || 0) + R.add[k][m];
    };
  if (b.bar > 1 || b.target !== 'player') return w;
  const d = dist(b, t);
  if (d > R.far) add('far');
  if (h.close > R.long && d < R.close + 0.6) add('close');
  if (abs(wrap(toward(b, t) - b.f)) > rad(R.flank) && d < 4) add('flank');
  if (h.guard > R.held) add('guard');
  if (h.mash > R.mash) add('mash');
  if (d < 3.4) delete w.rush;
  return w;
}

/* ---------- 前兆開始 ---------- */
export function begin(g, k) {
  const b = g.boss,
    m = CFG.moves[k],
    t = g[b.target];
  b.swings = CFG.moves[k].of ? b.swings + 1 : 0;
  if (k === 'fall') {
    b.veil = { x: b.x, z: b.z };
    b.mark = { x: t.x, z: t.z, r: 0 };
    b.air = 0;
  }
  if (k === 'cross') {
    // 兩條線以目標腳下為中心，都從正面起步
    const f = toward(t, b),
      line = s => {
        const a = f + rad(m.angle) * s;
        return {
          a: { x: t.x + sin(a) * m.from, z: t.z + cos(a) * m.from }, b: { x: t.x - sin(a) * m.past, z: t.z - cos(a) * m.past },
        };
      },
      s = g.rnd() < 0.5 ? 1 : -1;
    b.veil = { x: b.x, z: b.z };
    b.lines = [line(s), line(-s)];
    for (const l of b.lines)
      for (const q of [l.a, l.b]) {
        const r = hypot(q.x, q.z),
          R = CFG.arena.r - 1.5;
        if (r > R) {
          q.x *= R / r;
          q.z *= R / r;
        }
      }
    b.hub = { x: t.x, z: t.z, s };
  }
  if (k === 'cross' || k === 'cross2') b.from = { x: b.x, z: b.z };
  if (k === 'stance') b.poked = null;
}
/* ---------- 前兆中的移動 ---------- */
export const airOf = b => {
  if (b.move !== 'fall') return 0;
  const m = CFG.moves.fall;
  if (b.state !== 'tele') return 0;
  const u = (b.t - m.up) / 0.34,
    v = (b.dur - b.t) / m.down;
  return m.high * min(smooth(u), 1 - (1 - min(1, max(0, v))) ** 2 * 1);
};
export const aloft = b => b.move === 'fall' && b.state === 'tele' && b.t > CFG.moves.fall.up + 0.08; // 在空中打不到
export function move(g, dt) {
  const b = g.boss,
    k = b.move,
    m = CFG.moves[k],
    t = g[b.target];
  if (k === 'fall') {
    const q = b.mark,
      d = dist(q, t);
    if (b.t < m.lock && d > 0.02) {
      const s = min(d, m.chase * dt),
        f = toward(q, t);
      q.x += sin(f) * s;
      q.z += cos(f) * s;
    }
    b.air = airOf(b);
    const u = smooth((b.t - m.up) / (b.dur - m.up - 0.1)),
      f = toward(q, b.veil),
      land = { x: q.x + sin(f) * 1.25, z: q.z + cos(f) * 1.25 };
    if (b.t > m.up) {
      b.x = b.veil.x + (land.x - b.veil.x) * u;
      b.z = b.veil.z + (land.z - b.veil.z) * u;
    }
    b.f = toward(b, q);
    return true;
  }
  if (k === 'cross') {
    const l = b.lines[0],
      u = smooth(b.t / (b.dur * 0.55));
    b.x = b.from.x + (l.a.x - b.from.x) * u;
    b.z = b.from.z + (l.a.z - b.from.z) * u;
    b.f = toward(b, u < 0.6 ? b.hub : l.b);
    return true;
  }
  if (k === 'cross2') {
    // 從側面繞回正面：始終面向中心，不背對人
    const h = b.hub,
      l = b.lines[1],
      u = smooth(b.t / (b.dur * 0.82)),
      a0 = toward(h, b.from),
      a1 = toward(h, l.a),
      way = h.s,
      turn = (((((a1 - a0) * way) % (PI * 2)) + PI * 2) % (PI * 2)) * way,
      r = dist(h, b.from) + (dist(h, l.a) - dist(h, b.from)) * u,
      a = a0 + turn * u;
    b.x = h.x + sin(a) * r;
    b.z = h.z + cos(a) * r;
    b.f = toward(b, u < 0.85 ? h : l.b);
    return true;
  }
  return false;
}
/* ---------- 判定範圍 ---------- */
const seg = (p, { a, b }) => {
  const x = b.x - a.x,
    z = b.z - a.z,
    k = min(1, max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
  return hypot(p.x - a.x - x * k, p.z - a.z - z * k);
};
export function covers(b, a) {
  const k = b.move,
    m = CFG.moves[k];
  if (!m?.shape) return null;
  if (k === 'cross' || k === 'cross2') return seg(a, b.lines[k === 'cross' ? 0 : 1]) <= m.width;
  if (k === 'fall') return dist(a, b.mark) <= m.reach;
  const d = dist(a, b),
    off = wrap(toward(b, a) - b.f);
  return m.shape === 'ring'
    ? d <= m.reach
    : m.shape === 'arc'
      ? d <= m.reach && abs(off) <= rad(m.half)
      : d * cos(off) > -0.4 && d * cos(off) <= m.reach && abs(d * sin(off)) <= m.width;
}
// 出劍時站到哪裡：往前踏，但停在目標面前
export function goalOf(b, t) {
  const k = b.move,
    m = CFG.moves[k];
  if (k === 'cross' || k === 'cross2') return { ...b.lines[k === 'cross' ? 0 : 1].b };
  const s = k === 'fall' ? 0 : max(0, min(m.step ?? 0, dist(b, t) - CFG.boss.near));
  return { x: b.x + sin(b.f) * s, z: b.z + cos(b.f) * s };
}
export const swift = k => ['cross', 'cross2', 'rush'].includes(k); // 一口氣衝過去的招，位移時間長一點
/* ---------- 靜心：架式中被正面的對手砍到，就彈開並反斬 ---------- */
export function poke(g, a) {
  const b = g.boss,
    m = CFG.moves.stance;
  if (b.move !== 'stance' || b.state !== 'tele' || a.who !== b.target || b.t < m.ready) return false;
  return g.time - a.t >= b.teleAt + m.ready * 0.6; // 架式出現之前就揮出去的劍不算
}
