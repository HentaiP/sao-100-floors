// 批次 2 的模擬玩家：前三條血沿用正式 Demo 的 bots.mjs，加上第四階段的應對
export const C = await import('../boss/rules/combat.mjs'),
  B = await import('./bots.mjs');
const { artBot } = await import('./arts-bots.mjs'); // 批次 3 的新劍技
const { CFG, FINALE, press, release, step, newGame, dist, canSwitch } = C,
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  ang = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
// 三人小隊：會喝藥、會擋殘影；單挑時知道樹根砍不斷，不去白砍
function crewed(o, rnd, base) {
  let id = -1,
    skip = false,
    hold = 0,
    think = 0,
    // 看到有人睡著多久了：第一次要反應時間，之後被打斷再按就快得多
    spot = 0;
  return (g, dt) => {
    const b = g.boss,
      p = g.player,
      q = g.ghosts?.findLast(x => !x.done),
      busy = b.state === 'tele' && b.target === 'player';
    if (hold > 0) {
      if ((hold -= dt) <= 0) release(g, 'guard');
      return;
    }
    if (q && q.id !== id && q.t > o.react * 0.8) {
      id = q.id;
      skip = rnd() < o.wrong + 0.12;
      if (!skip && dist(p, q) < q.reach + 0.6 && !busy) {
        g.input.x = g.input.y = 0;
        press(g, 'guard');
        hold = Math.max(0.1, CFG.ghost.delay - q.t + 0.12);
        return;
      }
    }
    if ((think -= dt) <= 0) {
      think = 0.4 + o.react;
      const safe = (!busy && dist(p, b) > 3) || ['recover', 'stagger', 'dim', 'root'].includes(b.state) || g.ally.tank;
      if (p.state === 'free' && !busy && g.items) {
        if (p.hp < 26 && g.items.crystal) press(g, 'crystal');
        else if (p.hp < 58 && safe && g.items.potion && !(p.brew?.left > 0)) press(g, 'potion');
      }
    }
    // 救人：看到有人睡著，過一下按「救人」，之後交給角色自己跑、自己砍；她對著自己出招時才回來應付
    if (p.save && !busy) {
      g.input.x = g.input.y = 0;
      return;
    }
    spot = C.rescueOf(g) ? spot + dt : 0;
    if (spot > o.react * 1.5 && !busy && p.state === 'free' && rnd() < dt * 6) return press(g, 'aid');
    // 正式 Demo 的模擬玩家會自己走過去救亞絲娜。現在有救人鍵，所以不讓它看到誰睡著
    const was = [g.ally, g.ally2].map(a => a?.state);
    for (const a of [g.ally, g.ally2]) if (['sleep', 'bound'].includes(a?.state)) a.state = 'free';
    base(g, dt);
    [g.ally, g.ally2].forEach((a, i) => {
      if (['sleep', 'bound'].includes(was[i])) a.state = was[i];
    });
  };
}
export function finaleBot(o, rnd) {
  const inner = artBot(o, rnd, B.person(o, rnd)),
    base = crewed(o, rnd, inner),
    gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73;
  let id = -1,
    at = 0,
    hold = 0,
    done = false,
    seen = new WeakSet(),
    slow = new WeakSet();
  return (g, dt) => {
    const b = g.boss,
      p = g.player,
      i = g.input,
      f = b.fin;
    if (g.boss.bar < 3 || ['pull', 'crack', 'finale'].includes(b.state)) {
      if (b.state !== 'finale' && b.state !== 'crack') return base(g, dt);
    }
    i.x = i.y = 0;
    if (hold > 0 && (hold -= dt) <= 0) release(g, 'guard');
    if (b.state === 'crack') {
      if (b.t > o.react + 0.8) {
        if (dist(p, C.rootAt(b)) > 2.2) {
          i.y = 1;
          i.run = true;
        } else press(g, 'attack');
      }
      return;
    }
    if (b.state === 'finale') {
      const try1 = f.phase === 'raise';
      if ((f.phase === 'swords' || try1) && f.id !== id) {
        id = f.id;
        done = false;
        const r = rnd();
        at = r < o.parry ? f.dur - 0.12 - gauss() * o.aim : Math.min(f.dur - 0.3, o.react * 0.6 + Math.abs(gauss()) * 0.12);
        if (rnd() < o.wrong * 0.5) at = 99;
        if (try1) at = f.dur - 0.4 + gauss() * 0.15;
      }
      if ((f.phase === 'swords' || try1) && !done && f.t >= at && b.target === 'player') {
        done = true;
        press(g, 'guard');
        hold = try1 ? 0.6 : Math.max(0.3, f.dur - f.t + 0.1);
      }
      if (f.phase === 'gap' && o.sw && canSwitch(g) && p.hp < 55) press(g, 'switch');
      if (f.phase === 'caught') {
        if (dist(p, b) > 2.4) i.y = 1;
        else if (p.state === 'free') press(g, 'skill', 'horizontal_square');
      }
      return;
    }
    const w = g.wild.find(w => !w.done && w.t > o.react && dist(p, w) < CFG.moves.wild.reach + 0.3);
    if (w && !seen.has(w)) {
      seen.add(w);
      if (rnd() < o.wrong) slow.add(w);
    }
    if (w && !slow.has(w)) {
      const a = dist(p, w) < 0.3 ? Math.PI : wrap(ang(w, p) - ang(p, C.pivot(b)));
      i.x = -Math.sin(a);
      i.y = Math.cos(a);
      return;
    }
    return base(g, dt);
  };
}
export function play(o, seed, limit = 900, setup) {
  const g = newGame(B.seeded(seed)),
    bot = finaleBot(o, B.seeded(seed + 7777));
  setup?.(g);
  while (!g.over && g.time < limit) {
    bot(g, 1 / 60);
    step(g, 1 / 60);
    g.events.length = 0;
    g.log?.push(...g.extra);
    g.extra.length = 0;
  }
  return g;
}
export const PEOPLE = B.PEOPLE;
