/**
 * 第 56 層 帕尼村與巨樹古道 — 程序化音效
 * 職責：風、蟲鳴、鋼鐵聲與原創搖籃曲
 * 來源：原單檔 index.html 第 4819–4946 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：LULU, V3, __yield, clamp, groundH, rng, rr, snake, spawnNote, sstep
 * 匯出（kernel 共享）：AU, SFX, audioInit, audioTick, playLullaby
 * 共用 BGM（Discussion #340 BgmCrossfader）：AudioSys.unlock 時動態載入
 *   ../../../../shared/audio/bgm-player.js（比照 sky-bridge），音軌用相對
 *   頁面的 ../floor-001/audio/*.ogg（不複製音檔）；載入失敗/onFallback/
 *   ?bgm=local → 程序化 BGM 全量 fallback。露露搖籃曲播放時共用 BGM
 *   ducking（setIntensity .25，結束恢復；亦可手動 api.duckBgm(on)）。
 */

let kernel;
let now, LULLABY;



/* 共用音效（shared/audio/sfx-player.js＋第 1 層 global OGG，CC BY-SA 4.0）：
   戰鬥/UI/腳步換共用包；creak/roar/bark/chirp/bird/bell/echo/搖籃曲/蟲鳴鳥鳴與 TTS 保留自製。
   未載入或載入失敗時 play() 回 false，各方法照原程序化合成 fallback。 */
const SHARED_SFX_MAP_056 = {
  swoosh: "combat-slash-steel.ogg", swooshHeavy: "combat-skill-charge.ogg",
  clang: "combat-parry-clang.ogg",
  stepStone: ["footstep-stone-01.ogg","footstep-stone-02.ogg","footstep-stone-03.ogg"],
  stepWood: ["footstep-wood-01.ogg","footstep-wood-02.ogg","footstep-wood-03.ogg"],
  stepGrass: ["footstep-grass-01.ogg","footstep-grass-02.ogg","footstep-grass-03.ogg"],
  land: "land-grass.ogg", jump: "../jump_whoosh.ogg", airdash: "combat-switch-dash.ogg",
  dashDenied: "ui-action-denied.ogg", shatter: "sys-polygon-shatter.ogg",
  ui: "ui-button-click.ogg", hurt: "combat-impact-blunt.ogg", alert: "quest-update.ogg",
  pickup: "item-pickup.ogg", coin: "item-pickup.ogg",
  chisel: "craft-anvil-strike.ogg", success: "sys-level-up.ogg",
};
let sharedSfx56 = null;
function initSharedSfx56() {
  if (sharedSfx56) return;
  import("../../../../shared/audio/sfx-player.js").then(({ createSharedSfx }) => {
    sharedSfx56 = createSharedSfx({
      map: SHARED_SFX_MAP_056,
      getContext: () => kernel.AU.ctx,
      getDestination: () => kernel.AU.master,
      isEnabled: () => kernel.AU.on,
      getVolume: () => 1, // 主音量由 AudioSys master gain 統一控制（AU.master 已串入），避免滑桿倍率乘兩次
    });
    kernel.sharedSfx = sharedSfx56;
    sharedSfx56.preload();
  }).catch(() => { /* 載入失敗：全程程序化 fallback */ });
}
const playShared56 = (name, opt) => !!(sharedSfx56 && sharedSfx56.play(name, opt));

