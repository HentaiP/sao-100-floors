// 團長戰裡「自己跑過去」的對象與路線，以及救人（層主 2026-12-24：救人要快、方向不能亂；攻擊預設打她，不必先走到旁邊）。
//   攻擊：劍搆得到的，誰近砍誰；都搆不到就往她跑。
//   救人：一定跑向樹根斬得斷的那一位，一路砍到他醒。
// 途中推搖桿、閃避、格擋、Switch、用道具都會停下來。不碰畫面。
import { CFG, FINALE } from './config.mjs';
import { crew, held } from './crew.mjs';
import { bounds, dist, go, rootAt, toward, wrap } from './base.mjs';
import { aloft } from './arts.mjs';
import { keeps } from '../../core/oath.mjs';
import { SEEK, leaving, mark, moved } from '../../core/seek.mjs';

const { sin, cos, min, max, abs } = Math;
const WAIT = ['intro', 'pause', 'cough', 'oath', 'pull', 'claim', 'freed', 'still'];

// 樹根斬得斷的隊友
export const needs = a => held(a) && !a.sealed && !a.dead;
// 正在救的人。醒了、沉下去或被封住就不算
export const saving = g => {
  const s = g.player.save,
    m = s && g[s.who];
  return m && needs(m) ? m : null;
};
// 按「救人」會去救誰：最近的；差不多遠就先救時間快到的
export function rescueOf(g) {
  const p = g.player,
    left = a => (a.state === 'sleep' ? a.sleepT : a.bindT);
  if (g.over || held(p)) return null;
  return (
    crew(g)
      .filter(needs)
      .sort((a, b) => dist(p, a) - dist(p, b) + (abs(dist(p, a) - dist(p, b)) < 3 ? 4 * Math.sign(left(a) - left(b)) : 0))[0] ??
    null
  );
}

// 按攻擊會跑去哪裡。回傳 null 就是原地揮劍：她現在打不到，或不該洩漏她在哪裡
function foeSpot(g) {
  const b = g.boss,
    p = g.player;
  // 她的主根，和最後一擊的裂口：都在她背後
  if (b.state === 'crack' || b.state === 'root') return { ...rootAt(b), reach: CFG.attack.rootRange - 0.5 };
  if (WAIT.includes(b.state) || b.locked || aloft(b)) return null;
  // 無光之影熄著燈：要自己看花瓣判斷她在哪
  if (b.move === 'shadow' && b.state === 'tele') return null;
  // 花影齊斬：往最近的一個跑，是不是本體要自己認
  if (b.echo && b.state === 'tele') {
    const [q] = [b, ...b.echo.filter(c => !c.dead)].sort((c, d) => dist(p, c) - dist(p, d));
    return { x: q.x, z: q.z, reach: SEEK.reach, her: true };
  }
  // 立誓「不背擊」：從遠處跑過去時，跑到她的正面或側面。已經貼著她就照玩家站的地方出劍，算不算背擊由誓約判定
  if (keeps(g, 'back') && (p.seek || dist(p, b) > SEEK.from)) {
    const a = toward(b, p),
      f = b.f + max(-1.2, min(1.2, wrap(a - b.f)));
    if (abs(wrap(a - f)) > 0.1) return { x: b.x + sin(f) * 2.2, z: b.z + cos(f) * 2.2, reach: 0.4 };
  }
  return { x: b.x, z: b.z, reach: SEEK.reach, her: true };
}

// 這一劍（或劍技）會砍到哪一位隊友的樹根；null 是照常打她。正在救人就是那一位
export function aidOf(g) {
  const p = g.player;
  if (g.over || held(p)) return null;
  const now = saving(g);
  if (now) return now;
  let best = null,
    gap = CFG.attack.rootRange;
  for (const m of crew(g)) {
    const d = dist(p, m);
    if (needs(m) && d <= gap) {
      best = m;
      gap = d;
    }
  }
  if (!best) return null;
  const foe = foeSpot(g),
    far = foe ? dist(p, foe) : Infinity;
  return far <= CFG.attack.range && far < gap ? null : best;
}

// 要不要先跑：回傳要跑去哪，不用跑就回傳 null。key、dir 是到了之後要做的事
export function runFor(g, key, dir) {
  const p = g.player,
    m = p.aid,
    leap = key === 'skill' && CFG.skills[dir].leap;
  if (m) return dist(p, m) > (leap ? CFG.aid.leap : CFG.aid.near) ? { who: m.who, key, dir, t: 0, ...mark(g) } : null;
  if (key !== 'attack' || leaving(g)) return null;
  const to = foeSpot(g);
  return to && dist(p, to) > max(to.reach + 0.15, to.her ? SEEK.from : 0) ? { who: null, key, dir, t: 0, ...mark(g) } : null;
}

// 每一步。回傳 'run' 還在跑、'there' 到了、null 沒有在跑或取消了
export function stepSeek(g, p, dt) {
  const s = p.seek;
  if (!s) return null;
  const m = s.who ? g[s.who] : null,
    to = m ? (needs(m) ? { x: m.x, z: m.z, reach: CFG.aid.stop + 0.3 } : null) : foeSpot(g);
  // 斬斷主根與最後一擊有限時，從庭院另一頭跑過去就要八秒：這時一路跑到底，不在半路停下來
  const most = ['root', 'crack'].includes(g.boss.state) ? FINALE.crack : SEEK.most;
  if (p.state !== 'free' || !to || (s.t += dt) > most || moved(g, s)) {
    p.seek = null;
    return null;
  }
  const left = dist(p, to) - to.reach;
  if (left <= 0.02) return 'there';
  const v = m ? SEEK.aid : SEEK.run,
    b = g.boss,
    f = toward(p, to),
    q = { x: p.x, z: p.z };
  go(q, f, min(left, v * dt));
  // 她擋在路上：沿著她身邊繞過去，不從她身上穿過
  if (!to.her && dist(q, b) < 2) {
    const a = toward(b, p),
      way = wrap(toward(b, to) - a) > 0 ? 1 : -1,
      r = max(2, min(2.4, dist(b, p)));
    q.x = b.x + sin(a + (way * v * dt) / r) * r;
    q.z = b.z + cos(a + (way * v * dt) / r) * r;
  }
  p.f = toward(p, q);
  p.x = q.x;
  p.z = q.z;
  bounds(p);
  return 'run';
}
