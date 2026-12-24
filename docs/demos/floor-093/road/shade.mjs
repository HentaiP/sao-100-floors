// 花影的規則（本機試做，暫訂）：細根束成人形，模仿玩家剛用過的起手式。出處 floors/floor-093/README.md §5、boss.md §5。不碰畫面。
// 狀態：hide 藏在樹間 → form 聚成人形 → move 繞著走 →（sign 舉劍示意，立了「不背擊」才有）→ tele 模仿起手 → strike → rest；打中就 gone。move 時打它會散開，到背後重新聚起（slip）。
import { wrap } from '../core/math.mjs';
import { OATH, keeps } from '../core/oath.mjs';
const { sin, cos, atan2, hypot, min, max, abs, PI } = Math,
  dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  toward = (a, b) => atan2(b.x - a.x, b.z - a.z);
export const SPOTS = [
  { group: 0, x: 4.4, z: -258 },
  { group: 1, x: -2.2, z: -342 },
  { group: 2, x: 4.4, z: -418 },
  { group: 2, x: -2.2, z: -421 },
];
export const SHADE = {
  near: 8, hint: 26, form: 1.1, first: 1.3, tele: 1.1, rest: 1.3, gap: [0.4, 1], leash: 17, speed: 3, circle: 1.5, slipTo: 3.6,
  slipT: 0.45,
};
// 模仿的招：判定欄位同 duel.mjs 的 FOES。hits 是 [出手後幾秒, 傷害]。none：玩家還沒用過劍技時，用普通攻擊的橫斬
export const MIMIC = {
  none: {
    move: '橫斬', tip: '它還沒看過你的劍技，只會普通的橫斬', reach: 3.1, half: 60, evade: 'any', guard: 0.3, parried: 1,
    start: 2.7, hits: [[0.1, 14]],
  },
  slant: {
    move: '斜斬', tip: '你剛用過的斜斬：格擋、彈反或閃開都行', reach: 3.3, half: 50, evade: 'any', guard: 0.3, parried: 1,
    start: 2.9, hits: [[0.09, 18]],
  },
  sonic_leap: {
    move: '音速衝擊', tip: '你剛用過的突進：往左右閃，後退會被追上', reach: 6.6, lane: 0.8, evade: 'side', guard: 0.4, parried: 1,
    start: 5, leap: 5, hits: [[0.12, 22]],
  },
  vertical_arc: {
    move: '垂直弧形斬', tip: '你剛用過的二連斬，只砍正前方：往左右閃', reach: 3.4, lane: 0.9, evade: 'side', guard: 0.35,
    parried: 1, start: 2.9,
    hits: [
      [0.09, 11],
      [0.22, 13],
    ],
  },
  horizontal_square: {
    move: '水平四方斬', tip: '你剛用過的四連斬，四面都砍：往後退開，或一直格擋', reach: 3.4, half: 180, evade: 'back',
    guard: 0.35, start: 2.8,
    hits: [
      [0.09, 8],
      [0.27, 8],
      [0.46, 8],
      [0.68, 14],
    ],
  },
  // 花影自己的兩招，和模仿輪流用
  behind: {
    own: true, move: '聚影背刺', tip: '它散成花瓣，在你背後聚起來再刺：鏡頭轉過去後格擋、彈反或閃開', reach: 3.3, half: 45,
    evade: 'any', guard: 0.3, parried: 1, start: 4.5, tele: 1.4, shift: { from: 0.12, to: 0.5, arc: 180, r: 2.6 },
    hits: [[0.09, 16]],
  },
  ring: {
    own: true, move: '落瓣環斬', tip: '花瓣在它四周圍成一圈就要轉身橫掃：往後退', reach: 3.5, half: 180, evade: 'back',
    guard: 0.35, start: 2.8, tele: 1.2, hits: [[0.1, 16]],
  },
};
export const ORDER = ['copy', 'behind', 'copy', 'ring']; // 第一次一定模仿
export const newShades = () =>
  SPOTS.map((s, i) => ({
    i, spot: s, d: { kind: '影' }, x: s.x, z: s.z, f: 0, state: 'hide', t: 0, dur: 0, gap: 0, side: 1, mv: MIMIC.none,
    copy: 'none', teleAt: 0, teleId: 0, n: 0, over: false, from: null, goal: null,
  }));
