/**
 * 第 47 層 回憶之丘與繁花之城 — 守層 Boss「繁花女王・維奧拉」建模（原創）
 * 職責：巨花女王本體（花瓣裙/翼、藤蔓手臂、花蕊核心、蝴蝶翅膀程序化紋理）
 *       與姿勢函數 poseBossFlora。戰鬥邏輯在 systems/boss.js。
 * 考據：原作（小說/動畫）未確認 47 層守層 Boss，本角色為本 Demo 原創，
 *       不冒充原作；蝴蝶＋花粉機制僅受植物系怪物生態啟發。
 * 依賴（kernel 共享）：SPH, CONE, CYL, TOR, M, MM, TAU, tube, lathe, partMesh,
 *       makeChar, poseChar, cnv, tex, clamp, lerp, rr, rng
 * 匯出（kernel 共享）：buildBossFlora, poseBossFlora
 */

let kernel;

/* 蝴蝶翅膀程序化紋理：上下翅瓣、漸層、眼斑、翅脈、深色翅緣 */
function wingCanvas(mirror) {
  return kernel.cnv(512, 512, (g, w, h) => {
    const R = kernel.mulberry(mirror ? 4702 : 4701);
    g.clearRect(0, 0, w, h);
    g.save();
    if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    // 翅形：上翅大瓣 + 下翅小瓣（根部在左下）
    const lobe = (cx, cy, rx, ry, rot, c0, c1) => {
      const gr = g.createRadialGradient(40, 470, 30, cx, cy, rx * 1.25);
      gr.addColorStop(0, c0); gr.addColorStop(.55, c1); gr.addColorStop(1, "#5a2a72");
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, 7); g.fill();
      g.lineWidth = 13; g.strokeStyle = "rgba(46,20,64,.92)"; g.stroke();
      g.lineWidth = 4; g.strokeStyle = "rgba(255,214,120,.85)";
      g.beginPath(); g.ellipse(cx, cy, rx - 13, ry - 13, rot, 0, 7); g.stroke();
    };
    lobe(285, 168, 218, 148, -.42, "#ffd9ec", "#f27db4");
    lobe(238, 372, 168, 118, .34, "#e6d4ff", "#9a6fd8");
    // 翅脈：自根部放射
    g.strokeStyle = "rgba(70,30,90,.55)"; g.lineWidth = 5; g.lineCap = "round";
    for (const [x, y] of [[470, 90], [440, 190], [380, 275], [330, 350], [350, 450], [255, 478]]) {
      g.beginPath(); g.moveTo(42, 468);
      g.quadraticCurveTo(180, 400 - (468 - y) * .25, x, y); g.stroke();
    }
    // 眼斑與金粉斑
    const spot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    spot(392, 128, 34, "#4a2566"); spot(392, 128, 22, "#7fd4e8"); spot(392, 128, 10, "#fff3c8");
    spot(300, 392, 26, "#4a2566"); spot(300, 392, 16, "#ffb7d4"); spot(300, 392, 7, "#fff3c8");
    for (let i = 0; i < 46; i++) {
      const x = 90 + R() * 380, y = 40 + R() * 430;
      spot(x, y, 3 + R() * 8, R() > .5 ? "rgba(255,233,168,.9)" : "rgba(255,255,255,.85)");
    }
    g.restore();
  });
}

/* 花瓣零件（指向 +Y，pivot 在瓣根）：主瓣＋內層亮瓣＋瓣尖＋中脈，三級細節 */
function petalItems(len, wid, colMain, colInner, colTip) {
  const it = [
    [kernel.SPH(.5, 16, 12), kernel.M(0, len * .46, 0, 0, 0, 0, wid * 2, len * 1.04, .16), colMain],
    [kernel.SPH(.5, 14, 10), kernel.M(0, len * .42, .035, 0, 0, 0, wid * 1.35, len * .82, .1), colInner],
    [kernel.SPH(.5, 12, 9), kernel.M(0, len * .86, .01, 0, 0, 0, wid * .9, len * .42, .08), colTip],
    [kernel.CYL(.008, .016, len * .8, 6), kernel.M(0, len * .44, .055, 0, 0, 0), 0xfff0f6],
  ];
  for (const s of [-1, 1]) // 側脈
    it.push([kernel.CYL(.005, .01, len * .55, 5),
      kernel.M(s * wid * .42, len * .4, .045, 0, 0, s * .5), colInner]);
  return it;
}

