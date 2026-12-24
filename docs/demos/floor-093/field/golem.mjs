// 黑鋼騎士人偶（floors/floor-093/monsters.md §3）：從不主動攻擊，只擋在坑口前。不碰畫面，可以用 Node 測。數值是試作值。
// 三種過法：溫差破甲把它打倒；連續三次落石都待在它身邊、而且沒有攻擊它；或立了「不背擊」，不攻擊它、在它身邊站定兩秒。後兩種它會側身讓路。
import { sin, cos, atan2, hypot, min, max, abs, wrap, clamp } from '../core/math.mjs';
import { OATH, keeps } from '../core/oath.mjs';
import { LINE, SPAN, POUR, WIND, local, world as place, PAD } from '../scene/mountain-map.mjs';
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  toward = (a, b) => atan2(b.x - a.x, b.z - a.z),
  rad = Math.PI / 180;
export const GOLEM = {
  hp: 560, slide: 1.9, turn: 1.1, near: 13, touch: 3.4, shelter: 5.2, heat: 13, crack: 12, refill: 9,
  rocks: { every: 10, warn: 2.2, r: 2.8, dmg: 28, need: 3 }, gust: { every: 7.5, warn: 1.2, blow: 2 }, gap: 1.6, kneel: 0.45,
  mend: 9,
};
export const G_MOVES = {
  push: {
    move: '推返', tip: '右掌往後收就要推人：站到側面，趁掌心外推時進攻', reach: 4.6, half: 42, evade: 'side', guard: 0.5,
    parried: 2.4, tele: 1.2, hits: [[0.12, 6]],
  },
  hum: {
    move: '反震', tip: '盾面嗡鳴時別砍正面，武器會被彈開：停手，等聲音結束', reach: 0, half: 0, evade: 'any', guard: 1, tele: 1,
    active: 1.5, hits: [[0, 0]],
  },
};
// memory：這次遊玩的結果（'beaten' 打倒、'yielded' 讓路），重進地圖時維持
export function createGolem(memory) {
  const at0 = place(0, LINE),
    face = atan2(PAD.x - at0.x, PAD.z - at0.z);
  const e = {
    golem: true, free: true, kind: 'golem', i: 'g', x: at0.x, z: at0.z, f: face, u: 0, hp: GOLEM.hp, max: GOLEM.hp,
    state: 'stand', t: 0, dur: 0, gap: 1, mv: null, id: '', teleAt: 0, teleId: 0, hot: 0, crack: 0, kneeled: false, said: {},
  };
  const set = (s, d = 0) => {
      e.state = s;
      e.t = 0;
      e.dur = d;
    },
    G = {
      foe: e, cart: { t: 9, full: true }, gust: { t: 0, on: false, warn: false }, rock: null, clock: 0, wait: 6, saved: 0,
      seen: false,
    };
  G.open = () => e.state === 'aside' || e.state === 'fallen';
  if (memory.golem === 'yielded') {
    e.u = SPAN;
    Object.assign(e, place(SPAN, LINE + 1));
    set('aside');
  }
  if (memory.golem === 'beaten') {
    e.hp = 0;
    e.t = 99;
    e.state = 'fallen';
  }
  G.reset = () => {
    if (G.open()) return;
    Object.assign(e, { ...at0, f: face, u: 0, hp: e.max, hot: 0, crack: 0, gap: 1, kneeled: false });
    set('stand');
    G.saved = 0;
    G.rock = null;
    G.wait = 6;
  };
  G.near = g => !G.open() && dist(g.player, e) < GOLEM.near;
  // 砍到渣車：熱渣倒在盾前的地上，人偶站在那裡就會燒紅
  G.tip = (g, say) => {
    if (!G.cart.full || G.open()) return false;
    G.cart.full = false;
    G.cart.t = 0;
    say(g, 'pour', { ...POUR });
    return true;
  };
  G.struck = (g, _, dmg, skill, say) => {
    const p = g.player;
    if (G.open() || abs(wrap(toward(p, e) - p.f)) > 1.3 || dist(p, e) > 3.3) return;
    const front = abs(wrap(toward(e, p) - e.f)) < 65 * rad;
    e.hurtAt = g.time;
    if (G.saved) say(g, 'mistrust');
    G.saved = 0;
    if (front && e.state === 'hum') {
      p.state = 'stun';
      p.t = 0;
      p.hp = max(1, p.hp - 4);
      p.calm = 0;
      g.buf = null;
      p.knock = { f: toward(e, p), left: 2.4, v: 9 };
      return say(g, 'rebound', { x: p.x, z: p.z });
    }
    const m = e.crack > 0 ? 1.7 : e.state === 'kneel' ? 0 : front ? 0 : e.state === 'stagger' ? 0.8 : 0.3,
      kind = m > 1 ? 'strong' : m > 0 ? 'normal' : 'block';
    e.hp -= dmg * m;
    say(g, 'damage', { x: e.x, z: e.z, dmg: dmg * m, kind, skill, beast: 'golem', tall: true });
    if (!m && !e.said.shield) {
      e.said.shield = true;
      say(g, 'shieldHint');
    }
    if (front && !m && e.state === 'stand') e.provoked = true;
    if (e.hp <= 0) {
      e.hp = 0;
      memory.golem = 'beaten';
      set('fallen');
      g.shade = null;
      say(g, 'golemDown', { x: e.x, z: e.z });
    }
  };
  G.step = (g, dt, { answer, land, say }) => {
    const p = g.player,
      me = local(p),
      d = dist(p, e),
      up = p.state !== 'down',
      here = hypot(p.x - PAD.x, p.z - PAD.z) < PAD.r + 1;
    e.t += dt;
    G.clock += dt;
    G.cart.t += dt;
    if (!G.cart.full && G.cart.t > GOLEM.refill) {
      G.cart.full = true;
      if (here && !G.open()) say(g, 'refill');
    }
    // 寒風：週期固定，從山上往平台的右半邊吹
    const q = GOLEM.gust,
      k = G.clock % q.every,
      was = G.gust;
    G.gust = { t: k, warn: k > q.every - q.blow - q.warn && k <= q.every - q.blow, on: k > q.every - q.blow };
    if (here && G.gust.warn && !was.warn) say(g, 'gustWarn');
    if (here && G.gust.on && !was.on) say(g, 'gust');
    if (G.open()) return;
    // 走不過它守的線
    if (me.w > LINE - 1.3) {
      const s = place(me.u, LINE - 1.3);
      p.x = s.x;
      p.z = s.z;
      if (g.time - (e.told ?? -9) > 5) {
        e.told = g.time;
        say(g, 'golemBlocks');
      }
    }
    {
      const r = dist(p, e);
      if (r < 1.7 && r > 0.01) {
        p.x = e.x + ((p.x - e.x) * 1.7) / r;
        p.z = e.z + ((p.z - e.z) * 1.7) / r;
      }
    }
    if (here && !G.seen) {
      G.seen = true;
      say(g, 'golemMeet');
    }
    e.hot = max(0, e.hot - dt);
    const cracked = e.crack > 0;
    e.crack = max(0, e.crack - dt);
    if (cracked && !e.crack) say(g, 'mended');
    if (!G.cart.full && G.cart.t > 0.5 && G.cart.t < 5 && dist(e, POUR) < POUR.r && !e.crack && e.hot < GOLEM.heat - 5) {
      e.hot = GOLEM.heat;
      say(g, 'heated', { x: e.x, z: e.z });
    }
    if (e.hot > 0 && G.gust.on && e.u > WIND.from) {
      e.hot = 0;
      e.crack = GOLEM.crack;
      if (e.state !== 'cover') set('stagger', 2.2);
      say(g, 'cracked', { x: e.x, z: e.z });
    }
    // 落石：不管玩家有沒有攻擊它，它都會把盾舉到玩家頭上
    const R = GOLEM.rocks;
    if (here && up && !G.rock && (G.wait -= dt) <= 0 && ['stand', 'recover', 'kneel'].includes(e.state)) {
      G.rock = { x: p.x, z: p.z, t: 0 };
      set('cover');
      say(g, 'rockWarn', { ...G.rock });
    }
    if (G.rock) {
      G.rock.t += dt;
      if (G.rock.t >= R.warn) {
        const safe = dist(p, e) < GOLEM.shelter,
          hit = !safe && dist(p, G.rock) < R.r;
        say(g, 'rockFall', { ...G.rock, safe });
        if (safe) {
          G.saved++;
          say(g, 'sheltered', { n: G.saved, need: R.need });
        } else if (hit && up)
          land(
            g,
            { ...e, x: G.rock.x - 0.01, z: G.rock.z },
            { dmg: R.dmg, guard: 0.6, move: '落石', tip: '碎石的影子落下來時，躲到人偶的盾下，或離開影子' },
            p.state === 'dodge' ? 'dodge' : p.state === 'guard' ? 'guard' : 'hit',
          );
        G.rock = null;
        G.wait = R.every;
        if (e.state === 'cover') set('recover', 0.6);
        if (G.saved >= R.need) {
          memory.golem = 'yielded';
          set('yield', 3.2);
          e.from = { u: e.u, w: LINE };
          g.shade = null;
          return say(g, 'golemYield');
        }
      }
    }
    // 立了「不背擊」：放下劍走近，它就認得出來（monsters.md §3）。這時它也不會把人推開
    const Q = OATH.golem,
      vow = keeps(g, 'back') && up && !G.rock && d < Q.near && g.time - (e.hurtAt ?? -99) > Q.calm;
    e.trust = vow && p.state === 'free' && p.v < 0.4 ? (e.trust ?? 0) + dt : 0;
    if (e.trust >= Q.sec && ['stand', 'recover'].includes(e.state)) {
      memory.golem = 'yielded';
      set('yield', 3.2);
      e.from = { u: e.u, w: LINE };
      g.shade = null;
      return say(g, 'golemYield', { oath: true });
    }
    const slide = to => {
        const v = clamp(to - e.u, -GOLEM.slide * dt, GOLEM.slide * dt);
        e.u = clamp(e.u + v, -SPAN, SPAN);
        Object.assign(e, place(e.u, LINE));
        e.moving = abs(v) > 0.2 * dt;
      },
      turn = k => {
        e.f = wrap(e.f + clamp(wrap(toward(e, p) - e.f), -GOLEM.turn * k * dt, GOLEM.turn * k * dt));
      };
    switch (e.state) {
      case 'stand':
        turn(1);
        if (here) slide(me.u);
        e.gap -= dt; // 橫移封路
        if (!e.kneeled && e.hp < e.max * GOLEM.kneel && !e.crack) {
          e.kneeled = true;
          set('kneel');
          say(g, 'golemKneel');
          break;
        }
        if (e.gap <= 0 && up && (e.provoked || (d < GOLEM.touch && !vow))) {
          e.id = e.provoked ? 'hum' : 'push';
          e.provoked = false;
          e.mv = G_MOVES[e.id];
          e.teleAt = g.time;
          e.teleId++;
          set('tele', e.mv.tele);
          say(g, 'tele', { i: 'g', kind: 'golem', id: e.id });
        }
        break;
      case 'tele':
        if (e.id === 'push' && e.t < e.dur * 0.6) turn(2.4);
        if (e.t >= e.dur) {
          if (e.id === 'hum') set('hum', e.mv.active);
          else {
            set('strike', 0.5);
            e.done = false;
            say(g, 'strike', { i: 'g', id: e.id });
          }
        }
        break;
      case 'hum':
        if (e.t >= e.dur) {
          set('recover', 0.8);
        }
        break;
      case 'strike':
        if (!e.done && e.t >= e.mv.hits[0][0]) {
          e.done = true;
          const r = answer(g, e);
          land(g, e, { ...e.mv, dmg: e.mv.hits[0][1] }, r);
          if (r === 'hit') p.knock = { f: toward(e, p), left: 5.5, v: 15 };
          else if (r === 'guard') p.knock = { f: toward(e, p), left: 2.4, v: 9 };
          if (r === 'parry') {
            set('stagger', e.mv.parried);
            break;
          }
        }
        if (e.t >= e.dur) set('recover', 1.2);
        break;
      case 'cover':
        turn(3);
        if (here) slide(me.u);
        break;
      case 'kneel':
        e.hp = min(e.max, e.hp + GOLEM.mend * dt);
        if (e.crack > 0 || e.hp >= e.max * 0.8) {
          set('recover', 0.8);
        }
        break;
      case 'recover':
      case 'stagger':
        if (e.t >= e.dur) {
          set('stand');
          e.gap = GOLEM.gap;
        }
        break;
      case 'yield': {
        const q = min(1, e.t / e.dur),
          s = place(e.from.u + (SPAN - e.from.u) * q, LINE + q);
        e.x = s.x;
        e.z = s.z;
        e.u = e.from.u + (SPAN - e.from.u) * q;
        e.f = wrap(face);
        if (q >= 1) set('aside');
        break;
      }
    }
    void sin;
    void cos;
  };
  return G;
}
