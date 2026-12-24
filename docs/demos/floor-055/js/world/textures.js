/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 程序化紋理
 * 職責：Canvas 繪製的 PBR 紋理
 * 來源：原單檔 index.html 第 292–557 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：rnd, rr
 * 匯出（kernel 共享）：MAT, makeTex, signTex, speckle, stains, std, texBannerDDA, texBannerKoB, texBannerRed, texBoard, texCobble, texDoor, texGrass, texRoute, texSand, texSnow, texWood
 */

let kernel;
let texStone, texSteel, texPlaster, texRoof, texRock, texWindow;



/* ============ procedural textures ============ */
function makeTex(w,h,fn,rep){
  var c=document.createElement("canvas");c.width=w;c.height=h;var g=c.getContext("2d");fn(g,w,h);
  var t=new kernel.THREE.CanvasTexture(c);t.colorSpace=kernel.THREE.SRGBColorSpace;t.anisotropy=8;
  if(rep!==false){t.wrapS=t.wrapT=kernel.THREE.RepeatWrapping}
  return t;
}

function speckle(g,w,h,n,cols,s0,s1,a){n=Math.floor(n*0.45);
  for(var i=0;i<n;i++){g.globalAlpha=kernel.rr(a*0.3,a);g.fillStyle=cols[Math.floor(kernel.rnd()*cols.length)];
    var s=kernel.rr(s0,s1);g.fillRect(kernel.rnd()*w,kernel.rnd()*h,s,s*kernel.rr(0.4,1.4));}
  g.globalAlpha=1;
}

function stains(g,w,h,n,col,a){
  for(var i=0;i<n;i++){var x=kernel.rnd()*w,y=kernel.rnd()*h,r=kernel.rr(20,110);
    var gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,"rgba(0,0,0,0)");
    g.globalAlpha=kernel.rr(a*0.4,a);g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}
  g.globalAlpha=1;
}

function bannerTex(bg,cross,trim){
  return kernel.makeTex(256,384,function(g,w,h){
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    for(var i=0;i<w;i+=3){g.globalAlpha=.06+Math.abs(Math.sin(i*.09))*.10;g.fillStyle=i%6?"#000":"#fff";g.fillRect(i,0,3,h)}
    g.globalAlpha=1;
    g.strokeStyle=trim;g.lineWidth=7;g.strokeRect(10,10,w-20,h-20);
    g.lineWidth=2;g.strokeRect(24,24,w-48,h-48);
    g.fillStyle=cross;
    g.fillRect(w/2-21,64,42,210);g.fillRect(w/2-72,116,144,42);
    g.strokeStyle=trim;g.lineWidth=3;g.strokeRect(w/2-21,64,42,210);g.strokeRect(w/2-72,116,144,42);
    g.fillStyle=trim;g.beginPath();g.arc(w/2,137,13,0,7);g.fill();
    g.fillStyle=cross;g.beginPath();g.arc(w/2,137,7,0,7);g.fill();
    for(var k=0;k<5;k++){g.fillStyle=trim;var x=34+k*(w-68)/4;
      g.beginPath();g.moveTo(x-7,h-46);g.lineTo(x+7,h-46);g.lineTo(x,h-18);g.closePath();g.fill();}
    kernel.stains(g,w,h,8,"rgba(70,60,48,1)",0.16);
  },false);
}

function signTex(main,sub,bg,fg){
  return kernel.makeTex(512,160,function(g,w,h){
    g.fillStyle=bg||"#2c333c";g.fillRect(0,0,w,h);
    kernel.stains(g,w,h,8,"rgba(0,0,0,1)",0.25);
    g.strokeStyle="#b08a3e";g.lineWidth=5;g.strokeRect(8,8,w-16,h-16);
    g.lineWidth=1.6;g.strokeRect(18,18,w-36,h-36);
    g.fillStyle=fg||"#ece2c8";g.textAlign="center";
    g.font="700 58px 'Noto Sans TC','PingFang TC',serif";
    g.fillText(main,w/2,sub?82:102);
    if(sub){g.font="600 24px 'Noto Sans TC',sans-serif";g.fillStyle="#b9c6d0";
      g.fillText(sub,w/2,128);}
    [[26,26],[w-26,26],[26,h-26],[w-26,h-26]].forEach(function(p){
      g.fillStyle="#c9a04e";g.beginPath();g.arc(p[0],p[1],5,0,7);g.fill();});
  },false);
}


