// 出劍時整個人往前送（層主 2026-12-24：劍技的真實度）。只動畫面：規則裡她站的地方、判定的距離與時間都不變。
// 量法見 tools/lab/contact.mjs：判定的那一刻，劍身離人多遠。
//
// 踏一步：她的招判定得到 4 公尺以上，手臂加劍卻只有 1.9 公尺。站遠一點時，劍離人還有一公尺就算打中，像隔空砍。
//   落劍前一瞬間踏上前，劍尖真的到對手身上，打完再退回原位。分身在正式 Demo 裡本來就有同樣的一步。
// 衝過去：掠翼突刺、踏雪、十字霜是判定之後才開始衝，人還在 6 公尺外就算打中。
//   改成提早起步，判定那一刻（彈反圈縮到底）劍尖正好到對手面前，再一路衝過去。
// 隊友：規則讓他們站在 2.2 公尺外出劍，手加劍只有 1.9 公尺，每一劍都砍在空氣上。一樣踏上前再退回來。
import { clamp, ease, hypot, max, min, pow, smooth } from '../core/math.mjs';
import { goalOf } from './rules/arts.mjs';
import { CFG } from './rules/config.mjs';
import { rootAt } from './rules/base.mjs';
import { COVER, covered } from '../core/rebound.mjs';

// close：踏到離對手幾公尺；lead：落劍前幾秒起步；back：打完退回來的快慢
// yield：對方舉著劍又站得太近時，最多往後讓幾公尺，才有揮劍的空間
const STEP = { close: 1.7, lead: 0.15, back: 4.5, yield: 0.35 };
// 哪些招要踏、最多踏幾公尺。翼壓、根潮、花眠之擁不是用劍打；墜櫻從空中落下
const MOST = {
  refuse: 1.3, salute: 1.3, petal: 2.4, echo: 1.7, shadow: 1.4, aurora: 1, chop: 1.3, sweep: 1.3, thrust: 1.3, triple: 1.2,
  triple2: 1, triple3: 0.8, flurry: 1.2, flurry2: 1, flurry3: 1, flurry4: 1, flurry5: 0.8, riposte: 1.2, spin: 1.3,
  // 十三劍的前十二劍
  sword: 1.4,
};
// 提早幾秒起步。tip：劍尖在身前幾公尺；rule：規則裡幾秒衝完（captain.mjs 的 strike）；past：到了對手面前之後，再幾秒衝完
const RUN = { dash: 0.13, cross: 0.13, cross2: 0.13, rush: 0.2 },
  PASS = { tip: 1.8, rule: 0.24, past: 0.2 };

// 隊友：close 踏到離她幾公尺；most 最多踏幾公尺；up 命中前幾秒起步（和姿勢的起手一樣，core/poses.mjs）；stay 命中後停幾秒
const MATE = { close: 1.62, most: 0.95, up: 0.2, stay: 0.1, back: 6 };
// 砍主根：規則在兩公尺外就算砍到，但蹲低砍時劍只伸得到一公尺多。同樣踏上前，劍才真的砍在根上
const ROOT = { close: 1.12, most: 1.5, back: 5 };
export function createRootStep({ game }) {
  const out = { x: 0, z: 0 };
  let now = 0;
  return dt => {
    const g = game(),
      p = g?.player,
      b = g?.boss;
    out.x = out.z = 0;
    if (!p) return out;
    now -= now * ease(ROOT.back, dt);
    const blow =
      p.state === 'attack' ? CFG.attack.combo[p.combo].hit : p.state === 'skill' ? CFG.skills[p.skill].hits[0][0] : null;
    const q = rootAt(b),
      d = hypot(q.x - p.x, q.z - p.z) || 1;
    if (b.state === 'root' && p.roots && blow !== null) now = max(now, smooth(p.t / blow) * clamp(d - ROOT.close, 0, ROOT.most));
    if (now < 0.004) now = 0;
    out.x = ((q.x - p.x) / d) * now;
    out.z = ((q.z - p.z) / d) * now;
    return out;
  };
}
export function createMateLunge({ game, who }) {
  const out = { x: 0, z: 0 };
  let now = 0;
  return dt => {
    const g = game(),
      a = g?.[who],
      b = g?.boss;
    out.x = out.z = 0;
    if (!a || a.state !== 'free' || g.over) {
      now = 0;
      return out;
    }
    const every = (who === 'ally2' ? CFG.mate : CFG.ally).every,
      k = a.swing > every - MATE.stay ? 1 : a.swing > 0 && a.swing < MATE.up ? smooth(1 - a.swing / MATE.up) : 0,
      // 砍主根時往根踏，其他時候往她踏
      main = b.state === 'root' && a.roots,
      q = main ? rootAt(b) : b,
      d = hypot(q.x - a.x, q.z - a.z) || 1,
      ux = (q.x - a.x) / d,
      uz = (q.z - a.z) / d,
      // 正在砍別的東西（隊友的樹根）就不要往她踏
      facing = Math.sin(a.f) * ux + Math.cos(a.f) * uz > 0.9 && (main || b.state !== 'root');
    now -= now * ease(MATE.back, dt);
    if (k && facing) now = max(now, k * clamp(d - (main ? ROOT.close : MATE.close), 0, MATE.most) * (d < 3.2 ? 1 : 0));
    if (now < 0.004) now = 0;
    out.x = ux * now;
    out.z = uz * now;
    return out;
  };
}

