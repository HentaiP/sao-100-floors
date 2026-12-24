// 六具空甲的對決規則（本機試做，暫訂）。不碰畫面，可以用 Node 測。玩家的攻擊、閃避、格擋與劍技數值沿用團長戰。
// 座標同 avenue.mjs：東 +x、北 -z。角度 f 的方向是 (sin f, cos f)。招名出處：floors/floor-093/boss.md 第四階段第 1–6 劍。
import { newShades, stepShades, struck, reset } from './shade.mjs';
import { MOVES, KIT } from './moves.mjs';
import { wrap } from '../core/math.mjs';
import { SEEK, leaving, mark, moved } from '../core/seek.mjs';
import { OATH, keeps, scarred, breakOath, burden, behind, watchTurn } from '../core/oath.mjs'; // 立誓：違誓的判定與空甲的讓步
export { MOVES, KIT };
let CFG = null,
  NORMAL = 0;
// 團長戰的 CFG 由外面傳入：網頁和 Node 的相對路徑不同
export function setup(cfg) {
  CFG = cfg;
  NORMAL = cfg.attack.combo.reduce((s, c) => s + c.dmg, 0) / cfg.attack.combo.length;
}
const { sin, cos, atan2, hypot, min, max, abs, PI } = Math,
  rad = d => (d * PI) / 180;
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const toward = (a, b) => atan2(b.x - a.x, b.z - a.z);

// 每具的位置、武器與血量；招式在 moves.mjs，這裡併入招牌招的欄位
export const FOES = [
  { z: 85, kind: '劍', hp: 410 },
  { z: -10, kind: '劍', hp: 440 },
  { z: -105, kind: '槍', hp: 480 },
  { z: -200, kind: '盾', hp: 430, shield: true, turn: 1.7 },
  { z: -295, kind: '槍', hp: 560 },
  { z: -390, kind: '盾', hp: 500, shield: true, turn: 2.2 },
].map((d, i) => ({ ...MOVES[i], ...d }));
export const moveOf = e => e.mv || MOVES[e.m]; // 花影的招寫在 mv
// slow：蓄力拖長的機率與倍數；chain：連段機率（半血前、半血後）；link：連段中後一招的前兆；hop：收招後往後跳開；repel：正面連挨幾次就架開
export const TEMPER = {
  aimLock: 0.24, slow: 0.28, slowBy: 1.4, chain: [0.25, 0.65], link: 0.9, linkEnd: 0.5, hop: 0.35, hopDist: 2.2, circle: 1.3,
  repel: 3, repelGap: 0.5,
};
export const RULE = {
  near: 9, leash: 15, block: 6, gap: [0.5, 1.1], speed: 2.5, turn: 5, greet: 1.4, yield: 1.5, walk: 4.4, run: 7.5, regen: 10,
  calm: 4, down: 3.2, spawn: 114,
};

// input：x 右、y 前，都是從鏡頭看；yaw 是鏡頭角度，0 朝北。打鬥時左右是繞圈、前後是遠近，和團長戰一樣
export function newWalk(rnd = Math.random) {
  return {
    rnd,
    time: 0, events: [], buf: null, cur: null, shade: null, shades: newShades(), lastSkill: null, oath: null,
    input: { x: 0, y: 0, yaw: 0, run: false, guard: false }, over: false,
    player: {
      who: 'player', x: 0, z: RULE.spawn, f: PI, v: 0, state: 'free', t: 0, hp: 100, max: 100, combo: 0, comboT: 0, rest: 0,
      guardAt: -9, guardEnd: -9, fresh: true, dodge: null, skill: null, hitN: 0, knock: null, calm: 9,
    },
    foes: FOES.map((d, i) => ({
      i, d, x: 0, z: d.z, f: 0, hp: d.hp, max: d.hp, state: 'wait', t: 0, dur: 0, gap: 0, gapDir: 0, m: i, next: i, queue: [],
      side: 1, taken: 0, seen: 0, air: 0, mark: null, hitN: 0, risen: false, first: true, teleAt: 0, teleId: 0, from: null,
      goal: null,
    })),
    stats: {
      foes: FOES.map(() => ({ start: null, time: 0, n: 0, avoid: 0, dodge: 0, guard: 0, parry: 0, hit: 0 })),
      shades: { n: 0, avoid: 0, dodge: 0, guard: 0, parry: 0, hit: 0, cut: 0 }, falls: 0,
    },
  };
}
const say = (g, type, o = {}) => g.events.push({ type, ...o });
const set = (e, state, dur = 0) => {
  e.state = state;
  e.t = 0;
  e.dur = dur;
};
export const fighting = g => (g.shade ? true : g.cur !== null && !['yield', 'kneel'].includes(g.foes[g.cur].state));
export const foeOf = g => (g.shade ? g.shade : g.cur === null ? null : g.foes[g.cur]);

