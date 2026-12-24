// 走路的地圖（層內共用）：守誓騎士城與櫻並木道都用這一份，移動、鏡頭、劍技、選單因此完全相同。
// 規則沿用 avenue/duel.mjs；城裡沒有對手，同一套規則只剩走路與揮劍。
// 介面同正式 Demo 的區域（sd-api §2），所以外殼可以把它和眠櫻庭一視同仁。
//
// def：
//   id、kind（'safe' 或 'field'）、fight（有沒有空甲與花影）
//   build({ env, ctx }) → stage { scene, limit(p), stand(x,z), ground(x,z), update(o), setBloom?(k), eye(E, p, lock), fog(p), petals(p), props?（揮劍會有反應的東西，見 props.mjs）, along?(p), hush?(p) }
//   spawns { 名稱: { x, z, yaw } }、exits [{ id, test(p), to, spawn }]、place(p) → 地名、goal(p) → 離目的地幾公尺（或 null）
//   fresh?(g)：每次開始時改寫規則狀態（櫻花山在這裡放野獸）；stage.dark?(p) → 0–1，坑道裡把天光調暗
//   music?(p, g, zone) → { id, mix, fade }：現在該放哪一首、每一層多大聲（audio/stage-music.mjs）
//   actors?({ stage, env, scene, ctx }) → { update(dt, g, clock), event?(e), dispose?() }
import * as THREE from 'three';
import { makeEnv, pose } from './env.mjs';
import { createPetals, DENSITY } from '../scene/petals.mjs';
import { AMOUNT } from './petal-amount.mjs';
import { CFG } from '../rules/config.mjs';
import * as D from '../road/duel.mjs';
import { createFighter } from './fighter.mjs';
import { fighterPose, DRAW, DRAWN, isLow, parried, SHEATHED, STOW } from './poses.mjs';
import { createClash, between } from './clash.mjs';
import { createFx } from './fx.mjs';
import { createSkillFx } from './skill-fx.mjs';
import { createProps } from './props.mjs';
import { oathEvents } from '../ui/oath.mjs';
import { disposeTree } from './dispose.mjs';
import { createSteady, dodgeBy, steerBy } from './steady.mjs';
import { sin, cos, min, max, PI, atan2, hypot, round, abs, clamp, mix, smooth, ease, wrap } from './math.mjs';
D.setup(CFG);
const { RULE } = D,
  WALK = RULE.walk,
  RUN = RULE.run;
const SLOW = { time: 0.55, rate: 0.18, push: 0.2, fov: 0.16 }; // 彈反慢動作：數值同眠櫻庭
const FALL = { low: 0.4, mid: 1, high: 1.35 }; // 選單的花瓣密度

