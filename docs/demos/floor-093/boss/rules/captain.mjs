// 她怎麼決定下一招、起手、換位、收招；以及插在地上的樹根（花眠之擁）。
import * as ART from './arts.mjs';
import { awake, crew, party, claim } from './crew.mjs';
import { CFG } from './config.mjs';
import { say2, SCENES, stepScene } from './finale.mjs';
import { tempo, set, rad, target, toward, bounds, say, dist, boost, turn, onPath, go, wrap } from './base.mjs';
import { keeps, OATH, burden, breakOath } from '../../core/oath.mjs';
import { fall, bind, expose } from './harm.mjs';
import { TOOLS } from './tools.mjs';
import { strike } from './strikes.mjs';

const { max, min, PI, sin, cos, abs, hypot } = Math;

// 這一招現在能不能出。單招、連招、固定招式都要過這一關
function usable(g, k) {
  const b = g.boss;
  if (k === b.forced) return true; // 檢查用的強制出招：保留到真的出招
  if (k === 'embrace') return awake(g.player) && !!crew(g).some(awake) && !b.locked && !g.duel; // 沒有隊友醒著時不用，否則沒人能斬細根
  if (k === 'stance') return b.target === 'player' && b.bar < 2;
  if (k === 'aurora') return !b.locked && b.target === 'player' && crew(g).some(awake);
  if (['petal', 'shadow', 'echo'].includes(k)) return b.target === 'player' || (k === 'shadow' && b.opening); // 花瓣的縫只開給玩家看。第三條血開場的無光之影例外（FR-5）
  return true;
}

function choose(g) {
  const b = g.boss,
    w = { ...CFG.boss.pick[b.bar] };
  for (const k in w) if (!usable(g, k)) delete w[k];
  if (b.last && (b.last !== 'petal' || b.repeat >= 2)) delete w[b.last];
  ART.lean(g, w);
  for (const k in w) if (!usable(g, k)) delete w[k];
  let r = g.rnd() * Object.values(w).reduce((x, y) => x + y, 0);
  for (const k in w) if ((r -= w[k]) <= 0) return k;
  return 'refuse';
}

export function read(g, r, k) {
  const H = CFG.boss.heat,
    m = CFG.moves[k];
  g.heat = max(0, min(1, g.heat + (H[r] || 0) * (r !== 'hit' && (m.then || m.of) ? H.chain : 1)));
  if (!g.keen && g.heat >= H.keen) {
    g.keen = true;
    say2(g, 'keen');
  } else if (g.heat < H.start) g.keen = false;
}

export function rest(g, chained) {
  const b = g.boss,
    [lo, hi] = CFG.boss.gap[b.bar];
  b.gap = chained
    ? 0
    : (lo + g.rnd() * (hi - lo)) * (b.target === 'player' ? tempo(g, 'gap') : 1) +
      (party(g).some(a => a.state === 'bound' && !a.sealed) ? CFG.bind.wait : 0);
  set(b, 'move', 0);
  b.next = chained ? b.queue.shift() : b.next || plan(g);
  if (chained) b.chain++;
}

function plan(g) {
  // 決定下一招，或一整段連招
  const b = g.boss,
    list = CFG.boss.combos[b.bar].filter(c => c.every(k => usable(g, k)));
  // 只有 ?dev=1 的檢查會設，用過就清掉
  if (g.forceNext) {
    const k = g.forceNext;
    g.forceNext = null;
    b.forced = k;
    b.queue = [];
    b.chain = 0;
    return k;
  }
  // 第三條血：無光之影之後一定出一次花眠之擁
  if (b.then && usable(g, b.then)) {
    const k = b.then;
    b.then = null;
    b.queue = [];
    b.chain = 0;
    return k;
  }
  if (b.target === 'player' && list.length && g.rnd() < CFG.boss.combo[b.bar]) {
    const c = list[Math.floor(g.rnd() * list.length)];
    b.queue = c.slice(1);
    b.chain = 1;
    g.stats.combos++;
    return c[0];
  }
  b.queue = [];
  b.chain = 0;
  return choose(g);
}
export const opened = (g, sec) => sec * (keeps(g, 'resolve') ? OATH.parried : 1); // 立誓：信念不可動搖，彈反後的破綻較長

// 立誓：不背擊，出招前先舉劍示意
function prepare(g) {
  const b = g.boss;
  if (!keeps(g, 'back')) return telegraph(g);
  set(b, 'sign', OATH.sign * CFG.moves[b.next].tele);
  say2(g, 'sign', { x: b.x, z: b.z });
}

