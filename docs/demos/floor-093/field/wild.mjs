// 野外的敵人（層內共用）：熔渣蜥、寄櫻狼、噬鋼獸。不碰畫面，可以用 Node 測。數值是試作值。
// 玩家的走路、閃避、格擋與傷害結算沿用 avenue/duel.mjs；它把目前的對手放在 g.shade，這裡也照用。
// 狀態：idle → greet → move → tele → strike → recover；stagger 是破綻，flee 是散去，dead 是倒下。
import { sin, cos, atan2, hypot, min, max, abs, PI, wrap, clamp } from '../core/math.mjs';
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  toward = (a, b) => atan2(b.x - a.x, b.z - a.z),
  set = (e, s, d = 0) => {
    e.state = s;
    e.t = 0;
    e.dur = d;
  };
// 招式欄位同 avenue/shade.mjs 的 MIMIC。每種至少三招、至少一招會移動；前兆都在 0.9 秒以上
export const KINDS = {
  lizard: {
    name: '熔渣蜥', size: 1.25, hp: 170, near: 9, leash: 17, speed: 2.6, circle: 1, turn: 4.5, gap: [0.5, 1.1], rest: 2.2,
    moves: ['bite', 'tail', 'burrow'],
  },
  wolf: {
    name: '寄櫻狼', size: 1, hp: 95, near: 12, leash: 21, speed: 4.6, circle: 2.6, turn: 7, gap: [0.5, 1.3], rest: 1,
    moves: ['leap', 'snap', 'flank'],
  },
  eater: {
    name: '噬鋼獸', size: 1.75, hp: 330, near: 12, leash: 22, speed: 2, circle: 0.5, turn: 2.4, gap: [0.5, 1], rest: 1.3,
    moves: ['roll', 'claw', 'quake'],
  },
};
export const LEAD = { hp: 190, moves: ['leap', 'flank', 'howl', 'snap'] }; // 帶頭的狼：背上的花開得最盛
export const MOVES = {
  bite: {
    move: '熔齒撲咬', tip: '身體壓低、發亮，接著直線撲來：往左右閃', reach: 5.8, lane: 0.9, evade: 'side', guard: 0.4,
    parried: 1.6, start: 4.8, leap: 4.6, tele: 1.15, hits: [[0.14, 17]],
  },
  tail: {
    move: '燼尾橫掃', tip: '尾巴舉高就要掃一整圈：往後退', reach: 3.5, half: 180, evade: 'back', guard: 0.4, start: 2.7,
    tele: 1.25, hits: [[0.12, 15]],
  },
  burrow: {
    move: '潛渣換位', tip: '它鑽進渣裡，繞到你側後方才咬：鏡頭轉過去後格擋、彈反或閃開', reach: 3.2, half: 50, evade: 'any',
    guard: 0.4, parried: 1.6, start: 5, tele: 1.6, shift: { from: 0.1, to: 0.56, arc: 150, r: 2.7 }, hits: [[0.1, 16]],
  },
  leap: {
    move: '飛撲', tip: '後腿下沉就要跳過來：往左右閃', reach: 6.2, lane: 0.8, evade: 'side', guard: 0.35, parried: 1.2,
    start: 5.4, leap: 4.9, tele: 1, hits: [[0.2, 14]],
  },
  snap: {
    move: '連咬', tip: '壓低頭後連咬兩下：格擋、彈反，或往後退', reach: 2.9, half: 50, evade: 'any', guard: 0.35, parried: 1.2,
    start: 2.6, tele: 0.95,
    hits: [
      [0.1, 8],
      [0.4, 9],
    ],
  },
  flank: {
    move: '繞側撕咬', tip: '牠會先跑到你側面：等牠停下來再格擋、彈反或閃開', reach: 2.9, half: 50, evade: 'any', guard: 0.35,
    parried: 1.2, start: 5.5, tele: 1.35, shift: { from: 0.06, to: 0.6, arc: 105, r: 2.4 }, hits: [[0.1, 12]],
  },
  howl: {
    move: '花吠', tip: '背上的櫻枝張開，花瓣往四周炸開：往後退', reach: 4.6, half: 180, evade: 'back', guard: 0.5, start: 3.4,
    tele: 1.3, hits: [[0.1, 11]],
  },
  roll: {
    move: '縮球衝滾', tip: '捲成球就會直線滾來：往旁邊閃，引牠撞上岩壁', reach: 14, lane: 1.3, evade: 'side', guard: 0.6,
    start: 9, leap: 21, tele: 1.45, crash: 3.2, hits: [[0.22, 26]],
  },
  claw: {
    move: '掘礦爪', tip: '前爪抬高就要連抓兩下：往後退，或一直格擋', reach: 3.7, half: 70, evade: 'back', guard: 0.4,
    parried: 1.8, start: 3, tele: 1.15,
    hits: [
      [0.12, 13],
      [0.52, 15],
    ],
  },
  quake: {
    move: '甲尾震地', tip: '尾甲翹起就要砸地，四周都會震到：往後退', reach: 4.6, half: 180, evade: 'back', guard: 0.5, start: 3.4,
    tele: 1.35, hits: [[0.1, 19]],
  },
};
export const alive = e => !['dead', 'flee'].includes(e.state),
  awake = e => alive(e) && e.state !== 'idle';

