// 翼護（boss.md §3：前三個階段，她的正面會被雙翼擋掉大半傷害）：從正面來的劍快到的時候，雙翼往前合攏擋住，擋完再張回去。
// 只動畫面。擋掉多少由 rules/harm.mjs 的 strength 決定，這裡只問它「這一下會不會被擋」，兩邊不會各說各話。
import { ease, max, mix, smooth } from '../core/math.mjs';
import { CFG } from './rules/config.mjs';
import { strength } from './rules/harm.mjs';

// 合攏時的雙翼；lead：劍到之前幾秒開始合；hold：擋到之後停幾秒；前兆時只合一部分，才看得到她的起手
const SHUT = { open: 0.42, wrap: 2.2, raise: -0.03 },
  LEAD = 0.17,
  HOLD = 0.13,
  TELE = 0.55;

// 這個人的下一劍還有幾秒砍到；沒有在出劍就是無限大
export function coming(a) {
  if (a.who === 'player') {
    if (a.state === 'attack' && !a.hitDone) return CFG.attack.combo[a.combo].hit - a.t;
    if (a.state === 'skill') {
      const next = CFG.skills[a.skill].hits[a.hitN];
      return next ? next[0] - a.t : Infinity;
    }
    return Infinity;
  }
  return a.state === 'free' && a.swing > 0 && a.plan !== 'dodge' ? a.swing : Infinity;
}
// 0：照原樣；1：完全合攏
export function guarding(g) {
  const b = g.boss;
  if (b.bar > 2 || b.air || !['move', 'sign', 'link', 'tele'].includes(b.state)) return 0;
  let k = 0;
  for (const a of [g.player, g.ally, g.ally2]) {
    if (!a) continue;
    const left = coming(a);
    if (left > LEAD || Math.hypot(a.x - b.x, a.z - b.z) > CFG.attack.range + 0.4 || strength(g, a) >= 1) continue;
    k = max(k, smooth(1 - max(0, left) / LEAD));
  }
  return k * (b.state === 'tele' ? TELE : 1);
}
export function createWard({ game, cap }) {
  let k = 0,
    hold = 0;
  const layout = cap.wings.layout;
  cap.wings.layout = (open, wrap, raise, t) =>
    k < 0.01
      ? layout(open, wrap, raise, t)
      : layout(max(open, SHUT.open * k), mix(wrap, SHUT.wrap, k), mix(raise, SHUT.raise, k), t);
  return {
    get k() {
      return k;
    },
    // 擋到了：停一下再張開
    hit() {
      hold = HOLD;
    },
    update(dt) {
      const g = game();
      hold = max(0, hold - dt);
      const want = g ? max(guarding(g), hold > 0 ? (g.boss.state === 'tele' ? TELE : 1) : 0) : 0;
      k += (want - k) * ease(want > k ? 38 : 6, dt);
    },
  };
}
