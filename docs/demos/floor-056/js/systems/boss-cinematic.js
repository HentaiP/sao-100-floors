/**
 * 第 56 層 帕尼村 — Boss 演出（進場運鏡／介紹視窗／擊殺慢動作）
 * 職責：純演出時間軸與相機接管；戰鬥判定、掉落、存檔都在 boss.js。
 * 進場：遠景推近 Boss → 介紹視窗（名稱/稱號/威脅文案/七段血條登場）
 *       → 平滑還回跟隨相機；可跳過（Space/Enter/E/點擊跳過鈕），重打縮短。
 * 擊殺：慢動作（loop 讀 bossCineSlowFactor 縮放 dt）＋鏡頭拉近核心，
 *       結束回呼 boss.js 顯示結算（掉落/通關不變）。
 * 演出中 kernel.bossCinematicActive=true：movement/combat 鎖玩家操作，
 * boss.js 保證 Boss 不攻擊、玩家不受傷（fighting=false＋invuln）。
 * 依賴（kernel 共享）：P, V3, camera, camLook, clamp, damp, BOSS56, SFX
 * 匯出（kernel 共享）：bossCineIntro, bossCineKill, bossCineUpdate,
 *   bossCineSkip, bossCineSlowFactor, bossCinematicActive
 */

let kernel;
const clamp01 = v => Math.max(0, Math.min(1, v));
const easeIO = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

/** 純函數：關鍵幀插值（keys = [{t, pos:[x,y,z], look:[x,y,z]}]，競技場本地座標） */
export function cinePoseAt(keys, t) {
  if (t <= keys[0].t) return { pos: keys[0].pos.slice(), look: keys[0].look.slice() };
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const a = keys[i - 1], b = keys[i];
      const k = easeIO(clamp01((t - a.t) / Math.max(1e-6, b.t - a.t)));
      return {
        pos: a.pos.map((v, j) => lerp(v, b.pos[j], k)),
        look: a.look.map((v, j) => lerp(v, b.look[j], k)),
      };
    }
  }
  const last = keys[keys.length - 1];
  return { pos: last.pos.slice(), look: last.look.slice() };
}
/** 純函數：擊殺慢動作倍率（前段深慢、尾段回速） */
export function slowFactorAt(t01) {
  if (t01 < .55) return .32;
  if (t01 < .85) return lerp(.32, .75, (t01 - .55) / .3);
  return 1;
}

const C = {
  active: false, kind: null, t: 0, dur: 0, short: false,
  keys: null, onDone: null, onEvent: null, fired: {},
  blendFrom: null, blendLook: null, blendT: -1,
  savedCam: null, el: null, bossLocal: { x: 0, z: -16 },
};

function buildUI() {
  const d = document.createElement("div");
  d.innerHTML =
    '<div id="bossCineBars"><i class="top"></i><i class="bot"></i></div>' +
    '<div id="bossIntroCard"><div class="ic-kicker">AINCRAD · FLOOR 56 · BOSS</div>' +
    '<div class="ic-name"></div><div class="ic-title"></div>' +
    '<div class="ic-threat"></div>' +
    '<div class="ic-segs">' + "<i><b></b></i>".repeat(7) + "</div>" +
    '<div class="ic-hp"></div></div>' +
    '<button id="bossCineSkip" type="button">跳過演出 ▸</button>';
  document.body.appendChild(d);
  C.el = {
    bars: d.querySelector("#bossCineBars"),
    card: d.querySelector("#bossIntroCard"),
    name: d.querySelector(".ic-name"), title: d.querySelector(".ic-title"),
    threat: d.querySelector(".ic-threat"), hp: d.querySelector(".ic-hp"),
    segs: [...d.querySelectorAll(".ic-segs i b")],
    skip: d.querySelector("#bossCineSkip"),
  };
  C.el.skip.addEventListener("click", () => bossCineSkip());
  addEventListener("keydown", e => {
    if (!C.active || C.blendT >= 0) return;
    if (["Space", "Enter", "KeyE", "Escape"].includes(e.code)) {
      e.preventDefault(); bossCineSkip();
    }
  }, true);
}