function telegraph(g) {
  const b = g.boss,
    k = b.next,
    name = ART.nameOf(k);
  if (k === name) {
    b.repeat = b.last === k ? b.repeat + 1 : 1;
    b.clean = 0;
  }
  b.last = name;
  b.move = k;
  b.next = b.forced = null;
  b.opening = false;
  b.teleAt = g.time;
  b.teleId++;
  set(b, 'tele', CFG.moves[k].tele);
  b.air = 0;
  ART.begin(g, k);
  if (k === 'petal') {
    let d;
    do d = Math.floor(g.rnd() * 4);
    while (d === b.lastK && g.rnd() < 0.7);
    b.lastK = d;
    const base = [g.rnd() < 0.5 ? 0 : PI, -PI / 2, -PI / 4, (-PI * 3) / 4][d];
    b.petal = { k: d, ang: base + rad((g.rnd() - 0.5) * 12), cx: (g.rnd() - 0.5) * 0.5, cy: 1.35 + (g.rnd() - 0.5) * 0.3 };
  }
  if (k === 'embrace') {
    b.rings = [];
    b.ringStop = false;
    b.ring = plant(g);
  }
  if (k === 'echo') {
    // 位置以出招那一刻的目標為準，本體隨機站其中一格
    const p = target(g),
      m = CFG.moves.echo,
      f = toward(p, b),
      s = (keeps(g, 'crowd') ? OATH.slots : m.slots[b.bar]).map(a => ({
        x: p.x + sin(f + rad(a)) * m.out, z: p.z + cos(f + rad(a)) * m.out, f: b.f, a, dead: false,
      })),
      i = Math.floor(g.rnd() * s.length);
    b.veil = { x: b.x, z: b.z, side: 0 };
    b.goal = s.splice(i, 1)[0];
    b.echo = s;
    for (const c of [b.goal, ...s]) bounds(c);
    say(g, 'echo', { n: s.length });
  }
  if (k === 'shadow') {
    const p = target(g),
      side = [1, -1, 0][Math.floor(g.rnd() * 3)];
    b.veil = {
      x: b.x, z: b.z,
      d: max(2, dist(b, p)),
      side,
      off: rad(side * CFG.moves.shadow.side + (g.rnd() - 0.5) * 14),
      feint: rad(side ? -side * 20 : g.rnd() < 0.5 ? 42 : -42),
      n: 0,
    };
  }
  if (k === 'roots') {
    // 八塊扇形石板分內外兩圈，交錯隆起。目標腳下那一塊一定會隆起
    const t = target(g);
    b.slab = toward(b, t) - PI / 8 + (g.rnd() - 0.5) * 0.3 + (dist(b, t) < CFG.moves.roots.ring ? 0 : PI / 4);
  }
  say(g, 'tele', { move: k, chain: b.chain, of: name, n: b.swings });
}

// 批次 3：不停頓，直接接下一劍
export function follow(g, k) {
  const b = g.boss;
  b.next = k;
  telegraph(g);
}

function stalk(g) {
  // 無光之影：先往反方向虛晃，再繞到位。每一步都亮起腳下的花瓣
  const b = g.boss,
    q = b.veil,
    p = target(g),
    m = CFG.moves.shadow,
    k = min(1, b.t / m.dark),
    s = k * k * (3 - 2 * k);
  const f = toward(p, q) + q.off * s + q.feint * sin(PI * min(1, k * 1.15)) * (1 - s * 0.6),
    r = q.d + (m.near - q.d) * s;
  if (k < 1) {
    b.x = p.x + sin(f) * r;
    b.z = p.z + cos(f) * r;
    bounds(b);
  }
  b.f = toward(b, p);
  if (q.n < m.steps && k >= (q.n + 0.6) / m.steps) {
    q.n++;
    say(g, 'step', { x: b.x, z: b.z, n: q.n, last: q.n === m.steps });
  }
}

function fan(g) {
  // 花影齊斬：從她原本的位置散開
  const b = g.boss,
    m = CFG.moves.echo,
    k = min(1, b.t / m.fan),
    s = k * k * (3 - 2 * k),
    p = target(g);
  b.x = b.veil.x + (b.goal.x - b.veil.x) * s;
  b.z = b.veil.z + (b.goal.z - b.veil.z) * s;
  if (b.t < m.lock) {
    b.f = toward(b, p);
    for (const c of b.echo) c.f = toward(c, p);
  }
}

/* ---------- 花眠之擁的根紋 ---------- */
function plant(g) {
  const p = target(g),
    r = { i: g.boss.rings.length, x: p.x, z: p.z, t: 0, done: false, off: false };
  g.boss.rings.push(r);
  say(g, 'ring', { x: r.x, z: r.z, i: r.i });
  return r;
}
export const ringLive = r => !r.done && !r.off; // 還在亮、還沒收網