export function createLunge({ game }) {
  const out = { x: 0, z: 0 };
  let now = 0,
    meet = 0;
  const still = () => {
    now = out.x = out.z = 0;
    return out;
  };
  function run(b, foe) {
    const early = RUN[b.move],
      m = CFG.moves[b.move],
      tele = b.state === 'tele',
      from = tele ? b : b.from,
      far = hypot(foe.x - b.x, foe.z - b.z),
      goal = !tele
        ? b.goal
        : m.shape
          ? goalOf(b, foe)
          : { x: b.x + Math.sin(b.f) * (far + m.past), z: b.z + Math.cos(b.f) * (far + m.past) },
      all = hypot(goal.x - from.x, goal.z - from.z);
    if (all < 0.2) return still();
    const ux = (goal.x - from.x) / all,
      uz = (goal.z - from.z) / all;
    let go;
    if (tele) {
      const k = 1 - (b.dur - b.t) / early;
      if (k <= 0) return still();
      meet = clamp((foe.x - from.x) * ux + (foe.z - from.z) * uz - PASS.tip, 0, all);
      go = meet * pow(k, 1.5);
    } else {
      const k = min(1, b.t / PASS.past);
      go = min(meet, all) + max(0, all - meet) * (1 - pow(1 - k, 1.6)) - all * min(1, b.t / PASS.rule);
    }
    now = max(0, go);
    out.x = ux * now;
    out.z = uz * now;
    return out;
  }
  return {
    clear: still,
    // 這一格要往哪裡多移幾公尺
    step(dt) {
      const g = game(),
        b = g?.boss;
      if (!b || g.over) return still();
      const foe = g[b.target] ?? g.player,
        live = b.state === 'strike' || b.state === 'tele';
      if (live && RUN[b.move]) return run(b, foe);
      // 十三劍：一劍落下就馬上接下一劍的前兆，時間記在 fin 裡（rules/finale.mjs）
      const f = b.state === 'finale' && b.fin?.phase === 'swords' ? b.fin : null,
        left = f ? f.dur - f.t : b.dur - b.t,
        k = b.state === 'strike' ? 1 : b.state === 'tele' || f ? smooth(1 - left / STEP.lead) : 0,
        most = f ? MOST.sword : (MOST[b.move] ?? 0),
        // 對方舉著劍：少踏一點，劍交在舉起的劍上，不插進身體
        shut = most && covered(foe),
        want = k * clamp(hypot(foe.x - b.x, foe.z - b.z) - STEP.close - (shut ? COVER : 0), shut ? -STEP.yield : 0, most);
      // 往前要準時踏到；對方臨時舉劍才往回收。已經被擋住了，就不再追著往後滑的人踏上去
      if (k && want > now) now = b.met && b.state === 'strike' ? now : want;
      else now += (want - now) * ease(k ? 24 : STEP.back, dt);
      if (Math.abs(now) < 0.004) return still();
      out.x = Math.sin(b.f) * now;
      out.z = Math.cos(b.f) * now;
      return out;
    },
  };
}
