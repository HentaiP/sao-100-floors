// 團長戰的規則，第二、三批。由正式 Demo 的 rules/combat.mjs 複製，加上極光斷與第四階段（標「批次 2」），以及第一、二階段的新劍技與節奏（標「批次 3」，見 arts.mjs）。
// 層主確認可行後，用這一份取代正式檔。眠櫻庭與 HUD 透過 index.html 的 import map 改讀這裡。不碰畫面，可以用 Node 直接測試。
// 座標：場地中心是原點，x 向東、z 向南（北方是 -z）。角度 f 的方向是 (sin f, cos f)。
// 本檔是入口：開新的一場、每一步的順序、結算統計。其他分在同一個資料夾的 player／mates／captain／strikes／harm／base。
import * as ART from './arts.mjs';
import { CFG } from './config.mjs';
import { stepPlayer } from './player.mjs';
import { watchTurn } from '../../core/oath.mjs';
import { stepBoss, stand, stepRings } from './captain.mjs';
import { stepWild } from './finale.mjs';
import { TOOLS } from './tools.mjs';
import { crew, stepDuel, stepGhosts, party } from './crew.mjs';
import { stepAlly } from './mates.mjs';
import { end, fall } from './harm.mjs';
export { chainOf } from './config.mjs';
export { nameOf, aloft, airOf } from './arts.mjs';
export { CFG, DIRS, SAFE, SHADE, HOW, FINALE, SWORDS } from './config.mjs';
export { SKILLS } from '../../rules/skills.mjs';
export { SCENES, crackHit } from './finale.mjs';
export { party, crew, held, awake, tanker, partner } from './crew.mjs';
export { dist, PILLARS, asleep, pivot, alone, rootAt, along, onPath, tempo } from './base.mjs';
export { canSwitch, skillDone, press, release, steer, aidOf, rescueOf, saving } from './player.mjs';
export { parryWindow, raised, inside } from './strikes.mjs';
export { strength, nextBar } from './harm.mjs';
export { ringLive } from './captain.mjs';

const { PI, min, max } = Math;

/* ---------- 開新的一場 ---------- */
export function newGame(rnd = Math.random) {
  const actor = o => ({ f: 0, t: 0, hp: 100, max: 100, sleeps: 0, sleepT: 0, rootHp: 0, rootMax: 0, safe: 0, knock: null, ...o });
  const g = {
    rnd,
    time: 0, habit: ART.habit(), heat: CFG.boss.heat.start, keen: false, over: null, events: [], extra: [], felt: [], oath: null,
    awayT: 0, wild: [], wildT: 9, heir: null, last: null, why: null, shielded: false,
    input: { x: 0, y: 0, guard: false, run: false }, buf: null, switchT: 0, cooldown: 0, path: [], pathN: 0,
    player: actor({
      who: 'player', x: 0, z: 2, f: PI, state: 'free', hp: CFG.player.hp, max: CFG.player.hp, combo: 0, comboT: 0, dodge: null,
      rest: 0, guardAt: -9, guardEnd: -9, skill: null, hitN: 0, landed: 0, fresh: false, busy: 9, aid: null, seek: null,
      save: null,
    }),
    ally: actor({
      who: 'ally', x: 4.5, z: 0, f: PI, state: 'free', hp: CFG.ally.hp, max: CFG.ally.hp, tank: false, tankT: 0, swing: 0,
      plan: null, side: 1,
    }),
    ally2: actor({
      who: 'ally2', x: -4.5, z: 1.5, f: PI, state: 'free', hp: CFG.mate.hp, max: CFG.mate.hp, tank: false, tankT: 0, swing: 0,
      plan: null, side: -1, lunge: false, lungeT: 4,
    }),
    items: { potion: CFG.items.potion.n, crystal: CFG.items.crystal.n }, duel: null, duelled: [], ghosts: [], ghostN: 0,
    boss: {
      x: 0, z: -6, f: 0, bar: 0, hp: CFG.boss.hp[0], max: CFG.boss.hp[0], state: 'intro', t: 0, dur: CFG.boss.intro, move: null,
      next: 'refuse', last: null, repeat: 0, gap: 0, dark: 0, target: 'player', petal: null, slab: 0, lastK: -1, queue: [],
      chain: 0, veil: null, echo: null, ring: null, rings: [], teleAt: 0, teleId: 0, locked: false, rootHp: 0, rootMax: 0,
      rootT: 0, bored: 0, from: null, goal: null, opening: false, ringStop: false, mark: null, lines: null, hub: null, air: 0,
      swings: 0, clean: 0, circle: 1,
    },
    stats: {
      moves: Object.fromEntries(
        Object.keys(CFG.moves)
          .filter(k => !CFG.moves[k].of)
          .map(k => [k, { n: 0, avoid: 0, dodge: 0, guard: 0, parry: 0, hit: 0 }]),
      ),
      petals: [], timing: [], combos: 0,
      skills: Object.fromEntries(Object.keys(CFG.skills).map(k => [k, { n: 0, hit: 0, dealt: 0 }])),
      caught: { skill: 0, attack: 0, dodge: 0, guard: 0, free: 0 }, switches: 0, sleeps: 0, rescues: 0, binds: 0, unbinds: 0,
      swept: 0, lastHit: null, dealt: { player: 0, ally: 0, ally2: 0, switched: 0 },
      ghosts: { n: 0, avoid: 0, dodge: 0, guard: 0, parry: 0, hit: 0 }, used: { potion: 0, crystal: 0 },
    },
  };
  return g;
}