function buildBossFlora() {
  const THREE = kernel.THREE;
  const petalMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .52, side: THREE.DoubleSide,
    emissive: 0xd84f8a, emissiveIntensity: .07,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .68, side: THREE.DoubleSide,
    emissive: 0x2e6e3a, emissiveIntensity: .05,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffd23e, roughness: .25, emissive: 0xffa81c, emissiveIntensity: 1.1,
  });

  /* 本體：既有人物骨架放大（7.5 頭身），高約 5.7m＋花冠/翼尖約 6.6m */
  const ch = kernel.makeChar({
    female: true, hair: 0xa83a72, style: "long", hairLen: .8,
    top: 0xf8e8f0, top2: 0xe86a9e, dress: true, skirt: 0xd84f8a, skirtLen: .6,
    flare: .42, puff: true, corset: 0x4a7d42, stockings: 0xfdf2f6,
    boots: 0x7a3a5e, tallBoots: true, eyes: "#8a3ac4", face: "smile",
    fringe: "sweep", skin: 0xf8d8c4, scale: 3.3, hero: true, seed: 47047,
  });
  const root = ch.root;
  if (ch.skirt) ch.skirt.visible = false;      // 裙改由花瓣裙取代
  ch.armL.sh.visible = false; ch.armR.sh.visible = false; // 手臂改藤蔓臂

  /* 花瓣裙：12 瓣，bloom 0=花苞合攏包覆全身，1=全開成裙 */
  const skirt = [];
  for (let i = 0; i < 12; i++) {
    const yaw = new THREE.Group(); yaw.rotation.y = i / 12 * kernel.TAU;
    yaw.position.y = .04; ch.hips.add(yaw);
    const tilt = new THREE.Group(); yaw.add(tilt);
    const cols = i % 3 === 0 ? [0xf27db4, 0xffc4dc, 0xfff0f6]
      : i % 3 === 1 ? [0xe85a9e, 0xff9ec6, 0xffd9ec] : [0xc45fd8, 0xe8a8f0, 0xfff0fa];
    const mesh = kernel.partMesh(petalItems(1.08, .21, ...cols), petalMat);
    tilt.add(mesh); skirt.push(tilt);
  }
  /* 裙下葉萼環 */
  const sepal = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * kernel.TAU + .3;
    sepal.push([kernel.SPH(.5, 12, 9),
      kernel.MM(kernel.M(0, 0, 0, a), kernel.M(0, .1, .14, 0, 1.15, 0, .3, .62, .09)),
      i % 2 ? 0x4a8a4c : 0x3c7a42]);
  }
  ch.hips.add(kernel.partMesh(sepal, leafMat));

  /* 背後花瓣扇（綻放時展開） */
  const backFan = new THREE.Group(); backFan.position.set(0, .34, -.13); ch.torso.add(backFan);
  const backPetals = [];
  for (let i = -2; i <= 2; i++) {
    const tilt = new THREE.Group(); tilt.rotation.z = i * .52; backFan.add(tilt);
    tilt.add(kernel.partMesh(petalItems(.62, .15, 0xe86ab0, 0xffc4dc, 0xfff6fa), petalMat));
    backPetals.push(tilt);
  }

  /* 蝴蝶翅膀（程序化紋理，雙面） */
  const wings = {};
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * .05, .36, -.14); ch.torso.add(piv);
    const tex = kernel.tex(wingCanvas(s < 0), false);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, alphaTest: .42, side: THREE.DoubleSide, roughness: .5,
      emissive: 0xff8fc0, emissiveMap: tex, emissiveIntensity: .32,
    });
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.12), mat);
    wing.position.set(s * .58, .1, -.04);
    if (s < 0) wing.rotation.y = Math.PI;
    piv.add(wing);
    wings[s < 0 ? "L" : "R"] = { piv, mat };
  }

  /* 藤蔓手臂：肩→肘→花手，纏葉與刺 */
  function vineArm(side) {
    const sh = new THREE.Group(); sh.position.set(side * .175, .37, 0); ch.torso.add(sh);
    const up = [
      [kernel.tube([[0, 0, 0], [side * .1, -.14, .02], [side * .13, -.3, .05]], .045, 12), kernel.M(), 0x4a7d42],
      [kernel.tube([[0, .02, .03], [side * .13, -.1, .07], [side * .1, -.28, .1]], .02, 10), kernel.M(), 0x6d9a4c],
    ];
    for (let i = 0; i < 5; i++) {
      const t = i / 4, a = i * 2.4;
      up.push([kernel.SPH(.5, 10, 8),
        kernel.M(side * (.04 + t * .1) + Math.cos(a) * .05, -.05 - t * .24, Math.sin(a) * .05, -a, 0, .7, .16, .05, .09),
        i % 2 ? 0x5d9a52 : 0x4a8a4c]);
      up.push([kernel.CONE(.014, .07, 6),
        kernel.M(side * (.06 + t * .09), -.08 - t * .2, .05, 0, 1.2, side * -.6), 0xe8e4c8]);
    }
    up.push([kernel.SPH(.075, 12, 10), kernel.M(0, .02, 0), 0xe86a9e]); // 肩花
    up.push([kernel.SPH(.045, 10, 8), kernel.M(0, .05, .05), 0xffd23e]);
    sh.add(kernel.partMesh(up, leafMat));
    const el = new THREE.Group(); el.position.set(side * .13, -.3, .05); sh.add(el);
    const fo = [
      [kernel.tube([[0, 0, 0], [side * .05, -.2, .04], [side * .03, -.4, .08]], .034, 12), kernel.M(), 0x557f42],
      [kernel.tube([[0, 0, -.03], [side * .09, -.18, .02], [side * .06, -.38, .05]], .015, 10), kernel.M(), 0x7ab05e],
    ];
    for (let i = 0; i < 4; i++) {
      const t = i / 3, a = i * 2.1 + 1;
      fo.push([kernel.SPH(.5, 10, 8),
        kernel.M(side * .04 + Math.cos(a) * .045, -.08 - t * .28, .04 + Math.sin(a) * .045, -a, 0, .8, .13, .04, .07),
        i % 2 ? 0x6da85c : 0x4a8a4c]);
    }
    el.add(kernel.partMesh(fo, leafMat));
    /* 花手：五瓣＋花蕊＋藤指 */
    const hand = new THREE.Group(); hand.position.set(side * .03, -.42, .08); el.add(hand);
    const hi = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * kernel.TAU;
      hi.push([kernel.SPH(.5, 12, 9),
        kernel.MM(kernel.M(0, 0, 0, a), kernel.M(0, -.02, .075, 0, 1.25, 0, .13, .3, .05)),
        i % 2 ? 0xff9ec6 : 0xf27db4]);
    }
    hi.push([kernel.SPH(.05, 12, 10), kernel.M(0, -.03, .03), 0xffd23e]);
    for (let i = -1; i <= 1; i++)
      hi.push([kernel.tube([[i * .03, -.03, .04], [i * .05, -.13, .09], [i * .04, -.2, .06]], .011, 8),
        kernel.M(), 0x557f42]);
    hand.add(kernel.partMesh(hi, petalMat));
    return { sh, el, hand, side };
  }
  const armL = vineArm(-1), armR = vineArm(1);

  /* 花蕊核心（胸前弱點）：小瓣環＋發光核＋雄蕊＋點光 */
  const coreGrp = new THREE.Group(); coreGrp.position.set(0, .3, .15); ch.torso.add(coreGrp);
  const corePetals = [];
  for (let i = 0; i < 7; i++) {
    const yaw = new THREE.Group(); yaw.rotation.y = i / 7 * kernel.TAU; coreGrp.add(yaw);
    const tilt = new THREE.Group(); tilt.rotation.x = 1.15; yaw.add(tilt);
    tilt.add(kernel.partMesh(petalItems(.17, .055, 0xffb7d4, 0xffe3f0, 0xffffff), petalMat));
    corePetals.push(tilt);
  }
  const core = new THREE.Mesh(kernel.SPH(.062, 20, 16), coreMat);
  core.position.z = .035; coreGrp.add(core);
  const coreInner = new THREE.Mesh(kernel.SPH(.034, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  coreInner.position.z = .07; coreGrp.add(coreInner);
  const stamens = [];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * kernel.TAU;
    stamens.push([kernel.CYL(.003, .005, .09, 5),
      kernel.M(Math.cos(a) * .055, Math.sin(a) * .055, .05, 0, 1.1, a + Math.PI / 2), 0xffe9a8]);
    stamens.push([kernel.SPH(.013, 8, 6),
      kernel.M(Math.cos(a) * .085, Math.sin(a) * .085, .085), 0xffc94d]);
  }
  coreGrp.add(kernel.partMesh(stamens, petalMat));
  const coreLight = new THREE.PointLight(0xff9ec6, 14, 17, 1.8);
  coreLight.position.set(0, .3, .5); ch.torso.add(coreLight);

  /* 花冠＋觸角（蝴蝶） */
  const crown = [];
  for (let i = 0; i < 9; i++) {
    const yaw = new THREE.Group(); yaw.rotation.y = i / 9 * kernel.TAU;
    yaw.position.y = .13; ch.head.add(yaw);
    const tilt = new THREE.Group(); yaw.add(tilt);
    tilt.add(kernel.partMesh(petalItems(.3, .085,
      i % 2 ? 0xf27db4 : 0xffc94d, 0xffe3f0, 0xffffff), petalMat));
    crown.push(tilt);
  }
  const antennae = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * .05, .16, .04); ch.head.add(g);
    g.add(kernel.partMesh([
      [kernel.tube([[0, 0, 0], [s * .07, .13, .02], [s * .15, .2, -.02]], .008, 10), kernel.M(), 0x5a2a4a],
      [kernel.SPH(.026, 12, 10), kernel.M(s * .16, .21, -.02), 0xffd23e],
      [kernel.SPH(.015, 10, 8), kernel.M(s * .16, .23, 0), 0xfff3c8],
    ], petalMat));
    antennae.push(g);
  }
  /* 頸環花串 */
  const necklace = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - .5) * 2.2;
    necklace.push([kernel.SPH(.026, 10, 8),
      kernel.M(Math.sin(a) * .085, .42 - Math.cos(a) * .045, Math.cos(a) * .075),
      [0xff9ec6, 0xffffff, 0xffd23e][i % 3]]);
  }
  ch.torso.add(kernel.partMesh(necklace, petalMat));

  /* 氣場花瓣環：雙層旋轉瓣環（合併單 mesh，pose 依階段加速/變色） */
  const auraMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .45, side: THREE.DoubleSide,
    emissive: 0xf24f8e, emissiveIntensity: .55, transparent: true, opacity: .92,
  });
  const auraItems = [];
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 14 : 18, R = ring ? .78 : .98, y = ring ? .62 : .3;
    for (let i = 0; i < n; i++) {
      const a = i / n * kernel.TAU + ring * .22;
      auraItems.push([kernel.SPH(.5, 12, 9),
        kernel.MM(kernel.M(0, 0, 0, a), kernel.M(0, y, R, 0, -.5, 0, .17, .34, .055)),
        [0xff9ec6, 0xffc4dc, 0xc4a8f0, 0xffe9a8][(i + ring) % 4]]);
    }
  }
  const aura = kernel.partMesh(auraItems, auraMat);
  aura.castShadow = false;
  ch.hips.add(aura);
  /* 背後光暈（加色精靈，輪廓震懾） */
  const haloTex = kernel.tex(kernel.cnv(256, 256, g => {
    const gr = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,220,238,.95)");
    gr.addColorStop(.32, "rgba(255,158,198,.5)");
    gr.addColorStop(.62, "rgba(196,120,220,.22)");
    gr.addColorStop(1, "rgba(160,80,200,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(255,217,138,.8)"; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke();
    g.strokeStyle = "rgba(255,183,207,.55)"; g.lineWidth = 3;
    g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) {           // 環上花瓣刻度
      const a = i / 12 * Math.PI * 2;
      g.save(); g.translate(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
      g.rotate(a + Math.PI / 2); g.fillStyle = "rgba(255,240,246,.9)";
      g.beginPath(); g.ellipse(0, 0, 7, 15, 0, 0, 7); g.fill(); g.restore();
    }
  }), false);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex, transparent: true, opacity: .5, depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  halo.scale.set(2.5, 2.5, 1); halo.position.set(0, .42, -.34);
  ch.torso.add(halo);

  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  aura.castShadow = false;
  return {
    root, ch, skirt, crown, backPetals, backFan, wings, armL, armR,
    coreGrp, core, coreInner, corePetals, coreMat, coreLight, antennae,
    petalMat, leafMat, aura, auraMat, halo,
  };
}