function arenaToWorld(p) {
  const a = kernel.BOSS56.arena;
  return new kernel.V3(a.x + p[0], a.floorY + p[1], a.z + p[2]);
}
/* 跟隨相機期望位（與 camera.js 同式，演出尾段混合還控制用） */
function followWant() {
  const P = kernel.P;
  const target = P.pos.clone().add(new kernel.V3(0, 1.6, 0));
  const cp = Math.cos(P.camPitch), sp = Math.sin(P.camPitch);
  const want = target.clone().add(new kernel.V3(
    Math.sin(P.camTheta) * cp, sp + .12, Math.cos(P.camTheta) * cp).multiplyScalar(P.camDist));
  return { want, target };
}

function begin(kind, dur, keys, opts) {
  opts = opts || {};
  C.active = true; C.kind = kind; C.t = 0; C.dur = dur;
  C.short = !!opts.short; C.keys = keys;
  C.onDone = opts.onDone || null; C.onEvent = opts.onEvent || null;
  C.fired = {}; C.blendT = -1; C.blendFrom = null;
  if (opts.bossLocal) C.bossLocal = opts.bossLocal;
  C.savedCam = { theta: kernel.P.camTheta, pitch: kernel.P.camPitch, dist: kernel.P.camDistT };
  kernel.bossCinematicActive = true;
  document.body.classList.add("bosscine");
  if (C.el) {
    C.el.bars.className = "on";
    C.el.skip.className = kind === "intro" ? "on" : "";
    C.el.card.className = "";
  }
  if (kind === "kill" && C.el) C.el.card.className = "";
}
function finish() {
  const done = C.onDone;
  C.active = false; C.kind = null; C.onDone = null; C.onEvent = null;
  kernel.bossCinematicActive = false;
  kernel.camBlend = 1; kernel.camFrom = null;   // 防開局 camBlend 未完成時還原到村莊舊機位
  document.body.classList.remove("bosscine");
  if (C.el) { C.el.bars.className = ""; C.el.skip.className = ""; C.el.card.className = ""; }
  if (done) done();
}
function bossCineSkip() {
  if (!C.active || C.blendT >= 0) return;
  /* 跳到尾段混合（0.55s 平滑還控制），不瞬切 */
  C.blendFrom = kernel.camera.position.clone();
  C.blendLook = kernel.camLook.clone();
  C.blendT = 0;
  if (C.el) { C.el.card.className = ""; C.el.skip.className = ""; }
  fire("skip");
}
function fire(name) {
  if (C.fired[name]) return;
  C.fired[name] = true;
  if (C.onEvent) C.onEvent(name);
}