/* ---------- 每一步 ---------- */
export function step(g, dt) {
  for (let left = dt; left > 1e-9 && !g.over;) {
    const h = min(left, 1 / 60);
    left -= h;
    g.time += h;
    g.switchT = max(0, g.switchT - h);
    g.cooldown = max(0, g.cooldown - h);
    // 立誓：她什麼時候換的對手
    if (g.boss.target !== g.boss.facing) {
      g.boss.facing = g.boss.target;
      g.boss.turnedAt = g.time;
    }
    ART.watch(g, h);
    stepPlayer(g, h);
    if (g.over) break; // 先算玩家：最後一刻才按的格擋也要算
    watchTurn(
      g.boss,
      g.player,
      () => stepBoss(g, h),
      () => g.boss.target === 'player',
    );
    stand(g, h);
    if (g.over) break;
    stepRings(g, h);
    if (g.over) break;
    stepWild(g, h, TOOLS);
    if (g.over) break;
    for (const a of crew(g)) {
      stepAlly(g, h, a);
      if (g.over) break;
    }
    if (g.over) break;
    stepDuel(g, h, TOOLS);
    stepGhosts(g, h, TOOLS);
    const p = g.player;
    if (p.state === 'sleep' && (p.sleepT -= h) <= 0) {
      p.state = 'gone';
      end(g, 'lose');
    }
    for (const a of party(g))
      if (a.state === 'bound' && !a.sealed && (a.bindT -= h) <= 0) {
        fall(g, a);
        if (g.over) break;
      }
  }
  if (g.over) g.boss.t += dt;
}

/* ---------- 一場的統計 ---------- */
export function summary(g) {
  const P = g.stats.petals,
    rts = P.filter(x => x.r === 'dodge' && x.rt !== null)
      .map(x => x.rt)
      .sort((a, b) => a - b),
    m = rts.length >> 1;
  return {
    result: g.over, time: g.time,
    oath: g.oath?.id ?? null,
    oathBroken: !!g.oath?.broken,
    petals: P.length,
    petalOk: P.filter(x => x.r === 'dodge' || x.r === 'avoid').length,
    petalWrong: P.filter(x => x.dir && x.r !== 'dodge' && x.r !== 'avoid').length,
    petalNone: P.filter(x => !x.dir && x.r !== 'avoid').length,
    rt: rts.length ? (rts.length % 2 ? rts[m] : (rts[m - 1] + rts[m]) / 2) : null,
    timing: g.stats.timing, skills: g.stats.skills, caught: g.stats.caught, combos: g.stats.combos, switches: g.stats.switches,
    sleeps: g.stats.sleeps, rescues: g.stats.rescues, binds: g.stats.binds, unbinds: g.stats.unbinds, heir: g.heir, last: g.last,
    why: g.why,
    path: g.pathLeft ?? g.path.length,
    swept: g.stats.swept, moves: g.stats.moves, dealt: g.stats.dealt, bar: g.boss.bar,
  };
}
