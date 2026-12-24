// 櫻並木道：六具空甲擋路、北段有花影。規則在 avenue/duel.mjs、shade.mjs，走路與鏡頭在 core/walk-zone.mjs。
import { AMOUNT } from '../core/petal-amount.mjs';
import * as THREE from 'three';
import { createWalkZone } from '../core/walk-zone.mjs';
import { CFG } from '../rules/config.mjs';
import * as D from '../road/duel.mjs';
import { MIMIC, SHADE, alive } from '../road/shade.mjs';
import { createShadeView } from '../road/shade-view.mjs';
import { createFarHill } from '../scene/far-hill.mjs';
import { buildAvenue, ROAD, along, open } from '../road/avenue.mjs';
import { buildArmour, armourPose } from '../road/armour.mjs';
import { createAhead } from '../road/armour-strike.mjs';
import { arcOf } from '../core/strike-fx.mjs';
import { sin, cos, min, max, PI, atan2, round, clamp, mix, smooth, ease, clockText } from '../core/math.mjs';
const { FOES, MOVES } = D,
  SLIT = { low: 6000, mid: 8000, high: 10500 };
const PLACES = [
  [104, 'w.northGate'],
  [-60, 'w.roadS'],
  [-250, 'w.roadM'],
  [-425, 'w.roadN'],
  [-999, 'w.courtGate'],
];
const VIEWS = {
  overview: [
    [0, 7, 116],
    [0, 3, 60],
  ],
  bridge: [
    [6, 4, -120],
    [0, 0, -152],
  ],
  hill: [
    [7, 4.5, -128],
    [-60, 16, -160],
  ],
  north: [
    [0, 2.6, -330],
    [0, 6, -480],
    [0, -334],
  ],
};

export const createZone = ctx =>
  createWalkZone(ctx, {
    id: 'avenue', kind: 'field', fight: true, views: VIEWS,
    // 越往北樂器越少：先是手風琴停下，再來是單簧管，到庭門前只剩豎琴。對峙時旋律讓開，換成弓桿輕擊琴弦
    music: (p, g) => {
      const k = along(p.z),
        duel = D.locked(g) ? 1 : 0;
      return {
        id: 'avenue',
        mix: {
          accordion: (1 - smooth((k - 0.16) / 0.2)) * (1 - duel), clarinet: (1 - smooth((k - 0.5) / 0.2)) * (1 - duel),
          harp: duel ? 0.35 : 1,
          legno: duel,
        },
      };
    },
    build({ env, ctx }) {
      const dawn = ctx.world.cleared;
      const a = buildAvenue({ env });
      a.scene.add(createFarHill({ dawn }));
      if (dawn)
        // 打贏團長之後：極光墜下、晶燈熄滅、櫻花落盡
        a.scene.traverse(o => {
          if (o.isPointLight) o.color.set('#000000');
          else if (['aurora-river', 'root-aurora'].includes(o.name)) o.visible = false;
          else if (o.material?.isMeshBasicMaterial && o.material.color.getHexString() === '9af3e6')
            o.material.color.set('#3c4a50');
        });
      return {
        scene: a.scene, props: a.props, limit: a.limit, ground: a.height,
        stand: (x, z) => a.height(x, z) * 0.5,
        setBloom: k => a.setBloom(dawn ? 'bare' : k),
        along: p => along(p.z),
        fog: p => mix(0.0075, 0.026, smooth(along(p.z))),
        petals: p => (dawn ? 0.06 : 1) * mix(1500, 17000 * 0.85, smooth(along(p.z))),
        update: o => a.update(o.clock, o.p.z, dawn ? o.dim * 0.05 : o.dim, o.focus),
        eye(E) {
          E.x = clamp(E.x, -10.5, 10.5);
          E.z = min(ROAD.from + 0.6, E.z);
        },
      };
    },
    spawns: { south: { x: 0, z: 114, yaw: 0 }, north: { x: 0, z: -432, yaw: PI } },
    enter: (name, w) => D.enterAt(name, w.yielded),
    exits: [
      { id: 'court', test: p => p.z < ROAD.to + 6, to: 'court' },
      { id: 'castle', test: p => p.z > 117.6, to: 'castle', spawn: 'north' },
    ],
    place: (p, t) => t(PLACES.find(q => p.z > q[0])[1]),
    goal: p => `${max(0, round(p.z - ROAD.to))} m`,
    actors: actors,
  });