/** 進場演出：full 約 5.2s（遠推近＋介紹視窗），short 約 2.4s（重打） */
function bossCineIntro(opts) {
  opts = opts || {};
  const cfg = kernel.BOSS56, R = cfg.arena.radius;
  const bx = C.bossLocal.x, bz = C.bossLocal.z;
  const keys = opts.short ? [
    { t: 0, pos: [bx + 9, 7.5, bz + 24], look: [bx, 5.2, bz] },
    { t: .62, pos: [bx + 4.2, 5.0, bz + 11], look: [bx, 5.4, bz] },
    { t: 1, pos: [bx + 3.4, 4.6, bz + 9.5], look: [bx, 5.4, bz] },
  ] : [
    { t: 0, pos: [R * .62, 15, R * .78], look: [bx, 4.6, bz] },
    { t: .34, pos: [bx + 11, 8.2, bz + 26], look: [bx, 5.0, bz] },
    { t: .68, pos: [bx + 4.6, 5.2, bz + 12.5], look: [bx, 5.5, bz] },
    { t: .88, pos: [bx + 3.2, 4.5, bz + 9.2], look: [bx, 5.6, bz] },
    { t: 1, pos: [bx + 3.0, 4.4, bz + 8.8], look: [bx, 5.6, bz] },
  ];
  if (C.el) {
    C.el.name.textContent = cfg.bossName;
    C.el.title.textContent = cfg.bossNameEn + " · 迷宮塔守門者";
    C.el.threat.textContent = "「門閂橫在身前，此路不通——想上 57 層，先問過這扇門。」";
    C.el.hp.textContent = "HP " + cfg.maxHp.toLocaleString() + " · 七段血條";
    C.el.segs.forEach(b => b.style.transform = "scaleX(0)");
  }
  begin("intro", opts.short ? 2.4 : 5.2, keys, opts);
}
/** 擊殺演出：約 3.0s 慢動作＋鏡頭拉近核心（起點=當前相機位） */
function bossCineKill(opts) {
  opts = opts || {};
  const a = kernel.BOSS56.arena;
  const bx = C.bossLocal.x, bz = C.bossLocal.z;
  const cam = kernel.camera.position;
  const start = [cam.x - a.x, cam.y - a.floorY, cam.z - a.z];
  const keys = [
    { t: 0, pos: start, look: [bx, 4.8, bz] },
    { t: .55, pos: [bx + 5.2, 4.6, bz + 10.5], look: [bx, 5.2, bz] },
    { t: 1, pos: [bx + 4.0, 4.1, bz + 8.6], look: [bx, 5.0, bz] },
  ];
  begin("kill", 3.0, keys, opts);
}
function bossCineSlowFactor() {
  if (!C.active || C.kind !== "kill" || C.blendT >= 0) return 1;
  return slowFactorAt(clamp01(C.t / C.dur));
}
/** camera.js 每幀呼叫：回傳 true 表示本幀相機由演出接管 */
function bossCineUpdate(dt, time) {
  if (!C.active) return false;
  C.t += dt;
  const t01 = clamp01(C.t / C.dur);
  if (C.kind === "intro") {
    const cardAt = C.short ? .3 : .42, roarAt = C.short ? .3 : .46;
    if (t01 >= roarAt) fire("roar");
    if (C.el && C.blendT < 0) {
      const show = t01 >= cardAt && t01 < .97;
      C.el.card.className = show ? "on" : "";
      if (show) {  /* 七段血條逐段登場 */
        const k = clamp01((t01 - cardAt) / .22);
        C.el.segs.forEach((b, i) =>
          b.style.transform = "scaleX(" + clamp01(k * 7 - i) + ")");
      }
    }
  }
  if (C.kind === "kill" && t01 >= .5) fire("burst2");
  /* 尾段：混合回跟隨相機（跳過時 blendT 從 0 起算 0.55s） */
  const blendDur = .8;
  let blendK = -1;
  if (C.blendT >= 0) {
    C.blendT += dt;
    blendK = clamp01(C.blendT / .55);
  } else if (C.t >= C.dur - blendDur) {
    if (!C.blendFrom) {
      const pose = cinePoseAt(C.keys, clamp01((C.dur - blendDur) / C.dur));
      C.blendFrom = arenaToWorld(pose.pos);
      C.blendLook = arenaToWorld(pose.look);
    }
    blendK = clamp01((C.t - (C.dur - blendDur)) / blendDur);
  }
  if (blendK >= 0) {
    const { want, target } = followWant();
    const e = easeIO(blendK);
    kernel.camera.position.copy(C.blendFrom).lerp(want, e);
    kernel.camLook.copy(C.blendLook).lerp(target, e);
    kernel.camera.lookAt(kernel.camLook);
    if (blendK >= 1) finish();
    return true;
  }
  const pose = cinePoseAt(C.keys, t01);
  const pos = arenaToWorld(pose.pos), look = arenaToWorld(pose.look);
  /* 輕微手持感（reduced-motion 時關閉） */
  if (!kernel.reduced) {
    pos.y += Math.sin(time * 1.7) * .05;
    look.x += Math.sin(time * 1.3) * .06;
  }
  kernel.camera.position.copy(pos);
  kernel.camLook.copy(look);
  kernel.camera.lookAt(kernel.camLook);
  if (C.t >= C.dur) finish();
  return true;
}

export function register(context) {
  kernel = context;
  kernel.bossCineIntro = bossCineIntro;
  kernel.bossCineKill = bossCineKill;
  kernel.bossCineUpdate = bossCineUpdate;
  kernel.bossCineSkip = bossCineSkip;
  kernel.bossCineSlowFactor = bossCineSlowFactor;
  kernel.bossCinematicActive = false;
  kernel.bossCineState = C;
}
export async function init(context) {
  kernel = context;
  buildUI();
}