export function press(g, key, arg) {
  const p = g.player;
  if (p.state === 'down') return;
  if (key === 'guard') g.input.guard = true;
  if (key !== 'attack') p.seek = null;
  if (key === 'dodge' && p.state === 'dodge' && p.t < CFG.dodge.redirect) return;
  g.buf = { key, arg, t: CFG.player.buffer };
}
// 閃避剛開始時改方向
export function steer(g, dir) {
  const p = g.player;
  if (p.state === 'dodge' && p.t < CFG.dodge.redirect) p.dodge.dir = dir;
}
export const locked = g => fighting(g) && !foeOf(g).free && g.player.state !== 'down' && dist(g.player, foeOf(g)) < RULE.leash;
export const release = (g, key) => {
  if (key === 'guard') g.input.guard = false;
};

// 按攻擊時搆不到就先跑過去（規則同團長戰，層主 2026-12-24）。立了「不追退者」，它正在退開時不追
function chase(g) {
  const e = foeOf(g);
  return (
    locked(g) &&
    !leaving(g) &&
    dist(g.player, e) > SEEK.from &&
    !(keeps(g, 'retreat') && ['hop', 'return'].includes(e.state)) && { t: 0, ...mark(g) }
  );
}
function start(g, p, key, arg) {
  if (key === 'attack' && (p.seek = chase(g) || null)) return void (p.state = 'free');
  if (key === 'attack') {
    p.combo = p.comboT > 0 ? (p.combo + 1) % CFG.attack.combo.length : 0;
    // stopped：這一劍在第幾秒被盾或硬殼擋下（畫面記的，core/rebound.mjs 用），每次出劍重新算
    Object.assign(p, { state: 'attack', t: 0, hitDone: false, stopped: null });
    say(g, 'swing', { combo: p.combo });
  } else if (key === 'dodge') {
    Object.assign(p, { state: 'dodge', t: 0, dodge: { dir: arg || 'back', at: g.time, yaw: g.input.yaw } });
    say(g, 'dodge');
  } else if (key === 'skill') {
    Object.assign(p, { state: 'skill', t: 0, skill: arg, hitN: 0, stopped: null });
    g.lastSkill = arg;
    say(g, 'skill', { id: arg });
  } else if (key === 'guard')
    Object.assign(p, { state: 'guard', t: 0, fresh: g.time - p.guardEnd > CFG.guard.rearm, guardAt: g.time });
}
const ready = (p, key) =>
  p.state === 'free'
    ? key !== 'dodge' || p.rest <= 0
    : p.state === 'guard'
      ? key !== 'guard' && (key !== 'dodge' || p.rest <= 0)
      : p.state === 'attack'
        ? key === 'attack'
          ? p.t >= CFG.attack.combo[p.combo].t
          : key === 'dodge' || p.hitDone
        : false; // 揮到一半就能閃