function uproot(g) {
  const b = g.boss,
    casting = b.state === 'tele' && b.move === 'embrace';
  for (const r of b.rings)
    if (ringLive(r) && !(casting && !r.i)) {
      // 前兆還在走時，第一圈照樣會收網
      r.off = true;
      r.t = 0;
    }
}

export function burst(g, r) {
  r.done = true;
  r.t = 0;
  say(g, 'burst', { x: r.x, z: r.z, i: r.i });
}

export function stepRings(g, dt) {
  // 第一圈由 strike 收網，這裡管後面幾圈
  const b = g.boss,
    m = CFG.moves.embrace,
    first = b.rings[0];
  if (!first) return;
  for (const r of b.rings) r.t += dt;
  // 有人被纏住，剩下的圈就取消（boss.md §6）：隊友有兩人，不這樣寫會接著纏住第二個
  if (
    b.locked ||
    ['pause', 'root', 'freed', 'claim'].includes(b.state) ||
    !awake(g.player) ||
    !crew(g).some(awake) ||
    party(g).some(a => a.state === 'bound' && !a.sealed)
  )
    return uproot(g);
  b.ringT = b.rings.length === 1 && !first.done ? first.t : b.ringT + dt;
  if (!first.off && !b.ringStop && b.rings.length < m.rings && b.ringT >= m.gap * (b.rings.length === 1 ? 1 : b.rings.length))
    plant(g);
  for (const r of b.rings) {
    if (!r.i || !ringLive(r) || r.t < m.tele) continue;
    burst(g, r);
    const p = g.player,
      hit = dist(p, r) <= m.reach,
      s = g.stats.moves.embrace;
    s.n++; // 隊友會自己跑開
    if (!hit || p.safe > 0) {
      s[hit ? 'dodge' : 'avoid']++;
      if (hit) say(g, 'evade', { move: 'embrace' });
      continue;
    }
    s.hit++;
    const was = p.state,
      dmg = burden(g, m.dmg * CFG.boss.power[b.bar] * boost(g));
    g.stats.caught[was] = (g.stats.caught[was] || 0) + 1;
    p.hp -= dmg;
    p.state = 'stun';
    p.t = 0;
    const info = { was, lead: null, at: g.time, who: 'player', x: p.x, z: p.z, move: 'embrace', dmg, dir: null };
    g.stats.lastHit = info;
    g.buf = null;
    say(g, 'hit', info);
    if (p.hp <= 0) fall(g, p);
    else bind(g, p);
    return uproot(g);
  }
}