/**
 * 姿勢：p = {bloom 0..1, coreOpen 0..1, enrage 0..1, hurt 0..1,
 *   armL/armR:{sh:[x,y,z],el:x}, lean, spin, lookPitch, flap}
 */
function poseBossFlora(rig, t, dt, p) {
  const bloom = kernel.clamp(p.bloom ?? .55, 0, 1);
  const sway = Math.sin(t * 1.15) * .05, sway2 = Math.sin(t * .83 + 1.4) * .04;
  kernel.poseChar(rig.ch, t, dt, {
    speed: 0, air: true, lookPitch: p.lookPitch ?? .16,
    lean: (p.lean || 0) + sway2 * .5, torsoYaw: sway,
  });
  rig.ch.hips.rotation.z += sway;
  rig.ch.hips.position.y += Math.sin(t * 1.6) * .012; // 懸浮呼吸
  if (p.spin) rig.ch.hips.rotation.y += p.spin;
  if (p.hurt > 0) {
    rig.ch.torso.rotation.x -= p.hurt * .22;
    rig.ch.head.rotation.x -= p.hurt * .3;
    rig.root.position.x += Math.sin(t * 55) * .05 * p.hurt;
  }
  // 花瓣裙：合攏(-.14) → 全開裙襬(2.42)，逐瓣波浪
  rig.skirt.forEach((tilt, i) => {
    const wave = Math.sin(t * 1.9 + i * 1.05) * .055 * bloom;
    tilt.rotation.x = kernel.lerp(-.14, 2.42, bloom) + wave;
  });
  rig.crown.forEach((tilt, i) => {
    tilt.rotation.x = kernel.lerp(-.25, .92, bloom) + Math.sin(t * 2.2 + i) * .05;
  });
  rig.backPetals.forEach((tilt, i) => {
    tilt.rotation.x = kernel.lerp(.15, -.62, bloom) + Math.sin(t * 1.7 + i * 1.3) * .06;
  });
  rig.backFan.rotation.x = -.18 - bloom * .25;
  // 翅膀：綻放展開＋拍動（狂暴更快）
  const flap = (p.flap ?? 1) * Math.sin(t * (5.2 + (p.enrage || 0) * 3.4)) * .34;
  for (const [w, s] of [[rig.wings.L, -1], [rig.wings.R, 1]]) {
    w.piv.rotation.y = s * kernel.lerp(.95, .18, bloom) + s * flap;
    w.piv.rotation.z = s * kernel.lerp(-.5, .22, bloom) + Math.sin(t * 1.3) * .05;
    w.mat.emissiveIntensity = .3 + bloom * .22 + (p.enrage || 0) * .55;
  }
  // 藤蔓臂
  for (const [arm, ap] of [[rig.armL, p.armL], [rig.armR, p.armR]]) {
    const s = arm.side, d = ap || {};
    const sh = d.sh || [Math.sin(t * 1.2 + s) * .16 - .12, 0, s * (.34 + bloom * .3)];
    arm.sh.rotation.set(sh[0], sh[1] || 0, sh[2]);
    arm.el.rotation.x = d.el ?? (-.42 + Math.sin(t * 1.5 + s * 2) * .14);
    arm.hand.rotation.z = Math.sin(t * 2 + s) * .3;
  }
  // 核心：暴露時瓣環打開、核膨脹發光
  const co = kernel.clamp(p.coreOpen ?? 0, 0, 1);
  rig.corePetals.forEach((tilt, i) => {
    tilt.rotation.x = kernel.lerp(.55, 1.75, co) + Math.sin(t * 3 + i * 1.7) * .07 * co;
  });
  const pulse = 1 + Math.sin(t * (3 + co * 5)) * .1 + co * .55;
  rig.core.scale.setScalar(pulse);
  rig.coreInner.scale.setScalar(pulse);
  rig.coreMat.emissiveIntensity = .85 + co * 2.4 + (p.enrage || 0) * .8;
  rig.coreLight.intensity = 10 + co * 46 + Math.sin(t * 4) * 4;
  rig.coreLight.color.setHex(p.enrage > .5 ? 0xff5a7a : 0xff9ec6);
  rig.antennae.forEach((g, i) => {
    g.rotation.z = Math.sin(t * 2.4 + i * 2.2) * .14;
    g.rotation.x = Math.cos(t * 1.9 + i) * .1;
  });
  // 氣場環旋轉＋光暈呼吸（階段越高越快越亮）
  const ph = p.phase || 1;
  rig.aura.rotation.y = t * (0.9 + ph * .55 + (p.enrage || 0) * 1.6);
  rig.aura.rotation.x = Math.sin(t * .8) * .1;
  rig.aura.scale.setScalar(.55 + bloom * .55 + (p.auraBurst || 0) * .8);
  rig.auraMat.emissiveIntensity = .4 + ph * .22 + (p.enrage || 0) * .8 + (p.auraBurst || 0) * 1.6;
  rig.auraMat.opacity = .35 + bloom * .6;
  rig.halo.material.opacity = (.28 + bloom * .3 + (p.enrage || 0) * .3 +
    Math.sin(t * 2.3) * .06 + (p.auraBurst || 0) * .4);
  const hs = 2.3 + bloom * .5 + (p.auraBurst || 0) * 1.1;
  rig.halo.scale.set(hs, hs, 1);
  rig.halo.material.rotation = t * .12;
  // 狂暴變色：花瓣染深紅紫
  const e = kernel.clamp(p.enrage || 0, 0, 1);
  rig.petalMat.color.setRGB(1, 1 - e * .42, 1 - e * .3);
  rig.petalMat.emissive.setHex(e > .5 ? 0xb81c4a : 0xd84f8a);
  rig.petalMat.emissiveIntensity = .07 + e * .3 + (p.hurt || 0) * .8 +
    (ph === 2 ? .1 : 0) + (p.auraBurst || 0) * .5;
  if (ph === 2 && e <= .5) rig.petalMat.emissive.setHex(0xc43a9e); // P2 粉紫階段色
}

export function register(context) {
  kernel = context;
  kernel.buildBossFlora = buildBossFlora;
  kernel.poseBossFlora = poseBossFlora;
}

export async function init(context) {
  kernel = context;
}