// keep(e)：把敵人留在可走的範圍內，碰到邊界就回傳 true。gone：這次遊玩中已經打倒的編號
export function createWild(list, { keep = () => false, gone = new Set() } = {}) {
  const make = (s, i) => {
    const K = KINDS[s.kind],
      L = s.lead ? LEAD : K;
    return {
      i,
      wild: true, kind: s.kind,
      K,
      lead: !!s.lead, group: s.group, home: s, list: L.moves, x: s.x, z: s.z,
      f: (i * 2.1) % 6.28,
      hp: L.hp, max: L.hp,
      state: gone.has(i) ? 'dead' : 'idle',
      t: 99, dur: 0, gap: 0, n: 0,
      side: i % 2 ? 1 : -1,
      mv: null, id: '', teleAt: 0, teleId: 0, heat: 0, hit: 0, air: 0, from: null, goal: null,
    };
  };
  const W = { beasts: list.map(make), extra: null }; // extra：另外的對手（黑鋼騎士人偶）
  const home = e => {
    Object.assign(e, { x: e.home.x, z: e.home.z, hp: e.max, n: 0, heat: 0, air: 0, mv: null });
    set(e, 'idle');
  };
  W.reset = g => {
    for (const e of W.beasts) if (alive(e)) home(e);
    W.extra?.reset?.(g);
    g.shade = null;
  };
  // 玩家打中：回傳要顯示的倍率種類
  W.struck = (g, e, dmg, skill, say) => {
    if (!e.wild) return W.extra.struck(g, e, dmg, skill, say);
    if (!awake(e)) return;
    const off = abs(wrap(toward(e, g.player) - e.f)),
      open = e.state === 'stagger';
    let m = open ? 1.6 : 1,
      kind = open ? 'strong' : 'normal';
    // 體表越亮越硬，轉暗後才好打
    if (e.kind === 'lizard' && !open) {
      m = e.heat > 0.55 ? 0.35 : 1.3;
      kind = m < 1 ? 'block' : 'strong';
    }
    // 正面是甲，繞側面或等牠撞牆
    if (e.kind === 'eater' && !open) {
      m = off < 1.2 ? 0.3 : 1;
      kind = m < 1 ? 'block' : 'normal';
    }
    e.hp -= dmg * m;
    say(g, 'damage', { i: e.i, x: e.x, z: e.z, dmg: dmg * m, kind, skill, beast: e.kind });
    if (e.hp <= 0) {
      e.hp = 0;
      set(e, 'dead');
      gone.add(e.i);
      say(g, 'felled', { i: e.i, kind: e.kind, x: e.x, z: e.z, lead: e.lead });
      if (e.lead)
        for (const o of W.beasts)
          if (o.group === e.group && alive(o)) {
            set(o, 'flee');
            gone.add(o.i);
            o.f = toward(g.player, o);
            say(g, 'flee', { i: o.i });
          }
      if (g.shade === e) g.shade = null;
    }
  };
  W.step = (g, dt, api) => {
    const p = g.player,
      { answer, land, say, glide } = api;
    for (const e of W.beasts) {
      e.t += dt;
      if (e.state === 'dead') continue;
      const K = e.K,
        d = dist(e, p),
        f = toward(e, p),
        turn = v => {
          e.f = wrap(e.f + clamp(wrap(f - e.f), -v * dt, v * dt));
        },
        walk = (a, v) => {
          e.x += sin(a) * v * dt;
          e.z += cos(a) * v * dt;
        };
      if (e.state === 'flee') {
        if (e.t < 3) walk(e.f, 7);
        continue;
      }
      const hot = ['tele', 'strike'].includes(e.state) || (e.state === 'move' && e.n > 0 && e.gap < 0.3);
      e.heat = clamp(e.heat + (hot ? 1.6 : -1.1) * dt);
      if (e.state !== 'idle' && e.state !== 'return' && (p.state === 'down' || d > K.leash)) {
        set(e, 'return');
        e.air = 0;
        if (g.shade === e) g.shade = null;
      }
      switch (e.state) {
        case 'idle':
          if (p.state !== 'down' && d < K.near) {
            let k = 0;
            for (const o of W.beasts)
              if (o.group === e.group && o.state === 'idle') {
                set(o, 'greet', 0.9);
                o.gap = 0.2 + k++ * 0.9;
              }
            say(g, 'greet', { kind: e.kind, i: e.i, n: k });
          }
          break;
        case 'greet':
          turn(K.turn);
          if (e.t >= e.dur) set(e, 'move');
          break;
        case 'move': {
          const id = e.list[e.n % e.list.length],
            m = MOVES[id];
          turn(K.turn);
          e.gap -= dt;
          if (d > m.start) walk(f, min(d - m.start, K.speed * dt) / dt);
          else if (d < m.start - 1.6 && e.gap > 0.2) walk(f, -K.speed * 0.45);
          walk(f + (PI / 2) * e.side, K.circle);
          const busy = W.beasts.some(o => o !== e && o.group === e.group && (o.state === 'tele' || o.state === 'strike')); // 同一群輪流出招
          if (e.gap <= 0 && !busy && d <= m.start + 0.5 && abs(wrap(f - e.f)) < 0.45) {
            e.id = id;
            e.mv = m;
            e.over = false;
            e.hit = 0;
            e.n++;
            set(e, 'tele', m.tele);
            e.way = { a: toward(p, e), r: d, side: g.rnd() < 0.5 ? -1 : 1 };
            e.teleAt = g.time;
            e.teleId++;
            say(g, 'tele', { i: e.i, kind: e.kind, id });
          }
          break;
        }
        case 'tele':
          if (e.mv.shift && glide(e, p, e.mv.shift));
          else if (e.t < e.dur * 0.62) turn(K.turn);
          if (e.t >= e.dur) {
            const go = e.id === 'roll' ? e.mv.leap : e.mv.leap ? max(0, min(e.mv.leap, d - 1)) : max(0, min(0.7, d - 1.5)),
              goal = { x: e.x + sin(e.f) * go, z: e.z + cos(e.f) * go };
            e.from = { x: e.x, z: e.z };
            e.wall = keep(goal);
            e.goal = goal;
            e.T = e.id === 'roll' ? max(0.35, dist(e.from, goal) / 21) : e.mv.leap ? 0.24 : 0.12;
            set(e, 'strike', max(e.T, e.mv.hits.at(-1)[0] + 0.18));
            say(g, 'strike', { i: e.i, id: e.id });
          }
          break;
        case 'strike': {
          const k = min(1, e.t / e.T);
          e.x = e.from.x + (e.goal.x - e.from.x) * k;
          e.z = e.from.z + (e.goal.z - e.from.z) * k;
          e.air = e.id === 'leap' ? 1.1 * sin(k * PI) : 0;
          // 直線衝的招用起點判定，不然衝過頭之後就打不到
          while (e.hit < e.mv.hits.length && e.t >= e.mv.hits[e.hit][0]) {
            const dmg = e.mv.hits[e.hit++][1];
            if (e.over) continue;
            const at = e.mv.leap ? { ...e, x: e.from.x, z: e.from.z } : e,
              r = answer(g, at);
            if (r === 'hit' || r === 'parry') e.over = true;
            e.res = r;
            land(g, e.id === 'roll' ? at : e, { ...e.mv, dmg }, r);
            if (r === 'parry') {
              e.air = 0;
              set(e, 'stagger', e.mv.parried);
              break;
            }
            if (p.state === 'down') break;
          }
          if (e.state === 'strike' && e.t >= e.dur) {
            e.air = 0;
            if (e.mv.crash && e.wall && e.res !== 'hit') {
              set(e, 'stagger', e.mv.crash);
              say(g, 'crash', { x: e.x, z: e.z });
            } else set(e, 'recover', K.rest);
          }
          break;
        }
        case 'recover':
        case 'stagger':
          if (e.t >= e.dur) {
            set(e, 'move');
            e.gap = K.gap[0] + g.rnd() * (K.gap[1] - K.gap[0]);
            e.side = g.rnd() < 0.5 ? -1 : 1;
          }
          break;
        case 'return': {
          const r = dist(e, e.home);
          e.f = toward(e, e.home);
          if (r > 0.2) walk(e.f, min(r / dt, 5));
          else home(e);
          break;
        }
      }
      // 同一群不要疊在一起；留在路上
      for (const o of W.beasts)
        if (o !== e && awake(o) && e.state === 'move') {
          const q = dist(e, o);
          if (q < 1.6 && q > 0.01) {
            e.x += ((e.x - o.x) / q) * dt * 3;
            e.z += ((e.z - o.z) / q) * dt * 3;
          }
        }
      // 不和玩家疊在一起；玩家被擠到牆邊時換牠退開
      if (e.state !== 'strike') {
        keep(e);
        const q = dist(e, p);
        if (awake(e) && q < K.size && q > 0.01 && p.state !== 'down') {
          p.x = e.x + ((p.x - e.x) / q) * K.size;
          p.z = e.z + ((p.z - e.z) / q) * K.size;
          if (keep(p)) {
            const r = dist(e, p);
            if (r < K.size && r > 0.01) {
              e.x = p.x + ((e.x - p.x) / r) * K.size;
              e.z = p.z + ((e.z - p.z) / r) * K.size;
              keep(e);
            }
          }
        }
      }
    }
    W.extra?.step(g, dt, api);
    // 鏡頭與攻擊對準最近的一隻；玩家出手途中不換
    const live = W.beasts.filter(e => awake(e) && e.state !== 'return');
    let best = live.length ? live.reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a)) : null;
    if (
      g.shade?.wild &&
      live.includes(g.shade) &&
      (['skill', 'attack'].includes(p.state) || dist(best, p) > dist(g.shade, p) - 1.2)
    )
      best = g.shade;
    g.shade = best ?? (W.extra?.near?.(g) ? W.extra.foe : null);
  };
  return W;
}
