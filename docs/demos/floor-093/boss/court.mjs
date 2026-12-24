// 眠櫻庭：在正式 Demo 的庭院外面加一層。正式檔案一個字都不改，新的招式、特效、鏡頭都接在這裡。
// 規則由 index.html 的 import map 換成 boss/rules/combat.mjs；每一格的順序看最下面的 update 與 paint。
import * as THREE from 'three';
import { createZone as make } from '../zones/court.mjs';

// 規則與姿勢
import { CFG, FINALE } from './rules/config.mjs';
import { nextBar } from './rules/combat.mjs';
import { heavy13, away } from './rules/finale.mjs';
import { turn, swat } from './poses/court-poses.mjs';

// 接線：文字與聲音、事件、手感、鏡頭、地上的記號
import { wrapContext } from './wrap.mjs';
import { createEvents } from './events.mjs';
import { createFeel } from './feel.mjs';
import { AMOUNT } from '../core/petal-amount.mjs';
import { createLens } from './lens.mjs';
import { createLunge, createMateLunge, createRootStep } from './lunge.mjs';
import { createWard } from './ward.mjs';
import { createNests } from './fx/nest.mjs';
import { createFrame } from './frame.mjs';
import { createRig } from './rig.mjs';
import { createMarks } from './marks.mjs';
import { createBlade } from './blade.mjs';
import { createDeclutter } from './declutter.mjs';
import { createOpening } from './opening.mjs';
import { createLastAct } from './last-act.mjs';

// 特效：只讀規則，不改數值
import { createAntiAngel } from './fx/anti-angel.mjs';
import { createArtsFx } from './fx/arts-fx.mjs';
import { createDouble } from './fx/double.mjs';
import { createDuelFx } from './fx/duel-fx.mjs';
import { createEvenPetals, EVEN } from './fx/even-petals.mjs';
import { createGhostFx } from './fx/ghost-fx.mjs';
import { createGust } from './fx/gust.mjs';
import { createItemFx } from './fx/item-fx.mjs';
import { createReform } from './fx/reform.mjs';
import { createScatter } from './fx/scatter.mjs';
import { createSlit } from './fx/slit.mjs';
import { createThirteenFx } from './fx/thirteen-fx.mjs';
import { createTrio } from './fx/trio.mjs';
import { createWeight } from './fx/weight.mjs';

// 每張地圖共用的
import { softAurora } from '../core/aurora.mjs';
import { createClash } from '../core/clash.mjs';
import { captain, makeEnv } from '../core/env.mjs';
import { current } from '../core/fighter.mjs';
import { clamp, smooth, ease, sin, min, max, PI } from '../core/math.mjs';
import { keeps } from '../core/oath.mjs';
import { createSteady, steerBy, dodgeBy } from '../core/steady.mjs';
import { createStrikeFx } from '../core/strike-fx.mjs';