/* materials */
function std(o){return new kernel.THREE.MeshStandardMaterial(o)}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.makeTex = makeTex;
  kernel.speckle = speckle;
  kernel.stains = stains;
  kernel.signTex = signTex;
  kernel.std = std;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

texStone = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#6e8299";g.fillRect(0,0,w,h); /* mortar/暗部帶藍 #6E8299；磚面近白亮度圖，實際色由材質 #C8D0D8 決定 */
  var rows=6,bh=h/rows;
  for(var r=0;r<rows;r++){var off=(r%2)*0.5;
    for(var i=-1;i<4;i++){var bw=w/3,x=(i+off)*bw,y=r*bh;
      var v=kernel.rr(-14,16),warm=kernel.rr(-4,7);
      g.fillStyle="rgb("+(240+v+warm)+","+(243+v)+","+(246+v-warm)+")"; /* near-white luminance, tinted #C8D0D8 by material */
      g.fillRect(x+3,y+3,bw-6,bh-6);
      var gr=g.createLinearGradient(x,y,x,y+bh);
      gr.addColorStop(0,"rgba(255,255,255,.20)");gr.addColorStop(0.18,"rgba(255,255,255,0)");
      gr.addColorStop(0.82,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(110,130,153,.34)"); /* #6E8299 shadow */
      g.fillStyle=gr;g.fillRect(x+3,y+3,bw-6,bh-6);
      g.strokeStyle="rgba(28,33,38,.55)";g.lineWidth=2;g.strokeRect(x+3,y+3,bw-6,bh-6);
      for(var k=0;k<26;k++){g.globalAlpha=kernel.rr(.05,.2);g.fillStyle=kernel.rnd()<.5?"#8fa3b8":"#f2eee2";
        g.fillRect(x+6+kernel.rnd()*(bw-14),y+6+kernel.rnd()*(bh-14),kernel.rr(2,9),kernel.rr(1,4));}
      g.globalAlpha=1;
      if(kernel.rnd()<0.4){g.strokeStyle="rgba(35,40,45,.5)";g.lineWidth=1.2;g.beginPath();
        var cx=x+kernel.rr(20,bw-20),cy=y+4;g.moveTo(cx,cy);
        for(var s=0;s<5;s++){cx+=kernel.rr(-16,16);cy+=bh/5;g.lineTo(cx,cy)}g.stroke();}
    }}
  kernel.stains(g,w,h,10,"rgba(110,130,153,1)",0.14);kernel.stains(g,w,h,5,"rgba(150,160,175,1)",0.08);
  kernel.speckle(g,w,h,2600,["#9db2c6","#f7f3e8","#c9c2b2"],1,3,.35);
});

texSteel = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#aebccb";g.fillRect(0,0,w,h); /* panel seams; faces near-white, tinted #C8D0D8 */
  var n=2,p=w/n;
  for(var i=0;i<n;i++)for(var j=0;j<n;j++){var x=i*p,y=j*p,v=kernel.rr(-9,11);
    var gr=g.createLinearGradient(x,y,x+p,y+p);
    gr.addColorStop(0,"rgb("+(246+v)+","+(248+v)+","+(250+v)+")");
    gr.addColorStop(0.5,"rgb("+(232+v)+","+(236+v)+","+(240+v)+")");
    gr.addColorStop(1,"rgb("+(205+v)+","+(214+v)+","+(224+v)+")"); /* toward #6E8299 family */
    g.fillStyle=gr;g.fillRect(x+2,y+2,p-4,p-4);
    g.strokeStyle="rgba(20,26,32,.85)";g.lineWidth=3;g.strokeRect(x+2,y+2,p-4,p-4);
    g.strokeStyle="rgba(205,220,230,.35)";g.lineWidth=1.4;g.strokeRect(x+6,y+6,p-12,p-12);
    for(var s=0;s<42;s++){g.globalAlpha=kernel.rr(.03,.11);g.strokeStyle=kernel.rnd()<.5?"#d5e2ea":"#2c343c";g.lineWidth=1;
      var yy=y+kernel.rnd()*p;g.beginPath();g.moveTo(x+6,yy);g.lineTo(x+p-6,yy+kernel.rr(-4,4));g.stroke();}
    g.globalAlpha=1;
    var riv=function(rx,ry){var rg=g.createRadialGradient(rx-2,ry-2,0,rx,ry,7);
      rg.addColorStop(0,"#e6eef4");rg.addColorStop(.55,"#7d8b96");rg.addColorStop(1,"#2b333b");
      g.fillStyle=rg;g.beginPath();g.arc(rx,ry,6,0,7);g.fill();};
    for(var k=0;k<=4;k++){var t=18+k*(p-36)/4;riv(x+t,y+16);riv(x+t,y+p-16);riv(x+16,y+t);riv(x+p-16,y+t);}
    for(var q=0;q<5;q++){var sx=x+kernel.rr(20,p-20);var sg=g.createLinearGradient(sx,y,sx,y+p*kernel.rr(.3,.9));
      sg.addColorStop(0,"rgba(122,78,46,.42)");sg.addColorStop(1,"rgba(122,78,46,0)");
      g.fillStyle=sg;g.fillRect(sx,y+4,kernel.rr(3,9),p);}
  }
  kernel.speckle(g,w,h,1500,["#39434c","#aebcc6"],1,2.5,.3);
});

