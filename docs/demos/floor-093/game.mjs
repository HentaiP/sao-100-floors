// 第 93 層整合版的外殼：一個畫面、一份天空、一份音訊、一份 HUD，在騎士城、櫻並木道、眠櫻庭之間切換。
// 由正式 Demo 的 game.mjs 改來；換地圖時只卸下和建立區域，其他東西都留著。
import * as THREE from 'three';
import { AincradSky, SKY_QUALITY, loadSkyData, loadPreset } from '../../shared/sky/sky-render.js';
import { AincradClock, validatePreset } from '../../shared/sky/sky-core.js';
import { enabled } from '../../shared/dynres/dynres.js';
import { MOVES_EN } from './ui/text.mjs';
import { createI18n, pickLang } from './ui/i18n.mjs';
import { createHud } from './boss/hud.mjs';
import { createInput } from './ui/input.mjs';
import { createSettings, loadPrefs, savePrefs } from './ui/settings.mjs';
import { createSound } from './audio/sound.mjs';
import { createBand } from './audio/band.mjs';
import { addHeavySfx } from './audio/heavy-sfx.mjs';
import { createStageMusic, loadScores } from './audio/stage-music.mjs';
import { context, playWhenSilent, unlockOnTap } from './audio/context.mjs';
import { createFlash } from './fx/flash.mjs';
import { createPace } from './fx/pace.mjs';
import { skyVariant } from './sky/variants.mjs';
import { CFG, rescueOf, saving, summary } from './boss/rules/combat.mjs';
import { createWalkHud } from './ui/walk-hud.mjs';
import { createSkillFx } from './core/skill-fx.mjs';
import { current } from './core/fighter.mjs';
import { createFarLand } from './scene/far-land.mjs';
import { ZONES, pickZone, load, warmUp } from './zones/index.mjs';
import { loadCast } from './core/hero.mjs';
import { quality } from './core/env.mjs';
import { createOath } from './core/oath.mjs';
import { createOathUi } from './ui/oath.mjs';
import { keepScroll, easySlide } from './ui/menu.mjs';

const $ = s => document.querySelector(s),
  sleep = ms => new Promise(r => setTimeout(r, ms));