export function createZone(ctx) {
  let zone = null;
  const game = () => zone?.game;
  const { inner, t, queue, tick } = wrapContext(ctx, game);
  zone = make(inner);
  const { root } = zone,
    { camera, sound, music, hud, flash, sky, SKY } = ctx,
    sfx = (n, o) => sound?.sfx(n, o),
    say = (a, b = '', s = 2.4, bad = false) => hud.say(a, b, s, bad),
    cap = captain.now,
    phone = !!ctx.touch;
  // 在正式 Demo 的庭院裡找第一個符合的物件。有些東西它沒有命名，只能看材質認
  const first = test => {
      let r = null;
      root.traverse(o => {
        if (!r && test(o)) r = o;
      });
      return r;
    },
    find = n => first(o => o.name === n);
  // me 是玩家、pal 是亞絲娜（兩人的模型）；mate 是她在正式 Demo 裡的物件
  const mate = find('fighter.ally'),
    me = current.player,
    pal = current.ally;
  // cue：彈反圈；path、time：花瓣的軌跡與時間；air：空中的花瓣
  let cue = null,
    time = null,
    path = null,
    air = null;
  root.traverse(o => {
    const u = o.material?.uniforms;
    if (!u) return;
    if (u.uHit && u.uR) cue = o;
    if (o.name === 'petal-trail') {
      path = o;
      time = u.uTime;
    }
    if (u.uYaw && u.uFade) air = o;
  });
  // 正式 Demo 的樹根繭（七根一樣粗的管子）不畫，換成 fx/nest.mjs
  root.traverse(o => {
    if (o.geometry?.type === 'TorusGeometry' && o.geometry.parameters.radius === 0.8 && o.geometry.parameters.arc < 4)
      o.visible = false;
  });
  const add = m => {
      root.add(m);
      m.visible = false;
      m.frustumCulled = false;
      return m;
    },
    glow = (frag, uni = {}, o = {}) =>
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uA: { value: 1 }, uP: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color('#dfe9f2') }, ...uni },
        vertexShader:
          'varying vec2 vP; void main(){ vP = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform float uA, uP, uT; uniform vec3 uC; varying vec2 vP; ' + frag,
        ...o,
      });
  const { wild, bark, draw: drawMarks } = createMarks({ add, glow, flash });
  const arts = createArtsFx({ root, phone, flash });
  const { swing, trail } = createBlade({ root, camera, phone, cap, arts, sfx, game });
  cap.lift = () => game()?.boss.air || 0;
  // 庭院是平的：劍尖碰到地就停住（core/motion.mjs）
  for (const f of [cap, me, pal]) f.ground = () => 0;
  // 她跳起來時，影子留在地上、光環的光跟著上去
  const shadow = cap.root.children.find(o => o.renderOrder === -1 && o.isMesh && o !== cap.halo),
    glowOf = first(o => o.isPointLight && o.parent === root),
    crown = first(o => o.isInstancedMesh && o.material.alphaTest === 0.5),
    dome = find('sky-threads'),
    stream = first(o => {
      const u = o.material?.uniforms;
      return u?.uTo && u.uK && u.uT;
    });
  // 庭院的極光與收光：細線換成光幕
  softAurora({ dome, stream, phone });
  const xiii = createThirteenFx({
    root,
    cap,
    phone,
    flash,
    arts,
    halo: glowOf,
    camera,
    petal: air.geometry, fog: ctx.scene.fog,
    sky: dome?.material.uniforms,
    crown,
    prefs: ctx.prefs,
    drain: stream?.material.uniforms.uK,
  });
  const { old, hush } = createDeclutter({ root, wild, bark, game });
  const scatter = createScatter({ add, phone });
  const env3 = makeEnv(ctx.renderer),
    clash = createClash({ root, camera, renderer: ctx.renderer, phone, flash }),
    framing = createFrame({ camera, phone: !!phone }),
    steady = createSteady(),
    slit = createSlit({ root, camera, petals: air, flash }),
    even = createEvenPetals({ air, path }),
    strikes = createStrikeFx({ root, phone }),
    trio = createTrio({ root, env: env3, mate: pal, strikes, phone, flash }),
    weight = createWeight({
      strikes,
      gust: createGust(air),
      sfx,
      flash,
      petals: () => EVEN.trail[ctx.prefs.density] ?? 1,
      slow: s => {
        if (!flash.calm) S.slow = max(S.slow, s);
      },
    }),
    duel = createDuelFx({ root, cap, phone, flash }),
    double = createDouble({ root, env: env3 }),
    ghosts = createGhostFx({ root, double, strikes, flash, sfx, camera }),
    reform = createReform({ double, strikes, flash, sfx }),
    items = createItemFx({ root, me, phone });
  // 反天使：樁的光走到她身上，她就變強一截；鏡頭、慢動作與訊息都在那一刻
  const anti = createAntiAngel({
    root,
    cap,
    camera,
    phone,
    flash,
    sfx,
    me: current.player, mate: current.ally, kin: trio.kin,
    gain: n => {
      const g = game(),
        mine = g.player.state === 'sleep';
      S.quake = max(S.quake, flash.calm ? 0 : 0.9);
      S.slow = max(S.slow, flash.calm ? 0 : mine ? 0.5 : 0.22);
      S.her = mine ? 1.7 : 0;
      if (!g.over)
        say(t('anti.gain', { n: n * Math.round(CFG.sleep.power * 100) }), t(mine ? 'anti.gainMe' : 'anti.gainAlly'), 2.4, true);
    },
    // 你自己醒來時不說，留著「隊友先替你擋 3 秒」那句
    lose: (n, who) => {
      if (!game().over && who === 'ally' && !n) say(t('say.wakeAlly'), t('anti.fade'), 2.2);
    },
  });
  // 亮著樁的時候，雙翼收不攏
  {
    const pose = cap.pose;
    cap.pose = (to, rate, dt) => pose(anti.ascend.wing > (to.open ?? 0) ? { ...to, open: anti.ascend.wing } : to, rate, dt);
  }

  const opening = createOpening({
      env: makeEnv(ctx.renderer),
      root,
      cap,
      camera,
      hud,
      sfx,
      sound,
      flash,
      t,
      burst: scatter.burst, wings: scatter.wings,
      fade: (k, dt) => ctx.fade?.(k, dt),
    }),
    cut = () => opening.on && opening.stop(game().boss);

  /* ---------- 事件 ---------- */
  // 畫面自己的狀態，規則用不到。events、feel、lens、last-act 都會讀寫
  const S = {
    // 鏡頭震動、往前一頓、慢動作還剩幾秒
    quake: 0, kick: 0, slow: 0,
    // 鏡頭的各種動作做到幾成（0～1）：繞到側面、過肩、貼近、抬高、抬頭、看樁、看她。her 是還要看她幾秒
    side: 0, lens: 0, near: 0, high: 0, up: 0, pole: 0, toHer: 0, her: 0,
    // 花瓣還要靜止幾秒、總共凍住了多少秒
    still: 0, lag: 0,
    // 這一場已經說過或放過的：被動說明、斬斷主根、化為光片、最後一個音、咳嗽第幾聲、往劍上捲的第幾聲（4 是放完）、亮圈閃過的那一劍
    told: false, cut: false, gone: false, final: false, coughs: 0, swirl: 4, glint: -1,
  };
  const lunge = createLunge({ game }),
    ward = createWard({ game, cap }),
    nests = createNests({
      root,
      game,
      onBreak: (x, z) => strikes.chips({ x, z, y: 0.7, f: 0, kind: 'petal', size: 2, spread: PI, up: 0.9, color: '#f3c9d6' }),
    });
  cap.lunge = lunge.step;
  me.lunge = createRootStep({ game });
  pal.lunge = createMateLunge({ game, who: 'ally' });
  trio.kin.lunge = createMateLunge({ game, who: 'ally2' });
  trio.kin.ground = () => 0;
  const { shoulder, lens, gaze } = createLens({ game, S, camera, anti, at: steady.at, spot: (...a) => last.spot(...a) }),
    rig = createRig({ camera, S, steady });
  const { ring, FELT } = createFeel({
    me, trio, pal, game, weight, old, clash, sfx, strikes, cap, xiii, queue, S, flash, arts, ward,
  });
  const { ON } = createEvents({
    path, game, xiii, sfx, S, flash, strikes, t, say, ctx, hud, me, cap, reform, sound, music, duel, ghosts, ring, items,
    fire: scatter.fire, shards: scatter.shards,
  });
  const last = createLastAct({ add, cap, me, S, sfx, say, t, sound, music, sky, SKY, scatter, strikes, camera });

  // 規則送來的事件：正式 Demo 不認得的在 events.mjs，手感在 feel.mjs
  function react(g) {
    for (const e of g.extra?.splice(0) ?? []) ON[e.type]?.(e);
    for (const e of g.felt?.splice(0) ?? []) {
      FELT[e.type]?.(e);
      anti.on(e, g);
    }
  }

  // 角色身上的小事：她離地時的影子、誰睡著了、她的眼睛、隊友倒下
  function people(g) {
    const b = g.boss,
      up = b.air || 0;
    if (shadow) {
      shadow.position.y = 0.012 - up;
      shadow.scale.setScalar(1 + up * 0.22);
    }
    if (glowOf) glowOf.position.y += up;
    me.hero?.sleep(g.player.state === 'sleep' ? 1 : 0);
    pal.hero?.sleep(g.ally.state === 'sleep' ? 1 : 0);
    // 前三條血眼瞼半垂，斬斷主根之後才完全睜開
    cap.face?.open((b.bar === 3 && b.state !== 'pull') || (b.state === 'oath' && b.t > FINALE.reform.clear) ? 1 : 0);
    if (away(b)) cap.root.visible = cap.world.visible = false;
    if (mate) mate.visible = !g.ally.dead;
  }

  // 花瓣與地上的軌跡：靜止時凍住花瓣的時間，之後接著走；第四階段疏一些，才看得清她的劍
  function petals(dt, g) {
    const b = g.boss,
      win = path.material.uniforms.uWin;
    if (S.still > 0) {
      S.still -= dt;
      S.lag += dt;
    }
    if (S.lag) time.value -= S.lag;
    even.update(dt, g, ctx.prefs.density);
    if (b.state === 'finale' && win.value >= 0) win.value = min(0.95, win.value + dt * 0.55);
    // 正式 Demo 每格都會重算數量，這裡接著乘
    if (air)
      air.geometry.instanceCount = Math.round(
        air.geometry.instanceCount * AMOUNT * (b.bar === 3 && !g.over ? 0.4 * xiii.air : 1),
      );
  }

  // 第十三劍舉起來的時候，花瓣一陣一陣往劍上捲：四聲，越來越高
  function swirl(b) {
    const f = b.fin;
    if (b.state !== 'finale' || f.phase !== 'raise') return;
    while (S.swirl < 4 && f.t > 0.12 + S.swirl * 0.3) {
      sfx('petal', { gain: 0.34 + S.swirl * 0.1, rate: 0.82 + S.swirl * 0.2 });
      S.swirl++;
    }
  }

  // 十三劍的亮圈：和前面一樣，貼上的那一刻就是彈反
  function ring13(b) {
    const f = b.fin,
      u = cue?.material.uniforms;
    if (cue && b.state === 'finale' && b.target === 'player' && ['swords', 'raise'].includes(f.phase)) {
      const left = f.dur - f.t - CFG.guard.cue;
      if (left < 0.9) {
        cap.bones.Head.getWorldPosition(cue.position);
        cue.visible = true;
        cue.quaternion.copy(camera.quaternion);
        u.uC.value.set(f.phase === 'raise' ? '#ffffff' : heavy13(f.n + 1) ? '#ff9f8c' : '#ffdf9e');
        u.uR.value = 0.26 + max(0, left) * 1.8;
        u.uHit.value = left <= 0 ? 1 : 0;
        u.uA.value = smooth((0.9 - left) / 0.12);
        if (left <= 0 && S.glint !== f.id) {
          S.glint = f.id;
          sfx('glint', { gain: 0.7 });
        }
      }
    } else if (cue && S.tint !== b.state) u.uC.value.set('#ffdf9e');
    // 離開十三劍，亮圈換回平常的顏色
    S.tint = b.state;
  }

  // 每一格，規則與正式 Demo 的畫面走完之後。先處理事件，再讓每個特效照規則的狀態更新
  function paint(dt) {
    const g = game(),
      b = g.boss;
    react(g);
    g.anti = anti;
    // 第一次進庭院：說明她的被動
    if (!S.told && b.state === 'move' && b.bar < 3 && !g.over) {
      S.told = true;
      say(t('anti.start'), t('anti.startSub'), 4.2);
    }
    trio.update(dt, g);
    hush();
    arts.update(dt, g);
    anti.update(dt, g);
    duel.update(dt, g, anti.lit);
    ghosts.update(dt, g);
    reform.update(dt, g);
    people(g);
    items.update(dt, g);
    weight.update(dt, g);
    reading(dt, g);
    strikes.update(dt);
    if (glowOf) glowOf.intensity *= 1 + 2.4 * weight.flare;
    xiii.update(dt, g);
    // 她的步調越高，劍光越盛
    if (b.bar < 3 && cap.sword.aura) cap.sword.aura.uniforms.uA.value *= 1 + 0.7 * max(0, g.heat - 0.5) * 2;
    swirl(b);
    last.update(dt, g);
    petals(dt, g);
    drawMarks(dt, g);
    ring13(b);
    scatter.update(dt);
    swing(dt, b);
  }

  // 花瓣讀劍：落櫻斬的前兆期間，玩家放劍技或隊友正在出劍，縫就畫亮一點，別的刀光淡一點
  let busy = 0;
  const reading = (dt, g) => {
    const on = g.boss.state === 'tele' && g.boss.move === 'petal' && g.boss.target === 'player',
      noisy = ['skill', 'attack'].includes(g.player.state) || g.ally.state === 'attack' || g.ally2.swing > 0;
    busy += ((noisy ? 1 : 0) - busy) * ease(9, dt);
    zone.reading = on;
    strikes.soften(on ? 0.4 : 1);
    slit.update(dt, busy);
  };
  // 打鬥中的鏡頭由 rig 決定。過場（登場、行禮、最後）與睡著時看向外圍的樁，鏡頭本來就不拍玩家，照正式 Demo 的
  const rigged = () => {
    const g = game(),
      b = g?.boss,
      s = g?.player.state;
    return !(
      !g ||
      g.over ||
      !zone.on ||
      opening.on ||
      ['intro', 'oath', 'freed', 'pull', 'still', 'crack', 'cough'].includes(b.state) ||
      s === 'sleep' ||
      s === 'gone' ||
      (S.pole ?? 0) > 0.02
    );
  };
  // 每一格最後：站好位置 → 過肩等動作 → 保證看得到自己
  function eyes(dt, raw) {
    const on = (S.eyes = rigged());
    shoulder(dt);
    if (on) {
      // 正式 Demo 在彈反的慢動作時把視野收窄，照它收了幾成把鏡頭也推近
      S.zoomed = clamp((1 - camera.fov / (camera.aspect < 1 ? 66 : 50)) / 0.16);
      rig.follow(game(), raw);
    } else rig.rest();
    lens(dt);
    gaze(dt);
    if (on) framing.keep(game().player);
    // 規則要知道「畫面上的往前」是哪個方向：她從身邊衝過的那一下，走位才不會左右顛倒
    if (game()) game().input.face = steady.face;
  }
  // 彈反圈套在她的光環上。鏡頭還沒轉到她時，圈貼在離她最近的畫面邊緣：照樣看得出什麼時候縮到底、她在哪一邊
  const spot = new THREE.Vector3();
  function keepRing() {
    if (!cue?.visible) return;
    const tall = camera.aspect < 1,
      half = Math.tan((camera.fov * Math.PI) / 360),
      side = (tall ? 0.74 : 0.84) * half * camera.aspect,
      high = 0.6 * half,
      low = (tall ? 0.42 : 0.6) * half;
    cue.quaternion.copy(camera.quaternion);
    spot.copy(cue.position).applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
    // 換成離鏡頭 1 公尺的平面。在背後的話，左右取遠的那一邊
    const near = spot.z > -0.5,
      deep = max(near ? 6 : -spot.z, 4),
      x = near ? Math.sign(spot.x || 1) * side : spot.x / -spot.z,
      y = near ? 0 : spot.y / -spot.z,
      qx = max(-side, min(side, x)),
      qy = max(-low, min(high, y));
    if (!near && qx === x && qy === y) return;
    cue.position.set(qx * deep, qy * deep, -deep).applyMatrix4(camera.matrixWorld);
  }
  // 鏡頭還在轉的時候，搖桿照畫面的方向走；轉完就和規則一樣，不必換算
  const stick = { x: 0, y: 0, bent: false },
    aimStick = () => {
      const g = game(),
        bent = Math.abs(steady.lag) > 0.02;
      if (!g) return;
      if (bent || stick.bent) [g.input.x, g.input.y] = steerBy(steady.lag, stick.x, stick.y);
      Object.assign(g.input, { sx: stick.x, sy: stick.y });
      stick.bent = bent;
    };
  // 劍技的轉身：庭院的轉向是從目前角度慢慢靠過去，所以每格先扣掉上一格加的，再加新的，不然會越轉越多
  let spun = 0;
  const unspin = () => {
      me.root.rotation.y -= spun;
      spun = 0;
    },
    spin = () => {
      spun = turn.player;
      me.root.rotation.y += spun;
    };
  const begin = () => {
    unspin();
    turn.player = 0;
    lunge.clear();
    Object.assign(S, {
      refused: -9, shut: -9, vow: false, final: false, still: 0, lag: 0, slow: 0, gone: false, cut: false, lens: 0, high: 0,
      coughs: 0, glint: -1,
    });
    cap.root.visible = true;
    last.clear();
    scatter.clear();
    trail.clear();
    arts.clear();
    anti.clear();
    trio.reset();
    for (const q of [duel, ghosts, reform, items, weight, strikes, clash, even]) q.clear();
    swat.t = 9;
    xiii.clear();
    cue?.material.uniforms.uC.value.set('#ffdf9e');
    S.quake = S.kick = S.her = S.toHer = queue.hold = 0;
    queue.later = null;
    const first = !ctx.world.metCaptain;
    ctx.world.metCaptain = true;
    queue.quiet = first;
    zone.begin();
    queue.quiet = false;
    game().oath = ctx.world.oath;
    game().boss.honour = keeps(ctx.world, 'resolve');
    if (game().boss.honour && !first) sfx('salute', { gain: 0.5 });
    S.told = !first;
    if (first) opening.start(game().boss);
  };
  const api = Object.create(
    zone,
    Object.getOwnPropertyDescriptors({
      begin,
      restart: begin,
      get game() {
        return zone.game;
      },
      get on() {
        return zone.on;
      },
      get report() {
        const o = ctx.world.oath;
        return (
          // 正式 Demo 寫的倍率是電腦的上限；手機的上限低一截，照實際的寫，也註明是哪一種裝置
          zone.report.replace(/（倍率 [\d.]+）/, `（倍率 ${ctx.sharp().toFixed(2)}）`) +
          '\n' +
          `裝置：${phone ? '手機' : '電腦'} ${innerWidth}×${innerHeight}；減少閃爍：${flash.calm ? '開' : '關'}\n` +
          (o.id ? `誓約：${ctx.t('oath.' + o.id)}（${o.broken ? '違誓' : '守住'}）` : '誓約：沒有立誓')
        );
      },
      get opening() {
        return opening.on;
      },
      get reading() {
        return !!zone.reading;
      },
      update(dt, raw = dt) {
        tick(raw);
        S.slow = max(0, S.slow - raw);
        S.quake = max(0, S.quake - raw * 2.6);
        S.kick = max(0, S.kick - raw * 3.2);
        swat.t += raw;
        unspin();
        aimStick();
        const pace = S.slow > 0 ? dt * 0.25 : game()?.boss.state === 'freed' && game().boss.fin ? dt * 0.6 : dt;
        ward.update(pace);
        nests.update();
        zone.update(pace, raw);
        spin();
        paint(dt);
        // 無光之影熄燈：黑衣服會和夜色混在一起，把玩家自己的輪廓光加亮（層主 2026-12-23）
        const b = game()?.boss,
          out = b?.move === 'shadow' && b.state === 'tele' && !game().over;
        S.outline = (S.outline ?? 0) + ((out ? 1 : 0) - (S.outline ?? 0)) * ease(out ? 9 : 4, dt);
        me.hero?.outline(S.outline);
        eyes(dt, raw);
        keepRing();
        if (weight.dip) {
          camera.position.y += weight.dip;
          camera.updateMatrixWorld();
        }
        if (S.quake > 0 && !flash.calm && !ctx.prefs?.calm) {
          const q = S.quake * S.quake * 0.07,
            c = performance.now() / 1000;
          camera.position.x += sin(c * 67) * q;
          camera.position.y += sin(c * 79) * q;
          camera.updateMatrixWorld();
        }
        clash.update(raw);
        opening.update(dt, game().boss);
        // 前三條血放哪一首由正式 Demo 的庭院決定（sound.play），第四階段換成〈歸誓〉
        if (zone.on) music?.scene(S.vow && !game().over ? 'vow' : sound.state().track, null, S.vow ? 2.4 : 1.4);
      },
      warm() {
        const off = [];
        root.traverse(o => {
          if (!o.visible) {
            off.push(o);
            o.visible = true;
          }
        });
        ctx.renderer.compile(ctx.scene, camera);
        for (const o of off) o.visible = false;
        zone.warm();
      },
      // jumpBar(4)：直接到她停下劍的那一刻
      dev: {
        ...zone.dev,
        jumpBar(n) {
          zone.dev.jumpBar(min(n, 3));
          if (n > 3) nextBar(zone.game);
        },
      },
      input: {
        ...zone.input,
        press: (key, arg) => {
          cut();
          zone.input.press(key, key === 'dodge' ? dodgeBy(steady.lag, arg) : arg);
        },
        steer: d => {
          cut();
          zone.input.steer(dodgeBy(steady.lag, d));
        },
        move: (x, y) => {
          if (x || y) cut();
          Object.assign(stick, { x, y });
          zone.input.move(x, y);
        },
      },
      dispose() {
        opening.dispose();
        arts.dispose();
        anti.dispose();
        trio.dispose();
        for (const q of [duel, ghosts, double, items, strikes, clash, slit]) q.dispose();
        xiii.dispose();
        trail.dispose();
        zone.dispose();
      },
    }),
  );
  return api;
}