export const alive = e => e.state !== 'hide' && e.state !== 'gone';
const set = (e, state, dur = 0) => {
  e.state = state;
  e.t = 0;
  e.dur = dur;
};
const hide = e => {
  Object.assign(e, { x: e.spot.x, z: e.spot.z });
  set(e, 'hide');
};
export const reset = g => {
  for (const e of g.shades) if (e.state !== 'gone') hide(e);
  g.shade = null;
};

// 被玩家打中。回傳 true 表示散掉了
export function struck(g, e, say) {
  if (e.state === 'form' || e.state === 'slip') return false;
  if (e.state === 'move') {
    const a = toward(e, g.player);
    e.from = { x: e.x, z: e.z };
    e.goal = { x: max(-2.5, min(7, g.player.x + sin(a) * SHADE.slipTo)), z: g.player.z + cos(a) * SHADE.slipTo };
    set(e, 'slip', SHADE.slipT);
    say(g, 'slip', { x: e.x, z: e.z, i: e.i });
    return false;
  }
  scatter(g, e, say);
  return true;
}
export function scatter(g, e, say) {
  set(e, 'gone');
  g.stats.shades.cut++;
  say(g, 'scatter', { x: e.x, z: e.z, i: e.i });
  if (g.shade === e) g.shade = null;
}