export function stepBoss(g, dt) {
  const b = g.boss,
    B = CFG.boss,
    C = CFG.moves[b.move];
  b.t += dt;
  b.dark = max(0, b.dark - dt);
  if (b.veil && b.state !== 'tele' && b.state !== 'strike') b.veil = b.echo = null;
  if (b.locked && b.state !== 'root') {
    b.rootT -= dt;
    if (b.rootT <= 0 && (b.state === 'move' || b.state === 'recover')) expose(g);
  }
  // 選好之後換了目標，或有人倒下：重選
  if (b.next && !usable(g, b.next)) {
    b.queue = [];
    b.chain = 0;
    b.next = choose(g);
  }
  if (SCENES.includes(b.state)) return stepScene(g, dt, TOOLS);
  const t = target(g),
    f = toward(b, t),
    d = dist(b, t);
  switch (b.state) {
    case 'intro':
    case 'pause':
      turn(b, f, B.turn * dt);
      if (b.t >= b.dur) rest(g);
      break;
    case 'claim':
      claim(g, TOOLS);
      break;
    case 'sign':
      turn(b, f, B.turn * dt);
      if (b.t >= b.dur) telegraph(g);
      break;
    case 'move': {
      turn(b, f, B.turn * dt);
      b.gap -= dt;
      const wait = keeps(g, 'retreat') && b.target === 'player' && b.chain < 2 && d > OATH.hold.boss;
      if (wait && !b.waits) say2(g, 'oathWait');
      if ((b.waits = wait)) break; // 立誓：不追退者，你退開她就停下來等
      const m = CFG.moves[b.next],
        stop = m.start - 0.6,
        linked = b.chain > 1,
        v = ((d > B.glideFrom || linked) && b.bar > 0 ? B.glide : B.speed) * boost(g) * (onPath(g) ? CFG.path.speed : 1);
      if (d > stop) go(b, f, min(d - stop, v * dt));
      let held = false;
      if (b.bar === 0) {
        const L = B.leash,
          r = dist(b, L);
        if (r > L.r) {
          b.x = L.x + ((b.x - L.x) * L.r) / r;
          b.z = L.z + ((b.z - L.z) * L.r) / r;
          held = true;
        }
      }
      bounds(b);
      const d2 = dist(b, t);
      // 批次 3：等下一招時繞著對手橫移，不站在原地
      if (b.gap > 0 && d2 < m.start + 0.8 && !linked) {
        if (b.t < dt * 1.5) b.circle = g.rnd() < 0.5 ? 1 : -1;
        const v = B.pace * min(1, b.t * 4) * dt * b.circle;
        b.x += cos(f) * v;
        b.z -= sin(f) * v;
        bounds(b);
      }
      // 追不上，連招就斷了
      if (b.gap <= 0 && d2 <= m.start && abs(wrap(f - b.f)) < 0.4) {
        b.bored = 0;
        prepare(g);
      } else if (linked && b.t > 1.2) {
        b.queue = [];
        b.chain = 0;
        b.next = null;
        set(b, 'recover', B.after);
      } else if (held || d2 > 9) {
        // 追不到玩家時改找隊友
        b.bored += dt;
        const q = crew(g).find(awake);
        if (b.bored > B.bored && b.target === 'player' && q) {
          b.bored = 0;
          b.target = q.who;
          q.tank = true;
          q.tankT = CFG.switch.hold;
          if (!usable(g, b.next) || !(b.opening || b.forced)) b.next = choose(g);
          say(g, 'bored');
        }
      }
      break;
    }
    case 'tele':
      if (ART.move(g, dt)) {
        /* 批次 3：墜櫻、十字霜自己管位置 */
      } else if (b.move === 'shadow') stalk(g);
      else if (b.move === 'echo') fan(g);
      else if (b.t < C.lock) turn(b, f, B.turn * dt);
      if (b.t < b.dur) break;
      if (b.move === 'stance') {
        set(b, 'recover', C.recover);
        say2(g, 'lowered');
        break;
      }
      strike(g);
      break;
    case 'strike': {
      const k = min(1, b.t / (b.move === 'dash' || ART.swift(b.move) ? 0.24 : 0.1));
      b.x = b.from.x + (b.goal.x - b.from.x) * k;
      b.z = b.from.z + (b.goal.z - b.from.z) * k;
      if (b.t < b.dur) break;
      const more = b.guarded && keeps(g, 'resolve') ? OATH.guard : 0; // 立誓：信念不可動搖，正面格擋後破綻多半秒
      // 批次 3：連斬還沒完
      if (C.then && awake(t)) {
        follow(g, C.then);
        break;
      }
      // 連著彈開幾劍，破綻就多幾分
      if (b.parried) {
        const flow = b.answered ? 0.25 * max(0, b.clean - 1) : 0;
        b.queue = [];
        b.chain = 0;
        set(b, 'stagger', (b.answered ? opened(g, C.parried) : C.parried) + flow);
        say(g, 'stagger', { long: C.parried + flow > 2 });
        if (flow) say2(g, 'flow', { n: b.clean });
      } else if (b.queue.length && b.target === 'player') set(b, 'link', B.link);
      else if (C.dim) {
        b.chain = 0;
        set(b, 'dim', B.dim + more);
        b.dark = B.dim + more;
        say(g, 'dim');
      } else {
        set(b, 'recover', (b.chain > 1 ? B.after : C.recover) * (b.target === 'player' ? tempo(g, 'recover') : 1) + more);
        b.chain = 0;
        b.queue = [];
      }
      break;
    }
    case 'link':
      turn(b, f, B.turn * dt);
      if (b.t >= b.dur) {
        if (b.queue.length) rest(g, true);
        else rest(g);
      }
      break;
    case 'recover':
    case 'stagger':
    case 'dim':
      if (b.state === 'dim' && b.move === 'dash') turn(b, f, 14 * dt); // 衝過去後立刻轉身：她從不背對敵人
      if (b.t >= b.dur) rest(g);
      break;
    case 'root':
      if (b.t >= b.dur) {
        b.rootT = CFG.root.again;
        say(g, 'rootGone');
        rest(g);
      }
      break;
  }
}

// 立誓：信念不可動搖，開戰後不能退到外圈重整。她自己追到外圈的不算
const FIGHT = ['move', 'sign', 'tele', 'strike', 'link', 'recover', 'stagger', 'dim'];

export function stand(g, dt) {
  const b = g.boss,
    p = g.player,
    C = OATH.court;
  if (!keeps(g, 'resolve')) return;
  if (!awake(p) || !FIGHT.includes(b.state) || hypot(p.x, p.z) < C.r || dist(p, b) < C.far) {
    g.awayT = 0;
    return;
  }
  if (!g.awayT) say2(g, 'oathWarn', { id: 'resolve' });
  if ((g.awayT += dt) > C.sec) breakOath(g, 'resolve', say2);
}
