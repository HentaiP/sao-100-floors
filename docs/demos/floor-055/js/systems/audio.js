/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 程序化音效
 * 職責：風、鋼鐵、鐘聲合成音效
 * 來源：原單檔 index.html 第 3853–3886 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：rr
 * 匯出（kernel 共享）：initAudio, sfx, soundOn, windGain
 */

let kernel;
let AC;



/* 共用音效（shared/audio/sfx-player.js＋第 1 層 global OGG，CC BY-SA 4.0）：
   戰鬥/UI/腳步/鍛造換共用包；roar/howl/dragon/breath/風聲環境特色與 TTS 保留自製。
   未載入或載入失敗時 play() 回 false，照原程序化合成 fallback。 */
const SHARED_SFX_MAP_055 = {
  swing: "combat-slash-steel.ogg", swing2: "combat-thrust-rapier.ogg",
  swingE: "combat-attack-tell.ogg", hit: "combat-hit.ogg", crit: "combat-guard-break.ogg",
  shatter: "sys-polygon-shatter.ogg", hurt: "combat-impact-blunt.ogg",
  alert: "ui-action-denied.ogg", slam: "../boss_slam.ogg", sting: "combat-attack-tell.ogg",
  chime: "quest-update.ogg", gate: "world-door-open.ogg", teleport: "sys-teleport-gate.ogg",
  heal: "gather-complete.ogg",
  step: ["footstep-snow-ice-01.ogg","footstep-snow-ice-02.ogg","footstep-snow-ice-03.ogg"],
  jump: "../jump_whoosh.ogg", dummy: "combat-impact-blunt.ogg",
  anvil: "craft-anvil-strike.ogg", iceCrack: "item-crystal-shatter.ogg",
};
let sharedSfx55 = null;
function initSharedSfx55() {
  if (sharedSfx55) return;
  import("../../../../shared/audio/sfx-player.js").then(({ createSharedSfx }) => {
    sharedSfx55 = createSharedSfx({
      map: SHARED_SFX_MAP_055,
      getContext: () => AC,
      getDestination: () => (AC ? AC.destination : null),
      isEnabled: () => kernel.soundOn,
      getVolume: () => (kernel.AudioSys ? kernel.AudioSys.volume : 1),
    });
    kernel.sharedSfx = sharedSfx55;
    sharedSfx55.preload();
  }).catch(() => { /* 載入失敗：全程程序化 fallback */ });
}

function initAudio(){
  if(AC){if(AC.state==="suspended")AC.resume();return}
  try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
  var len=AC.sampleRate*3,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0),last=0;
  for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+0.02*w)/1.02;d[i]=last*3.2;}
  var src=AC.createBufferSource();src.buffer=buf;src.loop=true;
  var f=AC.createBiquadFilter();f.type="lowpass";f.frequency.value=420;
  kernel.windGain=AC.createGain();kernel.windGain.gain.value=0.12;
  src.connect(f);f.connect(kernel.windGain);kernel.windGain.connect(AC.destination);src.start();
  var lfo=AC.createOscillator(),lg=AC.createGain();
  lfo.frequency.value=0.07;lg.gain.value=190;lfo.connect(lg);lg.connect(f.frequency);lfo.start();
  initSharedSfx55();
  if(kernel.AudioSys)kernel.AudioSys.unlock(AC,null);
}

function tone(freq,dur,type,vol,slide,delay){
  if(!AC||!kernel.soundOn)return;
  var t0=AC.currentTime+(delay||0);
  var o=AC.createOscillator(),g=AC.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(freq,t0);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t0+dur);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol||0.15,t0+0.012);
  g.gain.exponentialRampToValueAtTime(0.0008,t0+dur);
  o.connect(g);g.connect(AC.destination);o.start(t0);o.stop(t0+dur+0.05);
}

function noiseHit(dur,freq,vol,type,delay){
  if(!AC||!kernel.soundOn)return;
  var t0=AC.currentTime+(delay||0);
  var len=Math.ceil(AC.sampleRate*dur),buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  var s=AC.createBufferSource();s.buffer=buf;
  var f=AC.createBiquadFilter();f.type=type||"bandpass";f.frequency.value=freq;f.Q.value=1.1;
  var g=AC.createGain();g.gain.value=vol;
  s.connect(f);f.connect(g);g.connect(AC.destination);s.start(t0);
}