kernel.texCobble = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#6d7f92";g.fillRect(0,0,w,h);
  var n=7,s=w/n;
  for(var i=0;i<n;i++)for(var j=0;j<n;j++){
    var x=i*s+kernel.rr(-3,3),y=j*s+kernel.rr(-3,3),v=kernel.rr(-13,15),warm=kernel.rr(-3,8);
    g.fillStyle="rgb("+(176+v+warm)+","+(174+v)+","+(164+v-warm)+")";
    g.beginPath();g.roundRect(x+3,y+3,s-6,s-6,13);g.fill();
    var gr=g.createLinearGradient(x,y,x+s*.3,y+s);
    gr.addColorStop(0,"rgba(255,255,255,.24)");gr.addColorStop(.45,"rgba(255,255,255,0)");gr.addColorStop(1,"rgba(8,12,16,.36)");
    g.fillStyle=gr;g.beginPath();g.roundRect(x+3,y+3,s-6,s-6,13);g.fill();
    for(var k=0;k<12;k++){g.globalAlpha=kernel.rr(.06,.18);g.fillStyle=kernel.rnd()<.5?"#555c61":"#b4babe";
      g.fillRect(x+7+kernel.rnd()*(s-16),y+7+kernel.rnd()*(s-16),kernel.rr(2,6),kernel.rr(1,3));}
    g.globalAlpha=1;}
  kernel.stains(g,w,h,12,"rgba(26,32,38,1)",0.22);
});

texPlaster = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#f4f6f8";g.fillRect(0,0,w,h); /* near-white, tinted #C8D0D8 by material */
  kernel.stains(g,w,h,26,"rgba(110,130,153,1)",0.16);kernel.stains(g,w,h,12,"rgba(120,135,155,1)",0.10);
  kernel.speckle(g,w,h,4200,["#cfc8b8","#f5efe6","#b8c4d2"],1,3,.4);
  for(var i=0;i<9;i++){g.strokeStyle="rgba(96,84,66,.4)";g.lineWidth=1;g.beginPath();
    var x=kernel.rnd()*w,y=kernel.rnd()*h*.5;g.moveTo(x,y);
    for(var s=0;s<6;s++){x+=kernel.rr(-22,22);y+=kernel.rr(12,40);g.lineTo(x,y)}g.stroke();}
  for(var j=0;j<7;j++){var sx=kernel.rnd()*w;var sg=g.createLinearGradient(0,0,0,h);
    sg.addColorStop(0,"rgba(84,80,72,.30)");sg.addColorStop(1,"rgba(84,80,72,0)");
    g.fillStyle=sg;g.fillRect(sx,0,kernel.rr(4,14),h*kernel.rr(.3,.8));}
});