// api：answer 判斷結果、land 套用傷害、say 發事件，都由 duel.mjs 傳入
export function stepShades(g, dt, { answer, land, say, glide }) {
  const p = g.player,
    S = SHADE,
    st = g.stats.shades;
  for (const e of g.shades) {
    if (e.state === 'gone') {
      e.t += dt;
      continue;
    }
    const d = dist(e, p),
      f = toward(e, p),
      turn = v => {
        e.f = wrap(e.f + max(-v * dt, min(v * dt, wrap(f - e.f))));
      },
      walk = (a, v) => {
        e.x += sin(a) * v * dt;
        e.z += cos(a) * v * dt;
      };
    e.t += dt;
    const wind = tele => {
      set(e, 'tele', tele);
      e.n++;
      e.way = { a: toward(p, e), r: d, side: e.side };
      e.teleAt = g.time;
      e.teleId++;
      e.hit = 0;
      say(g, 'mimic', { i: e.i, copy: e.copy, own: !!e.mv.own });
    };
    if (e.state !== 'hide' && (p.state === 'down' || d > S.leash)) {
      hide(e);
      if (g.shade === e) g.shade = null;
      continue;
    }
    switch (e.state) {
      case 'hide':
        if (
          p.state !== 'down' &&
          d < S.near &&
          !(keeps(g, 'crowd') && g.shades.some(alive)) &&
          !(g.cur !== null && !['yield', 'kneel'].includes(g.foes[g.cur].state))
        ) {
          let k = 0;
          for (const o of g.shades)
            if (o.spot.group === e.spot.group && o.state === 'hide') {
              set(o, 'form', S.form);
              o.f = toward(o, p);
              o.gap = 0.2 + 1.4 * k++;
              o.n = 0;
              if (keeps(g, 'crowd')) break;
            }
          say(g, 'form', { n: k });
        }
        break;
      case 'form':
        turn(6);
        if (e.t >= e.dur) set(e, 'move');
        break;
      case 'slip': {
        const k = min(1, e.t / e.dur);
        e.x = e.from.x + (e.goal.x - e.from.x) * k;
        e.z = e.from.z + (e.goal.z - e.from.z) * k;
        e.f = f;
        if (k >= 1) {
          set(e, 'move');
          e.gap = 0.15;
        }
        break;
      }
      case 'move': {
        const kind = ORDER[e.n % ORDER.length],
          id = kind === 'copy' ? g.lastSkill || 'none' : kind,
          m = MIMIC[id];
        turn(6);
        e.gap -= dt;
        if ((e.waits = keeps(g, 'retreat') && d > OATH.hold.foe)) break;
        if (d > m.start) walk(f, min(d - m.start, S.speed * dt) / dt);
        else if (d < m.start - 1) walk(f, -1.6);
        walk(f + (PI / 2) * e.side, S.circle);
        const busy = g.shades.some(o => o !== e && ['sign', 'tele', 'strike'].includes(o.state)); // 兩具輪流出招
        if (e.gap <= 0 && !busy && d <= m.start + 0.4 && abs(wrap(f - e.f)) < 0.4) {
          e.copy = id;
          e.mv = m;
          e.over = e.guarded = false;
          const tele = m.tele || (e.n ? S.tele : S.first);
          if (keeps(g, 'back')) {
            set(e, 'sign', OATH.sign * tele);
            e.plan = tele;
            say(g, 'sign', { shade: true, i: e.i });
          } else wind(tele);
        }
        break;
      }
      case 'sign':
        turn(6);
        if (e.t >= e.dur) wind(e.plan);
        break;
      case 'tele':
        if (e.mv.shift && glide(e, p, e.mv.shift));
        else if (e.t < e.dur * 0.6) turn(6);
        if (e.t >= e.dur) {
          const go = e.mv.leap ? max(0, min(e.mv.leap, d - 1.2)) : max(0, min(0.6, d - 1.5));
          e.from = { x: e.x, z: e.z };
          e.goal = { x: e.x + sin(e.f) * go, z: e.z + cos(e.f) * go };
          set(e, 'strike', e.mv.hits.at(-1)[0] + 0.16);
          st.n++;
          say(g, 'shadeStrike', { i: e.i, copy: e.copy });
        }
        break;
      case 'strike': {
        while (e.hit < e.mv.hits.length && e.t >= e.mv.hits[e.hit][0]) {
          const dmg = e.mv.hits[e.hit++][1];
          say(g, 'shadeHit', { i: e.i, n: e.hit, copy: e.copy });
          if (e.over) continue;
          const r = answer(g, e);
          if (e.hit === 1 || r === 'hit') st[r]++;
          e.guarded ||= r === 'guard';
          if (r === 'hit' && e.hit > 1) e.over = true;
          land(g, e, { ...e.mv, dmg }, r);
          if (r === 'hit') e.over = true; // 被打中一下，同一套後面的不再追打
          if (r === 'parry') {
            scatter(g, e, say);
            break;
          }
          if (p.state === 'down') break;
        }
        if (e.state !== 'strike') break;
        const k = min(1, e.t / 0.12);
        e.x = e.from.x + (e.goal.x - e.from.x) * k;
        e.z = e.from.z + (e.goal.z - e.from.z) * k;
        if (e.t >= e.dur) set(e, 'rest', S.rest + (e.guarded && keeps(g, 'resolve') ? OATH.guard : 0));
        break;
      }
      case 'rest':
        if (e.t >= e.dur) {
          set(e, 'move');
          e.gap = S.gap[0] + g.rnd() * (S.gap[1] - S.gap[0]);
          e.side = g.rnd() < 0.5 ? -1 : 1;
        }
        break;
    }
    e.x = max(-2.7, min(8, e.x));
  }
  // 鏡頭與攻擊對準最近的一具；出手途中不換
  const live = g.shades.filter(alive);
  if (!live.length) {
    g.shade = null;
    return;
  }
  if (!g.shade || !live.includes(g.shade) || !['skill', 'attack'].includes(p.state)) {
    const best = live.reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a));
    if (!g.shade || !live.includes(g.shade) || dist(best, p) < dist(g.shade, p) - 1) g.shade = best;
  }
}
