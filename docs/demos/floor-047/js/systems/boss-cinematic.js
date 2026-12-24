/**
 * 第 47 層 — Boss 演出模組（進場運鏡／擊殺慢動作／階段橫幅）
 * 職責：只管鏡頭、黑邊、介紹卡與時間縮放；戰鬥狀態機仍在 boss.js。
 * 介面（kernel.bossCine）：startIntro({repeat,onReveal,onDone})、startKill()、
 *       phaseBanner(title,sub)、skip()、active()、update(t,realDt)
 * 規則：演出中 kernel.cineLock=true（玩家輸入凍結、Boss 不攻擊由 boss.js
 *       狀態保證）；任意鍵／點擊可跳過進場；結束以 blend 平滑還鏡頭。
 * 音效只呼叫既有 Snd 介面（bloom/bell/shatter/noise），不改 audio.js。
 */

let kernel;
const C = {
  mode: null,        // "intro" | "kill" | "blend" | null
  t: 0, dur: 0, repeat: false,
  onReveal: null, onDone: null, revealed: false,
  fromPos: null, fromLook: null, killFrom: null,
  bannerT: 0,
};
let ui = null;

const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };
const easeIO = v => { v = clamp01(v); return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };

function buildUI() {
  const el = document.createElement("div");
  el.id = "bosscine";
  el.innerHTML = `
    <div class="cinebar top"></div><div class="cinebar bot"></div>
    <div id="cinecard">
      <small>FLOOR 47 · GUARDIAN BOSS（原創）</small>
      <h2>${kernel.BOSS.name}</h2>
      <div class="en">${kernel.BOSS.en}</div>
      <p class="threat">「踏進花海的人，就留下來當花肥吧。」</p>
      <div class="hpwrap"><span>HP ${kernel.BOSS.maxhp.toLocaleString()}</span>
        <div class="hptrack"><i></i><i></i><i></i></div></div>
    </div>
    <div id="cineskip">任意鍵／點擊跳過 ▶▶</div>
    <div id="cinebanner"><small></small><b></b></div>
    <div id="cineflash"></div>`;
  document.body.appendChild(el);
  ui = { el, card: el.querySelector("#cinecard"), skip: el.querySelector("#cineskip"),
    banner: el.querySelector("#cinebanner"),
    bannerSmall: el.querySelector("#cinebanner small"),
    bannerB: el.querySelector("#cinebanner b"),
    flash: el.querySelector("#cineflash") };
  addEventListener("keydown", e => {
    if (C.mode === "intro" && !e.repeat) { e.stopPropagation(); skipIntro(); }
  }, true);
  addEventListener("pointerdown", e => {
    if (C.mode === "intro") { e.stopPropagation(); skipIntro(); }
  }, true);
}

function bossFocus(h) {
  const S = kernel.bossState, a = kernel.BOSS.arena;
  return new kernel.V3(S.pos.x, a.y + (h ?? 3.6), S.pos.z);
}
/* 玩家正常鏡頭位置（與 movement 同公式，blend 還鏡頭用） */
function normalCam() {
  const p = kernel.player, cam = kernel.cam;
  const d = Math.min(cam.dist * (innerWidth < 640 ? .86 : 1), 99);
  const px = p.pos.x, py = p.y + 1.72, pz = p.pos.z;
  return {
    pos: new kernel.V3(px + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d,
      py + Math.sin(cam.pitch) * d,
      pz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d),
    look: new kernel.V3(px + Math.sin(p.yaw) * .6, py + .25, pz + Math.cos(p.yaw) * .6),
  };
}
function setCam(pos, look) {
  kernel.camera.position.copy(pos);
  kernel.camera.lookAt(look.x, look.y, look.z);
}
function lerpV(a, b, k, out) {
  out.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k);
  return out;
}
const _p = () => new kernel.V3();

function startIntro(opts = {}) {
  C.mode = "intro"; C.t = 0; C.repeat = !!opts.repeat;
  C.dur = C.repeat ? 1.9 : 5.4;
  C.onReveal = opts.onReveal || null; C.onDone = opts.onDone || null;
  C.revealed = false;
  kernel.cineLock = true;
  ui.el.classList.add("on");
  ui.card.classList.remove("on");
  ui.skip.classList.toggle("on", !C.repeat);
  if (!C.repeat) kernel.Snd.bell();
}
function finishIntro() {
  if (C.mode !== "intro") return;
  if (!C.revealed) { C.revealed = true; if (C.onReveal) C.onReveal(); }
  ui.card.classList.remove("on"); ui.skip.classList.remove("on");
  C.fromPos = kernel.camera.position.clone();
  C.fromLook = bossFocus(3.4);
  C.mode = "blend"; C.t = 0; C.dur = .75;
  kernel.cineLock = false;               // blend 期間已可操作
  const done = C.onDone; C.onDone = null;
  if (done) done();
}
function skipIntro() { if (C.mode === "intro" && C.t > .25) finishIntro(); }