export function createWalkZone(ctx, def) {
  const { renderer, scene, camera, sky, sound, hud, t, prefs, flash, SKY, skyFog } = ctx;
  const root = new THREE.Group();
  root.name = 'zone-' + def.id;
  scene.add(root);
  const fog = scene.fog,
    sfx = (n, o) => sound?.sfx(n, o),
    num = (...a) => hud.num(...a),
    say = (...a) => hud.say(...a);
  const hemi = new THREE.HemisphereLight('#9ccfd2', '#2b2f48', 2.1),
    key = new THREE.DirectionalLight('#bcd4ee', 2.2);
  root.add(hemi, key, key.target);
  const env = makeEnv(renderer),
    stage = def.build({ env, ctx });
  root.add(stage.scene);
  const me = createFighter({ role: 'player', env });
  root.add(me.root, me.world);
  // 劍尖下面的地面多高（core/motion.mjs：劍尖碰到地就停住）
  me.ground = (x, z) => stage.stand(x, z);
  const halo = new THREE.Vector3(0, -50, 0),
    petals = createPetals({ fog: skyFog.color, halo }),
    U = petals.U;
  root.add(petals.mesh);
  U.uLit.value = 0;
  const fx = createFx({ parent: root, camera, calm: () => flash.calm }),
    arc = createSkillFx({ scene: root, camera, CFG, phone: !!ctx.touch, calm: () => flash.calm });
  const S = {
    on: false, paused: false, yaw: 0, cx: 0, cz: 0, cy: 0, t: 0, dist: 0, clock: 0, sec: [], slowT: 0, freeze: 0, shake: 0,
    zoom: 0, tx: 0, mx: 0, my: 0, run: false, look: 0, cf: 0, cr: 8, fx: 0, fz: 0, face: PI, glint: '', gone: false, north: false,
    eye: null, dense: 0, slow: null, act: null,
  };
  const V = new THREE.Vector3(),
    E = { x: 0, y: 0, z: 0 },
    focus = new THREE.Vector3(),
    aim = new THREE.Vector3();
  let G = fresh(),
    actors = null;
  function fresh() {
    const g = D.newWalk();
    g.oath = ctx.world.oath;
    if (!def.fight) {
      g.foes = [];
      g.shades = [];
    }
    def.fresh?.(g);
    return g;
  }
  const height = (x, z) => stage.stand(x, z),
    setDensity = () => {
      stage.setBloom?.(prefs.density);
    };
  const zone = {
    fx,
    arc,
    S,
    stage,
    height,
    get game() {
      return G;
    },
    me,
    U,
    petals,
    sfx,
    num,
    say,
    home: () => home(),
  };
  actors = def.actors?.({ zone, env, scene: root, ctx, stage }) ?? null;
  setDensity();
  const props = (zone.props = createProps({ list: stage.props ?? [], CFG, fx, arc, sfx, height, calm: () => flash.calm }));

  /* ---------- 玩家自己的事件；對手的事件在 actors ---------- */
  const ON = {
    swing: () => sfx('swing'),
    dodge: () => sfx('dodge'),
    skill: () => {
      sfx('skill');
      S.leap = { x: G.player.x, z: G.player.z };
    },
    skillHit: e => {
      const p = G.player,
        b = D.foeOf(G),
        y = height(p.x, p.z);
      sfx('skill-hit', { rate: 1 + e.n * 0.23 });
      if (e.id === 'sonic_leap') fx.streak(S.leap, p, 0.4, y);
      if (e.id === 'horizontal_square')
        fx.side(e.n, b && D.dist(p, b) < 3.2 ? b : { x: p.x + sin(p.f) * 1.6, z: p.z + cos(p.f) * 1.6 }, p.f, y);
      if (e.last) S.shake = max(S.shake, e.id === 'horizontal_square' ? 0.24 : 0.14);
    },
    evade: () => num(t('num.evade'), G.player.x, height(G.player.x, G.player.z) + 2, G.player.z, '#6fe3d2'),
    respawn: () => {
      home();
      sfx('wake');
    },
    ...oathEvents({ t, say, sfx, world: ctx.world }),
  };
  // 彈開對手的劍：各張地圖共用同一套星芒、火花、撥劍的動作與手機震動（core/clash.mjs）
  const clash = createClash({ root, camera, renderer, phone: !!ctx.touch, flash });
  // 對手瞬間換位時，鏡頭慢慢轉過去（同眠櫻庭）
  const steady = createSteady();
  let swat = 9,
    flip = 1;
  zone.clash = (power = 1) => {
    const p = G.player,
      foe = D.foeOf(G) || { x: p.x + sin(p.f), z: p.z + cos(p.f) },
      y = height(p.x, p.z),
      at = between(p, foe, isLow(foe) ? { y: 0.88 } : {});
    flip = -flip;
    swat = 0;
    clash.hit({ ...at, y: at.y + y, ground: y, side: flip, power });
    sfx('clang', { gain: 0.55 + 0.3 * power, rate: 1.06 - 0.1 * power + Math.random() * 0.05 });
    me.jolt?.(1.6 * power, 0.5, flip * 0.9);
  };
  // 格擋的火花在兩把兵器（或牙）相碰的地方：身前一臂，矮的野獸放低
  zone.caught = (color, size) => {
    const p = G.player,
      foe = D.foeOf(G) || { x: p.x + sin(p.f), z: p.z + cos(p.f) },
      at = between(p, foe, { reach: 0.42, y: isLow(foe) ? 0.82 : 1.25 });
    fx.spark(at.x, at.y + height(p.x, p.z), at.z, color, size);
  };
  // 身體跟著震：格擋最重，挨打往旁邊歪，彈反只頓一下，砍在盾上會被彈回來。數字同眠櫻庭
  const SHOCK = { guard: [4.6, 1.8, 2.4], parry: [1.2, 0.9, 0.5], hit: [2, 1.4, 2.6], block: [-1, 0.2, 0.6] };
  function react(e) {
    const k = SHOCK[e.type === 'damage' ? e.kind : e.type],
      p = G.player;
    if (!k) return;
    const b = D.foeOf(G) || e;
    me.jolt?.(k[0], k[1], k[2] * (e.type === 'guard' || e.type === 'hit' ? sin(atan2(b.x - p.x, b.z - p.z) - p.f) : 1));
  }
  // 一段不能操作的動作（在城門立誓）。a：{ to: { x, z, f }, walk: 走過去幾秒, dur, pose(t) → [姿勢, 速度], at: [[第幾秒, 做什麼]…], view: [鏡頭, 看向] }
  zone.perform = a => {
    S.act = { ...a, t: 0, i: 0, from: { x: G.player.x, z: G.player.z } };
    G.buf = null;
    ctx.input?.reset();
  };
  function act(dt) {
    const a = S.act,
      p = G.player,
      k = smooth(a.t / a.walk);
    a.t += dt;
    Object.assign(p, { x: mix(a.from.x, a.to.x, k), z: mix(a.from.z, a.to.z, k), state: 'free' });
    p.f = k < 0.8 && hypot(a.to.x - a.from.x, a.to.z - a.from.z) > 0.3 ? atan2(a.to.x - a.from.x, a.to.z - a.from.z) : a.to.f;
    S.yaw += wrap(PI - a.to.f - S.yaw) * ease(3, dt);
    while (a.i < a.at.length && a.t >= a.at[a.i][0]) a.at[a.i++][1]();
    if (a.t >= a.dur) S.act = null;
  }
  // def.enter(名稱, 進度)：這張地圖要不要改從別的入口進來
  const spawnAt = name => def.spawns[def.enter?.(name, ctx.world) ?? name] ?? Object.values(def.spawns)[0];
  function home(name = ctx.spawn) {
    const s = spawnAt(name);
    S.yaw = s.yaw;
    S.north = false;
    S.face = G.player.f;
    S.cx = G.player.x;
    S.cz = G.player.z;
    S.cy = height(S.cx, S.cz);
  }
  function begin() {
    sound?.unlock();
    G = fresh();
    const s = spawnAt(ctx.spawn);
    Object.assign(G.player, { x: s.x, z: s.z, f: PI - s.yaw });
    actors?.begin?.(G);
    Object.assign(S, {
      on: true, paused: false, tx: 0, slowT: 0, freeze: 0, shake: 0, zoom: 0, t: 0, dist: 0, glint: '', sec: [], gone: false,
      eye: null, act: null, mx: 0, my: 0, run: false, look: 0, slow: { n: 0, code: 0, worst: 0 },
    });
    me.reset();
    // 進地圖時劍已經收著，不用每次都從頭收一遍
    Object.assign(H, { out: false, put: 0, t: 0, calm: 99 });
    fx.reset();
    clash.clear();
    swat = 9;
    arc.clear();
    home();
    ctx.input?.reset();
    hud.reset();
    hud.play(true);
    sky?.setPreset(ctx.world.cleared ? SKY.dawn : SKY.base);
    sound?.stop();
    ctx.music?.unlock();
    def.enter?.(zone, ctx);
    renderer.domElement.focus?.();
  }

  // 沒有對手的時候把劍收在背上，遇敵才拔。出招、格擋、立誓一定拿著；停手一陣子才收。
  // put：正在收（1）或拔（-1），t 是做了幾秒；out：現在拿在手上
  const H = { out: true, put: 0, t: 0, calm: 99 };
  function hands(dt, lock) {
    const p = G.player,
      busy = !!S.act || lock || p.state !== 'free';
    H.calm = busy ? 0 : H.calm + dt;
    const near = busy || actors?.wary?.(p, G) || H.calm < (def.kind === 'safe' ? 1.6 : 4);
    if (near && (p.state !== 'free' || S.act)) {
      // 來不及做拔劍的動作：直接在手上
      if (!H.out) sfx('swing', { gain: 0.35, rate: 1.5 });
      Object.assign(H, { out: true, put: 0 });
    } else if (H.put) {
      H.t += dt;
      if (H.put > 0 && near) Object.assign(H, { put: H.out ? 0 : -1, t: 0 });
      else if (H.put > 0 ? H.t >= SHEATHED : H.t >= DRAWN) {
        if (H.out === H.put > 0) sfx('link', { gain: 0.3, rate: H.put > 0 ? 0.8 : 1.3 });
        H.out = H.put < 0;
      }
      if (H.t > (H.put > 0 ? 0.95 : 0.72)) H.put = 0;
    } else if (near !== H.out) Object.assign(H, { put: near ? -1 : 1, t: 0 });
    me.hero?.stow(!H.out);
  }
  function body(dt, foe, lock) {
    // 主角的姿勢與位置
    hands(dt, lock);
    const p = G.player;
    const g = min(1, p.v / WALK),
      q = max(0, (p.v - WALK) / (RUN - WALK));
    let spin = 0;
    if (S.act && S.act.t > S.act.walk * 0.7) me.pose(...S.act.pose(S.act.t), dt);
    else if (p.state === 'down')
      me.pose(
        pose({
          hy: -0.52, lean: 0.75, nod: 0.7, rx: -0.24, ry: 0.34, rz: 0.36, dx: -0.3, dy: -0.35, dz: 1, lx: 0.2, ly: 0.36, lz: 0.34,
          lfz: 0.22, rfz: -0.3, rfx: -0.12,
        }),
        5,
        dt,
      );
    else if (p.state === 'guard' && swat < 0.42) me.pose({ ...parried(swat, foe), blend: 140 }, 60, dt);
    else if (H.put && p.state === 'free') me.pose({ ...(H.put > 0 ? STOW : DRAW)(H.t), stride: true }, 60, dt);
    else if (lock || p.state !== 'free') {
      const [P, r, s = 0] = fighterPose(p, foe || {}, CFG);
      spin = s;
      me.pose(P, r, dt);
    } else
      me.pose(
        pose({
          hy: -0.03 - 0.04 * q, lean: 0.05 + 0.05 * g + 0.2 * q, lx: 0.27, ly: 0.84 + 0.1 * q, lz: 0.04, rx: -0.3, ry: 0.84,
          rz: 0.1, dx: -0.15, dy: -0.6, dz: -0.7,
          // 劍收起來時兩手空著，自然垂著擺
          ...(H.out ? {} : { rx: -0.27, ry: 0.84 + 0.1 * q, rz: 0.04, dx: 0, dy: -0.1, dz: 1 }),
        }),
        10,
        dt,
      );
    const k = p.state === 'skill' ? CFG.skills[p.skill] : null,
      last = k ? k.hits.at(-1)[0] : 0,
      y = height(p.x, p.z) + (k?.leap ? sin(clamp((p.t - k.from) / (last - k.from)) * PI) * 0.9 : 0);
    S.face += wrap(p.f - S.face) * ease(20, dt);
    me.root.position.set(p.x, y, p.z);
    me.root.rotation.y = S.face + spin;
    me.update(dt);
    me.root.visible = me.world.visible = p.state !== 'down' || p.t < 0.12;
    me.sword.glow(k ? (p.t < last + 0.08 ? 0.4 + 0.6 * smooth(p.t / k.hits[0][0]) : max(0, 1 - (p.t - last - 0.08) / 0.15)) : 0);
    arc.update(dt, p, me);
  }
  function eye(real, dt, foe, lock) {
    // 走路時跟在背後；打鬥時用眠櫻庭的公式，兩者平滑切換
    const p = G.player,
      py = height(p.x, p.z),
      tall = camera.aspect < 1;
    S.cx += (p.x - S.cx) * ease(9, dt);
    S.cz += (p.z - S.cz) * ease(9, dt);
    S.cy += (py - S.cy) * ease(6, dt);
    S.tx += ((lock ? 1 : 0) - S.tx) * ease(5, real);
    S.shake = max(0, S.shake - real);
    S.zoom += ((S.slowT > 0 && !flash.calm ? 1 : 0) - S.zoom) * ease(S.slowT > 0 ? 20 : 6, real);
    if (lock) {
      const at = steady.follow(p, foe, real),
        want = max(8, D.dist(p, foe) + 4.9);
      S.cf = atan2(p.x - at.x, p.z - at.z);
      S.cr = S.tx < 0.15 ? want : S.cr + (want - S.cr) * ease(6, dt);
      S.fx = at.x;
      S.fz = at.z;
      S.yaw += wrap(S.cf - S.yaw) * ease(6, real);
    } else steady.rest();
    const T = smooth(S.tx),
      // 減少動態效果開著時不震
      sh = flash.calm ? 0 : S.shake * S.shake * 0.5,
      cr = S.cr * (1 - SLOW.push * S.zoom),
      sx = sin(S.yaw),
      cx = cos(S.yaw),
      fov = mix(tall ? 68 : 55, (tall ? 66 : 50) * (1 - SLOW.fov * S.zoom), T);
    if (abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    E.x = mix(S.cx + sx * 5.4, S.fx + sin(S.cf) * cr, T);
    E.y = S.cy + mix(2.75, (tall ? 4.6 : 3.65) + max(0, S.cr - 8) * 0.1, T);
    E.z = mix(S.cz + cx * 5.4, S.fz + cos(S.cf) * cr, T);
    stage.eye(E, p, T, S.cy);
    camera.position.set(E.x + sin(S.clock * 71) * sh, E.y + sin(S.clock * 83) * sh, E.z);
    aim.set(mix(S.cx - sx * 5, S.fx, T), S.cy + mix(1.9, 1.3, T), mix(S.cz - cx * 5, S.fz, T));
    if (S.act) {
      const a = S.act,
        k = smooth(min(a.t / 0.9, (a.dur - a.t) / 0.8));
      camera.position.lerp(V.set(...a.view[0]), k);
      aim.lerp(V.set(...a.view[1]), k);
    }
    camera.lookAt(aim);
    if (S.eye) {
      camera.position.set(...S.eye[0]);
      camera.lookAt(...S.eye[1]);
    }
    camera.updateMatrixWorld();
    return T;
  }
  function drift(dt, foe, lock) {
    // 霧與花瓣
    const p = G.player,
      f = stage.fog(p);
    fog.color.copy(skyFog.color);
    fog.density = f * (1 - 0.55 * S.tx);
    U.uFog.value = max(0.026, f * 1.15);
    U.uTime.value = S.clock;
    U.uB.value.set(p.x, height(p.x, p.z), p.z);
    U.uYaw.value = 0;
    U.uFade.value = 0;
    const calm = AMOUNT * min(DENSITY.high, stage.petals(p) * (FALL[prefs.density] ?? 1)) * (1 - 0.55 * S.tx);
    petals.geo.instanceCount = round(actors?.petals?.(dt, calm, foe, lock) ?? calm);
  }
  function view(dt, real) {
    const p = G.player,
      foe = D.foeOf(G),
      lock = D.locked(G);
    S.clock += dt;
    body(dt, foe, lock);
    actors?.update?.(dt, G, S.clock, foe, lock);
    ctx.lap?.('models');
    fx.update(dt);
    drift(dt, foe, lock);
    const T = eye(real, dt, foe, lock);
    swat += real;
    clash.update(real);
    const py = height(p.x, p.z),
      dim0 = 1 - 0.55 * (stage.dark?.(p) ?? 0);
    hemi.intensity = 2.1 * dim0;
    key.intensity = 2.2 * dim0;
    key.position.set(p.x + 6, py + 14, p.z + 9);
    key.target.position.set(p.x, py, p.z);
    stage.update({ clock: S.clock, dt, p, dim: 1 - 0.72 * T, focus: focus.set(p.x, S.cy + 1.05, p.z), camera });
    if (S.on) {
      const q = def.music?.(p, G, zone);
      ctx.music?.scene(q?.id ?? null, q?.mix, q?.fade);
    }
    const goal = def.goal?.(p) ?? null,
      sk = p.state === 'skill' ? CFG.skills[p.skill] : null;
    hud.update(real, {
      where: def.place(p, t) + (goal ? '　' + goal : ''),
      way: stage.along?.(p) ?? null,
      foe: lock || foe?.free ? actors.label(foe, G) : null,
      player: p, skill: sk,
      copied: actors?.copied?.(G) ?? null,
    });
    ctx.lap?.('hud');
    ctx.fade?.(p.state === 'down' && p.t > 1.8 ? 1 : 0, real);
  }
  function leave(x) {
    if (S.gone) return;
    S.gone = true;
    ctx.travel(x.to, x.spawn);
  }
  function advance(real) {
    let dt;
    if (S.freeze > 0) {
      S.freeze -= real;
      dt = real * 0.15;
    } else {
      S.slowT = max(0, S.slowT - real);
      dt = real * (1 - (1 - SLOW.rate) * smooth(S.slowT / SLOW.time / 0.45));
    }
    const frozen = S.freeze > 0,
      p = G.player,
      x = p.x,
      z = p.z;
    if (S.on && !S.gone) {
      S.yaw += S.look * 1.9 * real;
      const turn = ctx.touch?.yaw(real) ?? 0,
        busy = D.locked(G);
      if (!busy) S.yaw += turn;
      if (busy || S.look || abs(turn) > 0.002) S.north = false;
      if (S.north) {
        const w = wrap(S.yaw - (def.ahead?.(p) ?? 0));
        S.yaw -= w * ease(9, real);
        S.north = abs(w) > 0.01;
      }
      // 打鬥時前後左右以對手為準；鏡頭還沒轉到時，先換算成畫面上的方向
      const [mx, my] = S.act ? [0, 0] : busy ? steerBy(steady.lag, S.mx, S.my) : [S.mx, S.my];
      Object.assign(G.input, { x: mx, y: my, sx: S.mx, sy: S.my, yaw: S.yaw, run: S.run });
      if (!frozen) D.step(G, dt, stage.limit);
      if (S.act) act(dt);
      const d = hypot(p.x - x, p.z - z);
      if (d < 3) S.dist += d;
      if (S.t > 0 || d > 0.001) S.t += dt;
      ctx.lap?.('rules');
      props.update(p, D.locked(G));
      const list = G.events.splice(0);
      for (const e of list) {
        react(e);
        actors?.event?.(e);
        ON[e.type]?.(e);
      }
      ctx.lap?.('events');
      for (const x of def.exits) if (p.state !== 'down' && x.test(p)) leave(x);
    }
    view(dt, real);
  }
  return give({
    id: def.id, kind: def.kind,
    root,
    get on() {
      return S.on;
    },
    get report() {
      return actors?.report?.() ?? '';
    },
    get locked() {
      return D.locked(G);
    },
    get cue() {
      return fx.cue;
    },
    start() {
      const s = spawnAt(ctx.spawn);
      Object.assign(G.player, { x: s.x, z: s.z, f: PI - s.yaw });
      home();
      view(0, 0);
    },
    begin,
    restart: begin,
    update(dt, raw = dt) {
      if (S.paused) return view(0, 0);
      if (raw > 0 && raw < 0.5 && S.on && !document.hidden && ctx.live !== false) S.sec.push(raw);
      advance(dt);
    },
    slow(ms, cost) {
      const s = S.slow;
      if (!s) return;
      s.n++;
      if (cost > 12) s.code++;
      s.worst = max(s.worst, ms);
    },
    pause() {
      S.paused = true;
      G.buf = null;
      ctx.input?.reset();
    },
    resume() {
      setDensity();
      if (!S.eye) S.paused = false;
    },
    input: {
      press: (k, a) => {
        if (!S.on || S.paused || S.act) return;
        if (k === 'switch') return say(t('w.alone'), t('w.aloneSub'), 1.6);
        D.press(G, k, k === 'dodge' && D.locked(G) ? dodgeBy(steady.lag, a) : a);
      },
      release: k => D.release(G, k),
      steer: d => D.steer(G, D.locked(G) ? dodgeBy(steady.lag, d) : d),
      move: (x, y) => {
        S.mx = x;
        S.my = y;
      },
      run: v => {
        S.run = v;
      },
      look: v => {
        S.look = v;
      },
      north: () => {
        S.north = true;
      },
      facing: () => abs(wrap(S.yaw - (def.ahead?.(G.player) ?? 0))) > 0.35,
    },
    setView(v) {
      const e = def.views?.[v?.name ?? v];
      S.eye = e || null;
      S.paused = !!e;
      if (e) {
        G.player.x = e[2]?.[0] ?? e[1][0];
        G.player.z = e[2]?.[1] ?? e[1][2];
        S.cx = G.player.x;
        S.cz = G.player.z;
      }
      sky?.freezeAnimation?.(e ? 0 : null);
      view(0, 0);
    },
    warm() {
      const off = [],
        cull = [];
      root.traverse(o => {
        if (!o.visible && !o.isLight) {
          off.push(o);
          o.visible = true;
        }
        if (o.isMesh && o.frustumCulled) {
          cull.push(o);
          o.frustumCulled = false;
        }
      });
      renderer.compile(scene, camera);
      renderer.render(scene, camera);
      for (const o of off) o.visible = false;
      for (const o of cull) o.frustumCulled = true;
      view(0, 0);
    },
    dev: {
      force() {},
      setHp(who, hp) {
        G.player.hp = hp;
      },
      jumpBar() {},
      to(x, z, yaw = S.yaw) {
        Object.assign(G.player, { x, z });
        S.yaw = yaw;
        home2();
      },
    },
    skip: () => actors?.skip?.(),
    dispose() {
      clash.dispose();
      actors?.dispose?.();
      arc.dispose();
      me.dispose();
      stage.dispose?.();
      env.dispose?.();
      disposeTree(root);
    },
  });
  // 保留 getter，不要在建立當下就取值
  function give(o) {
    return Object.defineProperties(zone, Object.getOwnPropertyDescriptors(o));
  }
  function home2() {
    S.cx = G.player.x;
    S.cz = G.player.z;
    S.cy = height(S.cx, S.cz);
  }
}
