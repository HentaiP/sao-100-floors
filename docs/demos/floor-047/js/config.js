/**
 * 第 47 層 回憶之丘與繁花之城 — 世界佈局常數
 * 職責：地標座標與佈局常數（公尺，北 = -Z）
 * 來源：原單檔 index.html 第 199–241 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：_mark, clamp, fbm, lerp, sstep
 * 匯出（kernel 共享）：CHAPEL, FOUNTAIN, GATE, HILL, INN, POND, SHRINE, groundH, pathX
 */

let kernel;
let _HG;


function rawGroundH(x,z){
  // 回憶之丘
  const dh=Math.hypot(x-kernel.HILL.x,z-kernel.HILL.z);
  let h=kernel.HILL.h*Math.pow(Math.max(0,1-Math.pow(dh/kernel.HILL.r,2)),1.35);
  // 丘頂平台（白石花床）
  h=kernel.lerp(h,kernel.HILL.h-.15,kernel.sstep(13,6.5,dh));
  // 花丘草原起伏
  const wild=kernel.sstep(-18,-34,z)*0.9+kernel.sstep(38,62,Math.abs(x))*0.7+kernel.sstep(46,70,z)*0.8;
  h+=(kernel.fbm(x*.022+7,z*.022+3)-.5)*5.2*kernel.clamp(wild,0,1)*(1-kernel.sstep(40,26,dh));
  h+=(kernel.fbm(x*.09,z*.09)-.5)*.55*kernel.clamp(wild,0,1);
  // 遠山環
  const r=Math.hypot(x,z+20);
  h+=kernel.sstep(150,235,r)*(16+kernel.fbm(x*.012+31,z*.012)*30);
  // 池塘凹地
  const dp=Math.hypot(x-kernel.POND.x,z-kernel.POND.z);
  h=kernel.lerp(h,-1.15,kernel.sstep(kernel.POND.r+5,kernel.POND.r-2,dp));
  // 城鎮平台
  const town=(1-kernel.sstep(40,52,Math.abs(x)))*(1-kernel.sstep(30,44,-z))*(1-kernel.sstep(48,62,z));
  h=kernel.lerp(h,0,kernel.clamp(town*1.4,0,1));
  // 巨花競技場（北方巨大花之森深處，Boss 房）壓平
  if(kernel.BOSS){const A=kernel.BOSS.arena,da=Math.hypot(x-A.x,z-A.z);
    h=kernel.lerp(h,A.y,kernel.sstep(A.r+13,A.r+1,da));}
  // 花道走廊壓平（城門到丘腳）
  if(z<-16&&z>-62){const px=kernel.pathX(z),d=Math.abs(x-px);h=kernel.lerp(h,Math.max(0,( -z-40)*.045),kernel.sstep(9,3.2,d)*.92)}
  return h;
}

function pathX(z){ // 回憶之丘紅磚花道中心線（S 彎上丘）
  if(z>-24)return 0;
  const t=kernel.clamp((-z-24)/62,0,1);
  return Math.sin(t*Math.PI*2.15)*10.5*Math.sin(Math.min(1,t*1.25)*Math.PI*.92);
}

function groundH(x,z){
  const {g,N,EXT}=_HG;
  if(x<-EXT||x>EXT||z<-EXT||z>EXT)return rawGroundH(x,z);
  const fx=(x+EXT)/(EXT*2)*(N-1),fz=(z+EXT)/(EXT*2)*(N-1);
  const i=Math.min(N-2,fx|0),j=Math.min(N-2,fz|0),u=fx-i,v=fz-j;
  return kernel.lerp(kernel.lerp(g[j*N+i],g[j*N+i+1],u),kernel.lerp(g[(j+1)*N+i],g[(j+1)*N+i+1],u),v);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.pathX = pathX;
  kernel.groundH = groundH;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 世界佈局（公尺，北 = -Z） ---------- */
kernel.FOUNTAIN = {x:0,z:19};
kernel.GATE = {x:0,z:41};
kernel.HILL = {x:0,z:-86,r:38,h:12.5};

kernel.CHAPEL = {x:-30,z:-4};
kernel.INN = {x:29,z:-2};
kernel.POND = {x:40,z:-50,r:11};

kernel.SHRINE = {x:0,z:-86};

/* ---------- 守層 Boss（原創：原作未確認 47 層 Boss，見考據面板） ---------- */
kernel.BOSS = {
  name:"繁花女王・維奧拉", en:"VIOLA, QUEEN OF THE GIANT BLOOM",
  arena:{x:0,z:-146,r:25.4,y:1.2} /* 2026-12-23 打磨：有效戰鬥面積擴大 */, gate:{x:0,z:-119.5},
  maxhp:18000, bars:3, phase2At:.66, enrageAt:.33, coreMul:2,
  windupMin:.75, summonCap:[2,2,3],
  dmg:{sweep:780,bind:420,poisonTick:95,petal:380,shock:950,whirl:520} /* whirl=P3 花瓣旋風，保守值 */,
  la:"繁花女王之冠", col:9800, exp:4200,
};


_HG = (()=>{const N=281,EXT=210,g=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)g[j*N+i]=rawGroundH(-EXT+i/(N-1)*EXT*2,-EXT+j/(N-1)*EXT*2);
  return {g,N,EXT}})();

kernel._mark("heightgrid");
}