kernel.texWood = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#6d5136";g.fillRect(0,0,w,h);
  var n=5,p=h/n;
  for(var j=0;j<n;j++){var y=j*p,v=kernel.rr(-12,12);
    g.fillStyle="rgb("+(118+v)+","+(90+v*.8)+","+(60+v*.6)+")";g.fillRect(0,y+2,w,p-4);
    for(var i=0;i<24;i++){g.globalAlpha=kernel.rr(.08,.3);g.strokeStyle=kernel.rnd()<.6?"#4c3720":"#9a7a52";g.lineWidth=kernel.rr(.7,2);
      var yy=y+4+kernel.rnd()*(p-8);g.beginPath();g.moveTo(0,yy);
      for(var x=0;x<=w;x+=64)g.lineTo(x,yy+Math.sin(x*.02+i)*2.4);g.stroke();}
    g.globalAlpha=1;
    for(var k=0;k<2;k++){var kx=kernel.rnd()*w,ky=y+p/2+kernel.rr(-14,14);
      for(var r=9;r>1;r-=2){g.strokeStyle="rgba(64,44,24,"+(0.25+ (9-r)*0.07)+")";g.lineWidth=1.6;
        g.beginPath();g.ellipse(kx,ky,r*1.7,r,0,0,7);g.stroke();}}
    g.fillStyle="rgba(24,16,8,.8)";g.fillRect(0,y,w,3);
    g.fillStyle="rgba(230,200,160,.18)";g.fillRect(0,y+3,w,2);}
});

texRoof = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#8d9cab";g.fillRect(0,0,w,h); /* tile luminance map, tinted #4A5A6E by material */
  var rows=8,rh=h/rows,n=8,tw=w/n;
  for(var r=0;r<rows;r++)for(var i=-1;i<n+1;i++){
    var x=i*tw+(r%2)*tw/2,y=r*rh,v=kernel.rr(-10,13);
    var gr=g.createLinearGradient(x,y,x+tw,y);
    gr.addColorStop(0,"rgb("+(196+v)+","+(206+v)+","+(218+v)+")");
    gr.addColorStop(.5,"rgb("+(238+v)+","+(242+v)+","+(246+v)+")");
    gr.addColorStop(1,"rgb("+(168+v)+","+(180+v)+","+(196+v)+")");
    g.fillStyle=gr;g.beginPath();g.roundRect(x+2,y-4,tw-4,rh+10,9);g.fill();
    g.fillStyle="rgba(10,14,20,.55)";g.fillRect(x+2,y+rh+2,tw-4,5);
    g.fillStyle="rgba(220,232,240,.16)";g.fillRect(x+tw*.38,y,5,rh);
    if(kernel.rnd()<.30){g.globalAlpha=.65;g.fillStyle="#f7fbff";g.beginPath();
      g.ellipse(x+tw/2,y+rh*.3,tw*.34,rh*.2,0,0,7);g.fill();g.globalAlpha=1;}
  }
});

kernel.texGrass = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#5d6b48";g.fillRect(0,0,w,h);
  kernel.stains(g,w,h,30,"rgba(74,86,52,1)",0.5);kernel.stains(g,w,h,18,"rgba(122,116,78,1)",0.4);
  kernel.stains(g,w,h,10,"rgba(88,76,56,1)",0.35);
  for(var i=0;i<3400;i++){var x=kernel.rnd()*w,y=kernel.rnd()*h;
    g.strokeStyle=["#6d7d50","#4c5a3c","#87935f","#a3a06e","#3f4c34"][Math.floor(kernel.rnd()*5)];
    g.globalAlpha=kernel.rr(.35,.9);g.lineWidth=1.1;g.beginPath();g.moveTo(x,y);
    g.lineTo(x+kernel.rr(-3,3),y-kernel.rr(3,8));g.stroke();}
  g.globalAlpha=1;kernel.speckle(g,w,h,500,["#7c7a68","#5a564a"],1,4,.5);
});

kernel.texSnow = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#f7fbff";g.fillRect(0,0,w,h);
  kernel.stains(g,w,h,22,"rgba(158,194,230,1)",0.45);kernel.stains(g,w,h,14,"rgba(255,255,255,1)",0.6);
  for(var i=0;i<60;i++){g.strokeStyle="rgba(158,194,230,.40)";g.lineWidth=kernel.rr(1,3);g.beginPath();
    var y=kernel.rnd()*h;g.moveTo(0,y);
    for(var x=0;x<=w;x+=48)g.lineTo(x,y+Math.sin(x*.03+i)*7);g.stroke();}
  kernel.speckle(g,w,h,2400,["#ffffff","#cfe4f7"],1,2.2,.8);
  kernel.speckle(g,w,h,90,["#9ec2e6","#7fa8d4"],1,4,.45);
});