function actors({ zone, env, scene, ctx, stage }) {
  const { hud, t, flash, world, prefs, tr } = ctx,
    { fx, arc, S, U, sfx, num, say } = zone,
    H = (x, z) => zone.height(x, z);
  const ahead = [];
  // 出手的那一格：弧光照兵器尖端實際走的路畫（和主角同一套），突刺畫一道短的刺光。空甲是紅的，花影是藍的
  const swept = new Set(),
    path = new Map(),
    tip = new THREE.Vector3();
  function sweep(body, e, long, { stab = false, half = 1.35, color = '#ff9c86' } = {}) {
    const g = body.sword.group;
    g.updateWorldMatrix(true, false);
    tip.set(0, long, 0).applyMatrix4(g.matrixWorld);
    if (!path.has(body)) path.set(body, { end: tip.clone(), way: new THREE.Vector3() });
    // 打中時遊戲會頓一下，那一格刀沒有動：揮的方向用上一次真的有在動的
    const { end, way } = path.get(body);
    if (tip.distanceTo(end) > 0.08) way.copy(tip).sub(end);
    end.copy(tip);
    if (!swept.delete(body)) return;
    const at = { x: body.root.position.x, z: body.root.position.z, f: e.f },
      look = { color, ink: 0.35, power: 0.85 };
    if (stab) arc.strikes.lance({ ...at, y: tip.y, reach: Math.hypot(tip.x - at.x, tip.z - at.z) + 0.25, width: 0.3, ...look });
    else if (way.lengthSq() > 0) arc.strikes.slash({ ...arcOf(at, tip, way), half, inner: 0.5, ...look });
  }
  const armours = FOES.map((d, i) => {
    const a = buildArmour({ i, kind: d.kind, v: FOES.slice(0, i).filter(o => o.kind === d.kind).length, env });
    scene.add(a.root, a.world);
    return a;
  });
  const ghosts = createShadeView({ scene, env, CFG, height: stage.ground });
  const marks = MOVES.map(d => {
    const g = d.lane
        ? new THREE.PlaneGeometry(d.lane * 2, d.reach).rotateX(-PI / 2).translate(0, 0, d.reach / 2)
        : new THREE.RingGeometry(
            d.inner || (d.half === 180 ? 0.05 : 0.5),
            d.reach,
            48,
            1,
            PI / 2 - (d.half * PI) / 180,
            (d.half * PI) / 90,
          ).rotateX(PI / 2),
      m = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          color: '#e08a72', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
    m.visible = false;
    scene.add(m);
    return m;
  });
  let seen = new Set(),
    glint = '',
    hush = 0,
    clear = 0,
    dense = 0,
    G = null;
  const passed = e => ['yield', 'kneel'].includes(e.state);
  hud.marks?.(FOES.map(d => along(d.z)));
  const ON = {
    greet: e => {
      const cold = e.rude && !ctx.world.told.has('rude');
      if (cold) ctx.world.told.add('rude');
      say(t('w.foe', { n: e.i + 1, move: tr(FOES[e.i].move) }), cold ? t('oath.rude') : tr(FOES[e.i].tip), 4.5);
      if (!e.rude) sfx('salute', { gain: 0.6 });
    },
    blocked: () => say(t('w.blocked'), t('w.blockedSub')),
    tele: e => {
      const m = MOVES[e.m];
      sfx(e.m === 5 ? 'petal' : m.shift ? 'sweep' : 'refuse', { gain: 0.7 });
      if (e.link) sfx('link');
      if (!seen.has(e.m)) {
        seen.add(e.m);
        if (e.m >= 6) say(tr(m.move), tr(m.tip), 3.2);
      }
    },
    hop: () => sfx('dodge', { gain: 0.5 }),
    repel: e => {
      sfx('block');
      fx.spark(e.x, 1.25, e.z, '#9fc6ea', 1.6);
      S.shake = 0.16;
      num(t('w.repel'), e.x, 2, e.z, '#9fc6ea', true);
    },
    rise: () => {
      sfx('salute', { gain: 0.7 });
      say(t('w.rise'), t('w.riseSub'), 2.6);
    },
    skill: () => {
      if (G.shade) num(t('w.learned'), G.shade.x, 2.3, G.shade.z, '#f2b6c6');
    },
    damage: e => {
      const p = G.player,
        k = e.kind,
        y = H(e.x, e.z);
      if (k === 'shade') return void sfx('chop');
      // 砍在盾上：劍彈開，不會穿過去（core/rebound.mjs）
      if (k === 'block') p.stopped = p.t;
      const foe = G.foes[G.cur];
      if (foe && !G.shade)
        armours[G.cur].nudge(
          k === 'block' ? 0.8 : k === 'strong' ? 3.8 : e.skill ? 2.6 : 1.7,
          sin(Math.atan2(p.x - foe.x, p.z - foe.z) - foe.f) * 0.8 + (round(G.time * 10) % 2 ? 0.25 : -0.25),
        );
      if (e.skill && k !== 'block') S.freeze = max(S.freeze, k === 'strong' ? 0.06 : 0.04);
      sfx(k === 'block' ? 'block' : k === 'strong' ? 'strong' : 'chop');
      num(
        k === 'block' ? t('w.shielded') : round(e.dmg),
        e.x,
        y + 1.9,
        e.z,
        k === 'block' ? '#8fa0b3' : k === 'strong' ? '#f0cf9a' : '#dfe6ee',
        k === 'strong',
      );
      if (k === 'block') fx.spark(e.x + (p.x - e.x) * 0.25, y + 1.2, e.z + (p.z - e.z) * 0.25, '#4d6078', 0.5);
      else arc.hit(e, p, y, e.skill ? p.skill : 'plain', k === 'strong' || !!e.skill);
    },
    strike: e => {
      sfx('strike');
      const b = G.foes[e.i],
        m = MOVES[e.m];
      if (e.m === 11 || e.m === 12) {
        S.shake = max(S.shake, 0.3);
        sfx('burst', { gain: 0.6 });
        fx.spark(b.goal.x, 0.3, b.goal.z, '#9fd8ea', 2.2);
      } else if (e.m !== 3 && !m.thrown) swept.add(armours[e.i]);
    },
    again: e => {
      const b = G.foes[e.i],
        m = MOVES[e.m];
      sfx(m.thrown ? 'dodge' : 'strike');
      if (!m.thrown) swept.add(armours[e.i]);
    },
    leap: () => sfx('gust', { gain: 0.7 }),
    parry: e => {
      sfx('parry');
      num(t('num.parry'), e.x, 2.05, e.z, '#f0cf9a', true);
      S.freeze = 0.07;
      S.shake = 0.16;
      S.slowT = 0.55;
      zone.clash();
    },
    guard: e => {
      sfx('guard');
      S.shake = 0.12;
      zone.caught('#7fb2e0', 1);
      num(
        e.lead === null
          ? t('num.guard')
          : ctx.touch
            ? t('w.guardSwipe')
            : t('num.guardEarly', { s: max(0, e.lead - CFG.guard.parry).toFixed(2) }),
        e.x,
        2,
        e.z,
        '#9fc6ea',
      );
    },
    hit: e => {
      sfx('hurt');
      hud.hurt();
      S.shake = 0.3;
      fx.spark(e.x, 1.2, e.z, '#ff8a78', 1.2);
      num('-' + e.dmg, e.x, 2, e.z, '#ff9d8c', true);
      say(t('w.hitBy', { move: tr(e.move) }), tr(e.tip), 2.8, true);
    },
    form: e => {
      sfx('petal', { gain: 0.7 });
      say(
        e.n > 1 ? t('w.shades', { n: e.n }) : t('w.shade'),
        G.lastSkill ? t('w.shadeKnows', { move: tr(MIMIC[G.lastSkill].move) }) : t('w.shadeNew'),
        3.6,
      );
    },
    mimic: e => {
      sfx('echo', { gain: 0.8 });
      const m = MIMIC[e.copy];
      if (e.own) say(tr(m.move), tr(m.tip), 2.6);
      else if (e.copy === 'none') say(t('w.shadePlain'), t('w.shadePlainSub'), 2.6);
      else {
        say(t('w.shadeUses', { move: tr(m.move) }), tr(m.tip).replace(/^你剛用過的/, ''), 3);
        sfx('skill', { gain: 0.6, rate: 0.8 });
      }
    },
    slip: e => {
      sfx('dodge', { gain: 0.6 });
      num(t('num.scatter'), e.x, 1.9, e.z, '#f2b6c6');
    },
    scatter: e => {
      sfx('scatter');
      fx.spark(e.x, 1.2, e.z, '#f2b6c6', 1.8);
      num(t('num.scatter'), e.x, 1.9, e.z, '#f2b6c6');
      ghosts.scatter(e.i);
      world.shades.add(e.i);
    },
    shadeStrike: () => sfx('strike'),
    shadeHit: e => {
      const b = G.shades[e.i];
      if (e.copy === 'horizontal_square') {
        sfx('skill-hit', { rate: 1 + e.n * 0.23 });
        return fx.side(e.n, b, b.f);
      }
      swept.add(ghosts.bodies[e.i]);
    },
    beat: e => {
      sfx('win', { gain: 0.6 });
      world.yielded.add(e.i);
      say(t('w.beat', { n: e.i + 1 }), t('w.beatSub', { move: tr(FOES[e.i].move), s: e.time.toFixed(0) }), 3);
    },
    down: () => {
      sfx('hurt');
      sfx('scatter');
      ghosts.shatter(G.player.x, H(G.player.x, G.player.z), G.player.z);
      say(t('w.down'), t('w.downSub'), 3.2);
    },
  };
  return {
    armours,
    ghosts,
    begin(g) {
      // 這次遊玩中讓過路的空甲、散掉的花影，回來時保持原樣
      G = g;
      seen = new Set();
      glint = '';
      hush = clear = dense = 0;
      for (const a of armours) a.reset();
      ghosts.reset();
      for (const i of world.yielded) Object.assign(g.foes[i], { state: 'kneel', x: 2.5, z: FOES[i].z, f: -PI / 2 });
      for (const i of world.shades) g.shades[i].state = 'gone';
    },
    event: e => ON[e.type]?.(e),
    label: (foe, g) =>
      foe.mv
        ? {
            name:
              t('w.shade') +
              (g.shades.filter(alive).length > 1 ? t('w.left', { n: g.shades.filter(alive).length }) : '') +
              (foe.state === 'tele' || foe.state === 'strike' ? t('w.dot') + tr(D.moveOf(foe).move) : ''),
            hp: null,
          }
        : { name: t('w.foe', { n: foe.i + 1, move: tr(D.moveOf(foe).move) }), hp: max(0, foe.hp / foe.max) },
    copied: g => (g.shade && (g.shade.state === 'tele' || g.shade.state === 'strike') ? g.shade.copy : null),
    // 快走到還沒讓路的空甲面前，或附近有花影：先把劍拔出來（core/walk-zone.mjs）
    wary: (p, g) => !!g.shade || g.foes.some(e => !['yield', 'kneel'].includes(e.state) && D.dist(p, e) < 15),
    update(dt, g, clock, foe, lock) {
      G = g;
      const p = g.player;
      for (const m of marks) m.visible = false;
      g.foes.forEach((e, i) => {
        const a = armours[i],
          near = Math.abs(e.z - p.z) < 70,
          was = a.root.visible;
        a.root.visible = a.world.visible = near;
        if (!near) return;
        if (!was) a.reset();
        const [to, rate, spin] = armourPose(e),
          go = (ahead[i] ??= createAhead())(e, D.moveOf(e), p, dt),
          x = e.x + sin(e.f) * go,
          z = e.z + cos(e.f) * go;
        a.root.position.set(x, H(x, z) + (e.air || 0), z);
        a.root.rotation.y = e.f + spin;
        a.pose(to, rate, dt);
        a.update(dt);
        a.follow(e, dt);
        sweep(a, e, a.point, { stab: [0, 2, 13, 14].includes(e.m), half: e.m === 10 ? PI * 0.9 : 1.35 });
      });
      g.foes.forEach(e => {
        if (e.state !== 'tele' && e.state !== 'strike') return;
        const m = marks[e.m],
          on = e.state === 'tele',
          s = MOVES[e.m].shift;
        m.visible = on
          ? !(s && (s.mark ? !e.mark : e.t / e.dur < s.to))
          : e.t - e.stepAt < 0.12 || (!!MOVES[e.m].hits && e.hitN < MOVES[e.m].hits.length);
        const o = on ? e.mark || e : e.from;
        if (m.visible) {
          m.position.set(o.x, 0.05 + stage.ground(o.x, o.z), o.z);
          m.rotation.y = e.f;
          m.material.opacity = on ? 0.06 + 0.26 * smooth(e.t / e.dur) : 0.5;
        }
      });
      ghosts.update(g, dt, clock, flash.calm);
      g.shades.forEach(
        (e, i) => ghosts.bodies[i].root.visible && sweep(ghosts.bodies[i], e, ghosts.bodies[i].sword.tip, { color: '#7fc4f5' }),
      );
      const mv = foe && D.moveOf(foe),
        body = foe && (foe.mv ? ghosts.bodies[foe.i] : armours[foe.i]);
      const left = foe?.state === 'tele' && !(mv.shift && foe.t / foe.dur < mv.shift.to) ? foe.dur - foe.t - CFG.guard.cue : 9,
        show = !!foe && !!mv.parried && left < 0.9;
      fx.cueAt(show, left, v => body.bones.Head.getWorldPosition(v));
      if (show && left <= 0) {
        const id = (foe.mv ? 's' : '') + foe.i + '.' + foe.teleId;
        if (glint !== id) {
          glint = id;
          sfx('glint');
        }
      }
    },
    // 花瓣：靠近花影時四周變少，才看得出往內聚的那一處；第 6 具要看花瓣讓開的縫，只在那一招慢慢變密
    petals(dt, calm, foe, lock) {
      const p = G?.player;
      if (!p) return calm;
      const near = min(...G.shades.filter(e => e.state !== 'gone').map(e => D.dist(e, p)), 99),
        mv = foe && D.moveOf(foe),
        gap = foe && mv.evade === 'gap' && (foe.state === 'tele' || foe.state === 'strike'),
        slit = foe?.i === 5 && !foe.mv && lock,
        cam = ctx.camera.position;
      hush += (smooth((SHADE.hint + 4 - near) / 12) - hush) * ease(2.5, dt);
      clear += ((open(p.z) || open(p.z - 10) ? 1 : 0) - clear) * ease(1.2, dt);
      dense += ((slit && gap ? 1 : 0) - dense) * ease(slit && gap ? 7 : 1.6, dt);
      const n = calm * (1 - 0.8 * hush) * (1 - 0.55 * clear);
      if (slit) {
        const a = atan2(cam.x - foe.x, cam.z - foe.z),
          rx = cos(a),
          rz = -sin(a);
        U.uB.value.set(foe.x, 0, foe.z);
        U.uYaw.value = a;
        if (gap && foe.state === 'tele') {
          U.uAng.value = foe.gapDir;
          U.uP.value.set(foe.x, 1.35, foe.z);
          U.uD.value.set(rx * cos(foe.gapDir), sin(foe.gapDir), rz * cos(foe.gapDir));
          U.uOpen.value = min(1, foe.t / 0.3);
          U.uFade.value = 1;
        }
      }
      return mix(n, max(n, AMOUNT * (SLIT[prefs.density] ?? SLIT.mid)), dense);
    },
    report() {
      const st = G.stats;
      return (
        `櫻並木道 ${clockText(S.t)}，倒下 ${st.falls} 次\n空甲｜秒數｜出招｜閃開｜格擋｜彈反｜被打中\n` +
        st.foes
          .map(
            (f, i) =>
              `${i + 1} ${FOES[i].move}｜${f.time ? f.time.toFixed(0) : '—'}｜${f.n}｜${f.avoid + f.dodge}｜${f.guard}｜${f.parry}｜${f.hit}`,
          )
          .join('\n') +
        `\n花影（散 ${st.shades.cut}／${G.shades.length}）｜—｜${st.shades.n}｜${st.shades.avoid + st.shades.dodge}｜${st.shades.guard}｜${st.shades.parry}｜${st.shades.hit}`
      );
    },
    skip: () => D.skip(G),
    dispose() {
      for (const a of armours) a.drop();
      for (const b of ghosts.bodies) b.dispose();
    },
  };
}
