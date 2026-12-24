// 守誓騎士城：安全區。走路、鏡頭、按鍵與其他地圖相同；可以揮劍，但沒有東西會受傷。
import { createWalkZone } from '../core/walk-zone.mjs';
import { buildCastle } from '../scene/castle-scene.mjs';
import { PLACES, SHAPES, PORTAL, TOMBS, VOWS, GUARDS, ANVIL, SMITH } from '../scene/castle-map.mjs';
import { pose } from '../core/env.mjs';
import { OATHS, swear } from '../core/oath.mjs';
import { quality } from '../core/env.mjs';
import { createGuards } from '../models/guards.mjs';
import { createSmith } from '../models/smith.mjs';
import { near as within2 } from '../audio/stage-music.mjs';
import { PI, hypot, round, max, min, smooth, ease } from '../core/math.mjs';
const byId = Object.fromEntries(SHAPES.map(s => [s.id, s])),
  within = (s, p) => (s.r ? hypot(p.x - s.x, p.z - s.z) <= s.r : p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1);
export const placeOf = p => PLACES.find(([id]) => within(byId[id], p))?.[1] ?? 'w.city';
const VIEWS = {
  overview: [
    [0, 46, 470],
    [0, 4, 300],
  ],
  plaza: [
    [9, 3.2, 344],
    [0, 4, 318],
    [0, 330],
  ],
  forge: [
    [-116, 3, 328],
    [-140, 4, 319],
    [-126, 326],
  ],
  smith: [
    [-125.6, 1.75, 321.2],
    [-128, 1.05, 322.5],
    [-120, 318],
  ],
  west: [
    [-176, 2.7, 320],
    [-198, 4, 320],
    [-170, 324],
  ],
  northwest: [
    [-196, 13, 336],
    [-300, 24, 150],
    [-190, 322],
  ],
  grave: [
    [95, 3.4, 215],
    [95, 2, 190],
    [95, 208],
  ],
  lookout: [
    [46, 10.4, 499],
    [40, 3, 560],
    [48, 504],
  ],
  south: [
    [0, 3, 500],
    [0, 7, 400],
    [0, 490],
  ],
  north: [
    [0, 3, 172],
    [0, 8, 122],
    [0, 165],
  ],
};