function sfx(name,opt){ /* opt.pitch：打鐵連擊音高倍率 */
  if(!AC||!kernel.soundOn)return;
  if(name==="swing"&&kernel.AudioSys)kernel.AudioSys.grunt("attack");
  if(name==="hurt"&&kernel.AudioSys)kernel.AudioSys.grunt("hurt");
  if(name==="chime"&&kernel.AudioSys)kernel.AudioSys.jingle();
  if(name==="jump"&&kernel.AudioSys)kernel.AudioSys.grunt("jump");
  if(sharedSfx55&&sharedSfx55.play(name,{pitch:(opt&&opt.pitch)||1}))return;
  if(name==="swing"){noiseHit(0.16,2600,0.16,"bandpass");tone(1400,0.14,"sine",0.045,420);}
  else if(name==="swing2"){noiseHit(0.18,1900,0.18,"bandpass");tone(900,0.16,"sine",0.05,300);}
  else if(name==="hit"){noiseHit(0.12,3400,0.24,"highpass");tone(2100,0.3,"triangle",0.1,1500);tone(3150,0.22,"sine",0.06,2400);}
  else if(name==="crit"){kernel.sfx("hit");tone(4200,0.5,"sine",0.1,3200);tone(5600,0.4,"sine",0.06,4400,0.03);}
  else if(name==="shatter"){for(var i=0;i<9;i++)tone(kernel.rr(2400,6200),0.5,"sine",0.055,kernel.rr(1200,2400),i*0.035);
    noiseHit(0.4,5200,0.14,"highpass");}
  else if(name==="hurt"){tone(160,0.22,"sawtooth",0.1,80);noiseHit(0.14,500,0.16,"lowpass");}
  else if(name==="alert")tone(880,0.14,"triangle",0.07,880);
  else if(name==="roar"){tone(92,0.8,"sawtooth",0.13,58);tone(138,0.7,"square",0.05,74);noiseHit(0.7,300,0.12,"lowpass");}
  else if(name==="howl"){tone(420,0.9,"sine",0.09,760);tone(760,0.7,"sine",0.07,520,0.55);}
  else if(name==="dragon"){tone(64,1.5,"sawtooth",0.17,44);tone(96,1.3,"sawtooth",0.1,58);
    tone(192,1.1,"square",0.045,110);noiseHit(1.2,240,0.16,"lowpass");}
  else if(name==="breath"){noiseHit(1.9,1400,0.2,"bandpass");noiseHit(1.9,4200,0.1,"highpass",0.05);}
  else if(name==="slam"){tone(58,0.5,"sine",0.24,34);noiseHit(0.4,220,0.2,"lowpass");}
  else if(name==="sting")noiseHit(0.14,3200,0.12,"bandpass");
  else if(name==="swingE")noiseHit(0.16,1200,0.1,"bandpass");
  else if(name==="chime"){tone(1568,0.7,"sine",0.09);tone(2093,0.8,"sine",0.07,null,0.07);tone(2637,0.9,"sine",0.05,null,0.14);}
  else if(name==="gate"){tone(52,1.4,"sawtooth",0.07,40);noiseHit(1.2,180,0.1,"lowpass");
    for(var j=0;j<6;j++)noiseHit(0.08,900,0.06,"bandpass",j*0.2);}
  else if(name==="teleport"){for(var k=0;k<12;k++)tone(600+k*260,0.7,"sine",0.06,1200+k*420,k*0.06);
    noiseHit(1.4,3000,0.08,"highpass",0.1);}
  else if(name==="heal"){tone(1046,0.6,"sine",0.08);tone(1568,0.8,"sine",0.07,null,0.09);}
  else if(name==="step")noiseHit(0.07,300+Math.random()*160,0.05,"lowpass");
  else if(name==="jump"){noiseHit(0.14,700,0.08,"bandpass");}
  else if(name==="dummy"){noiseHit(0.1,700,0.16,"bandpass");tone(190,0.16,"triangle",0.08,120);}
  else if(name==="anvil"){var pf=(opt&&opt.pitch)||1; /* 鐵砧金屬音，連擊越高音越高 */
    noiseHit(0.09,3400*pf,0.2,"bandpass");tone(1560*pf,0.42,"sine",0.1,1420*pf);
    tone(2340*pf,0.3,"sine",0.06,2100*pf,0.015);tone(3120*pf,0.2,"sine",0.035,2800*pf,0.03);}
  else if(name==="iceCrack"){for(var ci=0;ci<7;ci++)tone(kernel.rr(2600,5600),0.28,"sine",0.05,kernel.rr(1400,2600),ci*0.045);
    noiseHit(0.35,4800,0.13,"highpass");noiseHit(0.5,900,0.08,"bandpass",0.05);}
  else if(name==="reel"){noiseHit(0.12,1800,0.07,"bandpass");tone(720,0.1,"triangle",0.04,980);}
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.initAudio = initAudio;
  if(typeof AudioSys!=="undefined")kernel.AudioSys=AudioSys;
  kernel.sfx = sfx;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ audio: synthesized wind, steel, chimes ============ */
AC = null;
kernel.soundOn = true;
kernel.windGain = null;
}