kernel.texSand = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#a37c55";g.fillRect(0,0,w,h);
  kernel.stains(g,w,h,24,"rgba(140,102,66,1)",0.5);kernel.stains(g,w,h,16,"rgba(196,158,110,1)",0.45);
  for(var i=0;i<80;i++){g.strokeStyle="rgba(120,86,54,.4)";g.lineWidth=kernel.rr(.8,2.2);g.beginPath();
    var y=kernel.rnd()*h;g.moveTo(0,y);
    for(var x=0;x<=w;x+=40)g.lineTo(x,y+Math.sin(x*.05+i*2)*5);g.stroke();}
  for(var j=0;j<26;j++){g.strokeStyle="rgba(84,60,38,.65)";g.lineWidth=1.4;g.beginPath();
    var x=kernel.rnd()*w,yy=kernel.rnd()*h;g.moveTo(x,yy);
    for(var s=0;s<6;s++){x+=kernel.rr(-40,40);yy+=kernel.rr(-16,30);g.lineTo(x,yy)}g.stroke();}
  kernel.speckle(g,w,h,3600,["#c49a6c","#7d5c3a","#e0bd8e"],1,3,.6);
});

texRock = kernel.makeTex(512,512,function(g,w,h){
  g.fillStyle="#8494a6";g.fillRect(0,0,w,h);
  for(var i=0;i<130;i++){var x=kernel.rnd()*w,y=kernel.rnd()*h,r=kernel.rr(14,80),v=kernel.rr(-22,24);
    g.fillStyle="rgb("+(156+v)+","+(164+v)+","+(174+v)+")";g.globalAlpha=kernel.rr(.35,.8);
    g.beginPath();for(var k=0;k<7;k++){var a=k/7*6.28,rad=r*kernel.rr(.55,1.1);
      k?g.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad*.7):g.moveTo(x+rad,y)}g.closePath();g.fill();}
  g.globalAlpha=1;
  for(var j=0;j<40;j++){g.strokeStyle="rgba(40,34,28,.55)";g.lineWidth=kernel.rr(.8,2.4);g.beginPath();
    var cx=kernel.rnd()*w,cy=kernel.rnd()*h;g.moveTo(cx,cy);
    for(var s=0;s<5;s++){cx+=kernel.rr(-50,50);cy+=kernel.rr(-10,46);g.lineTo(cx,cy)}g.stroke();}
  kernel.stains(g,w,h,14,"rgba(60,50,40,1)",0.3);kernel.speckle(g,w,h,2200,["#4c443c","#a2978a"],1,3,.4);
});

kernel.texBannerKoB = bannerTex("#f5efe6","#b8252a","#b08a3e"); /* white field, blood-red cross */

kernel.texBannerRed = bannerTex("#b8252a","#f5efe6","#c9a04e"); /* Gemini red flag #B8252A, white motif #F5EFE6 */

kernel.texBannerDDA = bannerTex("#22365c","#c8d6ea","#8fa8c8");

kernel.texDoor = kernel.makeTex(256,384,function(g,w,h){
  g.fillStyle="#4c3822";g.fillRect(0,0,w,h);
  var n=5,p=w/n;
  for(var i=0;i<n;i++){var v=kernel.rr(-10,10);
    g.fillStyle="rgb("+(96+v)+","+(72+v)+","+(46+v)+")";g.fillRect(i*p+2,0,p-4,h);
    for(var k=0;k<30;k++){g.globalAlpha=kernel.rr(.1,.32);g.strokeStyle=kernel.rnd()<.6?"#3d2a14":"#8a6a42";g.lineWidth=1.2;
      var x=i*p+4+kernel.rnd()*(p-8);g.beginPath();g.moveTo(x,0);g.lineTo(x+kernel.rr(-5,5),h);g.stroke();}
    g.globalAlpha=1;}
  [40,h/2,h-46].forEach(function(y){
    var gr=g.createLinearGradient(0,y,0,y+26);
    gr.addColorStop(0,"#7c8894");gr.addColorStop(.5,"#454f59");gr.addColorStop(1,"#262d35");
    g.fillStyle=gr;g.fillRect(0,y,w,26);
    for(var i=0;i<7;i++){var x=18+i*(w-36)/6;
      var rg=g.createRadialGradient(x-2,y+11,0,x,y+13,7);
      rg.addColorStop(0,"#e8f0f6");rg.addColorStop(1,"#232a31");
      g.fillStyle=rg;g.beginPath();g.arc(x,y+13,6,0,7);g.fill();}});
},false);

