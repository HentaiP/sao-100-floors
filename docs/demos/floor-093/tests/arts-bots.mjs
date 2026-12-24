// 會應付批次 3 新劍技的模擬玩家：其他招式照正式 Demo 的 bots.mjs。反應、看錯、手速用同一組人物設定。不等於真人
import { CFG, press, release, dist, pivot, nameOf } from '../boss/rules/combat.mjs';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z),
  seg = (p, { a, b }) => {
    const x = b.x - a.x,
      z = b.z - a.z,
      k = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
    return Math.hypot(p.x - a.x - x * k, p.z - a.z - z * k);
  };
export const NEW = ['triple', 'spin', 'rush', 'stance', 'riposte', 'flurry', 'fall', 'cross'];
export function artBot(o, rnd, base) {
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73;
  let seen = -1,
    plan = null,
    held = 0,
    whole = null;
  return (g, dt) => {
    const b = g.boss,
      p = g.player,
      i = g.input,
      k = b.move,
      name = nameOf(k),
      busy =
        ['tele', 'strike'].includes(b.state) &&
        (NEW.includes(name) || k === 'riposte') &&
        b.target === 'player' &&
        !['sleep', 'bound', 'gone'].includes(p.state) &&
        !['sleep', 'bound'].includes(g.ally.state);
    if (!busy) {
      if (held > 0) {
        held = 0;
        release(g, 'guard');
      }
      return base(g, dt);
    }
    i.x = i.y = 0;
    if (held > 0 && (held -= dt) <= 0) release(g, 'guard');
    if (b.state !== 'tele') {
      if (whole?.do === 'turtle') i.guard = true;
      return;
    }
    const T = CFG.moves[k].tele,
      first = k === name || k === 'riposte';
    if (b.teleId !== seen) {
      seen = b.teleId;
      const see = first ? o.react + gauss() * o.spread : 0.12,
        late = T - Math.max(-0.05, 0.12 + gauss() * o.aim),
        r = rnd(),
        wrong = rnd() < o.wrong;
      plan = null;
      if (first) whole = null;
      if (name === 'triple' || name === 'flurry') {
        if (first) whole = r < o.parry ? { do: 'parry' } : { do: 'turtle' };
        const end = !CFG.moves[k].then;
        plan =
          whole?.do === 'parry'
            ? { do: 'guard', at: Math.max(see, late), hold: 0.2 }
            : end && !wrong
              ? rnd() < 0.5
                ? { do: 'dodge', at: Math.max(see, T - 0.2 + gauss() * 0.09), dir: 'left' }
                : { do: 'guard', at: Math.max(see, late), hold: 0.3 }
              : { do: 'guard', at: see, hold: T - see + 0.25 };
      } else if (k === 'spin')
        plan =
          r < o.parry * 0.7
            ? { do: 'guard', at: Math.max(see, late), hold: 0.3 }
            : rnd() < 0.5
              ? { do: 'guard', at: see, hold: T - see + 0.2 }
              : { do: 'dodge', at: Math.max(see, T - 0.3), dir: 'back' };
      else if (k === 'rush')
        plan =
          r < o.parry * 0.7
            ? { do: 'guard', at: Math.max(see, late), hold: 0.3 }
            : { do: 'dodge', at: Math.max(see, T - 0.22 + gauss() * 0.09), dir: rnd() < 0.5 ? 'left' : 'right' };
      else if (k === 'riposte')
        plan =
          r < o.parry
            ? { do: 'guard', at: Math.max(see, late), hold: 0.3 }
            : { do: 'dodge', at: Math.max(see, T - 0.2 + gauss() * 0.09), dir: 'back' };
      else if (k === 'stance') plan = wrong || rnd() < o.greed ? { do: 'poke', at: see } : { do: 'wait' };
      else if (k === 'fall')
        plan = { do: 'leave', at: CFG.moves.fall.lock + (wrong ? 0.5 : 0.1) + Math.abs(gauss()) * 0.06 + o.react * 0.18 };
      else if (name === 'cross') plan = { do: 'gap', at: first ? see : 0, lost: wrong && first };
    }
    if (!plan) return;
    if (plan.do === 'poke') {
      if (b.t > plan.at && p.state === 'free') press(g, 'attack');
      return;
    }
    if (plan.do === 'wait') {
      i.y = dist(p, b) > 2.4 ? 0.6 : 0;
      return;
    }
    if (plan.do === 'leave') {
      if (b.t < CFG.moves.fall.lock - 0.1) {
        i.x = 1;
        i.run = true;
        return;
      }
      i.run = false;
      if (b.t >= plan.at && !plan.done) {
        plan.done = true;
        press(g, 'dodge', 'back');
      }
      i.y = -1;
      return;
    }
    if (plan.do === 'gap') {
      if (b.t < plan.at || plan.lost) return;
      const l = b.lines,
        safe = q => Math.min(seg(q, l[0]), seg(q, l[1]));
      if (safe(p) > CFG.moves.cross.width + 0.35) return;
      const f = ang(p, pivot(b)),
        step = 1.2;
      let best = null;
      for (const [x, y] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const q = {
            x: p.x + Math.sin(f) * y * step - Math.cos(f) * x * step, z: p.z + Math.cos(f) * y * step + Math.sin(f) * x * step,
          },
          v = safe(q);
        if (!best || v > best.v) best = { v, x, y };
      }
      i.x = best.x;
      i.y = best.y;
      return;
    }
    if (b.t >= plan.at && !plan.done) {
      plan.done = true;
      press(g, plan.do, plan.dir);
      if (plan.do === 'guard') held = plan.hold;
    }
  };
}
