// 給劇本（finale.mjs、crew.mjs、arts.mjs）用的一組工具：它們不直接 import 規則，由 step() 傳進去，才不會繞成一圈。
import * as ART from './arts.mjs';
import { set, turn, bounds, shove, note, toward, alone, tempo, say } from './base.mjs';
import { rest, read } from './captain.mjs';
import { end, fall } from './harm.mjs';
import { CFG } from './config.mjs';
import { burden } from '../../core/oath.mjs';

const { max } = Math;

// 批次 2：第四階段用的工具。answer 把玩家的應對（閃、擋、彈、中）換成血量、擊退與事件
export const TOOLS = {
  set,
  rest,
  turn,
  bounds,
  shove,
  end,
  note,
  fall,
  push: (a, from, d) => {
    a.knock = { f: toward(from, a), left: d, v: max(6, d * 4) };
  },
  answer(g, a, r, move, dmg) {
    const s = g.stats.moves[ART.nameOf(move)],
      m = CFG.moves[move],
      lone = alone(g),
      push = lone ? CFG.guard.lone : 1,
      soft = tempo(g, 'dmg');
    s.n++;
    s[r]++;
    read(g, r, move); // lone：未央的「不退」四個階段都有效
    if (r === 'avoid' || r === 'dodge') return say(g, 'evade', { move });
    if (r === 'parry') {
      shove(g, a, 0.2 * push);
      g.switchT = 0;
      return say(g, 'parry', { who: a.who, x: a.x, z: a.z, move, lone });
    }
    const real = burden(g, dmg) * soft * (r === 'guard' ? m.guard : 1),
      was = a.state;
    a.hp -= real;
    if (r === 'guard') {
      shove(g, a, m.knock * push);
      say(g, 'guard', {
        who: a.who, x: a.x, z: a.z, move, dmg: real, lone, lead: g.time - a.guardAt, fresh: a.fresh, far: false,
      });
    } else {
      g.stats.caught[was] = (g.stats.caught[was] || 0) + 1;
      a.state = 'stun';
      a.t = 0;
      g.buf = null;
      const info = { was, lead: null, at: g.time, who: a.who, x: a.x, z: a.z, move, dmg: real, dir: null };
      g.stats.lastHit = info;
      say(g, 'hit', info);
    }
    if (a.hp <= 0) fall(g, a);
  },
};