kernel.texBoard = kernel.makeTex(512,340,function(g,w,h){
  g.fillStyle="#3a2d1e";g.fillRect(0,0,w,h);
  g.fillStyle="#54402a";g.fillRect(12,12,w-24,h-24);
  var cols=["前線情報","公會徵人","生活委託"];
  for(var c=0;c<3;c++){var x=22+c*(w-44)/3,cw=(w-44)/3-10;
    g.fillStyle=c===0?"#7e1713":c===1?"#2c3a4a":"#5a4a26";g.fillRect(x,20,cw,38);
    g.fillStyle="#f0e6ce";g.font="700 24px 'Noto Sans TC',sans-serif";g.textAlign="center";
    g.fillText(cols[c],x+cw/2,48);
    for(var i=0;i<4;i++){var y=70+i*64,tilt=kernel.rr(-.03,.03);
      g.save();g.translate(x+cw/2,y+27);g.rotate(tilt);
      g.fillStyle=["#e8dec6","#ded0b2","#efe7d2"][i%3];g.fillRect(-cw/2+5,-27,cw-10,54);
      g.fillStyle="rgba(60,50,38,.75)";
      for(var l=0;l<4;l++)g.fillRect(-cw/2+16,-16+l*11,(cw-34)*kernel.rr(.55,1),3.4);
      g.fillStyle="#a51f1c";g.beginPath();g.arc(0,-23,4.5,0,7);g.fill();
      g.restore();}}
},false);

kernel.texRoute = kernel.makeTex(512,340,function(g,w,h){
  g.fillStyle="#e3d7ba";g.fillRect(0,0,w,h);
  kernel.stains(g,w,h,14,"rgba(150,120,76,1)",0.3);
  g.strokeStyle="#6a5638";g.lineWidth=6;g.strokeRect(10,10,w-20,h-20);
  g.fillStyle="#3c2f1c";g.textAlign="center";
  g.font="800 34px 'Noto Sans TC',serif";g.fillText("商隊補給線",w/2,58);
  g.font="600 18px 'Noto Sans TC',sans-serif";g.fillStyle="#6a5638";
  g.fillText("GRANZAM  ⇄  PANI",w/2,88);
  g.strokeStyle="#8a6a3e";g.lineWidth=3;g.setLineDash([9,7]);g.beginPath();
  g.moveTo(80,268);g.bezierCurveTo(170,170,240,300,320,190);g.bezierCurveTo(370,130,400,150,438,116);g.stroke();
  g.setLineDash([]);
  function node(x,y,label,sub,col){g.fillStyle=col;g.beginPath();g.arc(x,y,13,0,7);g.fill();
    g.strokeStyle="#f2e8d0";g.lineWidth=3.4;g.stroke();
    g.fillStyle="#3c2f1c";g.font="800 24px 'Noto Sans TC',sans-serif";g.fillText(label,x,y+42);
    g.font="600 15px 'Noto Sans TC',sans-serif";g.fillStyle="#7a6440";g.fillText(sub,x,y+64);}
  node(80,268,"55 格朗札姆","血盟總部","#a51f1c");
  node(256,238,"轉移門","盤查哨","#5a6a76");
  node(438,116,"56 帕尼村","神聖龍聯合","#2c4a7e");
  g.fillStyle="#7e1713";g.font="700 17px 'Noto Sans TC',sans-serif";
  g.fillText("⚠ 帕尼外圍 Geocrawler 未除 · 夜間勿獨行",w/2,322);
},false);

texWindow = kernel.makeTex(128,192,function(g,w,h){
  g.fillStyle="#2a3b4c";g.fillRect(0,0,w,h); /* deep blue-grey glass #2A3B4C */
  var gr=g.createLinearGradient(0,0,w,h);
  gr.addColorStop(0,"rgba(190,220,240,.55)");gr.addColorStop(.4,"rgba(90,120,150,.12)");
  gr.addColorStop(.62,"rgba(170,205,230,.34)");gr.addColorStop(1,"rgba(30,44,58,.1)");
  g.fillStyle=gr;g.fillRect(0,0,w,h);
  /* 十字窗框改由 windowUnit 的外凸合併幾何負責，貼圖只留玻璃斜光 */
},false);