function startKill() {
  C.mode = "kill"; C.t = 0; C.dur = 2.6;
  C.killFrom = kernel.camera.position.clone();
  kernel.cineLock = true;
  kernel.timeScale = .32;                // 慢動作（loop 以 realDt 驅動本模組）
  ui.el.classList.add("on");
  ui.flash.classList.remove("go"); void ui.flash.offsetWidth;
  ui.flash.classList.add("go");
  kernel.Snd.shatter();
}
function phaseBanner(title, sub) {
  if (!ui) return;
  ui.bannerSmall.textContent = sub || "";
  ui.bannerB.textContent = title;
  ui.banner.classList.remove("on"); void ui.banner.offsetWidth;
  ui.banner.classList.add("on");
  C.bannerT = 2.2;
}

function introCam(k) {
  const a = kernel.BOSS.arena, S = kernel.bossState;
  const bx = S.pos.x, bz = S.pos.z;
  // 三段運鏡：遠景推近 → 側面低角仰望 → 近景環繞半圈收在女王正面
  const keys = C.repeat
    ? [{ p: [bx + 9, a.y + 6.5, bz + 17], l: 3.4 },
       { p: [bx + 4.6, a.y + 2.6, bz + 10.5], l: 4.0 }]
    : [{ p: [bx + 8.5, a.y + 10, bz + 26], l: 3.2 },
       { p: [bx + 5.5, a.y + 4.6, bz + 15], l: 3.8 },
       { p: [bx - 4.4, a.y + 2.1, bz + 9.5], l: 4.6 },
       { p: [bx + 3.2, a.y + 2.8, bz + 8.8], l: 4.2 }];
  const seg = Math.min(keys.length - 2, Math.floor(k * (keys.length - 1)));
  const local = easeIO(k * (keys.length - 1) - seg);
  const A = keys[seg], B = keys[seg + 1];
  const pos = _p().set(
    A.p[0] + (B.p[0] - A.p[0]) * local,
    A.p[1] + (B.p[1] - A.p[1]) * local,
    A.p[2] + (B.p[2] - A.p[2]) * local);
  const look = bossFocus(A.l + (B.l - A.l) * local);
  setCam(pos, look);
}

function update(t, realDt) {
  if (!ui) return;
  if (C.bannerT > 0) {
    C.bannerT -= realDt;
    if (C.bannerT <= 0) ui.banner.classList.remove("on");
  }
  if (!C.mode) return;
  C.t += realDt;
  const k = clamp01(C.t / C.dur);
  if (C.mode === "intro") {
    introCam(easeIO(k));
    const revealAt = C.repeat ? .45 : .52;
    if (!C.revealed && k >= revealAt) {
      C.revealed = true;
      if (!C.repeat) {
        ui.card.classList.add("on");
        kernel.Snd.bloom();
        const a = kernel.BOSS.arena, S = kernel.bossState;
        kernel.burst(S.pos.x, a.y + 4.4, S.pos.z, 70, 0xffc4dc, 4.6, 1.6, .5, 2.2);
        kernel.burst(S.pos.x, a.y + 4.4, S.pos.z, 40, 0xffe9a8, 3.2, 1.8, .8, 2.6);
      }
      if (C.onReveal) C.onReveal();      // 血條登場
    }
    if (k >= 1) finishIntro();
  } else if (C.mode === "blend") {
    const n = normalCam(), e = smooth(k);
    const pos = lerpV(C.fromPos, n.pos, e, _p());
    const look = lerpV(C.fromLook, n.look, e, _p());
    setCam(pos, look);
    if (k >= 1) { C.mode = null; ui.el.classList.remove("on"); }
  } else if (C.mode === "kill") {
    // 慢動作前 1.3s，之後線性回正；鏡頭緩推近＋微環繞
    kernel.timeScale = C.t < 1.3 ? .32 : Math.min(1, .32 + (C.t - 1.3) * .85);
    const a = kernel.BOSS.arena, S = kernel.bossState;
    const ang = Math.atan2(C.killFrom.x - S.pos.x, C.killFrom.z - S.pos.z) + k * .55;
    const dist = Math.max(8.5, C.killFrom.distanceTo(bossFocus(3.6)) * (1 - k * .42));
    const pos = _p().set(S.pos.x + Math.sin(ang) * dist,
      a.y + 2.4 + k * 1.6, S.pos.z + Math.cos(ang) * dist);
    const e = smooth(Math.min(1, k * 1.6));
    setCam(lerpV(C.killFrom, pos, e, _p()), bossFocus(3.9 - k * .7));
    if (k >= 1) {
      kernel.timeScale = 1; kernel.cineLock = false;
      C.fromPos = kernel.camera.position.clone();
      C.fromLook = bossFocus(3.2);
      C.mode = "blend"; C.t = 0; C.dur = .7;   // 平滑還控制
    }
  }
}

export function register(context) {
  kernel = context;
  kernel.cineLock = false;
  kernel.timeScale = 1;
  kernel.bossCine = {
    startIntro, startKill, phaseBanner, skip: skipIntro, update,
    active: () => !!C.mode, mode: () => C.mode,
  };
}
export async function init(context) {
  kernel = context;
  buildUI();
}