/* ══════════ 完整音訊系統（原創程序化 BGM／環境／語音，2026-12-15）══════════
* BGM 為原創和弦進行即時合成，無外部音檔、無版權問題。
* 適應式分層：探索 pad+旋律、夜間稀疏、戰鬥加鼓與緊張層（小節邊界切換）。
* NPC 語音：speechSynthesis zh-TW 優先，無可用語音降級程序化咕噥音。
* 社群共用 BGM（Discussion #340 BgmCrossfader，2026-12-16 整合）：unlock 時
* 動態載入 docs/shared/audio/bgm-player.js，借用 1 層四軌（town/plains/
* combat/boss，相對頁面路徑、不複製檔）依場景交叉淡化；共用成功後程序化
* 旋律/鼓靜音，僅夜間/室內 pad 低量疊加（music bus 0.12）。載入失敗或
* onFallback → 程序化全量 fallback（鎖定不重試，避免來回切換）。
* ?bgm=local 停用共用（對照測試，比照 sky-bridge ?sky=local）。
*/
const AudioSys = (() => {
const CFG = {floor:"055",stepDur:.30,padType:"sawtooth",leadType:"triangle",
 chords:[[50,53,57],[46,50,53],[48,52,55],[45,49,52]],
 melody:[62,0,0,65,0,69,0,0,65,0,62,0,60,0,0,0,58,0,0,62,0,65,0,0,69,0,65,0,62,0,0,0],
 night:k=>k.nightT||0, monsters:k=>k.monsters, extraCombat:k=>!!k.bossFightActive, playerPos:k=>k.player&&k.player.pos,
 emitters:[{x:-14,z:8,vol:.05,freq:3200,type:"bandpass",range:35,q:6,rate:1.8},
           {x:0,z:4,vol:.05,freq:700,type:"bandpass",range:40,rate:.8}],
 ambientEvent:(api,k)=>{ if(Math.random()<.5)api.note(88+Math.random()*8,api.ctx.currentTime,.25,.02,"square","ambient",.4); }};
let ctx=null, master=null, bus={}, verb=null, noiseBuf=null;
let started=false, step=0, nextT=0, timer=null, intensity=0, targetI=0, nightF=0;
let voiceOn=true, volume=0.9, lastGrunt=0, speaking=false;
/* ── 社群共用 BGM 狀態 ──
* 音軌路徑相對頁面（docs/demos/floor-055/ → ../floor-001/audio/）。
* 淡化（Discussion #340 建議）：fadeInMs=目標軌「進/入」值、fadeOutMs=來源軌
* 「離/出/脫」值 — town 進2200/離1400、plains 出城進1800/回城出1400、
* combat 入900/脫1500、boss 入1200（restart，脫比照 combat 1500）。 */
const BGM_MODULE_PATH="../../../../shared/audio/bgm-player.js";
const BGM_TRACKS={town:"../floor-001/audio/floor-001-town-beginnings.ogg",
plains:"../floor-001/audio/floor-001-emerald-plains.ogg",
combat:"../floor-001/audio/floor-001-field-combat.ogg",
boss:"../floor-001/audio/floor-001-boss-illfang.ogg"};
const BGM_FADES={town:{in:2200,out:1400},plains:{in:1800,out:1400},
combat:{in:900,out:1500},boss:{in:1200,out:1500}};
const BGM_DEBOUNCE_MS=1500;
/* 城內（town）範圍：城牆 x±48、z±36（world/walls-gates.js wallRun 座標：
* 北牆 z=-36、南牆 z=36、西/東牆 x=∓48，東西門 z -6.6..14.6、GATE_Z=4）。
* 遲滯帶 +6：已在 town 時走出城門 6 單位內仍 town，避免門口來回切換；
* 從 plains 回城須真正進牆內（|x|<=48 且 |z|<=36）才切 town。 */
const TOWN={x:48,z:36,hx:54,hz:42};
let bgm=null, bgmLoadPromise=null, bgmTimer=null;
let sharedActive=false, sharedFailed=false, bgmDisabled=false, bgmDisabledOverride=null;
let currentTrack=null, pendingTrack=null, pendingSince=0, lastDesired=null;
let musicDuck=.5; // music bus 目標增益：共用主奏時 .12（僅 pad 疊加），fallback .5
let bgmLoader=()=>import(BGM_MODULE_PATH);
try{ const s=JSON.parse(localStorage.getItem("sao-audio-"+CFG.floor)||"{}");
if(typeof s.voiceOn==="boolean")voiceOn=s.voiceOn;
if(typeof s.volume==="number")volume=Math.min(1,Math.max(0,s.volume));}catch(e){}
const save=()=>{ try{localStorage.setItem("sao-audio-"+CFG.floor,JSON.stringify({voiceOn,volume}))}catch(e){}};
const mf=m=>440*Math.pow(2,(m-69)/12);
function makeIR(sec,decay){ const len=Math.floor(ctx.sampleRate*sec),buf=ctx.createBuffer(2,len,ctx.sampleRate);
for(let c=0;c<2;c++){const d=buf.getChannelData(c);let last=0;
for(let i=0;i<len;i++){const w=Math.random()*2-1;last=last*.72+w*.28;d[i]=last*Math.pow(1-i/len,decay)}}
return buf;}
function unlock(existingCtx, existingMaster){
if(ctx){ if(ctx.state==="suspended")ctx.resume(); startMusic();
ensureBgmTimer(); loadSharedBgm(); return ctx;}
try{
ctx = existingCtx || new (window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"});
if(ctx.state==="suspended")ctx.resume();
master = ctx.createGain(); master.gain.value=volume;
const lim=ctx.createDynamicsCompressor();
lim.threshold.value=-12; lim.ratio.value=12; lim.attack.value=.002; lim.release.value=.2;
master.connect(lim); lim.connect(ctx.destination);
if(existingMaster){ try{existingMaster.disconnect()}catch(e){} existingMaster.connect(master);}
for(const n of ["music","sfx","ambient","voice"]){ bus[n]=ctx.createGain();
bus[n].gain.value=n==="music"?musicDuck:n==="ambient"?.6:1; bus[n].connect(master);}
verb=ctx.createConvolver(); verb.buffer=makeIR(2.4,2.6);
const vg=ctx.createGain(); vg.gain.value=.35; verb.connect(vg); vg.connect(master);
const len=ctx.sampleRate*2; noiseBuf=ctx.createBuffer(1,len,ctx.sampleRate);
const d=noiseBuf.getChannelData(0); for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
startAmbient(); startMusic(); buildPanel(); updateStatus();
ensureBgmTimer(); loadSharedBgm(); // 共用 BGM 非同步載入，成功前程序化先播
}catch(e){ ctx=null;}
return ctx;
}
function env(g,t,a,peak,dur){ g.gain.setValueAtTime(0,t);
g.gain.linearRampToValueAtTime(peak,t+a);
g.gain.exponentialRampToValueAtTime(.0001,t+dur);}
function note(midi,t,dur,peak,type,busName,verbSend,glide){
if(!ctx)return; const o=ctx.createOscillator(),g=ctx.createGain();
o.type=type||"sine"; o.frequency.setValueAtTime(mf(midi),t);
if(glide)o.frequency.exponentialRampToValueAtTime(mf(glide),t+dur);
env(g,t,.015,peak,dur); o.connect(g); g.connect(bus[busName||"music"]);
if(verbSend){const s=ctx.createGain();s.gain.value=verbSend;g.connect(s);s.connect(verb);}
o.start(t); o.stop(t+dur+.1);
}
function noise(t,dur,peak,fType,f0,f1,busName,q){
if(!ctx)return; const s=ctx.createBufferSource(); s.buffer=noiseBuf; s.loop=true;
const f=ctx.createBiquadFilter(); f.type=fType||"bandpass"; f.Q.value=q||1;
f.frequency.setValueAtTime(f0,t);
if(f1)f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);
const g=ctx.createGain(); env(g,t,.008,peak,dur);
s.connect(f); f.connect(g); g.connect(bus[busName||"sfx"]);
s.start(t,Math.random()*1.5); s.stop(t+dur+.1);
}
/* ── BGM 排程：lookahead，每小節 8 步（八分音符）── */
function computeTarget(){ // 夜晚/戰鬥/Boss 原始判定（pollState 與 BGM tick 共用）
let night=0, combat=false, boss=false;
try{
night = CFG.night(kernel)||0;
const ms = CFG.monsters(kernel)||[];
combat = ms.some(m=>m&&(m.state==="chase"||m.state==="attack"||(m.alert>0&&m.dead===0)));
boss = !!(CFG.extraCombat && CFG.extraCombat(kernel));
}catch(e){}
return {night, combat:combat||boss, boss};
}
function pollState(){
const t=computeTarget(); nightF=t.night; targetI=t.combat?1:0;
intensity += (targetI-intensity)*.25;
}
function scheduleStep(s,t){
const bar=(s/8|0)%CFG.chords.length, beat=s%8;
const chord=CFG.chords[bar], root=chord[0];
const night=nightF>.5, combat=intensity>.45;
const indoor=!!(kernel&&kernel.insideBuilding);
if(beat===0&&(!sharedActive||night||indoor)){ // pad 和弦（夜間更弱更長）
chord.forEach(m=>note(m+12,t,CFG.stepDur*8*(night?1.4:1),night?.028:.04,CFG.padType,"music",.5));
note(root,t,CFG.stepDur*8,.07,"triangle","music",.2); // bass
}
if(sharedActive)return; // 共用 BGM 主奏：旋律/琶音/鼓靜音，僅上方 pad 低量疊加
// 旋律：原創動機，夜間隔步
const mel=CFG.melody[s%CFG.melody.length];
if(mel &&!(night && beat%2===1))
note(mel+12,t,CFG.stepDur*1.8,night?.05:.075,CFG.leadType,"music",.6);
// 琶音層（探索）
if(!combat && beat%2===0)
note(chord[(s>>1)%chord.length]+24,t,CFG.stepDur,.028,"sine","music",.7);
// 戰鬥層：鼓 + 緊張低音
if(combat){
if(beat%2===0)noise(t,.09,.16,"lowpass",220,60,"music",.7); // kick
if(beat===2||beat===6)noise(t,.07,.07,"bandpass",1800,900,"music",1); // snare
if(beat%2===1)noise(t,.03,.03,"highpass",6000,null,"music",1); // hat
if(beat===0||beat===4)note(root-12,t,CFG.stepDur*2,.09,"sawtooth","music",.1);
if(beat===7)note(root+6,t,CFG.stepDur,.05,"sawtooth","music",.3); // 增四度緊張
}
}
function startMusic(){
if(!ctx||started)return; started=true;
nextT=ctx.currentTime+.1; step=0;
timer=setInterval(()=>{ if(!ctx)return;
if(step%8===0)pollState();
while(nextT<ctx.currentTime+.18){ scheduleStep(step,nextT); nextT+=CFG.stepDur; step++;}
},40);
}
/* ── 社群共用 BGM：場景判定（優先序 boss > combat > 室內/城內 town > 野外 plains）── */
function desiredTrackFor(s){ // 純函數供測試：s={boss,combat,inside,x,z,current}
if(s.boss)return "boss";
if(s.combat)return "combat";
if(s.inside)return "town";
const lim=s.current==="town"?{x:TOWN.hx,z:TOWN.hz}:{x:TOWN.x,z:TOWN.z}; // 城門遲滯帶
return (Math.abs(s.x)<=lim.x&&Math.abs(s.z)<=lim.z)?"town":"plains";
}
function currentDesired(){
const t=computeTarget();
let pos=null; try{pos=CFG.playerPos(kernel)}catch(e){}
return desiredTrackFor({boss:t.boss,combat:t.combat,
inside:!!(kernel&&kernel.insideBuilding),
x:pos?pos.x:0,z:pos?pos.z:0,current:currentTrack});
}
function switchTrack(id){
const from=currentTrack;
try{bgm.play(id,{fadeInMs:BGM_FADES[id].in,
fadeOutMs:from?BGM_FADES[from].out:BGM_FADES[id].in,restart:id==="boss"});}
catch(e){handleBgmFallback(e);return;}
if(!sharedActive){currentTrack=null;pendingTrack=null;return;} // play 同步觸發 onFallback
currentTrack=id; pendingTrack=null;
}
function bgmTick(now){ // 250ms 輪詢；切換防抖 1.5s（Boss 進入為硬事件，不防抖）
if(!sharedActive||!bgm)return;
now=(typeof now==="number")?now:performance.now();
const want=currentDesired(); lastDesired=want;
if(want===currentTrack){pendingTrack=null;return;}
if(want==="boss"){switchTrack("boss");return;}
if(pendingTrack!==want){pendingTrack=want;pendingSince=now;return;}
if(now-pendingSince>=BGM_DEBOUNCE_MS)switchTrack(want);
}
function ensureBgmTimer(){
if(bgmTimer||typeof setInterval==="undefined")return;
bgmTimer=setInterval(()=>bgmTick(),250);
}
function applyMusicDuck(){
musicDuck=sharedActive?.12:.5;
if(bus.music&&ctx)bus.music.gain.setTargetAtTime(musicDuck,ctx.currentTime,.4);
else if(bus.music)bus.music.gain.value=musicDuck;
}
function applyBgmVolume(){ // HUD 音量連動共用 BGM；0 → 靜音
if(!bgm||!sharedActive)return;
try{
if(bgm.setMasterVolume)bgm.setMasterVolume(volume);
if(bgm.setMuted)bgm.setMuted(volume===0);
}catch(e){}
}
function handleBgmFallback(reason){ // 載入失敗/onFallback → 程序化全量接手（鎖定不重試）
if(sharedFailed&&!sharedActive)return;
sharedFailed=true; sharedActive=false; currentTrack=null; pendingTrack=null;
applyMusicDuck(); // music bus 回 .5，scheduleStep 恢復旋律/鼓
if(bgm&&bgm.setMuted){try{bgm.setMuted(true)}catch(e){}} // 防共用殘響與程序化雙打
console.info("[bgm] shared BGM unavailable, procedural fallback:",
reason&&reason.message?reason.message:reason);
}
function isBgmDisabledSearch(search){return /[?&]bgm=local\b/.test(search||"");}
function isBgmDisabled(){
if(bgmDisabledOverride!==null)return bgmDisabledOverride;
return typeof location!=="undefined"&&isBgmDisabledSearch(location.search);
}
function loadSharedBgm(){
if(bgm||bgmLoadPromise||sharedFailed)return bgmLoadPromise;
if(isBgmDisabled()){bgmDisabled=true;return null;}
bgmLoadPromise=(async()=>{
try{
const mod=await bgmLoader();
const Ctor=mod&&(mod.BgmCrossfader||mod.default);
if(!Ctor)throw new Error("BgmCrossfader export missing");
bgm=new Ctor({tracks:BGM_TRACKS,onFallback:handleBgmFallback,defaultVolume:volume});
if(sharedFailed)return; // 建構同步觸發 onFallback
sharedActive=true; applyMusicDuck();
if(bgm.unlock)bgm.unlock();
if(!sharedActive)return; // unlock 同步觸發 onFallback（handler 已還原 duck）
applyBgmVolume();
const first=currentDesired(); lastDesired=first;
switchTrack(first); // 出生城內 → town fadeIn 2200
if(sharedActive)console.info("[bgm] shared BGM active, track",currentTrack);
}catch(e){handleBgmFallback(e);}
finally{bgmLoadPromise=null;}
})();
return bgmLoadPromise;
}
function resetBgm(){ // 測試用：清共用 BGM 狀態（正式流程不呼叫）
bgm=null; bgmLoadPromise=null; sharedActive=false; sharedFailed=false;
bgmDisabled=false; bgmDisabledOverride=null;
currentTrack=null; pendingTrack=null; lastDesired=null;
bgmLoader=()=>import(BGM_MODULE_PATH); applyMusicDuck();
}
/* ── 環境音源：依距離衰減＋聲像 ── */
const emitters=[];
function startAmbient(){
CFG.emitters.forEach(e=>{
const s=ctx.createBufferSource(); s.buffer=noiseBuf; s.loop=true; s.playbackRate.value=e.rate||1;
const f=ctx.createBiquadFilter(); f.type=e.type; f.frequency.value=e.freq; f.Q.value=e.q||.8;
const g=ctx.createGain(); g.gain.value=0;
let out=g;
if(ctx.createStereoPanner){ const p=ctx.createStereoPanner(); g.connect(p); p.connect(bus.ambient); out=p; emitters.push({...e,gain:g,pan:p});}
else { g.connect(bus.ambient); emitters.push({...e,gain:g,pan:null});}
s.connect(f); f.connect(g); s.start(Math.random());
});
setInterval(()=>{ if(!ctx)return; const p=CFG.playerPos(kernel); if(!p)return;
emitters.forEach(e=>{ const dx=e.x-p.x,dz=e.z-p.z,dist=Math.hypot(dx,dz);
const v=e.vol*Math.max(0,1-dist/(e.range||45));
e.gain.gain.setTargetAtTime(v,ctx.currentTime,.4);
if(e.pan)e.pan.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,dx/30)),ctx.currentTime,.4);
});
// 偶發環境事件：鍛造敲擊／市集鈴／水滴（依層）
if(CFG.ambientEvent && Math.random()<.3)CFG.ambientEvent(api,kernel);
},700);
}
/* ── NPC 語音 ── */
function voiceParams(name,title){
const s=(name||"")+(title||"");
if(/露露|少女|女孩|玲音|琉璃|小/.test(s))return{pitch:1.5,rate:1.05};
if(/婆|奶奶|老婦/.test(s))return{pitch:.9,rate:.88};
if(/爺|長老|老|石匠|鐵匠|布洛克/.test(s))return{pitch:.65,rate:.9};
if(/守衛|騎士|隊長|門衛|士兵/.test(s))return{pitch:.8,rate:.95};
if(/商|販|奧黛特|嘉蓮/.test(s))return{pitch:1.15,rate:1.02};
return{pitch:1.0,rate:1.0};
}
function pickVoice(){
try{ const vs=speechSynthesis.getVoices()||[];
return vs.find(v=>/zh[-_]TW/i.test(v.lang))||vs.find(v=>/^zh/i.test(v.lang))||null;
}catch(e){ return null;}
}
function mumble(text,params){ // 無 TTS 語音降級：formant 咕噥
if(!ctx)return; const n=Math.min(14,Math.max(3,Math.ceil(text.length/3)));
const base=140*params.pitch;
for(let i=0;i<n;i++){ const t=ctx.currentTime+i*.13;
const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();
o.type="sawtooth"; o.frequency.setValueAtTime(base*(0.92+Math.random()*.16),t);
f.type="bandpass"; f.frequency.value=500+Math.random()*700; f.Q.value=6;
env(g,t,.02,.05,.11); o.connect(f); f.connect(g); g.connect(bus.voice);
o.start(t); o.stop(t+.14);}
}
function speak(text,name,title){
if(!voiceOn||!text)return;
const clean=String(text).replace(/[「」『』（）()]/g,"").trim();
if(!clean)return;
const params=voiceParams(name,title);
stopVoice();
const v=pickVoice();
if(v && window.speechSynthesis){
try{ const u=new SpeechSynthesisUtterance(clean);
u.voice=v; u.lang=v.lang; u.pitch=params.pitch; u.rate=params.rate; u.volume=Math.min(1,volume+.1);
speaking=true; u.onend=u.onerror=()=>{speaking=false};
speechSynthesis.speak(u); return;
}catch(e){}
}
speaking=true; mumble(clean,params);
setTimeout(()=>{speaking=false},Math.min(4000,clean.length*160));
}
function stopVoice(){ try{ if(window.speechSynthesis)speechSynthesis.cancel();}catch(e){} speaking=false;}
/* ── 主角短喝聲（克制、節流）── */
function grunt(kind){
if(!ctx)return; const now=performance.now();
if(now-lastGrunt<700)return; lastGrunt=now;
const t=ctx.currentTime;
const base=kind==="hurt"?150:kind==="jump"?210:185;
const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();
o.type="sawtooth";
o.frequency.setValueAtTime(base,t);
o.frequency.exponentialRampToValueAtTime(base*(kind==="hurt"?.7:1.25),t+.14);
f.type="bandpass"; f.frequency.value=700; f.Q.value=4;
env(g,t,.015,.045,.15); o.connect(f); f.connect(g); g.connect(bus.voice);
o.start(t); o.stop(t+.18);
}
function jingle(){ if(!ctx)return; const t=ctx.currentTime;
[72,76,79,84].forEach((m,i)=>note(m,t+i*.11,.5,.07,"triangle","sfx",.6));}
function setVolume(v){ volume=Math.min(1,Math.max(0,v)); save();
if(master)master.gain.setTargetAtTime(volume,ctx.currentTime,.05);
applyBgmVolume(); updateStatus();}
function setVoiceOn(on){ voiceOn=!!on; if(!voiceOn)stopVoice(); save(); updateStatus();}
/* ── HUD 音訊面板：音量＋語音開關＋狀態 ── */
let panel=null,statusEl=null;
function buildPanel(){
if(panel||typeof document==="undefined")return;
panel=document.createElement("div");
panel.style.cssText="position:fixed;right:10px;bottom:10px;z-index:60;display:flex;gap:8px;align-items:center;background:rgba(10,16,28,.72);color:#e8f2ff;padding:6px 10px;border-radius:10px;font:12px system-ui;backdrop-filter:blur(4px)";
panel.innerHTML='<span id="saoAudStatus">🔊</span>'+
'<label>音量 <input id="saoAudVol" type="range" min="0" max="100" value="'+Math.round(volume*100)+'" style="width:70px;vertical-align:middle"></label>'+
'<button id="saoAudVoice" style="background:none;border:1px solid #5b7aa6;color:#e8f2ff;border-radius:6px;padding:2px 8px;cursor:pointer"></button>';
document.body.appendChild(panel);
statusEl=panel.querySelector("#saoAudStatus");
panel.querySelector("#saoAudVol").addEventListener("input",e=>setVolume(e.target.value/100));
panel.querySelector("#saoAudVoice").addEventListener("click",e=>{setVoiceOn(!voiceOn);e.currentTarget.blur();});
updateStatus();
}
function updateStatus(){
if(!panel)return;
if(statusEl)statusEl.textContent=volume===0?"🔇":"🔊 BGM";
const b=panel.querySelector("#saoAudVoice");
if(b)b.textContent="語音："+(voiceOn?"開":"關");
}
const api={unlock,speak,stopVoice,grunt,jingle,setVolume,setVoiceOn,
get ctx(){return ctx},get started(){return started},get voiceOn(){return voiceOn},
get volume(){return volume},get intensity(){return intensity},note,noise,
get bgmState(){return {sharedActive,sharedFailed,disabled:bgmDisabled,
currentTrack,pendingTrack,desiredTrack:lastDesired,volume,muted:volume===0,
musicDuck,town:{...TOWN}}},
_test:{scheduleStep,pollState,voiceParams,pickVoice,desiredTrackFor,bgmTick,
loadSharedBgm,computeTarget,isBgmDisabledSearch,resetBgm,
setBgmLoader:fn=>{bgmLoader=fn},setBgmDisabled:v=>{bgmDisabledOverride=v},
BGM_TRACKS,BGM_FADES,BGM_DEBOUNCE_MS,TOWN}};
return api;
})();
if(kernel)kernel.AudioSys=AudioSys;