kernel.MAT = {
  /* Gemini 死黑修正：主牆 #C8D0D8 r.72 m.15（紋理近白亮度圖、暗部 #6E8299）；
     屋頂/尖塔鋼 #4A5A6E r.32 m.78；稜線鑲邊 trim #8FA4BC r.24 m.88 */
  stone:kernel.std({map:texStone,color:0xb4bfca,roughness:.88,metalness:.04}), /* 石：冷灰、粗糙、幾乎不反光 */
  stoneInner:kernel.std({map:texStone,color:0x8e9aa6,roughness:.86,metalness:.05,side:kernel.THREE.BackSide}), /* 塔樓內殼/石磚 rough .86 */
  stoneTile:kernel.std({map:texStone,color:0xb8c2cc,roughness:.86,metalness:.06}), /* 室內石磚 rough .86 */
  cabinetWood:kernel.std({map:kernel.texWood,color:0xc8a878,roughness:.72}), /* 木櫃 rough .72 */
  snowEdge:kernel.std({color:0xeaf2f8,roughness:.90}), /* 冰湖邊緣積雪 #EAF2F8 rough .90 */
  steel:kernel.std({map:texSteel,color:0xd6e0ea,roughness:.34,metalness:.88}), /* 鋼：亮面高金屬，與石/灰泥拉開 */
  darkSteel:kernel.std({color:0x46586c,roughness:.4,metalness:.8}), /* 深鋼結構 */
  trim:kernel.std({color:0x8fa4bc,roughness:.24,metalness:.88}), /* ridge trim #8FA4BC */
  silver:kernel.std({color:0xd7e4ee,roughness:.18,metalness:1}),
  brass:kernel.std({color:0xb08a3e,roughness:.3,metalness:.95}),
  plaster:kernel.std({map:texPlaster,color:0xe8dfcc,roughness:.94,metalness:0}), /* 灰泥：暖奶油色、霧面 */
  wood:kernel.std({map:kernel.texWood,roughness:.88}),
  darkWood:kernel.std({color:0x4a3722,roughness:.9}),
  roof:kernel.std({map:texRoof,color:0x3c4c60,roughness:.46,metalness:.7}), /* 屋頂鋼瓦：比 darkSteel 深一階 */
  rock:kernel.std({map:texRock,roughness:.97}),
  snowRock:kernel.std({map:texRock,color:0xd6e6f5,roughness:.9}),
  red:kernel.std({color:0xb8252a,roughness:.82}),
  cream:kernel.std({color:0xf7fbff,roughness:.9}), /* snow lit #F7FBFF (drifts, pine snow, bedding) */
  snow:kernel.std({map:kernel.texSnow,roughness:.92}),
  snowShade:kernel.std({color:0x9ec2e6,roughness:.94}), /* snow shadow, sky blue */
  ice:kernel.std({color:0xcfe9fa,roughness:.16,metalness:.05,transparent:true,opacity:.82,emissive:0x3a6a94,emissiveIntensity:.18}),
  flame:kernel.std({color:0xffc46a,emissive:0xff9a2e,emissiveIntensity:2.4,roughness:.6,transparent:true,opacity:.92}), /* brazier #FF9A2E */
  pine:kernel.std({color:0x2f5240,roughness:.95}),
  pineSnow:kernel.std({color:0x3d6350,roughness:.95}),
  trunk:kernel.std({color:0x4c3a28,roughness:.95}),
  glass:kernel.std({map:texWindow,color:0xffffff,roughness:.15,metalness:.25,emissive:0x2a3b4c,emissiveIntensity:.08}), /* #2A3B4C glass (texture) */
  winLit:kernel.std({map:texWindow,roughness:.15,metalness:.25,emissive:0xffba66,emissiveIntensity:0}), /* night #FFBA66, intensity driven to .65 by daynight */
  lampGlow:kernel.std({color:0xffd9a0,emissive:0xff9a2e,emissiveIntensity:1.6,roughness:.4}),
  crystal:kernel.std({color:0x9fd4e8,roughness:.08,metalness:.1,emissive:0x2a6a8c,emissiveIntensity:.55,transparent:true,opacity:.92}),
  sandRock:kernel.std({map:texRock,color:0xc09a72,roughness:.97}),
  canvas:kernel.std({color:0xb8a888,roughness:.95,side:kernel.THREE.DoubleSide}),
  black:kernel.std({color:0x141a20,roughness:.9})
};
}