export async function main({ touch = null } = {}) {
  const params = new URLSearchParams(location.search),
    dev = params.has('dev') && params.get('dev') !== '0',
    prefs = loadPrefs();
  const i18n = createI18n(pickLang(location.search, prefs.lang)),
    t = i18n.t,
    relabel = () => {
      i18n.apply();
      document.title = t('page.title');
    };
  relabel();

  /* ---------- 畫面 ---------- */
  // 上游 #305：減少動態效果管全畫面，選單動畫也要停。只寫玩家自己的選擇，系統設定由共用模組自己讀
  const still = () => document.body.classList.toggle('still', prefs.reduceFlicker === true);
  still();
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }),
    // 上游技術手冊「色彩空間與高分屏頻寬鎖定」：電腦最多 1.55，手機最多 1.25
    sharp = () => Math.min(devicePixelRatio, touch ? 1.25 : 1.55);
  const dynres = createPace({
    on: enabled(params.get('dynres')),
    apply: k => {
      renderer.setPixelRatio(sharp() * k);
      ctx.res = Math.min(ctx.res, k);
    },
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.tabIndex = -1;
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#101c2b', 0.016);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 4000);
  const lens = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = innerWidth < innerHeight ? 66 : 50;
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    renderer.setPixelRatio(sharp() * dynres.scale);
    renderer.setSize(innerWidth, innerHeight, false);
    lens();
  };
  addEventListener('resize', resize);
  resize();

  const farLand = createFarLand(scene);

  /* ---------- 先開始抓 ---------- */
  // 彼此無關的東西同時抓，用到時才等。網路慢時，每多排一輪就多等 0.2 秒以上。
  // 角色模型（上游共用角色）一個 0.7 MB：一開始只要主角，隊友眠櫻庭才有。載不到就用替身，遊戲照樣能玩
  quality.low = !!touch;
  const first = pickZone(location.search);
  let soundError = null;
  const cast = (...roles) =>
      loadCast({ low: !!touch, roles }).catch(e => console.warn('[floor-093] 角色模型沒有載到，改用替身', e)),
    trouble = what => m => {
      soundError ??= m;
      console.warn(`[floor-093] ${what}`, m);
    };
  const early = {
    sky: loadPreset(new URL('./sky/floor-093.json', import.meta.url).href),
    sound: createSound({ volume: prefs.volume, muted: prefs.muted, onError: trouble('音訊') }),
    scores: loadScores(trouble('配樂')),
    zone: load(first),
    cast: cast('player'),
  };
  // 失敗留給用到的地方處理，這裡只是避免瀏覽器先報一次「沒有人接」
  for (const p of Object.values(early)) p.catch(() => {});

  /* ---------- 天空（S04）與音訊（S09） ---------- */
  const SKY = {},
    skyFog = { color: new THREE.Color('#101c2b'), density: 0 };
  let sky = null,
    clock = null,
    skyError = false;
  // 天空用一半解析度畫（上游的 skyScale）：極光是整個畫面最貴的部分，1080p 每格從 17 ms 降到 10 ms，看不出差別。只改這一頁
  for (const q of Object.values(SKY_QUALITY)) q.skyScale = Math.min(q.skyScale ?? 1, 0.5);
  try {
    loadSkyData();
    const base = await early.sky;
    for (const k of ['base', 'night', 'dawn']) {
      SKY[k] = skyVariant(base, k);
      const bad = validatePreset(SKY[k]);
      if (bad.length) throw new Error(`天空設定 ${k} 校驗失敗：${bad.join('；')}`);
    }
    // 節日特效先關著，進到地圖才決定要不要放（festive）
    const quiet = { sleigh: false, fireworks: false };
    sky = new AincradSky({ renderer, scene, camera, preset: SKY.base, reduceFlicker: prefs.reduceFlicker, ...quiet });
    clock = new AincradClock();
  } catch (e) {
    skyError = true;
    console.error('[floor-093] 天空無法載入', e);
    scene.background = new THREE.Color('#0b131f');
  }
  const flash = createFlash(sky, prefs),
    sound = addHeavySfx(await early.sound, m => console.warn('[floor-093] 重擊音效', m)),
    // 樂器的錄音（約 1.8 MB）等標題畫面出來才抓，不拖慢開場
    band = createBand({ onError: m => console.warn('[floor-093] 樂器檔沒有載到，改用合成器', m) }),
    music = createStageMusic({
      scores: await early.scores, volume: prefs.volume, muted: prefs.muted, context, band, phone: !!touch,
    });
  sound.attach(music);

  /* ---------- 區域 ---------- */
  const tr = s => (i18n.lang === 'en' ? (MOVES_EN[s] ?? s) : s),
    bossHud = createHud({ t, camera, tr }),
    walkHud = createWalkHud({ t, camera, skills: CFG.skills });
  walkHud.fps = bossHud.fps;
  const world = { yielded: new Set(), shades: new Set(), cleared: false, gate: false, oath: createOath(), told: new Set() }; // 這次遊玩的進度，只存在記憶體
  const ctx = {
    tr, THREE, renderer, scene, camera, sky, sound, music, hud: walkHud, t, prefs, flash, SKY, skyFog, dev, input: null, res: 1,
    world, touch, sharp, spawn: undefined,
  };
  let zone = null,
    id = null,
    cue = null,
    arc = null,
    busy = false,
    hp = 0;
  const black = $('#black'),
    veil = { down: 0, load: 0 },
    shade = () => {
      black.style.opacity = Math.max(veil.down, veil.load).toFixed(3);
    };
  ctx.fade = (to, dt) => {
    const v = Math.abs(to - veil.down) < 0.004 ? to : veil.down + (to - veil.down) * (1 - Math.exp(-5 * dt));
    if (v !== veil.down) {
      veil.down = v;
      shade();
    }
  };
  // 聖誕雪橇與跨年煙火只在團長戰以外的地圖出現：跟她打的時候，天上不該有東西搶走視線。
  // 煙火的開關要等共用天空更新才有（上游 #833），還沒有就略過
  const festive = on => {
    sky?.setSleigh(on);
    sky?.setFireworks?.(on);
  };
  async function goto(next, spawn) {
    // 這張地圖有誰就等誰的模型：先建好場景才穿得上去
    const [createZone] = await Promise.all([load(next), cast('player', ...(next === 'court' ? ['ally', 'ally2'] : []))]),
      bones = new Set();
    zone?.root.traverse(o => {
      if (o.skeleton) bones.add(o.skeleton);
    });
    zone?.dispose();
    for (const s of bones) s.dispose(); // 骨架的貼圖要另外釋放
    arc?.dispose();
    zone = arc = cue = null;
    if (id !== 'court') walkHud.exit();
    id = next;
    ctx.spawn = spawn;
    ctx.hud = next === 'court' ? bossHud : walkHud;
    if (next === 'court') {
      bossHud.reset();
      bossHud.paint();
    } else walkHud.enter();
    festive(next !== 'court');
    scene.fog.density = 0.016;
    lens();
    veil.down = 0;
    renderer.renderLists.dispose();
    zone = createZone(ctx);
    zone.start();
    cue = zone.cue ?? null;
    if (next === 'court') {
      // 庭院沿用正式 Demo 的區域：認出彈反圈，再把固定形狀的弧光換成共用劍光
      zone.root.traverse(o => {
        const u = o.material?.uniforms;
        if (u?.uHit && u.uR) cue = o;
        if (o.geometry?.type === 'RingGeometry' && u?.uC && ['60c8ff', 'dfeaff'].includes(u.uC.value.getHexString()))
          o.material.visible = false;
      });
      arc = createSkillFx({ scene: zone.root, camera, CFG, phone: !!touch, calm: () => flash.calm || !!zone?.reading });
    }
    zone.warm?.();
  }
  // 庭院裡玩家的劍光：在區域更新之後，讀玩家的狀態畫
  function courtArc(dt) {
    if (!arc || !current.player) return;
    const g = zone.game,
      p = g.player,
      b = g.boss;
    arc.update(dt, p, current.player);
    if (b.hp < hp && (p.state === 'attack' || p.state === 'skill') && Math.hypot(p.x - b.x, p.z - b.z) < 3.6) {
      const at = p.state === 'skill' ? CFG.skills[p.skill].hits.map(h => h[0]) : [CFG.attack.combo[p.combo].hit];
      if (at.some(h => p.t >= h && p.t < h + 0.06))
        arc.hit(b, p, 0, p.state === 'skill' ? p.skill : 'plain', p.state === 'skill');
    }
    hp = b.hp;
  }
  async function travel(next, spawn) {
    // 換地圖：變黑 → 換 → 開始 → 變亮
    if (busy) return;
    busy = true;
    try {
      ctx.input?.reset();
      $('#start').hidden = $('#end').hidden = true;
      await dim(1);
      $('#loading').hidden = false;
      await sleep(30);
      if (id !== next) await goto(next, spawn);
      else ctx.spawn = spawn;
      $('#loading').hidden = true;
      zone.begin();
      await sleep(60);
      dim(0);
    } catch (e) {
      console.error(e);
      $('#loading').hidden = true;
      const f = $('#fail');
      f.querySelector('p').textContent = '載入失敗：' + (e?.message || e);
      f.hidden = false;
    } finally {
      busy = false;
    }
  }
  const dim = to =>
    new Promise(done => {
      const from = veil.load,
        t0 = performance.now(),
        run = () => {
          const k = Math.min(1, (performance.now() - t0) / 320);
          veil.load = from + (to - from) * k;
          shade();
          if (k < 1) setTimeout(run, 16);
          else done();
        };
      run();
    });
  ctx.goto = goto;
  ctx.travel = travel;
  await goto(first, params.get('spawn') || undefined);
  if (sky) await sky.precompile().catch(() => {});

  /* ---------- 系統選單（S02） ---------- */
  const apply = (key, live) => {
    if (key === 'volume') {
      sound.setVolume(prefs.volume);
      music.setVolume(prefs.volume);
    }
    if (key === 'muted') {
      sound.setMuted(prefs.muted);
      music.setMuted(prefs.muted);
    }
    if (key === 'reduceFlicker') {
      sky?.setReduceFlicker(prefs.reduceFlicker);
      still();
    }
    if (key === 'lang') {
      i18n.lang = prefs.lang;
      relabel();
      ctx.hud.paint();
    }
    if (!live) savePrefs(prefs, dev);
  };
  let sounding = false;
  const settings = createSettings({
    dialog: $('#settings'),
    t: (k, v) => t(k === 'menu.restart' && id === 'court' ? 'menu.rematch' : k, v),
    prefs,
    apply,
    skills: CFG.skills,
    canResume: () => !!zone?.on,
    canRestart: () => $('#start').hidden && !busy,
    onRestart: () => begin(),
    onOpen: () => zone?.pause(),
    onClose: () => {
      if (menuOpen() || document.hidden) return;
      zone?.resume();
      renderer.domElement.focus?.();
    },
  });
  keepScroll($('#settings'));
  easySlide($('#settings'), {
    // 調音量就是想聽到聲音：靜音中往上調，順便解除靜音
    onSlide: v => {
      if (!prefs.muted || v <= 0) return false;
      prefs.muted = false;
      apply('muted');
      return true;
    },
    onDone: () => sounding && sound.sfx('guard', { gain: 0.8 }),
  });
  // 立誓（core/oath.mjs）：北城門的門柱旁按 F。標題畫面的捷徑不走路，直接立下
  const vows = createOathUi({
    t,
    world,
    near: () => zone?.vow?.near && !busy,
    act: id => !!zone?.on && !!zone.vow?.swear(id),
    onOpen: () => zone?.pause(),
    onClose: () => {
      if (menuOpen() || document.hidden) return;
      zone?.resume();
      renderer.domElement.focus?.();
    },
  });
  const menuOpen = () => settings.open || vows.open;
  const mute = () => {
    prefs.muted = !prefs.muted;
    apply('muted');
    ctx.hud.say(t(prefs.muted ? 'say.mute' : 'say.unmute'), '', 0.9);
  };

  // 聲音：第一次按「開始」之後，每次放開手指都確認聲音還開著
  playWhenSilent();
  unlockOnTap(() => {
    if (!sounding || document.hidden) return;
    sound.unlock?.();
    music.wake();
  });

  /* ---------- 輸入（S08）：每張地圖同一套按鍵 ---------- */
  let begun = -1e9;
  const calm = () => {
      const n = performance.now();
      if (menuOpen() || !zone || busy || n - begun < 400) return false;
      begun = n;
      return true;
    },
    begin = () => {
      if (calm()) zone.begin();
    };
  const go = (to, spawn) => {
    sounding = true;
    sound.unlock?.();
    music.unlock();
    if (calm()) travel(to, spawn);
  };
  ctx.input = createInput({
    canvas: renderer.domElement, skills: CFG.skills,
    active: () => !!zone?.on && !busy,
    menuOpen,
    on: {
      press: (k, a) => zone?.input.press(k, a),
      release: k => zone?.input.release(k),
      steer: d => zone?.input.steer(d),
      move: (x, y) => zone?.input.move(x, y),
      run: v => zone?.input.run(v),
      mute,
      menu: () => {
        if (!busy) settings.show();
      },
      start: () => {
        if (!$('#start').hidden) go('castle', 'south');
        else if (!$('#end').hidden) begin();
      },
    },
  });
  const cueItems = () => (id === 'court' ? zone : null); // 只有庭院能用藥水與結晶
  const turn = { ArrowLeft: 1, ArrowRight: -1 },
    held = new Set(),
    look = () => zone?.input.look?.([...held].reduce((a, k) => a + turn[k], 0));
  addEventListener('keydown', e => {
    if (!zone?.on || menuOpen() || busy) return;
    if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && zone.vow?.near) {
      e.preventDefault();
      return vows.show();
    }
    if (zone === cueItems() && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && (e.code === 'KeyE' || e.code === 'KeyF')) {
      e.preventDefault();
      return zone.input.press(e.code === 'KeyE' ? 'potion' : 'crystal');
    }
    // 救人：自己跑過去，砍到他醒
    if (zone === cueItems() && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && e.code === 'KeyR') {
      e.preventDefault();
      return zone.input.press('aid');
    }
    if (turn[e.code]) {
      e.preventDefault();
      held.add(e.code);
      look();
    }
    if (dev && e.code === 'KeyN' && !e.repeat) zone.skip?.();
  });
  addEventListener('keyup', e => {
    if (held.delete(e.code)) look();
  });
  addEventListener('blur', () => {
    held.clear();
    look();
  });
  $('#go').onclick = () => go('castle', 'south');
  $('#goRoad').onclick = $('#toRoad').onclick = e => go('avenue', e.currentTarget.id === 'toRoad' ? 'north' : 'south');
  $('#goHill').onclick = () => go('mountain', 'south');
  $('#goCourt').onclick = () => go('court');
  $('#toCity').onclick = () => go('castle', 'south');
  $('#again').onclick = begin;
  $('#openSettings').onclick = () => settings.show();
  $('#goOath').onclick = () => vows.show();
  $('#copy').onclick = async e => {
    const b = e.currentTarget;
    try {
      await navigator.clipboard.writeText(zone.report);
      b.textContent = t('result.copied');
    } catch {
      b.textContent = t('result.copyFail');
    }
    setTimeout(() => (b.textContent = t('result.copy')), 1500);
  };
  for (const b of document.querySelectorAll('#start button')) b.disabled = false;
  $('#go').dataset.i18n = 'w.goCity';
  $('#go').textContent = t('w.goCity');
  if (skyError) ctx.hud.say(t('error.sky'), '', 6, true);
  else if (soundError) ctx.hud.say(t('error.music', { detail: soundError }), '', 6, true);
  // 可以開始玩了。其他地圖的檔案與隊友的模型在背後慢慢抓（檢查用 title 這個記號分辨前後）
  performance.mark('title');
  band.load();
  warmUp().then(() => cast('ally', 'ally2'));

  /* ---------- 主迴圈 ---------- */
  let parts = {},
    mark = 0;
  ctx.lap = k => {
    const n = performance.now();
    parts[k] = (parts[k] || 0) + n - mark;
    mark = n;
  };
  function frame(dt, raw = dt) {
    parts = {};
    mark = performance.now();
    music.update(raw);
    if (zone) {
      zone.update(dt, raw);
      courtArc(zone.on && !menuOpen() ? dt : 0);
      if (id === 'court' && zone.game.over === 'win') world.cleared = true;
    }
    vows.update(i18n.lang);
    if (current.player?.scar) current.player.scar.visible = world.oath.broken;
    if (sky) {
      sky.update(clock.tick(dt), dt);
      sky.applyLighting({ fog: skyFog });
    }
    farLand.update(
      id === 'court'
        ? zone.game.over === 'win'
          ? 'dawn'
          : zone.game.boss.bar === 2
            ? 'dark'
            : 'night'
        : world.cleared
          ? 'dawn'
          : 'night',
    );
    ctx.lap('sky');
    renderer.render(scene, camera);
    ctx.lap('render');
  }
  const playing = () => !!zone?.on && !zone.game.over && !menuOpen() && !document.hidden && !busy,
    timer = new THREE.Timer();
  timer.connect(document);
  let shown = 0,
    acc = [],
    lastT = 0,
    manual = false,
    cost = 0,
    live = false;
  renderer.setAnimationLoop(now => {
    timer.update(now);
    const raw = (now - lastT) / 1000;
    lastT = now;
    if (raw > 0 && raw < 0.5) acc.push(raw);
    if (now - shown > 500 && acc.length) {
      bossHud.fps(
        Math.round(acc.length / acc.reduce((a, b) => a + b, 0)) +
          ' FPS' +
          (prefs.muted ? '・' + t('say.mute') : '') +
          (flash.calm ? '・' + t('settings.flicker') : ''),
      );
      acc = [];
      shown = now;
    }
    if (manual) return;
    ctx.live = live && playing();
    if (ctx.live && raw < 0.5) {
      dynres.sample(now, raw * 1000);
      if (raw > 0.025) zone.slow?.(raw * 1000, cost, parts);
    } else dynres.reset(now);
    const began = performance.now();
    frame(Math.min(Math.max(timer.getDelta(), 0), 0.05), raw);
    cost = performance.now() - began;
    live = playing();
  });
  const away = () => {
    if (zone?.on && !zone.game.over && !menuOpen() && !busy) settings.show();
  };
  addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => {
    music.hold(document.hidden);
    if (document.hidden) {
      away();
      zone?.pause();
    } else if (!menuOpen()) zone?.resume();
  });

  /* ---------- 檢查用入口 ---------- */
  window.__demo = { renderer, scene, camera, setView: v => zone?.setView(v) };
  const api = {
    get g() {
      return zone?.game;
    },
    get zone() {
      return zone;
    },
    get id() {
      return id;
    },
    get busy() {
      return busy;
    },
    get cue() {
      return cue;
    },
    get fighting() {
      return !!zone?.on && (id === 'court' || !!zone.locked);
    },
    get walking() {
      return !!zone?.on && id !== 'court';
    },
    get atVow() {
      return !!zone?.vow?.near && !busy;
    },
    get lang() {
      return i18n.lang;
    },
    // 按「救人」會去救誰（手機按鍵上的字）；沒有人要救就是空字串
    get save() {
      const g = id === 'court' && zone?.on ? zone.game : null,
        m = g && !g.over ? (saving(g) ?? rescueOf(g)) : null;
      return m ? t(m.who === 'ally' ? 'hud.saveAlly' : 'hud.save2') : '';
    },
    // 寫在角色頭上的一句短話
    tell(text) {
      const p = zone?.game?.player;
      if (p) ctx.hud.num(text, p.x, 2.15 + (zone.height?.(p.x, p.z) ?? 0), p.z, '#f0cf9a');
    },
    vow: () => vows.show(),
    world,
  };
  if (dev)
    window.__game = Object.defineProperties(
      {
        sky,
        sound,
        music,
        prefs,
        begin,
        travel,
        goto,
        zones: Object.keys(ZONES),
        summary: () => summary(zone.game),
        force: m => zone.dev.force(m),
        setHp: (who, h) => zone.dev.setHp(who, h),
        jumpBar: n => zone.dev.jumpBar(n),
        advance(sec, dt = 1 / 60) {
          manual = true;
          dt = Math.min(dt, 0.05);
          for (let i = Math.ceil(sec / dt); i > 0; i--) frame(dt);
        },
        resume() {
          manual = false;
        },
        sky,
      },
      Object.getOwnPropertyDescriptors(api),
    );
  return api;
}