function audioInit(){
  if(kernel.AU.ctx){if(kernel.AU.ctx.state==="suspended")kernel.AU.ctx.resume();return}
  try{
    const ctx=kernel.AU.ctx=new (window.AudioContext||window.webkitAudioContext)();
    kernel.AU.master=ctx.createGain();kernel.AU.master.gain.value=.9;kernel.AU.master.connect(ctx.destination);
    const ir=ctx.createBuffer(2,ctx.sampleRate*2.6,ctx.sampleRate);
    for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);
      for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.6)}
    kernel.AU.verb=ctx.createConvolver();kernel.AU.verb.buffer=ir;
    kernel.AU.verbGain=ctx.createGain();kernel.AU.verbGain.gain.value=.5;
    kernel.AU.verb.connect(kernel.AU.verbGain);kernel.AU.verbGain.connect(kernel.AU.master);
    const nb=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const nd=nb.getChannelData(0);let last=0;
    for(let i=0;i<nd.length;i++){const w=Math.random()*2-1;last=(last+.035*w)/1.035;nd[i]=last*3.2}
    kernel.AU.noise=nb;
    const wind=ctx.createBufferSource();wind.buffer=nb;wind.loop=true;
    kernel.AU.windFilter=ctx.createBiquadFilter();kernel.AU.windFilter.type="bandpass";
    kernel.AU.windFilter.frequency.value=420;kernel.AU.windFilter.Q.value=.55;
    kernel.AU.windGain=ctx.createGain();kernel.AU.windGain.gain.value=.14;
    wind.connect(kernel.AU.windFilter);kernel.AU.windFilter.connect(kernel.AU.windGain);kernel.AU.windGain.connect(kernel.AU.master);
    wind.start();
    const hiss=ctx.createBufferSource();hiss.buffer=nb;hiss.loop=true;hiss.playbackRate.value=1.7;
    const hf=ctx.createBiquadFilter();hf.type="highpass";hf.frequency.value=2600;
    kernel.AU.hissGain=ctx.createGain();kernel.AU.hissGain.gain.value=.012;
    hiss.connect(hf);hf.connect(kernel.AU.hissGain);kernel.AU.hissGain.connect(kernel.AU.master);hiss.start();
    initSharedSfx56();
    if(kernel.AudioSys)kernel.AudioSys.unlock(ctx,kernel.AU.master);
  }catch(e){kernel.AU.ctx=null}
}

function env(g,t,a,peak,dur){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur)}

function tone(freq,t,dur,peak,type,verb,glide){
  if(!kernel.AU.ctx||!kernel.AU.on)return;const ctx=kernel.AU.ctx;
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(freq,t);
  if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+dur);
  env(g,t,.012,peak,dur);o.connect(g);g.connect(kernel.AU.master);
  if(verb!==false)g.connect(kernel.AU.verb);
  o.start(t);o.stop(t+dur+.1);
}

function noiseHit(t,dur,peak,fType,f0,f1,q){
  if(!kernel.AU.ctx||!kernel.AU.on)return;const ctx=kernel.AU.ctx;
  const s=ctx.createBufferSource();s.buffer=kernel.AU.noise;s.loop=true;
  s.playbackRate.value=kernel.rr(.9,1.25);
  const f=ctx.createBiquadFilter();f.type=fType||"bandpass";f.Q.value=q||1;
  f.frequency.setValueAtTime(f0,t);
  if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const g=ctx.createGain();env(g,t,.008,peak,dur);
  s.connect(f);f.connect(g);g.connect(kernel.AU.master);g.connect(kernel.AU.verb);
  s.start(t,kernel.rr(0,2));s.stop(t+dur+.1);
}

function playLullaby(){
  if(!kernel.AU.ctx)return;
  if(now()<kernel.AU.lullabyEnd-.5)return; /* 防重入：上一首還在播就不疊音軌（noteQueue 保留） */
  const t0=now()+.15,beat=.62;
  kernel.AU.lullabyEnd=t0+48*beat;kernel.AU.noteQueue=[];
  /* 共用 BGM ducking：搖籃曲一開始就降（防重入 return 在上方，重入不重複
     duck/不延長）；結束以 lullabyEnd 比對恢復，AudioSys 的 bgmPoll 亦會
     依 AU.lullabyEnd 自動偵測恢復（雙保險，timer 被節流也不卡住）。 */
  const lullabyEndAt=kernel.AU.lullabyEnd;
  try{ if(kernel.AudioSys&&kernel.AudioSys.duckBgm)kernel.AudioSys.duckBgm(true,"lullaby"); }catch(e){}
  const duckTimer=setTimeout(()=>{ try{
    if(kernel.AU.lullabyEnd===lullabyEndAt&&kernel.AudioSys&&kernel.AudioSys.duckBgm)
      kernel.AudioSys.duckBgm(false,"lullaby");
  }catch(e){} },Math.max(0,(lullabyEndAt-now())*1000));
  if(duckTimer&&duckTimer.unref)duckTimer.unref();
  LULLABY.forEach(n=>{
    const t=t0+n[0]*beat,f=440*Math.pow(2,(n[1]-69)/12);
    if(kernel.AU.on){
      tone(f,t,2.4,.17,"sine");tone(f*3,t,.7,.035,"sine");tone(f*2,t,1.1,.05,"sine");
      tone(f/2,t,2.8,.05,"triangle");
    }
    kernel.AU.noteQueue.push(t);
  });
  [[0,50,57,62],[12,47,54,62],[24,45,52,57],[36,50,57,62]].forEach(ch=>{
    const t=t0+ch[0]*beat;
    ch.slice(1).forEach(m=>{const f=440*Math.pow(2,(m-69)/12);
      if(kernel.AU.on){tone(f,t,7.6,.045,"triangle");tone(f*2,t,7,.014,"sine")}})});
}