// 鍛造區與墓園有自己的曲子。打贏團長之後鎚聲停下，〈無火之窗〉補上句尾的兩個音
let zoneSong = 'city';
const song = (p, w) => {
  const forge = !w.cleared && within2(zoneSong === 'forge', hypot(p.x + 128, p.z - 320), [26, 34]),
    grave = within2(zoneSong === 'grave', hypot(p.x - 95, p.z - 198), [23, 30]);
  zoneSong = forge ? 'forge' : grave ? 'grave' : 'city';
  return zoneSong;
};
export const createZone = ctx =>
  createWalkZone(ctx, {
    id: 'castle', kind: 'safe', fight: false,
    music: p => ({ id: song(p, ctx.world), mix: { answer: ctx.world.cleared ? 1 : 0 } }),
    views: VIEWS,
    build: ({ env, ctx }) => buildCastle({ env, dawn: ctx.world.cleared }),
    spawns: {
      south: { x: 0, z: 534, yaw: 0 }, north: { x: 0, z: 128, yaw: PI }, plaza: { x: 0, z: 334, yaw: 0 },
      west: { x: -196, z: 320, yaw: -PI / 2 },
    },
    exits: [
      { id: 'avenue', test: p => p.z < 120.5, to: 'avenue', spawn: 'south' },
      { id: 'mountain', test: p => p.x < -200.5, to: 'mountain', spawn: 'south' },
    ],
    place: (p, t) => t(placeOf(p)),
    goal: p => (p.z < 505 && Math.abs(p.x) < 31 ? `${max(0, round(p.z - 120))} m` : null),
    actors({ zone, env, scene, stage }) {
      const guards = createGuards({ env, scene, spots: GUARDS, stand: stage.stand, low: quality.low }),
        smith = createSmith({ env, scene, ...SMITH, low: quality.low }),
        { say, sfx } = zone,
        w = ctx.world;
      let near = -1,
        lit = [-2, 0, false],
        spot = null;
      stage.kindle(w.gate ? 1 : 0);
      // 立誓：走到門塔前，把左手按在誓詞板上。碰到黑鋼的那一刻才算立下
      const stand = pose({
          hy: -0.03, lean: 0.05, lx: 0.27, ly: 0.84, lz: 0.04, rx: -0.3, ry: 0.84, rz: 0.1, dx: -0.15, dy: -0.6, dz: -0.7,
        }),
        touch = pose({
          hy: -0.03, lean: 0.12, twist: -0.18, nod: 0.26, lx: 0.3, ly: 1.45, lz: 0.5, rx: -0.3, ry: 0.82, rz: 0.06, dx: -0.15,
          dy: -0.7, dz: -0.62, lfz: 0.12, rfz: -0.1,
        });
      zone.vow = {
        get near() {
          return zone.S.on && !zone.S.act && zone.game.player.state === 'free' ? spot : null;
        },
        swear(id, done) {
          const v = spot;
          if (!v) return false;
          zone.perform({
            to: { ...v, f: PI }, walk: 0.55, dur: 3.9,
            pose: t => (t > 0.75 && t < 3.3 ? [touch, 7] : [stand, 6]),
            view: [
              [v.x - 1.35, 1.5, v.z + 2.75],
              [v.x + 0.02, 1.86, v.z - 0.5],
            ],
            at: [
              [
                1.15,
                () => {
                  swear(w.oath, id);
                  sfx('salute', { gain: 0.7 });
                  sfx('glint', { gain: 0.3, rate: 0.7 });
                  zone.fx.spark(v.x - 0.3, 1.45, v.z - 0.5, '#bff5ec', 0.7);
                  say('花開一日，便守一日', ctx.t('oath.sworn', { name: ctx.t('oath.' + id) }), 3.4);
                  done?.();
                },
              ],
            ],
          });
          return true;
        },
      };
      return {
        guards,
        label: () => null,
        update(dt, g, clock) {
          const p = g.player;
          guards.update(dt, clock, p, w.cleared);
          if (smith.update(dt, p, ctx.music?.beat ?? (clock * 76) / 60, w.cleared) && hypot(p.x - ANVIL.x, p.z - ANVIL.z) < 30)
            zone.fx.spark(ANVIL.x, 0.95, ANVIL.z, '#ffb56a', 0.5);
          if (!w.gate && zone.S.on && hypot(p.x - PORTAL.x, p.z - PORTAL.z) < 9) {
            w.gate = true;
            sfx('wake');
            say(ctx.t('w.gateOn'), ctx.t('w.gateOnSub'), 4);
          }
          if (w.gate && stage.gate < 1) stage.kindle(Math.min(1, stage.gate + dt / 2.4));
          spot = VOWS.find(v => hypot(p.x - v.x, p.z - v.z) < 2.3) ?? null;
          if (!w.oath.id && !w.vowSeen && zone.S.on && p.z < 141) {
            w.vowSeen = true;
            say(ctx.t('oath.gate'), ctx.t(ctx.touch ? 'oath.gateTouch' : 'oath.gateSub'), 4.5);
          }
          {
            const o = w.oath,
              id = OATHS.indexOf(o.id),
              fresh = id !== lit[0] || o.broken !== lit[2],
              k = fresh ? 0 : lit[1];
            if (fresh || k < 1) {
              lit = [id, lit[0] === -2 ? 1 : min(1, k + dt / 0.9), o.broken];
              stage.vows(id, smooth(lit[1]), o.broken);
            }
          }
          const i = TOMBS.findIndex(t => hypot(p.x - t.x, p.z - t.z) < 2.1);
          if (i !== near) {
            near = i;
            if (i >= 0 && zone.S.on && TOMBS[i].carved && hypot(p.x - 95, p.z - 198) > 16 && !w.oathRead) {
              w.oathRead = true;
              ctx.music?.cue('oath-full');
            }
            if (i >= 0 && zone.S.on)
              TOMBS[i].carved && hypot(p.x - 95, p.z - 198) > 16
                ? say(ctx.t('w.back'), ctx.t('w.backSub'), 4.5)
                : say(
                    TOMBS[i].carved ? '花開一日，便守一日' : ctx.t('w.oath'),
                    TOMBS[i].carved ? ctx.t('w.oath') : ctx.t('w.blank'),
                    3.4,
                  );
          }
        },
        report: () => `守誓騎士城 ${round(zone.S.dist)} m，守軍 ${guards.count} 名`,
        dispose: () => {
          guards.dispose();
          smith.dispose();
        },
      };
    },
  });
