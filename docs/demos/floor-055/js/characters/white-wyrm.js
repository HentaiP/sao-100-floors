/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 白龍 X'rphan
 * 職責：夜行白龍建模、翅膀、霜息
 * 來源：原單檔 index.html 第 3611–3749 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, NEST, Part, angDiff, angLerp, burst, clamp, damagePlayer, glowEyes, lerp, makeLabel, nightT, placeLabel, player, rr, scene, sfx, shake, solid, std, toast
 * 匯出（kernel 共享）：dragon, updateDragon
 */

let kernel;


function updateDragon(t,dt){
  var d=kernel.dragon,r=d.rig;
  if(d.dead>0){d.dead-=dt;kernel.$("bossbar").style.display="none";
    d.label.el.style.display="none";d.label.bubble.style.display="none";
    if(d.dead<=0){d.hp=d.maxHp;d.state="sleep";r.g.visible=true;d.col.off=false;
      d.x=kernel.NEST.x-1.5;d.z=kernel.NEST.z;}
    return;}
  var dx=kernel.player.pos.x-d.x,dz=kernel.player.pos.z-d.z,dist=Math.hypot(dx,dz);
  var night=kernel.nightT>0.55;
  d.atkCd-=dt;d.stagger=Math.max(0,d.stagger-dt*2);d.speed=0;
  if(d.state==="sleep"){
    if(night&&dist<30){d.state="wake";d.t=2.2;kernel.sfx("dragon");
      kernel.toast("白龍 X'rphan","西山之主醒來了——冰凍吐息、爪擊、暴風雪。");
      kernel.shake=0.7;}
    else if(d.hp<d.maxHp){d.state="wake";d.t=1.2;kernel.sfx("dragon");}
  }else if(d.state==="wake"){
    d.t-=dt;if(d.t<=0)d.state=dist<42?"fight":"idle";
  }else if(d.state==="idle"){
    if(!night&&d.hp>=d.maxHp*0.98)d.state="sleep";
    if(dist<30&&kernel.player.hp>0)d.state="fight";
    d.yaw=kernel.angLerp(d.yaw,1.9+Math.sin(t*0.16)*0.6,dt*0.5);
  }else if(d.state==="fight"){
    if(dist>52||kernel.player.hp<=0){d.state="idle";d.hp=Math.min(d.maxHp,d.hp+d.maxHp*0.25);}
    var toP=Math.atan2(dx,dz);
    d.yaw=kernel.angLerp(d.yaw,toP,dt*(d.breath>0?0.55:1.5));
    if(d.breathWarn>0){ /* 吐息前搖：地面扇形預警（2026-12-23 比照君主補預警） */
      d.breathWarn-=dt;
      if(d.teleFan){d.teleFan.visible=true;
        d.teleFan.position.set(d.x,0.14,d.z);
        d.teleFan.rotation.set(-Math.PI/2,0,d.yaw-Math.PI/2);
        d.teleFan.material.opacity=0.24+Math.sin(t*14)*0.1;}
      if(d.breathWarn<=0){d.breath=2.1;kernel.sfx("breath");
        if(d.teleFan)d.teleFan.visible=false;}
    }else if(d.breath>0){
      d.breath-=dt;
      var facing=Math.abs(kernel.angDiff(d.yaw,toP))<0.42;
      if(facing&&dist<17&&dist>3)d.breathHit=(d.breathHit||0)+dt;
      if(d.breathHit>0.42){d.breathHit=0;kernel.damagePlayer(520,d.x,d.z,"冰凍吐息",true);}
      if(Math.random()<0.7){
        var bx=d.x+Math.sin(d.yaw)*kernel.rr(5,14),bz=d.z+Math.cos(d.yaw)*kernel.rr(5,14);
        kernel.burst(bx,kernel.rr(0.4,2.4),bz,2,0xbfe6fa,2.4,1);
      }
    }else if(d.stagger<=0.2){
      if(dist>7.5){
        var sp=dist>20?5.6:3.6;
        d.x+=Math.sin(d.yaw)*sp*dt;d.z+=Math.cos(d.yaw)*sp*dt;d.speed=sp;
        d.x=kernel.clamp(d.x,kernel.NEST.x-30,kernel.NEST.x+34);d.z=kernel.clamp(d.z,kernel.NEST.z-30,kernel.NEST.z+30);
        if(d.atkCd<=0&&dist>8&&dist<19){d.breathWarn=0.85;d.atkCd=kernel.rr(4.5,7);kernel.sfx("dragon");}
      }else if(d.atkCd<=0){
        d.atkCd=kernel.rr(1.7,2.5);d.claw=1;d.windup=0.78;kernel.sfx("dragon"); /* 前搖拉長配合預警圈 */
      }
    }
    if(d.windup>0){d.windup-=dt;
      if(d.teleClaw){d.teleClaw.visible=true;d.teleClawRing.visible=true;
        d.teleClaw.position.set(d.x,0.13,d.z);d.teleClawRing.position.set(d.x,0.15,d.z);
        d.teleClaw.material.opacity=0.2+Math.sin(t*16)*0.09;}
      if(d.windup<=0){if(d.teleClaw){d.teleClaw.visible=false;d.teleClawRing.visible=false;}
        kernel.shake=Math.max(kernel.shake,0.45);kernel.sfx("slam");
        kernel.burst(kernel.player.pos.x,0.6,kernel.player.pos.z,20,0xdcecf6,5,3);
        if(dist<8.6)kernel.damagePlayer(1150*kernel.rr(0.85,1.15),d.x,d.z,"白龍爪擊");}}
  }
  if(d.state!=="fight"){d.breathWarn=0;
    if(d.teleFan)d.teleFan.visible=false;
    if(d.teleClaw){d.teleClaw.visible=false;d.teleClawRing.visible=false;}}
  if(d.claw>0)d.claw=Math.max(0,d.claw-dt*1.5);
  /* pose */
  var sleep=d.state==="sleep"?1:0;
  d.sleepK=kernel.lerp(d.sleepK===undefined?1:d.sleepK,sleep,dt*1.4);
  var sk=d.sleepK;
  d.phase+=d.speed*dt*1.5;
  var breathe=Math.sin(t*(sk>0.5?0.75:1.7))*0.05;
  r.body.position.y=kernel.lerp(2.55,1.85,sk)+breathe+Math.abs(Math.sin(d.phase))*0.09*kernel.clamp(d.speed/4,0,1);
  r.body.rotation.z=Math.sin(d.phase)*0.045*kernel.clamp(d.speed/4,0,1);
  r.body.rotation.x=kernel.lerp(d.state==="wake"?-0.14:0.02,0.06,sk);
  r.body.scale.set(1+breathe*0.35,1+breathe*0.5,1);
  var headUp=kernel.lerp(d.breath>0?0.34:d.state==="wake"?-0.5:-0.08,0.95,sk);
  r.neckSegs.forEach(function(s,i){
    s.rotation.x=headUp*(0.34+i*0.1)+Math.sin(t*1.1+i)*0.03;
    s.rotation.y=kernel.lerp(kernel.clamp(kernel.angDiff(d.yaw,Math.atan2(dx,dz)),-0.7,0.7)*0.2,0.34,sk);
  });
  r.head.rotation.x=kernel.lerp(d.breath>0?0.42:0.08,0.5,sk);
  r.jaw.rotation.x=d.breath>0?0.62:d.state==="wake"?0.5+Math.sin(t*3)*0.1:0.04+Math.max(0,Math.sin(t*0.75))*0.05*sk;
  var wingOpen=kernel.lerp(d.state==="wake"?1:d.state==="fight"?0.72:0.3,0,sk);
  d.wing=kernel.lerp(d.wing,wingOpen,dt*2.2);
  r.wings.forEach(function(w){
    var flap=Math.sin(t*(d.state==="wake"?4.4:1.6))*0.16*d.wing;
    w.shoulder.rotation.z=w.s*kernel.lerp(0.92,-0.12,d.wing)+w.s*flap;
    w.shoulder.rotation.y=w.s*kernel.lerp(0.55,0.05,d.wing);
    w.fore.rotation.z=w.s*kernel.lerp(1.5,0.1,d.wing)-w.s*flap*0.7;
    w.fore.rotation.y=w.s*kernel.lerp(0.7,0,d.wing);
  });
  r.legs.forEach(function(l,i){
    var off=(i===0||i===3)?0:Math.PI;
    l.rotation.x=Math.sin(d.phase+off)*0.42*kernel.clamp(d.speed/4,0,1)+sk*(i<2?0.5:-0.3);
    if(d.claw>0&&i===1)l.rotation.x=-1.15*Math.sin(Math.pow(1-d.claw,1.3)*Math.PI);
  });
  r.tailSegs.forEach(function(s,i){
    s.rotation.y=Math.sin(t*0.9-i*0.55)*(0.07+i*0.02)*(1-sk*0.5)+sk*0.24;
    s.rotation.x=kernel.lerp(-0.03,0.05,sk)+Math.sin(t*1.3-i)*0.02;
  });
  r.breath.visible=d.breath>0;
  if(r.breath.visible){
    r.breath.material.uniforms.uTime.value=t;
    r.breath.material.uniforms.uA.value=kernel.clamp(Math.min(d.breath,2.1-d.breath+0.3)*3,0,1);
    r.breath.scale.set(1,1,1+Math.sin(t*22)*0.05);
  }
  r.g.position.set(d.x,0,d.z);r.g.rotation.y=d.yaw;
  d.col.x1=d.x-2.7;d.col.x2=d.x+2.7;d.col.z1=d.z-3.2;d.col.z2=d.z+3.2;
  var showBar=(d.state==="fight"||d.state==="wake")&&dist<55;
  kernel.$("bossbar").style.display=showBar?"block":"none";
  if(showBar)kernel.$("bossfill").style.width=kernel.clamp(d.hp/d.maxHp*100,0,100)+"%";
  d.label.mark.textContent=d.state==="sleep"?"Z z":d.state==="fight"?"!":"";
  d.label.mark.className="mark"+(d.state==="fight"?" red":"");
  if(d.label.bar)d.label.bar.style.display="none";
  d.label.bubbleT-=dt;
  kernel.placeLabel(d.label,d.x,kernel.lerp(7.6,4.6,sk),d.z,70);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.updateDragon = updateDragon;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ X'rphan the White Wyrm ============ */
kernel.dragon = {x:kernel.NEST.x-1.5,z:kernel.NEST.z,yaw:1.9,hp:46000,maxHp:46000,state:"sleep",t:0,atkCd:3,
  breath:0,breathWarn:0,stagger:0,dead:0,phase:0,speed:0,wing:0,headYaw:0};

(function(){
  var g=new kernel.THREE.Group();g.position.set(kernel.dragon.x,0,kernel.dragon.z);kernel.scene.add(g);
  var body=new kernel.THREE.Group();body.position.y=2.5;g.add(body);
  var W=0xe6edf4,S=0xc3d2de,D=0x7d92a6,ICE=0x9fd4ec,BELLY=0xf2f0e6;
  var p=new kernel.Part();
  p.cap(W,0,0,-0.4,1.35,2.6,{rx:Math.PI/2,sx:0.94,sy:1});
  p.sph(W,0,0.25,1.35,1.32,{sx:0.98,sy:1.0,sz:1.05});
  p.sph(BELLY,0,-0.42,0.5,1.18,{sx:0.8,sy:0.78,sz:1.7});
  for(var i=0;i<9;i++){ /* belly plates */
    p.box(0xd8d2c0,0,-0.95+Math.abs(i-3)*0.06,1.7-i*0.52,1.35-Math.abs(i-3)*0.11,0.16,0.4,{rx:0.24});}
  for(var k=0;k<13;k++){ /* ice spines down the back */
    var z=1.9-k*0.46,h=0.95-Math.abs(k-4)*0.07;
    p.cone(ICE,0,1.28-Math.abs(k-4)*0.05,z,0.17,Math.max(0.34,h),{rx:-0.42,sz:0.42});
    p.sph(S,-0.85,0.72,z,0.3,{sx:0.5,sy:0.8,sz:1.1});
    p.sph(S,0.85,0.72,z,0.3,{sx:0.5,sy:0.8,sz:1.1});
  }
  body.add(p.mesh());
  /* neck chain + head */
  var neck=new kernel.THREE.Group();neck.position.set(0,0.55,2.1);body.add(neck);
  var neckSegs=[],parent=neck;
  for(var n=0;n<4;n++){
    var seg=new kernel.THREE.Group();
    seg.position.set(0,n?0.62:0,n?0.5:0);parent.add(seg);
    var sp=new kernel.Part(),r=0.78-n*0.13;
    sp.cap(W,0,0.3,0.24,r,0.5,{rx:0.68});
    sp.sph(BELLY,0,0.14,0.42,r*0.82,{sx:0.78,sy:1.0,sz:0.7});
    sp.cone(ICE,0,0.72,-0.08,0.13,0.72-n*0.08,{rx:-0.6,sz:0.4});
    seg.add(sp.mesh());neckSegs.push(seg);parent=seg;
  }
  var head=new kernel.THREE.Group();head.position.set(0,0.66,0.55);parent.add(head);
  var hp=new kernel.Part();
  hp.sph(W,0,0.08,0,0.52,{sx:0.82,sy:0.85,sz:1.15});
  hp.box(W,0,-0.02,0.72,0.52,0.36,0.95);
  hp.box(S,0,0.18,0.66,0.4,0.16,0.8,{rx:0.08});
  hp.cone(ICE,0,0.34,1.02,0.09,0.42,{rx:-0.5});
  [-1,1].forEach(function(s){
    hp.sph(0x24303c,s*0.16,0.1,1.16,0.07,{sz:0.6});
    hp.box(D,s*0.3,0.34,0.3,0.3,0.11,0.5,{rz:s*0.24,rx:-0.14});   /* brow ridges */
    hp.cone(0xd8e2ea,s*0.42,0.52,-0.5,0.13,1.5,{rx:-1.15,rz:-s*0.4}); /* great horns */
    hp.cone(ICE,s*0.5,0.24,-0.34,0.09,0.85,{rx:-1.0,rz:-s*0.75});
    hp.cone(ICE,s*0.46,-0.06,-0.2,0.07,0.6,{rx:-0.9,rz:-s*0.95});
    for(var i=0;i<7;i++)
      hp.cone(0xf6f8fa,s*0.23,-0.28,0.34+i*0.14,0.038,i%3?0.2:0.34,{rx:Math.PI});
  });
  head.add(hp.mesh());
  var jaw=new kernel.THREE.Group();jaw.position.set(0,-0.2,0.05);head.add(jaw);
  var jp=new kernel.Part();
  jp.box(S,0,-0.08,0.62,0.42,0.14,1.05);
  jp.box(0x6a3a44,0,0.0,0.6,0.32,0.07,0.9);
  [-1,1].forEach(function(s){for(var i=0;i<6;i++)
    jp.cone(0xf6f8fa,s*0.18,0.06,0.3+i*0.15,0.034,0.2,{});});
  jaw.add(jp.mesh());
  kernel.glowEyes(head,0,0.2,0.42,0.3,0x6fd4ff,0.085);
  /* legs */
  var legs=[];
  [[-1.05,1.5],[1.05,1.5],[-1.1,-1.9],[1.1,-1.9]].forEach(function(q,i){
    var grp=new kernel.THREE.Group();grp.position.set(q[0],-0.3,q[1]);body.add(grp);
    var lp=new kernel.Part(),s=q[0]<0?-1:1;
    lp.cap(W,s*0.16,-0.55,0,0.46,0.62,{rz:s*0.16});
    lp.sph(S,s*0.3,-1.15,i<2?0.1:-0.16,0.34);
    lp.cap(W,s*0.26,-1.7,i<2?0.02:0.06,0.27,0.6);
    lp.box(S,s*0.26,-2.18,0.22,0.52,0.24,0.85);
    for(var c=0;c<4;c++)
      lp.cone(0xe8eef4,s*0.26-0.2+c*0.14,-2.2,0.78,0.07,0.46,{rx:Math.PI/2+0.24});
    for(var k2=0;k2<3;k2++)lp.cone(ICE,s*0.5,-0.5-k2*0.5,-0.24,0.08,0.4,{rz:-s*0.7});
    grp.add(lp.mesh());legs.push(grp);
  });
  /* wings: bone spars + membrane */
  var wings=[];
  [-1,1].forEach(function(s){
    var w=new kernel.THREE.Group();w.position.set(s*0.85,0.95,0.9);body.add(w);
    var shoulder=new kernel.THREE.Group();w.add(shoulder);
    var bp=new kernel.Part();
    bp.cap(W,s*1.5,0.35,0,0.2,2.4,{rz:s*(Math.PI/2-0.24)});
    bp.sph(S,s*2.95,0.72,0,0.27);
    bp.cone(0xe8eef4,s*3.1,0.95,0.24,0.08,0.6,{rx:0.7});
    shoulder.add(bp.mesh());
    var fore=new kernel.THREE.Group();fore.position.set(s*2.95,0.72,0);shoulder.add(fore);
    var fp=new kernel.Part();
    fp.cap(W,s*1.7,0.1,-0.2,0.12,2.9,{rz:s*(Math.PI/2+0.06),ry:-s*0.1});
    for(var i=0;i<4;i++){
      var fx=s*(0.6+i*1.05);
      fp.cyl(D,fx,-0.5,-1.5-i*0.28,0.028,0.045,3.3-i*0.3,{rx:Math.PI/2-0.32,rz:s*0.1});
    }
    fore.add(fp.mesh());
    /* membrane as shaped, slightly billowed surface */
    function membrane(pts,parentG){
      var shape=new kernel.THREE.Shape();
      shape.moveTo(pts[0][0],pts[0][1]);
      for(var i=1;i<pts.length;i++){
        var prev=pts[i-1],cur=pts[i];
        shape.quadraticCurveTo((prev[0]+cur[0])/2,(prev[1]+cur[1])/2+0.42,cur[0],cur[1]);
      }
      var geo=new kernel.THREE.ShapeGeometry(shape,6);
      var m=new kernel.THREE.Mesh(geo,kernel.std({color:0xbdd6e6,roughness:.55,metalness:.08,
        side:kernel.THREE.DoubleSide,transparent:true,opacity:0.94,
        emissive:0x1c3648,emissiveIntensity:.35}));
      m.rotation.x=Math.PI/2;m.castShadow=true;parentG.add(m);return m;
    }
    membrane([[0,0.2],[s*2.95,0.15],[s*2.6,-2.2],[s*1.5,-3.1],[s*0.3,-3.4],[-s*0.2,-1.4],[0,0.2]],shoulder);
    membrane([[0,0.15],[s*3.6,-0.25],[s*3.3,-1.7],[s*2.2,-2.9],[s*1.0,-3.3],[s*0.1,-2.6],[0,0.15]],fore);
    wings.push({w:w,shoulder:shoulder,fore:fore,s:s});
  });
  /* tail chain */
  var tailSegs=[],tp2=body,tailBase=new kernel.THREE.Group();
  tailBase.position.set(0,0.1,-2.5);body.add(tailBase);tp2=tailBase;
  for(var k3=0;k3<7;k3++){
    var seg2=new kernel.THREE.Group();seg2.position.set(0,k3?-0.06:0,k3?-0.92:0);tp2.add(seg2);
    var sp2=new kernel.Part(),r2=0.92-k3*0.115;
    sp2.cap(W,0,-0.03,-0.44,r2,0.55,{rx:Math.PI/2});
    sp2.cone(ICE,0,r2+0.12,-0.44,0.12,0.66-k3*0.06,{rx:-0.5,sz:0.4});
    if(k3===6){
      sp2.cone(ICE,0,0.1,-1.25,0.34,1.3,{rx:-Math.PI/2,sz:0.35});
      [-1,1].forEach(function(s){sp2.cone(ICE,s*0.3,0.1,-1.0,0.16,0.85,{rx:-Math.PI/2,rz:-s*0.6,sz:0.4})});
    }
    seg2.add(sp2.mesh());tailSegs.push(seg2);tp2=seg2;
  }
  /* frost breath cone */
  var breath=new kernel.THREE.Mesh(new kernel.THREE.ConeGeometry(2.6,13,22,1,true),new kernel.THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:kernel.THREE.DoubleSide,
    uniforms:{uTime:{value:0},uA:{value:0}},
    vertexShader:"varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:[
    "varying vec2 vUv;varying vec3 vP;uniform float uTime,uA;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "void main(){float flow=h(vec2(floor(vUv.x*40.0),floor(vUv.y*9.0-uTime*7.0)));",
    "float a=(1.0-vUv.y)*(0.35+flow*0.65)*uA;",
    "vec3 col=mix(vec3(0.55,0.82,1.0),vec3(0.92,0.98,1.0),flow);",
    "gl_FragColor=vec4(col*1.5,a*0.75);}"].join("\n")}));
  breath.rotation.x=-Math.PI/2;breath.position.set(0,-0.1,7.4);breath.visible=false;
  head.add(breath);
  kernel.dragon.rig={g:g,body:body,neck:neck,neckSegs:neckSegs,head:head,jaw:jaw,legs:legs,
    wings:wings,tailSegs:tailSegs,breath:breath};
  /* 地面預警：爪擊圈（r8.6=實際判定）+ 吐息扇形（r17/半角0.42=實際判定） */
  (function(){
    var mk=function(geo,color,op){
      var m=new kernel.THREE.Mesh(geo,new kernel.THREE.MeshBasicMaterial({color:color,
        transparent:true,opacity:op,depthWrite:false,side:kernel.THREE.DoubleSide}));
      m.rotation.x=-Math.PI/2;m.visible=false;m.renderOrder=3;kernel.scene.add(m);return m;};
    kernel.dragon.teleClaw=mk(new kernel.THREE.CircleGeometry(8.6,40),0x3ec8e8,0.22);
    kernel.dragon.teleClawRing=mk(new kernel.THREE.RingGeometry(8.25,8.6,40),0x9fe8ff,0.85);
    kernel.dragon.teleFan=mk(new kernel.THREE.CircleGeometry(17,30,-0.42,0.84),0x3ec8e8,0.26);
  })();
  kernel.dragon.label=kernel.makeLabel("白龍 X'rphan","野外 Boss · 夜行性",true);
  kernel.dragon.col=kernel.solid(kernel.dragon.x,kernel.dragon.z,5.4,6.4,0,6);
})();
}