function audioTick(time,night,playerPos){
  if(!kernel.AU.ctx)return;
  const gust=.5+.5*Math.sin(time*.23)+.3*Math.sin(time*.071+2);
  const canyon=kernel.sstep(-30,-55,playerPos.x);
  kernel.AU.windGain.gain.value=kernel.AU.on?(.07+gust*.085+canyon*.09):0;
  kernel.AU.windFilter.frequency.value=340+gust*330+canyon*260;
  kernel.AU.hissGain.gain.value=kernel.AU.on?(.006+gust*.012):0;
  const dSnake=playerPos.distanceTo(kernel.snake.headPos);
  const crickets=night>.55&&dSnake>40&&kernel.snake.dead===0?1:(night>.55&&kernel.snake.dead>0?1:0);
  if(kernel.AU.on&&crickets&&time>kernel.AU.nextChirp){
    kernel.AU.nextChirp=time+kernel.rr(.14,.6);
    kernel.SFX.chirp(.028*night*kernel.clamp((dSnake-36)/30,.15,1));
  }
  if(kernel.AU.on&&night<.35&&time>kernel.AU.nextBird){kernel.AU.nextBird=time+kernel.rr(3,9);if(dSnake>44)kernel.SFX.bird()}
  while(kernel.AU.noteQueue.length&&now()>=kernel.AU.noteQueue[0]){
    kernel.AU.noteQueue.shift();
    kernel.spawnNote(new kernel.V3(kernel.LULU.x,kernel.groundH(kernel.LULU.x,kernel.LULU.z)+1.5,kernel.LULU.z));
    if(kernel.rng()>.5)kernel.spawnNote(kernel.snake.headPos.clone().add(new kernel.V3(kernel.rr(-2,2),1.6,kernel.rr(-2,2))));
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.audioInit = audioInit;
  if(typeof AudioSys!=="undefined")kernel.AudioSys=AudioSys;
  kernel.playLullaby = playLullaby;
  kernel.audioTick = audioTick;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ procedural audio: wind, crickets, steel, an original lullaby ══════════ */
kernel.AU = {ctx:null,on:true,windGain:null,windFilter:null,nextChirp:0,nextBird:0,lullabyEnd:0,noteQueue:[]};

now = ()=>kernel.AU.ctx?kernel.AU.ctx.currentTime:0;

kernel.SFX = {
  swoosh(heavy){if(kernel.AudioSys)kernel.AudioSys.grunt("attack");if(playShared56(heavy?"swooshHeavy":"swoosh"))return;noiseHit(now(),heavy?.34:.24,heavy?.5:.34,"bandpass",heavy?900:1500,heavy?240:420,1.6);
    tone(heavy?196:262,now(),.22,.05,"triangle",true,heavy?130:175)},
  clang(big){if(playShared56("clang",{pitch:big?.8:1}))return;const t=now();[big?392:587,big?587:880,big?987:1318,1568,2093].forEach((f,i)=>
      tone(f*kernel.rr(.995,1.005),t,1.1-i*.16,(big?.22:.15)/(i+1),"triangle"));
    noiseHit(t,.12,.4,"highpass",3200,null,.7)},
  straw(){noiseHit(now(),.2,.42,"bandpass",900,300,.8);tone(98,now(),.18,.16,"sine",true,70)},
  step(run,surface){if(playShared56(surface==="stone"?"stepStone":surface==="wood"?"stepWood":"stepGrass",{gain:run?.95:.7}))return;const f=surface==="stone"?760:surface==="wood"?480:run?520:400;noiseHit(now(),.09,run?.14:.08,"lowpass",f,null,.6)},
  land(){if(playShared56("land"))return;noiseHit(now(),.16,.3,"lowpass",340,null,.6);tone(72,now(),.2,.14,"sine",true,54)},
  jump(){if(kernel.AudioSys)kernel.AudioSys.grunt("jump");if(playShared56("jump"))return;noiseHit(now(),.14,.1,"bandpass",500,900,.8)},
  airdash(){if(playShared56("airdash"))return;const t=now();noiseHit(t,.34,.3,"bandpass",2400,520,1.1);
    noiseHit(t,.2,.14,"highpass",3600,null,.7);tone(1046,t,.3,.06,"sine",true,1568);
    tone(1568,t+.05,.34,.045,"sine",true,2093)},
  dashDenied(){if(playShared56("dashDenied"))return;const t=now();tone(233,t,.17,.075,"triangle",true,174);
    noiseHit(t,.1,.06,"bandpass",620,340,1.4)},
  creak(){const t=now();tone(64,t,1.5,.13,"sawtooth",true,47);tone(96,t+.1,1.2,.06,"sawtooth",true,71);
    noiseHit(t,1.3,.07,"bandpass",300,180,2.4)},
  roar(){const t=now();tone(55,t,1.7,.4,"sawtooth",true,38);tone(82.5,t+.05,1.5,.22,"sawtooth",true,57);
    tone(110,t+.1,1.2,.12,"square",true,74);noiseHit(t,1.6,.3,"lowpass",700,180,.7)},
  shatter(){if(playShared56("shatter"))return;const t=now();for(let i=0;i<16;i++)tone(kernel.rr(1400,4200),t+kernel.rr(0,.5),kernel.rr(.4,1.1),.07,"sine");
    noiseHit(t,.5,.3,"highpass",2400,null,.6);tone(523,t+.15,1.6,.12,"sine");tone(784,t+.3,1.8,.1,"sine")},
  ui(){if(playShared56("ui"))return;tone(880,now(),.35,.09,"sine");tone(1318,now()+.06,.45,.07,"sine")},
  hurt(big){if(kernel.AudioSys)kernel.AudioSys.grunt("hurt");if(playShared56("hurt",{pitch:big?.8:1}))return;noiseHit(now(),big?.28:.18,big?.42:.28,"lowpass",big?420:620,null,.7);
    tone(big?82:110,now(),.28,.18,"sine",true,big?55:76)},
  alert(){if(playShared56("alert"))return;tone(1174,now(),.18,.055,"sine");tone(1568,now()+.07,.22,.045,"sine")},
  bark(){const t=now();tone(196,t,.13,.13,"sawtooth",true,130);
    noiseHit(t,.12,.16,"bandpass",760,380,1.2)},
  pickup(){if(kernel.AudioSys)kernel.AudioSys.jingle();if(playShared56("pickup"))return;tone(784,now(),.3,.08,"sine");tone(1174,now()+.07,.42,.07,"sine");
    tone(1568,now()+.14,.55,.05,"sine")},
  chirp(vol){const t=now();for(let i=0;i<4;i++)tone(4300+kernel.rr(-200,300),t+i*.07,.05,vol,"sine",false)},
  bell(big){const t=now(),base=big?196:262;
    [1,1.5,2.02,2.74,3.76].forEach((m,i)=>tone(base*m,t,3.2-i*.4,.2/(i+1),"sine"));
    noiseHit(t,.08,.12,"bandpass",1800,900,2)},
  coin(){if(playShared56("coin"))return;const t=now();tone(1568,t,.16,.09,"sine",false);tone(2093,t+.06,.28,.08,"sine",false);
    tone(2637,t+.12,.34,.05,"sine",false)},
  splash(big){const t=now();noiseHit(t,big?.7:.4,big?.3:.18,"bandpass",900,320,.7);
    tone(392,t+.05,.5,.05,"sine",true,196)},
  chisel(perfect){if(playShared56("chisel",{pitch:perfect?1.25:1}))return;const t=now();noiseHit(t,.07,.32,"highpass",3600,null,.8);
    tone(perfect?1318:880,t,.34,.1,"triangle");if(perfect)tone(1975,t+.05,.5,.07,"sine")},
  success(){if(playShared56("success"))return;const t=now();[523,659,784,1046].forEach((f,i)=>tone(f,t+i*.09,.7,.09,"triangle"))},
  crank(){const t=now();tone(110,t,.22,.06,"sawtooth",true,82);
    noiseHit(t,.18,.08,"bandpass",420,260,2.2)},
  echo(){const t=now();[659,784,659].forEach((f,i)=>tone(f,t+i*.42,1.6,.07,"sine"))},
  bird(){const t=now(),f=kernel.rr(2200,3100);
    tone(f,t,.14,.05,"sine",true,f*1.24);tone(f*1.12,t+.18,.11,.045,"sine",true,f*.94);
    if(kernel.rng()>.5)tone(f*1.3,t+.36,.16,.04,"sine",true,f*1.05)},
};

/* 「鐵甲大蛇也會睡」— original pentatonic music-box lullaby, D major */
LULLABY = [[0,74],[1,71],[2,69],[3,71],[4,74],[6,76],[7,74],[8,71],[9,69],[10,66],
  [12,69],[13,71],[14,74],[15,71],[16,69],[18,66],[19,64],[20,66],[21,69],[22,62],
  [24,74],[25,76],[26,78],[27,76],[28,74],[30,71],[31,74],[32,71],[33,69],[34,71],
  [36,69],[37,66],[38,64],[39,66],[40,62],[44,69],[45,66],[46,62]];


await kernel.__yield();
}

/* ══════════ 完整音訊系統（原創程序化 BGM／環境／語音，2026-12-15）══════════
* BGM 為原創和弦進行即時合成，無外部音檔、無版權問題。
* 適應式分層：探索 pad+旋律、夜間稀疏、戰鬥加鼓與緊張層（小節邊界切換）。
* NPC 語音：speechSynthesis zh-TW 優先，無可用語音降級程序化咕噥音。
*/
const AudioSys = (() => {
const CFG = {floor:"056",stepDur:.36,padType:"triangle",leadType:"sine",
 chords:[[50,54,57],[47,50,54],[45,49,52],[43,47,50]],
 melody:[74,0,71,0,69,0,71,0,74,0,76,74,71,0,0,0,69,0,71,0,74,0,71,0,69,0,66,0,62,0,0,0],
 night:k=>k.night||0, monsters:k=>k.creatures, playerPos:k=>k.P&&k.P.pos,
 extraCombat:k=>!!((k.snake&&k.snake.alert>0&&k.snake.dead===0)||k.bossCombat),
 emitters:[{x:0,z:0,vol:.05,freq:650,type:"bandpass",range:45,rate:.75},
           {x:-40,z:0,vol:.07,freq:500,type:"lowpass",range:55,rate:.6}]};
let ctx=null, master=null, bus={}, verb=null, noiseBuf=null;
let started=false, step=0, nextT=0, timer=null, intensity=0, targetI=0, nightF=0;
let voiceOn=true, volume=0.9, lastGrunt=0, speaking=false;
try{ const s=JSON.parse(localStorage.getItem("sao-audio-"+CFG.floor)||"{}");
if(typeof s.voiceOn==="boolean")voiceOn=s.voiceOn;
if(typeof s.volume==="number")volume=Math.min(1,Math.max(0,s.volume));}catch(e){}
const save=()=>{ try{localStorage.setItem("sao-audio-"+CFG.floor,JSON.stringify({voiceOn,volume}))}catch(e){}};
const mf=m=>440*Math.pow(2,(m-69)/12);
/* ── 共用 BGM（Discussion #340 BgmCrossfader）──
   音軌相對頁面（docs/demos/floor-056/ 的 sibling floor-001），不複製音檔。
   村莊判定：帕尼村中心 (0,0)（config WALL_R=36、loop/npc-ai 既有 inVillage
   = hypot(x,z)<36；出生點 (-15.5,3.2)、房屋群半徑 ≲28、井 (-10,8.5) 皆在內；
   驛站 (43,19.5)/峽谷 x<-36/巨樹 (-24,-80) 在外 → plains）。
   遲滯：進入 town <34m、離開 >38m，避免在牆邊來回切歌。 */
const BGM_TRACKS={
 town:"../floor-001/audio/floor-001-town-beginnings.ogg",
 plains:"../floor-001/audio/floor-001-emerald-plains.ogg",
 combat:"../floor-001/audio/floor-001-field-combat.ogg",
 boss:"../floor-001/audio/floor-001-boss-illfang.ogg"};
const BGM_FADES={ // fadeInMs/fadeOutMs（boss 僅指定 fadeIn 1200，fadeOut 取 1400）
 town:{fadeInMs:2200,fadeOutMs:1400},plains:{fadeInMs:1800,fadeOutMs:1400},
 combat:{fadeInMs:900,fadeOutMs:1500},boss:{fadeInMs:1200,fadeOutMs:1400}};
const TOWN={x:0,z:0,enterR:34,exitR:38};
let bgm=null,sharedActive=false,sharedFailed=false,bgmTried=false,bgmLoading=false;
let bgmMode="idle",currentTrack=null,pendingTrack=null,pendingSince=0;
let inTownState=true,indoorF=false,lastBgmError=null,lastBgmPoll=0;
let manualDuck=false,lullabyDuck=false,duckApplied=false;
function townAt(pos,wasTown){
 if(!pos)return !!wasTown;
 const d=Math.hypot(pos.x-TOWN.x,pos.z-TOWN.z);
 return wasTown?d<=TOWN.exitR:d<TOWN.enterR;
}
function bgmDesired(s){ // 純判定：boss > combat/snake > town > plains（峽谷野外）
 if(s.bossCombat)return "boss";
 if(s.combat||(s.snakeAlert>0&&!s.snakeDead))return "combat";
 return s.inTown?"town":"plains";
}
function bgmHoldMs(from,to){ // 防抖：desired 須持續這麼久才切（boss 立即、進戰鬥快、離戰鬥/換區慢）
 if(to==="boss")return 0;
 if(to==="combat")return 500;
 if(from==="combat"||from==="boss")return 4000;
 return 2500;
}
function readBgmState(){
 const k=kernel||{},pos=CFG.playerPos(k)||{x:0,z:0};
 const ms=CFG.monsters(k)||[];
 const combat=ms.some(m=>m&&(m.state==="chase"||m.state==="attack"||(m.alert>0&&m.dead===0)));
 let indoor=false;
 try{ indoor=!!(k.buildingAt&&k.buildingAt(pos.x,pos.z,pos.y)); }catch(e){}
 const lullaby=!!(k.AU&&k.AU.ctx&&k.AU.lullabyEnd>k.AU.ctx.currentTime);
 return {pos,combat,bossCombat:!!k.bossCombat,
  snakeAlert:(k.snake&&k.snake.alert)||0,snakeDead:!!(k.snake&&k.snake.dead>0),
  indoor,lullaby};
}
function applyMusicBus(){ // 共用成功：程序化只留低量 pad 疊加；fallback 恢復全量
 if(!bus.music)return;
 const v=sharedActive?.12:.5;
 if(ctx)bus.music.gain.setTargetAtTime(v,ctx.currentTime,.3);else bus.music.gain.value=v;
}
function applyVolumeToBgm(){ // HUD 音量連動；0 → mute；fallback 後不解除 shared mute
 if(!bgm)return;
 try{
  const duckViaVolume=duckApplied&&typeof bgm.setIntensity!=="function";
  if(bgm.setMasterVolume)bgm.setMasterVolume(duckViaVolume?volume*.25:volume);
  if(bgm.setMuted)bgm.setMuted(volume===0||sharedFailed);
 }catch(e){}
}
function applyDuck(){ // 搖籃曲/手動 duck：setIntensity .25（無此法改 master 暫降），結束恢復 1
 const want=manualDuck||lullabyDuck;
 if(!bgm||want===duckApplied)return;
 try{
  if(typeof bgm.setIntensity==="function")bgm.setIntensity(want?.25:1);
  else{ duckApplied=want; applyVolumeToBgm(); return; }
  duckApplied=want;
 }catch(e){}
}
function duckBgm(on,source){ // api.duckBgm(on) 手動；source="lullaby" 為搖籃曲自動（互不覆蓋）
 if(source==="lullaby")lullabyDuck=!!on;else manualDuck=!!on;
 applyDuck();
}
function bgmFallback(reason){ // 載入失敗/onFallback：程序化全量接手，shared 靜音防疊音
 sharedActive=false;sharedFailed=true;bgmMode="fallback";
 lastBgmError=String((reason&&reason.message)||reason||"onFallback");
 currentTrack=null;pendingTrack=null;
 try{ if(bgm&&bgm.setMuted)bgm.setMuted(true); }catch(e){}
 applyMusicBus();updateStatus();
 if(typeof console!=="undefined")console.info("[bgm-056] shared BGM unavailable, procedural fallback:",lastBgmError);
}
function switchTrack(id){ // 只在 desired!==current 時呼叫 → boss restart 僅進入時
 const f=BGM_FADES[id],opts={fadeInMs:f.fadeInMs,fadeOutMs:f.fadeOutMs};
 if(id==="boss")opts.restart=true;
 try{
  const r=bgm.play(id,opts);
  if(r&&r.catch)r.catch(e=>bgmFallback(e));
  currentTrack=id;pendingTrack=null;updateStatus();
 }catch(e){ bgmFallback(e); }
}
function bgmPoll(nowMs,override){ // 約每 500ms（startMusic timer 節流呼叫）
 const s=override||readBgmState();
 indoorF=!!s.indoor;
 if(!!s.lullaby!==lullabyDuck){ lullabyDuck=!!s.lullaby;applyDuck(); }
 if(!sharedActive||!bgm)return null;
 inTownState=townAt(s.pos,inTownState);
 const desired=bgmDesired({...s,inTown:inTownState});
 const now=typeof nowMs==="number"?nowMs:Date.now();
 if(desired===currentTrack){ pendingTrack=null;return desired; }
 if(pendingTrack!==desired){ pendingTrack=desired;pendingSince=now; }
 if(now-pendingSince>=bgmHoldMs(currentTrack,desired))switchTrack(desired);
 return desired;
}
async function initSharedBgm(){
 if(bgmTried||bgmLoading)return;
 const search=typeof location!=="undefined"?location.search:"";
 if(/[?&]bgm=local\b/.test(search)){ bgmTried=true;bgmMode="local";return; }
 bgmLoading=true;bgmMode="loading";
 try{
  const timeout=new Promise((_,rej)=>{ const tt=setTimeout(()=>rej(new Error("shared bgm timeout")),6000);
   if(tt&&tt.unref)tt.unref(); });
  const mod=await Promise.race([import("../../../../shared/audio/bgm-player.js"),timeout]);
  const Ctor=mod&&(mod.BgmCrossfader||mod.default);
  if(!Ctor)throw new Error("BgmCrossfader export missing");
  bgm=new Ctor({tracks:{...BGM_TRACKS},defaultVolume:volume,
   onFallback:(...a)=>bgmFallback(a[1]||a[0]||"onFallback")});
  bgmTried=true;
  const u=bgm.unlock();if(u&&u.then)await u;
  if(sharedFailed)return; // unlock 期間 onFallback 已接手，勿覆蓋
  applyVolumeToBgm();applyDuck();
  switchTrack("town"); // 出生在村內，先 town fadeIn 2200，之後 poll 依位置切
  if(sharedFailed)return;
  sharedActive=true;bgmMode="shared";applyMusicBus();updateStatus();
  if(typeof console!=="undefined")console.info("[bgm-056] shared BGM active (town)");
 }catch(e){ bgmTried=true;bgmFallback(e); }
 finally{ bgmLoading=false; }
}
function bgmState(){
 return {mode:bgmMode,sharedActive,sharedFailed,currentTrack,pendingTrack,
  ducked:manualDuck||lullabyDuck,manualDuck,lullabyDuck,indoor:indoorF,
  inTown:inTownState,town:{...TOWN},volume,muted:volume===0,lastError:lastBgmError};
}
function makeIR(sec,decay){ const len=Math.floor(ctx.sampleRate*sec),buf=ctx.createBuffer(2,len,ctx.sampleRate);
for(let c=0;c<2;c++){const d=buf.getChannelData(c);let last=0;
for(let i=0;i<len;i++){const w=Math.random()*2-1;last=last*.72+w*.28;d[i]=last*Math.pow(1-i/len,decay)}}
return buf;}
function unlock(existingCtx, existingMaster){
if(ctx){ if(ctx.state==="suspended")ctx.resume(); startMusic(); initSharedBgm(); return ctx;}
try{
ctx = existingCtx || new (window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"});
if(ctx.state==="suspended")ctx.resume();
master = ctx.createGain(); master.gain.value=volume;
const lim=ctx.createDynamicsCompressor();
lim.threshold.value=-12; lim.ratio.value=12; lim.attack.value=.002; lim.release.value=.2;
master.connect(lim); lim.connect(ctx.destination);
if(existingMaster){ try{existingMaster.disconnect()}catch(e){} existingMaster.connect(master);}
for(const n of ["music","sfx","ambient","voice"]){ bus[n]=ctx.createGain();
bus[n].gain.value=n==="music"?.5:n==="ambient"?.6:1; bus[n].connect(master);}
verb=ctx.createConvolver(); verb.buffer=makeIR(2.4,2.6);
const vg=ctx.createGain(); vg.gain.value=.35; verb.connect(vg); vg.connect(master);
const len=ctx.sampleRate*2; noiseBuf=ctx.createBuffer(1,len,ctx.sampleRate);
const d=noiseBuf.getChannelData(0); for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
startAmbient(); startMusic(); buildPanel(); updateStatus();
initSharedBgm(); // 非同步載入共用 BGM；成功前程序化全量播，失敗自動 fallback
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
function pollState(){
try{
nightF = CFG.night(kernel);
const ms = CFG.monsters(kernel)||[];
targetI = ms.some(m=>m&&(m.state==="chase"||m.state==="attack"||(m.alert>0&&m.dead===0)))? 1: 0;
if(CFG.extraCombat && CFG.extraCombat(kernel)) targetI=1;
}catch(e){}
intensity += (targetI-intensity)*.25;
}
function scheduleStep(s,t){
const bar=(s/8|0)%CFG.chords.length, beat=s%8;
const chord=CFG.chords[bar], root=chord[0];
const night=nightF>.5, combat=intensity>.45;
if(sharedActive){ // 共用 BGM 主奏：程序化旋律/琶音/鼓全靜音，僅夜間/室內 pad 低量疊加（music bus .12）
if((night||indoorF)&&beat===0){
chord.forEach(m=>note(m+12,t,CFG.stepDur*8*(night?1.4:1),night?.028:.04,CFG.padType,"music",.5));
note(root,t,CFG.stepDur*8,.05,"triangle","music",.2);
}
return;
}
if(beat===0){ // pad 和弦（夜間更弱更長）
chord.forEach(m=>note(m+12,t,CFG.stepDur*8*(night?1.4:1),night?.028:.04,CFG.padType,"music",.5));
note(root,t,CFG.stepDur*8,.07,"triangle","music",.2); // bass
}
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
if(ctx.currentTime-lastBgmPoll>=.5){ lastBgmPoll=ctx.currentTime;bgmPoll(); }
while(nextT<ctx.currentTime+.18){ scheduleStep(step,nextT); nextT+=CFG.stepDur; step++;}
},40);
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
if(master&&ctx)master.gain.setTargetAtTime(volume,ctx.currentTime,.05);
applyVolumeToBgm(); updateStatus();}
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
if(statusEl)statusEl.textContent=volume===0?"🔇":(sharedActive&&currentTrack?"🔊 BGM·"+currentTrack:"🔊 BGM");
const b=panel.querySelector("#saoAudVoice");
if(b)b.textContent="語音："+(voiceOn?"開":"關");
}
const api={unlock,speak,stopVoice,grunt,jingle,setVolume,setVoiceOn,duckBgm,
get ctx(){return ctx},get started(){return started},get voiceOn(){return voiceOn},
get volume(){return volume},get intensity(){return intensity},note,noise,
get bgmState(){return bgmState()},get sharedActive(){return sharedActive},
_test:{scheduleStep,pollState,voiceParams,pickVoice,bgmDesired,townAt,bgmHoldMs,
 bgmPoll,bgmFallback,initSharedBgm,BGM_TRACKS,BGM_FADES,TOWN,
 injectBgm(fake,track){ bgm=fake;bgmTried=true;sharedFailed=false;sharedActive=true;
  bgmMode="shared";currentTrack=track||"town";pendingTrack=null;inTownState=true;
  manualDuck=false;lullabyDuck=false;duckApplied=false;applyMusicBus(); },
 get musicBusGain(){ return bus.music?bus.music.gain.value:null; },
 setGraph(c){ ctx=c;verb={};
  for(const n of ["music","sfx","ambient","voice"])
   bus[n]={gain:{value:n==="music"?.5:.6,setTargetAtTime(v){this.value=v}},connect(){}}; },
 resetBgm(){ bgm=null;sharedActive=false;sharedFailed=false;bgmTried=false;
  bgmMode="idle";currentTrack=null;pendingTrack=null;inTownState=true;indoorF=false;
  manualDuck=false;lullabyDuck=false;duckApplied=false;lastBgmError=null;applyMusicBus(); }}};
return api;
})();
if(kernel)kernel.AudioSys=AudioSys;