function stepPlayer(g, dt, limit) {
  const p = g.player,
    b = foeOf(g),
    lock = locked(g);
  p.t += dt;
  p.rest = max(0, p.rest - dt);
  p.comboT = max(0, p.comboT - dt);
  p.calm += dt;
  if (p.state === 'down') {
    if (p.t >= RULE.down) respawn(g);
    return;
  }
  if (p.calm > RULE.calm && !lock && !scarred(g)) p.hp = min(p.max, p.hp + RULE.regen * dt);
  if (p.knock) {
    const k = p.knock,
      d = min(k.left, k.v * dt);
    p.x += sin(k.f) * d;
    p.z += cos(k.f) * d;
    if ((k.left -= d) <= 0.001) p.knock = null;
  }
  if (p.state === 'stun' && p.t >= CFG.player.stun) p.state = 'free';
  if (p.state === 'dodge' && p.t >= CFG.dodge.t) {
    p.state = 'free';
    p.rest = CFG.dodge.rest;
  }
  if (p.state === 'skill' && p.t >= CFG.skills[p.skill].t) p.state = 'free';
  if (p.state === 'guard' && !g.input.guard && p.t >= CFG.guard.hold) {
    p.state = 'free';
    p.guardEnd = g.time;
  }
  if (p.state === 'attack' && p.t >= CFG.attack.combo[p.combo].t && g.buf?.key !== 'attack') {
    p.state = 'free';
    p.comboT = 0.25;
  }
  if (g.buf) {
    if (ready(p, g.buf.key)) {
      if (p.state === 'attack') p.comboT = 0.25;
      if (p.state === 'guard') p.guardEnd = g.time;
      start(g, p, g.buf.key, g.buf.arg);
      g.buf = null;
    } else if ((g.buf.t -= dt) <= 0) g.buf = null;
  }
  if (p.state === 'free' && g.input.guard && !g.buf) start(g, p, 'guard');

  let { x, y, yaw, run } = g.input;
  if (p.seek) {
    const left = b ? dist(p, b) - SEEK.reach : 0;
    if (p.state !== 'free' || !lock || (p.seek.t += dt) > SEEK.most || moved(g, p.seek)) p.seek = null;
    else if (left <= 0.02) start(g, p, 'attack');
    else [x, y, run] = [0, min(1, left / (CFG.player.fwd * CFG.player.run * dt)), true];
  }
  const n = hypot(x, y),
    C = CFG.player;
  if (n > 1) {
    x /= n;
    y /= n;
  }
  const k = p.state === 'free' ? 1 : p.state === 'guard' ? C.guardMove : p.state === 'attack' ? C.attackMove : 0,
    fast = run && p.state === 'free' ? C.run : 1,
    rush = (CFG.dodge.dist / CFG.dodge.t) * 1.5 * (1 - (p.t / CFG.dodge.t) * 0.67),
    dir = p.state === 'dodge' ? p.dodge.dir : null;
  // 姿勢用：正在往前跑
  p.fast = lock && fast > 1 && y > 0.4;
  if (lock) {
    // 和 rules/combat.mjs 的 stepPlayer 同一套算法
    let d = max(dist(p, b), 0.01),
      a = toward(b, p);
    a += (x * C.side * fast * k * dt) / max(d, 1);
    d -= y * (y > 0 ? C.fwd * fast : C.back) * k * dt;
    if (dir === 'left' || dir === 'right') a += ((dir === 'right' ? 1 : -1) * rush * dt) / max(d, 1);
    else if (dir) d += (dir === 'fwd' ? -1 : 1) * rush * dt;
    if (p.state === 'skill') {
      const s = CFG.skills[p.skill],
        next = s.hits[p.hitN];
      if (next) {
        if (s.leap) {
          if (p.t > s.from) d = min(d, max(1.7, d - (s.leap / (next[0] - s.from)) * dt));
        } else if (d < CFG.attack.lungeFrom) d = min(d, max(1.6, d - (s.step / (next[0] - (s.hits[p.hitN - 1]?.[0] ?? 0))) * dt));
      }
    }
    if (p.state === 'attack' && !p.hitDone && d > 1.6 && d < CFG.attack.lungeFrom)
      d = max(1.6, d - (CFG.attack.lunge * dt) / CFG.attack.combo[p.combo].hit);
    d = max(C.near, d);
    p.x = b.x + sin(a) * d;
    p.z = b.z + cos(a) * d;
    p.f = wrap(a + PI);
    p.v = n * k * C.side;
  } else {
    // 走路：方向跟著鏡頭，人朝著走的方向
    const go = (ax, ay, v) => {
        const h = atan2(ax, ay) - yaw;
        p.x += sin(h) * v * dt;
        p.z -= cos(h) * v * dt;
        return atan2(sin(h), -cos(h));
      },
      top = run ? RULE.run : RULE.walk;
    p.v += ((n ? top * k : 0) - p.v) * (1 - Math.exp(-dt * 12));
    if (n && k) p.f = wrap(p.f + wrap(go(x, y, top * k * min(1, n)) - p.f) * (1 - Math.exp(-dt * 12)));
    if (dir) go(...{ left: [-1, 0], right: [1, 0], fwd: [0, 1], back: [0, -1] }[dir], rush);
    if (p.state === 'skill') {
      const s = CFG.skills[p.skill],
        next = s.hits[p.hitN];
      if (next && s.leap && p.t > s.from) {
        const v = (s.leap / (next[0] - s.from)) * dt;
        p.x += sin(p.f) * v;
        p.z += cos(p.f) * v;
      }
    }
  }
  if (p.state === 'skill') {
    const next = CFG.skills[p.skill].hits[p.hitN];
    if (next && p.t >= next[0]) {
      p.hitN++;
      p.opening = p.hitN === 1;
      say(g, 'skillHit', { id: p.skill, n: p.hitN, last: p.hitN === CFG.skills[p.skill].hits.length });
      swing(g, next[1] * NORMAL, true);
    }
  }
  if (p.state === 'attack' && !p.hitDone && p.t >= CFG.attack.combo[p.combo].hit) {
    p.hitDone = true;
    p.opening = true;
    swing(g, CFG.attack.combo[p.combo].dmg, false);
  }
  // 還沒讓路的空甲：從它身邊過不去
  for (const e of g.foes)
    if (!['yield', 'kneel'].includes(e.state)) {
      const line = e.d.z - RULE.block;
      if (p.z < line) {
        p.z = line;
        if (e.state === 'wait') engage(g, e);
        else if (g.time - (e.told ?? -9) > 4) {
          e.told = g.time;
          say(g, 'blocked', { i: e.i });
        }
      }
    }
  for (const e of g.foes) {
    const d = dist(p, e);
    if (d < 0.85 && d > 1e-4 && e !== b) {
      p.x = e.x + ((p.x - e.x) * 0.85) / d;
      p.z = e.z + ((p.z - e.z) * 0.85) / d;
    }
  }
  limit?.(p);
}

function swing(g, dmg, skill) {
  const p = g.player,
    b = foeOf(g);
  if (!b || !fighting(g) || dist(p, b) > CFG.attack.range + (b.free ? 0.8 : 0)) return;
  if (g.wild) return g.wild.struck(g, b, dmg, skill, say); // 櫻花山的敵人（world/field/）自己算傷害
  if (b === g.shade) {
    say(g, 'damage', { x: b.x, z: b.z, dmg, kind: 'shade', skill });
    struck(g, b, say);
    return;
  }
  if (['hop', 'return'].includes(b.state) && p.t < b.t) breakOath(g, 'retreat', say); // 它開始後退之後才揮的劍，才算追砍
  if (behind(b, p) && !b.bare) breakOath(g, 'back', say);
  const open = b.state === 'stagger',
    front = abs(wrap(toward(b, p) - b.f)) < rad(70),
    block = b.d.shield && front && !open && b.state !== 'recover' && !(b.state === 'strike' && moveOf(b).thrown),
    m = block ? 0.08 : open ? CFG.attack.open : b.d.shield && !front ? 1.3 : 1;
  // 只顧著從正面砍：第三次出手會被架開，接著換它出招
  if (front && !block && b.state === 'move' && p.opening && ++b.taken >= TEMPER.repel) {
    b.taken = 0;
    b.gap = TEMPER.repelGap;
    b.next = pick(g, b);
    p.knock = { f: toward(b, p), left: 1.4, v: 7 };
    return say(g, 'repel', { x: (b.x + p.x) / 2, z: (b.z + p.z) / 2, i: b.i });
  }
  b.hp -= dmg * m;
  say(g, 'damage', { x: b.x, z: b.z, dmg: dmg * m, kind: block ? 'block' : m > 1 ? 'strong' : 'normal', skill });
  if (b.hp <= 0) return beat(g, b);
  if (!b.risen && b.hp <= b.max / 2) {
    b.risen = true;
    say(g, 'rise', { i: b.i });
  }
}
// 身上有誓痕：它不行禮，直接出招
function engage(g, e) {
  const rude = scarred(g);
  g.cur = e.i;
  e.met = e.bare = e.waits = false;
  set(e, 'greet', rude ? 0.01 : RULE.greet);
  const s = g.stats.foes[e.i];
  s.start ??= g.time;
  say(g, 'greet', { i: e.i, rude });
}
function beat(g, e) {
  e.hp = 0;
  const s = g.stats.foes[e.i];
  s.time = g.time - s.start;
  e.from = { x: e.x, z: e.z };
  e.goal = { x: 2.5, z: e.d.z };
  set(e, 'yield', RULE.yield);
  g.player.calm = 9;
  say(g, 'beat', { i: e.i, time: s.time });
  if (g.foes.every(x => ['yield', 'kneel'].includes(x.state))) say(g, 'all');
}
function respawn(g) {
  const p = g.player;
  Object.assign(p, {
    x: 0, z: RULE.spawn, f: PI, ...g.home, hp: p.max, state: 'free', t: 0, knock: null, dodge: null, skill: null,
  });
  g.buf = null;
  reset(g);
  g.wild?.reset(g);
  say(g, 'respawn');
}

// 這一擊的結果：avoid 沒掃到、dodge 閃開、guard、parry、hit
export function answer(g, b) {
  const p = g.player,
    m = moveOf(b),
    d = dist(p, b),
    off = wrap(toward(b, p) - b.f);
  const hit =
    m.inner && d < m.inner
      ? false
      : m.lane
        ? d * cos(off) > -0.3 && d * cos(off) <= m.reach && abs(d * sin(off)) <= m.lane
        : d <= m.reach && abs(off) <= rad(m.half);
  const D = p.dodge && p.dodge.at >= b.teleAt ? p.dodge : null,
    back = D?.dir === 'back',
    side = D?.dir === 'left' || D?.dir === 'right';
  if (m.evade === 'gap') {
    if (side) return D.dir === b.safe ? 'dodge' : 'hit';
    if (!hit) return 'avoid';
    if (p.state === 'guard') return 'guard';
    return 'hit';
  }
  if (!hit) return 'avoid';
  if (
    p.state === 'dodge' &&
    p.t >= CFG.dodge.from &&
    p.t <= CFG.dodge.to &&
    (m.evade === 'any' || (m.evade === 'back' ? back : side))
  )
    return 'dodge';
  if (p.state === 'guard') return m.parried && p.fresh && g.time - p.guardAt <= CFG.guard.parry ? 'parry' : 'guard';
  return 'hit';
}
// 出手：先往前踏，再依 hits 逐下判定。同一套只會被打中一次，統計算第一下的結果，後面才被打中時改記被打中
function strike(g, b) {
  const m = moveOf(b);
  b.hitN = 0;
  b.over = false;
  b.parried = b.guarded = false;
  b.air = 0;
  g.stats.foes[b.i].n++;
  set(b, 'strike', (m.hits ? m.hits.at(-1)[0] : 0) + 0.22);
  lunge(g, b);
  say(g, 'strike', { i: b.i, m: b.m });
  resolve(g, b);
}
function resolve(g, b) {
  const m = moveOf(b),
    hits = m.hits || [[0, m.dmg]],
    s = g.stats.foes[b.i];
  while (b.state === 'strike' && b.hitN < hits.length && b.t >= hits[b.hitN][0]) {
    const n = b.hitN++;
    if (n) {
      if (!m.thrown) lunge(g, b);
      say(g, 'again', { i: b.i, m: b.m, n });
    }
    if (b.over) continue;
    const r = answer(g, b);
    if (!n) s[(b.res = r)]++;
    else if (r === 'hit' && b.res !== 'hit') {
      s[b.res]--;
      s.hit++;
    }
    b.parried ||= r === 'parry';
    b.guarded ||= r === 'guard';
    b.over = r === 'hit' || r === 'parry';
    land(g, b, { ...m, dmg: hits[n][1] }, r);
    if (g.player.state === 'down') return;
  }
}
function lunge(g, b) {
  const p = g.player,
    m = moveOf(b);
  b.stepAt = b.t;
  b.from = { x: b.x, z: b.z };
  const go = max(0, m.lane ? m.step : min(m.step, dist(p, b) - 1.4));
  b.goal = { x: b.x + sin(b.f) * go, z: b.z + cos(b.f) * go };
}
// 套用一擊的結果：傷害、推開、倒下。空甲和花影共用
function land(g, b, m, r) {
  const p = g.player,
    f = toward(b, p);
  const push = d => (p.knock = { f, left: d, v: max(6, d * 4) });
  if (r === 'dodge' || r === 'avoid') return say(g, 'evade', { r });
  if (r === 'parry') {
    push(0.3);
    return say(g, 'parry', { x: p.x, z: p.z, i: b.i });
  }
  const dmg = burden(g, m.dmg);
  p.calm = 0;
  p.hp -= dmg * (r === 'guard' ? m.guard : 1);
  if (r === 'guard') {
    push(1.2);
    say(g, 'guard', { x: p.x, z: p.z, i: b.i, lead: m.parried ? g.time - p.guardAt : null });
  } else {
    push(1.6);
    p.state = 'stun';
    p.t = 0;
    g.buf = null;
    say(g, 'hit', { x: p.x, z: p.z, dmg, i: b.i, m: b.m, move: m.move, tip: m.tip });
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.state = 'down';
    p.t = 0;
    g.buf = null;
    g.input.guard = false;
    g.stats.falls++;
    if (b !== g.shade && !b.mv) {
      b.state = 'return';
      b.t = 0;
      b.air = 0;
      b.mark = null;
      b.told2 = false;
    }
    say(g, 'down', { x: p.x, z: p.z });
  }
}
// 下一招：前三次依序用三招各一次；之後不連用同一招，半血後常連段
function pick(g, e) {
  const K = KIT[e.i];
  if (e.queue.length) return e.queue.shift();
  if (e.seen < K.moves.length) return K.moves[e.seen];
  if (g.rnd() < TEMPER.chain[+e.risen]) {
    const list = K.chains.filter(c => c[0] !== e.m),
      c = list[Math.floor(g.rnd() * list.length)];
    e.queue = c.slice(1);
    return c[0];
  }
  const list = K.moves.filter(k => k !== e.m);
  return list[Math.floor(g.rnd() * list.length)];
}
// 不背擊：出招前先舉劍示意，再開始前兆；也不會故意拖慢
function prepare(g, e, k, link) {
  if (!keeps(g, 'back')) return windup(g, e, k, link);
  e.plan = { k, link };
  set(e, 'sign', OATH.sign * (link && !MOVES[k].shift ? min(MOVES[k].tele, TEMPER.link) : MOVES[k].tele));
  say(g, 'sign', { i: e.i });
}
function windup(g, e, k, link) {
  const m = MOVES[k],
    p = g.player;
  e.m = k;
  e.seen++;
  e.mark = null;
  e.air = 0;
  e.link = link;
  const slow = !link && !m.shift && !e.first && !keeps(g, 'back') && g.rnd() < TEMPER.slow;
  e.first = false;
  e.taken = 0;
  set(e, 'tele', link && !m.shift ? min(m.tele, TEMPER.link) : m.tele * (slow ? TEMPER.slowBy : 1));
  e.teleAt = g.time;
  e.teleId++;
  if (m.evade === 'gap') {
    e.safe = g.rnd() < 0.5 ? 'left' : 'right';
    e.gapDir = e.safe === 'left' ? -PI / 4 : PI / 4;
  }
  if (m.shift) e.way = { a: toward(p, e), r: dist(e, p), side: g.rnd() < 0.5 ? -1 : 1, x: e.x, z: e.z };
  say(g, 'tele', { i: e.i, m: k, link, slow });
}
// 前兆途中的位移：以玩家為圓心轉過去；mark 則在起跳那一刻鎖定落點
export function glide(e, p, s) {
  const k = max(0, min(1, (e.t / e.dur - s.from) / (s.to - s.from))),
    q = k * k * (3 - 2 * k),
    w = e.way;
  e.air = (s.air || 0) * 4 * k * (1 - k);
  if (s.mark) {
    if (k <= 0) {
      Object.assign(w, { x: e.x, z: e.z });
      return false;
    }
    e.mark ??= { x: max(-2.6, min(7.5, p.x)), z: p.z };
    e.x = w.x + (e.mark.x - w.x) * q;
    e.z = w.z + (e.mark.z - w.z) * q;
    return true;
  }
  if (k <= 0) {
    w.a = toward(p, e);
    w.r = dist(e, p);
    return false;
  }
  if (k >= 1 && w.done === e.teleId) return false;
  if (k >= 1) w.done = e.teleId;
  const to = s.add ? w.r + s.add : s.r,
    a = w.a + w.side * ((((s.arc || 0) * PI) / 180) * q + (s.zig ? 0.62 * sin(k * PI * s.zig) * (1 - k * 0.4) : 0)),
    r = w.r + (to - w.r) * q;
  e.x = p.x + sin(a) * r;
  e.z = p.z + cos(a) * r;
  e.f = toward(e, p);
  return true;
}
function stepFoe(g, e, dt) {
  const p = g.player,
    m = e.d,
    d = dist(e, p),
    f = toward(e, p),
    T = TEMPER,
    turn = v => {
      e.f = wrap(e.f + max(-v * dt, min(v * dt, wrap(f - e.f))));
    },
    walk = (a, v) => {
      e.x += sin(a) * v * dt;
      e.z += cos(a) * v * dt;
    };
  e.t += dt;
  const ready = () => {
    e.gap = RULE.gap[0] + g.rnd() * (RULE.gap[1] - RULE.gap[0]) * (e.risen ? 0.6 : 1);
    e.next = pick(g, e);
    e.side = g.rnd() < 0.5 ? -1 : 1;
    set(e, 'move');
  };
  switch (e.state) {
    case 'wait':
      if (p.state !== 'down' && d < RULE.near) engage(g, e);
      break;
    case 'greet':
      turn(RULE.turn);
      if (e.t >= e.dur) {
        ready();
        e.gap = 0.3;
      }
      break;
    case 'move': {
      // 退得夠遠就不追
      if (d > RULE.leash || p.state === 'down') {
        set(e, 'return');
        break;
      }
      const want = MOVES[e.next].start;
      turn(m.turn || RULE.turn);
      e.gap -= dt;
      const wait = keeps(g, 'retreat') && d > OATH.hold.foe;
      if (wait && !e.waits) say(g, 'oathWait', { i: e.i });
      if ((e.waits = wait)) break; // 不追退者：你退開，它就停下來等
      if (d > want - 0.4) walk(f, min(d - want + 0.4, RULE.speed * (d > 6 ? 1.7 : 1) * dt) / dt);
      else if (d < want - 2.6) walk(f, -1.4);
      else if (m.kind === '槍' && d < 2.4) walk(f, -1.5); // 拿槍的會拉開距離
      if (d < want + 1.5) walk(f + (PI / 2) * e.side, T.circle); // 邊等邊繞著玩家走
      if (e.gap <= 0 && d <= want && abs(wrap(f - e.f)) < (m.shield ? 1.6 : 0.5)) prepare(g, e, e.next, false);
      break;
    }
    case 'sign':
      turn(m.turn || RULE.turn);
      if (p.state === 'down') set(e, 'return');
      else if (e.t >= e.dur) windup(g, e, e.plan.k, e.plan.link);
      break;
    case 'tele':
      if (moveOf(e).shift && glide(e, p, moveOf(e).shift)) {
        if (moveOf(e).shift.mark && !e.told2) {
          e.told2 = true;
          say(g, 'leap', { i: e.i });
        }
      } else if (e.t < e.dur * (moveOf(e).shift ? max(0.62, moveOf(e).shift.to + 0.06) : 0.62)) {
        turn(m.turn || RULE.turn);
        if (e.link && !moveOf(e).shift && d > moveOf(e).start - 0.6) walk(f, 3.4);
      }
      if (e.t >= e.dur) strike(g, e);
      break; // 連段時會跟上來
    case 'strike': {
      if (moveOf(e).aim) {
        const next = moveOf(e).hits[e.hitN];
        if (next && next[0] - e.t > TEMPER.aimLock) e.f = f;
      }
      resolve(g, e);
      if (e.state !== 'strike') break;
      const k = min(1, (e.t - e.stepAt) / 0.12);
      e.x = e.from.x + (e.goal.x - e.from.x) * k;
      e.z = e.from.z + (e.goal.z - e.from.z) * k;
      if (e.t >= e.dur) {
        e.told2 = false;
        const firm = keeps(g, 'resolve');
        if (e.parried) {
          e.queue = [];
          set(e, 'stagger', moveOf(e).parried * (firm ? OATH.parried : 1));
          say(g, 'stagger');
        } else if (e.queue.length) prepare(g, e, e.queue.shift(), true);
        else set(e, 'recover', moveOf(e).recover + (e.link ? T.linkEnd : 0) + (firm && e.guarded ? OATH.guard : 0));
      }
      break;
    }
    case 'recover':
    case 'stagger':
      if (e.t >= e.dur) {
        if (!m.shield && d < 3 && g.rnd() < T.hop) {
          set(e, 'hop', 0.32);
          say(g, 'hop', { i: e.i });
        } else ready();
      }
      break;
    case 'hop':
      turn(RULE.turn);
      walk(f, -T.hopDist / e.dur);
      if (e.t >= e.dur) {
        ready();
        e.gap = 0.15;
      }
      break;
    case 'return': {
      const h = { x: 0, z: m.z },
        r = dist(e, h),
        a = toward(e, h);
      if (r > 0.05) {
        const v = min(r, 3 * dt);
        e.x += sin(a) * v;
        e.z += cos(a) * v;
        e.f = a;
      } else {
        Object.assign(e, {
          f: 0, hp: e.max, m: e.i, next: e.i, queue: [], taken: 0, risen: false, first: true, seen: 0, air: 0, mark: null,
        });
        set(e, 'wait');
        if (g.cur === e.i) g.cur = null;
      }
      break;
    }
    case 'yield': {
      const k = min(1, e.t / e.dur);
      e.x = e.from.x + (e.goal.x - e.from.x) * k;
      e.z = e.from.z + (e.goal.z - e.from.z) * k;
      e.f = k < 1 ? toward(e.from, e.goal) : -PI / 2;
      if (k >= 1) {
        set(e, 'kneel');
        if (g.cur === e.i) g.cur = null;
        say(g, 'kneel', { i: e.i });
      }
      break;
    }
  }
  if (!['yield', 'kneel'].includes(e.state)) e.x = max(-2.7, min(8, e.x)); // 不走進暖管
}
// 信念不可動搖：開戰之後不能離開戰場。靠近過才開始算；倒下、它走回原位都不算
function stand(g) {
  const p = g.player,
    e = g.cur === null ? null : g.foes[g.cur];
  if (!e || p.state === 'down' || !keeps(g, 'resolve') || ['wait', 'return', 'yield', 'kneel'].includes(e.state)) return;
  const d = dist(p, e),
    F = OATH.field;
  e.met ||= d < F.met;
  if (!e.met) return;
  if (d > F.out) breakOath(g, 'resolve', say);
  else if (d > F.warn && g.time - (g.warned ?? -9) > 3) {
    g.warned = g.time;
    say(g, 'oathWarn', { id: 'resolve' });
  }
}
// 從哪一頭進來。還有空甲沒讓路時，北口在它們身後，一出現就會被「不能越過」拉到第一具面前，所以改從南口開始。
// passed：讓過路的有哪幾具（編號的集合）
export const enterAt = (name, passed) => (name === 'north' && passed.size < FOES.length ? 'south' : name);
export function step(g, dt, limit) {
  for (let left = dt; left > 1e-9;) {
    const h = min(left, 1 / 60);
    left -= h;
    g.time += h;
    stepPlayer(g, h, limit);
    for (const e of g.foes)
      if (e.state !== 'kneel' && (e.i === g.cur || e.state === 'wait' || e.state === 'return' || e.state === 'yield'))
        watchTurn(e, g.player, () => stepFoe(g, e, h));
    stand(g);
    if (g.wild) g.wild.step(g, h, { answer, land, say, glide });
    else stepShades(g, h, { answer, land, say, glide });
  }
}
// 測試用：直接讓目前（或下一具）空甲讓路，並把玩家放到再下一具前面
export function skip(g) {
  const e = g.foes.find(x => !['yield', 'kneel'].includes(x.state));
  if (!e) return false;
  e.from = e.goal = { x: 2.5, z: e.d.z };
  e.x = 2.5;
  e.f = -PI / 2;
  set(e, 'kneel');
  g.cur = null;
  reset(g);
  g.skipped = true;
  const n = g.foes[e.i + 1];
  Object.assign(g.player, {
    x: 0,
    z: n ? n.d.z + 14 : e.d.z - 8,
    f: PI, state: 'free', t: 0, hp: g.player.max, knock: null, dodge: null, skill: null,
  });
  g.buf = null;
  return true;
}
