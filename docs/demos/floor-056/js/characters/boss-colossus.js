/**
 * 第 56 層 帕尼村與巨樹古道 — 守門巨像建模與 Boss 房場景
 * 職責：守門巨像（Demo 原創，非原作 Boss）、小巨像、圓形競技場的
 *       純建模（倒角造型、二三級細節、程序化紋理、InstancedMesh 合批）。
 *       戰鬥邏輯在 js/systems/boss.js，本檔不做任何判定。
 * 依賴（kernel 共享）：THREE, BOSS56, stoneC, steelC, woodC, tex, cnv, mulberry, TAU
 * 匯出（kernel 共享）：buildColossus, buildMinion, buildBossArena
 */

let kernel;

/* 共用材質（全場只建一份，壓 Draw Calls） */
let M = null;
function mats() {
  if (M) return M;
  const T = kernel.THREE;
  const stoneTex = kernel.tex(kernel.stoneC, true); stoneTex.repeat.set(2, 2);
  const steelTex = kernel.tex(kernel.steelC, true); steelTex.repeat.set(1.5, 1.5);
  const woodTex = kernel.tex(kernel.woodC, true);
  const floorC = kernel.cnv(1024, 1024, (g, w, h) => {           // 競技場石板＋放射裂紋
    const R = kernel.mulberry(5601);
    g.fillStyle = "#5d5a52"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.globalAlpha = .05 + R() * .12;
      g.fillStyle = R() > .5 ? "#7a766a" : "#403d36";
      g.fillRect(R() * w, R() * h, 2 + R() * 9, 2 + R() * 9); }
    g.globalAlpha = 1; g.strokeStyle = "rgba(24,22,18,.85)"; g.lineWidth = 5;
    for (let r = 90; r < 760; r += 92) { g.beginPath(); g.arc(w/2, h/2, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * kernel.TAU;
      g.beginPath(); g.moveTo(w/2 + Math.cos(a) * 60, h/2 + Math.sin(a) * 60);
      g.lineTo(w/2 + Math.cos(a) * 740, h/2 + Math.sin(a) * 740); g.stroke(); }
    g.strokeStyle = "rgba(216,164,92,.5)"; g.lineWidth = 3;      // 銅鑲嵌紋章圈
    g.beginPath(); g.arc(w/2, h/2, 300, 0, 7); g.stroke();
    g.beginPath(); g.arc(w/2, h/2, 470, 0, 7); g.stroke();
    for (let i = 0; i < 40; i++) {                                // 裂紋
      let x = R() * w, y = R() * h, a = R() * 7;
      g.strokeStyle = "rgba(20,18,14,.6)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 7; j++) { a += (R() - .5) * 1.2; x += Math.cos(a) * 26; y += Math.sin(a) * 26; g.lineTo(x, y); }
      g.stroke(); }
  });
  const bannerC = kernel.cnv(256, 512, (g, w, h) => {            // 聖龍聯合風格旗幟（原創紋章）
    g.fillStyle = "#274b6d"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1b3550"; g.fillRect(0, 0, w, 26); g.fillRect(0, h - 60, w, 60);
    g.strokeStyle = "#d8a45c"; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#cfe9f2"; g.beginPath();                      // 門形紋章
    g.moveTo(58, 330); g.lineTo(58, 150); g.quadraticCurveTo(128, 84, 198, 150);
    g.lineTo(198, 330); g.lineTo(162, 330); g.lineTo(162, 176);
    g.quadraticCurveTo(128, 138, 94, 176); g.lineTo(94, 330); g.closePath(); g.fill();
    g.fillStyle = "#d8a45c"; g.fillRect(118, 226, 20, 104);
    g.beginPath(); g.arc(128, 200, 17, 0, 7); g.fill();
  });
  M = {
    stone:  new T.MeshStandardMaterial({ map: stoneTex, roughness: .92, metalness: .04 }),
    stoneD: new T.MeshStandardMaterial({ map: stoneTex, color: 0x8d867c, roughness: .95 }),
    steel:  new T.MeshStandardMaterial({ map: steelTex, roughness: .42, metalness: .82 }),
    steelD: new T.MeshStandardMaterial({ map: steelTex, color: 0x5a6068, roughness: .5, metalness: .85 }),
    bronze: new T.MeshStandardMaterial({ color: 0xc98f4e, roughness: .34, metalness: .9 }),
    wood:   new T.MeshStandardMaterial({ map: woodTex, roughness: .85 }),
    woodD:  new T.MeshStandardMaterial({ map: woodTex, color: 0x9a7a58, roughness: .9 }),
    floor:  new T.MeshStandardMaterial({ map: kernel.tex(floorC, false), roughness: .88, metalness: .06 }),
    banner: new T.MeshStandardMaterial({ map: kernel.tex(bannerC, false), side: T.DoubleSide, roughness: .9 }),
    core:   new T.MeshStandardMaterial({ color: 0x3a2408, emissive: 0xffa63e, emissiveIntensity: 2.2, roughness: .3 }),
    eye:    new T.MeshBasicMaterial({ color: 0xffc46b }),
    crack:  new T.MeshBasicMaterial({ color: 0xff8a34, transparent: true, opacity: 0 }),
    flame:  new T.MeshBasicMaterial({ color: 0xffa63e, transparent: true, opacity: .85,
              blending: T.AdditiveBlending, depthWrite: false }),
    shaft:  new T.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: .10,
              blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }),
  };
  return M;
}

function add(parent, geo, mat, x, y, z, o) {
  const m = new kernel.THREE.Mesh(geo, mat);
  m.position.set(x || 0, y || 0, z || 0);
  if (o) { if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
           if (o.s) m.scale.setScalar(o.s); if (o.sx || o.sy || o.sz) m.scale.set(o.sx || 1, o.sy || 1, o.sz || 1); }
  m.castShadow = !(o && o.noShadow); m.receiveShadow = true;
  parent.add(m); return m;
}
const RB = (w, h, d, r) => new kernel.THREE.RoundedBoxGeometry(w, h, d, 2, r == null ? Math.min(w, h, d) * .16 : r);
const CYL = (a, b, h, s) => new kernel.THREE.CylinderGeometry(a, b, h, s || 14);
const SPH = (r, w, h) => new kernel.THREE.SphereGeometry(r, w || 16, h || 12);
const TOR = (r, t, a) => new kernel.THREE.TorusGeometry(r, t, 6, 18, a || kernel.TAU);
const grp = (parent, x, y, z) => { const g = new kernel.THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; };

/* 靜態合併：同一群組內同材質的直接子網格合併成一個（壓 Draw Calls）。
   透明/發光/需獨立顯隱的網格以 userData.keep 排除；動畫群組本身保留。 */
function mergeStatic(root) {
  const BGU = kernel.THREE.BufferGeometryUtils;
  if (!BGU) return;
  const groups = [];
  root.traverse(o => { if (o.isGroup) groups.push(o); });
  for (const g of groups) {
    const byMat = new Map();
    for (const child of [...g.children]) {
      if (!child.isMesh || child.isInstancedMesh || child.userData.keep) continue;
      if (child.material.transparent) continue;
      if (!byMat.has(child.material)) byMat.set(child.material, []);
      byMat.get(child.material).push(child);
    }
    for (const [mat, meshes] of byMat) {
      if (meshes.length < 2) continue;
      const geos = meshes.map(mn => {
        mn.updateMatrix();
        const geo = mn.geometry.clone().applyMatrix4(mn.matrix);
        return geo.index ? geo.toNonIndexed() : geo;
      });
      const merged = BGU.mergeGeometries(geos, false);
      if (!merged) continue;
      const mesh = new kernel.THREE.Mesh(merged, mat);
      mesh.castShadow = meshes.some(mn => mn.castShadow);
      mesh.receiveShadow = true;
      meshes.forEach(mn => g.remove(mn));
      g.add(mesh);
    }
  }
}

/* 深層靜態合併：競技場不動的部分（牆/看台/柱陣/石像/旗幟…）跨群組
   按材質合併到場景根；機關與封門等會動的子樹以 skipRoots 排除。 */
function mergeDeep(root, skipRoots) {
  const BGU = kernel.THREE.BufferGeometryUtils;
  if (!BGU) return;
  const skip = new Set(skipRoots);
  const byMat = new Map();
  root.updateMatrixWorld(true);
  (function walk(o, skipped) {
    const sk = skipped || skip.has(o);
    if (!sk && o.isMesh && !o.isInstancedMesh && !o.userData.keep && !o.material.transparent) {
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(o);
    }
    [...o.children].forEach(c => walk(c, sk));
  })(root, false);
  for (const [mat, meshes] of byMat) {
    if (meshes.length < 2) continue;
    const geos = meshes.map(mn => {
      const geo = mn.geometry.clone().applyMatrix4(mn.matrixWorld);
      return geo.index ? geo.toNonIndexed() : geo;
    });
    const merged = BGU.mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new kernel.THREE.Mesh(merged, mat);
    mesh.castShadow = meshes.some(mn => mn.castShadow);
    mesh.receiveShadow = true;
    meshes.forEach(mn => mn.parent && mn.parent.remove(mn));
    root.add(mesh);
  }
}

/* 鉚釘：InstancedMesh 一次畫完 */
function rivets(parent, pts, r, mat) {
  const im = new kernel.THREE.InstancedMesh(SPH(r, 8, 6), mat || mats().bronze, pts.length);
  const m4 = new kernel.THREE.Matrix4();
  pts.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m4); });
  im.castShadow = false; parent.add(im); return im;
}

/* ══════════ 守門巨像本體（高約 7.8m，軀幹是兩扇對開巨門）══════════ */
function buildColossus() {
  const T = kernel.THREE, m = mats();
  const root = new T.Group();
  const hips = grp(root, 0, 3.1, 0);

  /* 腿：石柱大腿＋鋼板脛＋木楔膝（弱點意象）＋寬腳掌 */
  function leg(side) {
    const hip = grp(hips, side * .95, -.1, 0);
    add(hip, RB(1.15, 1.7, 1.3, .22), m.stone, 0, -.8, 0);
    add(hip, RB(1.3, .5, 1.45, .12), m.steelD, 0, -.25, 0);                 // 大腿鋼箍
    const knee = grp(hip, 0, -1.62, 0);
    add(knee, SPH(.52, 18, 13), m.steel, 0, 0, .18, { sz: .8 });            // 膝甲
    add(knee, CYL(.09, .16, .85, 8), m.woodD, 0, -.1, .62, { rx: 1.25 });   // 膝部木楔
    add(knee, RB(.92, 1.5, 1.05, .18), m.stoneD, 0, -.78, 0);
    add(knee, RB(.7, 1.1, .14, .05), m.steel, 0, -.72, .56);                // 脛甲鋼板
    add(knee, RB(.06, .8, .05, .02), m.crack, side * .3, -.8, .62, { rz: .4, noShadow: true });
    add(knee, RB(1.02, .34, 1.16, .08), m.bronze, 0, -1.32, 0);             // 脛底銅箍
    add(knee, RB(1.15, .42, 1.85, .14), m.stone, 0, -1.62, .34);            // 腳掌
    for (let i = -1; i <= 1; i++) add(knee, RB(.3, .3, .55, .1), m.steelD, i * .38, -1.68, 1.32); // 腳趾鋼爪
    return { hip, knee };
  }
  const legL = leg(-1), legR = leg(1);

  /* 軀幹：兩扇對開巨門（木板包鐵、鉚釘如鱗），門縫透暖光＝核心 */
  const chest = grp(hips, 0, .35, 0);
  add(chest, RB(2.9, .85, 1.7, .2), m.stoneD, 0, .1, 0);                    // 骨盆石座
  add(chest, TOR(1.42, .17), m.bronze, 0, .52, 0, { rx: Math.PI / 2, sz: .62 }); // 腰帶銅環
  const doors = [];
  [-1, 1].forEach(side => {
    const hinge = grp(chest, side * 1.62, .55, .55);                        // 門鉸鏈在兩側
    const door = grp(hinge, -side * .82, 0, 0);
    for (let i = 0; i < 4; i++)
      add(door, RB(.4, 2.75, .34, .05), i % 2 ? m.wood : m.woodD, -side * (-.62 + i * .41), 1.38, 0);
    [.35, 1.38, 2.42].forEach(y => add(door, RB(1.66, .3, .12, .04), m.steel, 0, y, .22));
    const pts = [];
    [.35, 1.38, 2.42].forEach(y => { for (let i = 0; i < 6; i++) pts.push([-.7 + i * .28, y, .3]); });
    rivets(door, pts, .055);
    add(door, CYL(.17, .17, .1, 14), m.steelD, side * -.55, 1.72, .3, { rx: Math.PI / 2 }); // 門環座
    add(door, TOR(.36, .065), m.bronze, side * -.55, 1.34, .38);            // 門環（加大）
    add(door, RB(.14, 2.75, .1, .03), m.bronze, side * .8, 1.38, .24);      // 門邊銅飾條
    add(door, RB(1.7, .34, .5, .08), m.stone, 0, 2.92, 0);                  // 門楣石
    add(door, RB(1.5, .16, .56, .05), m.bronze, 0, 3.14, 0);                // 門楣銅冠
    /* 門面裂紋熔光（階段分段亮起，crack 材質透明不進合併） */
    [[-.45, 2.1, .5], [.3, 1.0, -.4], [-.1, .45, .9]].forEach(c =>
      add(door, RB(.06, .85, .05, .02), m.crack, c[0], c[1], .3, { rz: c[2], noShadow: true }));
    doors.push(hinge);
  });
  add(chest, RB(3.5, 2.9, .8, .24), m.stone, 0, 1.95, -.62);                // 背甲石板
  add(chest, RB(3.7, .55, 1.5, .16), m.stoneD, 0, 3.55, -.1);               // 肩梁
  add(chest, RB(3.9, .3, 1.7, .1), m.bronze, 0, 3.88, -.1);                 // 肩梁銅冠
  [-1, 1].forEach(s2 => {                                                   // 鎖骨甲片＋鉚釘列
    add(chest, RB(1.35, .62, .18, .07), m.steel, s2 * 1.05, 3.28, .68, { rz: s2 * -.14 });
    const pts = []; for (let i = 0; i < 5; i++) pts.push([s2 * (0.55 + i * .26), 3.38 - i * .035, .8]);
    rivets(chest, pts, .05);
  });
  /* 核心：門縫後的發光結晶＋銅環＋裂紋光 */
  const coreG = grp(chest, 0, 1.95, .42);
  add(coreG, TOR(.62, .11), m.bronze, 0, 0, 0);
  add(coreG, TOR(.78, .06), m.steel, 0, 0, -.06);
  const core = add(coreG, new T.OctahedronGeometry(.52, 0), m.core, 0, 0, .05, { sy: 1.5, noShadow: true });
  core.userData.keep = true;
  const coreLight = new T.PointLight(0xffa63e, 0, 17, 1.6); coreG.add(coreLight);
  const crackPts = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * kernel.TAU;
    crackPts.push(add(chest, RB(.07, .9, .05, .02), m.crack,
      Math.cos(a) * .95, 1.95 + Math.sin(a) * .95, .86, { rz: a + Math.PI / 2, noShadow: true })); }
  /* 背部鉸鏈齒輪（boss.md 弱點） */
  [-1, 1].forEach(s => {
    const gear = grp(chest, s * 1.15, 2.5, -1.12);
    add(gear, CYL(.52, .52, .22, 18), m.bronze, 0, 0, 0, { rx: Math.PI / 2 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * kernel.TAU;
      add(gear, RB(.2, .3, .2, .04), m.steelD, Math.cos(a) * .58, Math.sin(a) * .58, 0, { rz: a }); }
  });

  /* 頭：石鑿守望者面孔＋銅盔冠＋發光眼 */
  const head = grp(chest, 0, 3.95, .05);
  add(head, CYL(.55, .72, .7, 14), m.stoneD, 0, -.25, 0);                   // 脖頸
  add(head, RB(1.25, 1.35, 1.2, .3), m.stone, 0, .55, 0);
  add(head, RB(1.34, .34, 1.26, .12), m.steel, 0, 1.12, 0);                 // 盔沿
  add(head, RB(.24, .85, 1.5, .08), m.bronze, 0, 1.62, -.08);               // 盔冠鰭
  [-1, 1].forEach(s => {
    add(head, CYL(.02, .17, 1.05, 9), m.bronze, s * .78, 1.05, -.1, { rz: s * -.85 }); // 角
    add(head, RB(.34, .16, .2, .06), m.stoneD, s * .34, .78, .58, { rz: s * -.22 });   // 眉骨
  });
  const eyes = [-1, 1].map(s => { const e = add(head, SPH(.105, 12, 9), m.eye, s * .34, .6, .6, { noShadow: true }); e.userData.keep = true; return e; });
  add(head, RB(.3, .55, .34, .1), m.stoneD, 0, .32, .62);                   // 鼻樑
  add(head, RB(.95, .42, .7, .14), m.stoneD, 0, -.12, .34);                 // 下顎
  for (let i = 0; i < 5; i++) add(head, RB(.11, .24, .08, .03), m.steel, -.36 + i * .18, .06, .68); // 鐵齒
  add(head, TOR(.5, .07), m.bronze, 0, -.42, .1, { rx: Math.PI / 2.4 });    // 頸環

  /* 臂：層疊肩甲＋石臂＋鋼拳；右手握門閂大劍 */
  function arm(side, withSword) {
    const sh = grp(chest, side * 2.05, 3.35, 0);
    add(sh, SPH(.78, 20, 14), m.steel, side * .18, .18, 0, { sy: .82 });    // 肩甲主殼
    add(sh, SPH(.88, 20, 12), m.steelD, side * .3, -.12, 0, { sy: .5 });    // 肩甲下層
    add(sh, TOR(.8, .09, Math.PI), m.bronze, side * .3, -.3, 0, { rz: side > 0 ? Math.PI : 0 });
    add(sh, SPH(.94, 20, 12), m.steel, side * .36, -.42, 0, { sy: .42 });   // 肩甲第三層
    for (let i = 0; i < 3; i++)                                             // 肩甲銅釘
      add(sh, CYL(.02, .11, .5, 8), m.bronze, side * (.05 + i * .34), .78 - i * .1, (i - 1) * .42,
        { rz: side * -.35 });
    const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * kernel.TAU;
      pts.push([side * .18 + Math.cos(a) * .72, .42, Math.sin(a) * .72]); }
    rivets(sh, pts, .06);
    add(sh, RB(.95, 1.65, 1.0, .26), m.stone, side * .22, -1.05, 0);        // 上臂
    add(sh, RB(1.05, .4, 1.1, .1), m.bronze, side * .22, -1.72, 0);         // 肘箍
    const el = grp(sh, side * .22, -1.85, 0);
    add(el, RB(1.1, 1.55, 1.12, .28), m.stoneD, 0, -.72, 0);                // 前臂
    add(el, RB(1.22, .5, 1.24, .12), m.steel, 0, -.28, 0);                  // 前臂鋼板
    const fist = grp(el, 0, -1.62, .08);
    add(fist, RB(1.05, .95, 1.1, .3), m.stone, 0, -.3, 0);                  // 拳
    for (let i = 0; i < 4; i++) add(fist, RB(.22, .62, .3, .09), m.stoneD, -.4 + i * .27, -.85, .3, { rx: .5 });
    add(fist, RB(.26, .7, .3, .1), m.stoneD, -side * .62, -.55, .25, { rz: side * .5 }); // 拇指
    let sword = null;
    if (withSword) {
      sword = grp(fist, 0, -.45, .15);
      add(sword, CYL(.13, .16, 1.5, 10), m.woodD, 0, -.55, 0);              // 門閂柄
      add(sword, SPH(.24, 14, 10), m.bronze, 0, -1.38, 0);                  // 柄頭
      add(sword, RB(1.5, .34, .42, .1), m.bronze, 0, .28, 0);               // 護手（門閂橫木）
      [-1, 1].forEach(s => add(sword, SPH(.17, 12, 9), m.steel, s * .78, .28, 0));
      const blade = add(sword, RB(.92, 4.6, .2, .07), m.steel, 0, 2.75, 0); // 門板大劍身
      add(sword, RB(.16, 4.3, .26, .05), m.steelD, 0, 2.7, 0);              // 中脊
      add(sword, CYL(.02, .46, 1.1, 4), m.steel, 0, 5.55, 0, { ry: Math.PI / 4, sz: .24 }); // 劍尖
      const bp = []; [1.2, 2.6, 4.0].forEach(y => { for (let i = 0; i < 4; i++) bp.push([-.33 + i * .22, y, .13]); });
      rivets(sword, bp, .05, m.steelD);
      sword.userData.blade = blade;
    }
    return { sh, el, fist, sword };
  }
  const armL = arm(-1, false), armR = arm(1, true);
  /* 鐵鏈垂在左臂 */
  for (let i = 0; i < 6; i++)
    add(armL.el, TOR(.17, .045), m.steelD, -.62, -.5 - i * .3, .1, { ry: i % 2 ? Math.PI / 2 : 0 });
  /* 腰裙鋼片（雙層：上層短片＋下層長片，層次錯落） */
  for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.2;
    add(hips, RB(.62, 1.0, .14, .05), i % 2 ? m.steel : m.steelD,
      Math.sin(a) * 1.55, -.55, Math.cos(a) * 1.05, { ry: a, rx: .18 }); }
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.5;
    add(hips, RB(.5, .62, .12, .05), i % 2 ? m.bronze : m.steelD,
      Math.sin(a) * 1.62, -.18, Math.cos(a) * 1.12, { ry: a, rx: .1 }); }
  const skirtPts = [];
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.5;
    skirtPts.push([Math.sin(a) * 1.66, .08, Math.cos(a) * 1.16]); }
  rivets(hips, skirtPts, .05);

  /* 階段氣場：半透明焰殼＋腳下光環（boss.js 依階段調色/脈動，2 draw） */
  const auraMat = new T.MeshBasicMaterial({ color: 0xffa63e, transparent: true, opacity: 0,
    blending: T.AdditiveBlending, depthWrite: false, side: T.BackSide });
  const aura = new T.Mesh(new T.SphereGeometry(3.1, 24, 18), auraMat);
  aura.position.y = 4.4; aura.scale.set(1, 1.45, 1); aura.renderOrder = 4;
  aura.userData.keep = true; root.add(aura);
  const auraRingMat = new T.MeshBasicMaterial({ color: 0xffa63e, transparent: true, opacity: 0,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const auraRing = new T.Mesh(new T.RingGeometry(2.5, 3.3, 44), auraRingMat);
  auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = .09; auraRing.renderOrder = 3;
  auraRing.userData.keep = true; root.add(auraRing);

  root.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  mergeStatic(root);
  return { root, hips, chest, head, doors, core, coreG, coreLight, eyes, crackMat: m.crack,
           armL, armR, legL, legR, mats: m, aura, auraMat, auraRing, auraRingMat };
}

/* ══════════ 門閂投擲物（P2 新招，boss.js 驅動飛行/回收）══════════ */
function buildThrowBolt() {
  const T = kernel.THREE, m = mats();
  const g = new T.Group();
  add(g, CYL(.17, .2, 3.4, 12), m.woodD, 0, 0, 0, { rx: Math.PI / 2 });     // 木閂身（沿 z）
  [-1.25, 0, 1.25].forEach(z => add(g, TOR(.22, .07), m.bronze, 0, 0, z));   // 銅箍
  add(g, CYL(.02, .24, .8, 10), m.steel, 0, 0, 2.05, { rx: Math.PI / 2 });  // 鋼尖
  add(g, SPH(.26, 14, 10), m.bronze, 0, 0, -1.85);                          // 閂頭
  const pts = []; for (let i = 0; i < 6; i++) pts.push([Math.cos(i) * .21, Math.sin(i) * .21, .6]);
  rivets(g, pts, .045, m.steelD);
  mergeStatic(g);
  return g;
}

/* ══════════ 小巨像（召喚物，約 2.2m）══════════ */
function buildMinion() {
  const T = kernel.THREE, m = mats();
  const root = new T.Group();
  const body = grp(root, 0, 1.05, 0);
  add(body, RB(1.05, 1.15, .8, .22), m.stone, 0, .25, 0);
  add(body, RB(1.15, .3, .9, .08), m.steelD, 0, .78, 0);
  const eye = add(body, SPH(.13, 12, 9), m.eye, 0, .48, .42, { noShadow: true });
  add(body, RB(.7, .5, .6, .16), m.stoneD, 0, 1.02, 0);
  [-1, 1].forEach(s => {
    add(body, CYL(.02, .1, .55, 8), m.bronze, s * .42, 1.3, 0, { rz: s * -.7 });
    const a = grp(body, s * .68, .68, 0);
    add(a, RB(.42, 1.05, .46, .15), m.stoneD, s * .12, -.5, 0);
    add(a, RB(.55, .5, .55, .16), m.stone, s * .16, -1.12, 0);
    body.userData[s < 0 ? "armL" : "armR"] = a;
    const l = grp(root, s * .34, .62, 0);
    add(l, RB(.46, .72, .5, .14), m.stoneD, 0, -.3, 0);
    add(l, RB(.56, .24, .8, .08), m.stone, 0, -.68, .12);
    root.userData[s < 0 ? "legL" : "legR"] = l;
  });
  const core = add(body, new T.OctahedronGeometry(.2, 0), m.core, 0, .05, .44, { sy: 1.4, noShadow: true });
  core.userData.keep = true; eye.userData.keep = true;
  mergeStatic(root);
  return { root, body, eye, core };
}

/* ══════════ Boss 房：直徑 60m 圓形競技場（多層看台/石柱陣/火盆/旗幟）══════════ */
function buildBossArena() {
  const T = kernel.THREE, m = mats(), C = kernel.BOSS56, R = C.arena.radius;
  const g = new T.Group();
  const refs = { group: g, braziers: [], pillars: [], chandeliers: [], crates: [],
                 banners: [], flames: [], crackMat: m.crack.clone() };

  /* 地面：放射石板紋章＋外圈台階 */
  const floor = add(g, CYL(R + 1.2, R + 2.2, .8, 56), m.stoneD, 0, -.4, 0);
  floor.material = m.floor;
  add(g, CYL(R + 4.5, R + 6, 1.6, 56), m.stoneD, 0, -1.15, 0);
  const crackRing = add(g, TOR(R * .55, .09), refs.crackMat, 0, .06, 0, { rx: Math.PI / 2, noShadow: true });
  crackRing.scale.z = 1;
  add(g, TOR(R * .34, .07), refs.crackMat, 0, .06, 0, { rx: Math.PI / 2, noShadow: true });

  /* 環牆＋多層看台（InstancedMesh 石塊）＋拱門洞 */
  const wallTex = kernel.tex(kernel.stoneC, true); wallTex.repeat.set(28, 3);
  const wall = add(g, new T.CylinderGeometry(R + 7, R + 7, 17, 56, 1, true),
    new T.MeshStandardMaterial({ map: wallTex, color: 0xa79c8c, roughness: .95, side: T.BackSide }), 0, 8.5, 0);
  wall.castShadow = false; wall.userData.keep = true;
  const standGeo = RB(4.6, 1.24, 2.7, .12);
  const stands = new T.InstancedMesh(standGeo, m.stone, 3 * 44);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(1, 1, 1);
  let si = 0;
  for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 44; i++) {
    const a = i / 44 * kernel.TAU + tier * .07, rr = R + 2.6 + tier * 2.1;
    e.set(0, -a + Math.PI / 2, 0); q.setFromEuler(e);
    m4.compose(v.set(Math.cos(a) * rr, .55 + tier * 1.12, Math.sin(a) * rr), q, sc);
    stands.setMatrixAt(si++, m4);
  }
  stands.receiveShadow = true; g.add(stands);
  /* 看台剪影觀眾：InstancedMesh 身體＋頭（2 draw），衣色低彩度錯落 */
  {
    const R3 = kernel.mulberry(5602);
    const seats = [];
    for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 44; i++) {
      if (R3() < .38) continue;                                        // 留空位不整齊
      const a = i / 44 * kernel.TAU + tier * .07 + (R3() - .5) * .05;
      if (Math.abs(((a - Math.PI / 2 + Math.PI * 3) % kernel.TAU) - Math.PI) < .22) continue; // 南門視線
      seats.push({ a, rr: R + 2.6 + tier * 2.1, y: 1.17 + tier * 1.12, s: .9 + R3() * .22 });
    }
    const bodyIM = new T.InstancedMesh(new T.CapsuleGeometry(.3, .62, 3, 8),
      new T.MeshStandardMaterial({ roughness: .95 }), seats.length);
    const headIM = new T.InstancedMesh(SPH(.21, 10, 8),
      new T.MeshStandardMaterial({ roughness: .9 }), seats.length);
    const cols = [0x4a4238, 0x3d4a55, 0x5c4632, 0x44503e, 0x59424a, 0x39424e, 0x6b5a40];
    const skins = [0xc9a37e, 0xb58a62, 0xd8b48e, 0xa87a54];
    const col = new T.Color();
    seats.forEach((st, i) => {
      const x = Math.cos(st.a) * st.rr, z = Math.sin(st.a) * st.rr;
      e.set(0, -st.a - Math.PI / 2, 0); q.setFromEuler(e);
      m4.compose(v.set(x, st.y + .62 * st.s, z), q, sc.set(st.s, st.s, st.s));
      bodyIM.setMatrixAt(i, m4);
      bodyIM.setColorAt(i, col.setHex(cols[(R3() * cols.length) | 0]));
      m4.compose(v.set(x, st.y + 1.32 * st.s, z), q, sc.set(st.s, st.s, st.s));
      headIM.setMatrixAt(i, m4);
      headIM.setColorAt(i, col.setHex(skins[(R3() * skins.length) | 0]));
    });
    sc.set(1, 1, 1);
    bodyIM.castShadow = headIM.castShadow = false;
    g.add(bodyIM, headIM);
    refs.audience = seats.length;
  }
  /* 穹頂＋天窗光束 */
  const dome = add(g, new T.SphereGeometry(R + 8, 40, 18, 0, kernel.TAU, 0, Math.PI * .52),
    m.stoneD, 0, 15.5, 0, { noShadow: true });
  dome.material = new T.MeshStandardMaterial({ map: kernel.tex(kernel.stoneC, true),
    color: 0x6d675e, roughness: .95, side: T.BackSide });
  dome.castShadow = false;
  add(g, TOR(6.4, .5), m.bronze, 0, 21.5, 0, { rx: Math.PI / 2, noShadow: true });
  /* 光束軟邊：fresnel 邊緣淡出＋上下漸層，不再硬邊圓錐 */
  const shaftMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: { uOpacity: { value: .16 }, uColor: { value: new T.Color(0xffe2b0) } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.);
        vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float edge=pow(abs(dot(normalize(vN),normalize(vV))),1.6);
        float vert=smoothstep(0.,.35,vUv.y)*smoothstep(1.,.55,vUv.y);
        gl_FragColor=vec4(uColor, uOpacity*edge*vert); }`,
  });
  const shaft = add(g, CYL(5.6, 10.5, 22, 26), shaftMat, 0, 11, 0, { noShadow: true });
  shaft.userData.keep = true;
  shaft.castShadow = shaft.receiveShadow = false; refs.shaft = shaft;

  /* 石柱陣（前景框景）：12 根環柱＋柱頭＋銅箍，InstancedMesh 合批 */
  const colGeo = CYL(.85, 1.05, 13.5, 14);
  const cols = new T.InstancedMesh(colGeo, m.stone, 12);
  const caps = new T.InstancedMesh(RB(2.5, .8, 2.5, .14), m.stoneD, 12);
  const bands = new T.InstancedMesh(TOR(1.02, .13), m.bronze, 24);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * kernel.TAU + Math.PI / 12, x = Math.cos(a) * (R - 2.5), z = Math.sin(a) * (R - 2.5);
    m4.makeTranslation(x, 6.75, z); cols.setMatrixAt(i, m4);
    m4.makeTranslation(x, 13.9, z); caps.setMatrixAt(i, m4);
    e.set(Math.PI / 2, 0, 0); q.setFromEuler(e);
    m4.compose(v.set(x, 2.2, z), q, sc); bands.setMatrixAt(i * 2, m4);
    m4.compose(v.set(x, 11.4, z), q, sc); bands.setMatrixAt(i * 2 + 1, m4);
  }
  cols.castShadow = cols.receiveShadow = true; g.add(cols, caps, bands);

  /* 旗幟（柱間垂掛，波浪預變形） */
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * kernel.TAU + Math.PI / 12;
    if (Math.abs(((a - Math.PI / 2 + Math.PI * 3) % kernel.TAU) - Math.PI) < .4) continue; // 南門留空
    const geo = new T.PlaneGeometry(2.6, 6.4, 8, 12), pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j), y = pos.getY(j);
      pos.setZ(j, Math.sin(x * 2.1 + y * .8) * .22 * (1 - (y + 3.2) / 6.4));
    }
    geo.computeVertexNormals();
    const b = add(g, geo, m.banner, Math.cos(a) * (R - 1.2), 9.6, Math.sin(a) * (R - 1.2),
      { ry: -a + Math.PI / 2, noShadow: true });
    refs.banners.push(b);
    add(g, CYL(.07, .07, 3.4, 8), m.bronze, Math.cos(a) * (R - 1.2), 13.1, Math.sin(a) * (R - 1.2),
      { rz: Math.PI / 2, ry: -a });
  }

  /* 南門：封門演出雙扇青銅門＋門框＋守望者石像 */
  const gate = grp(g, 0, 0, R + 3.4);
  add(gate, RB(11, 13.5, 2.2, .3), m.stone, 0, 6.75, 1.2);
  add(gate, RB(7.6, 10.6, 1.2, .2), m.stoneD, 0, 5.3, .4);
  refs.gateDoors = [-1, 1].map(side => {
    const hinge = grp(gate, side * 3.1, 0, -.4);
    const door = grp(hinge, -side * 1.55, 0, 0);
    for (let i = 0; i < 4; i++) add(door, RB(.74, 9.6, .42, .06), i % 2 ? m.wood : m.woodD, -1.16 + i * .78, 4.8, 0);
    [1.6, 4.8, 8.0].forEach(y => add(door, RB(3.1, .55, .16, .05), m.steel, 0, y, -.3));
    const pts = []; [1.6, 4.8, 8.0].forEach(y => { for (let i = 0; i < 7; i++) pts.push([-1.35 + i * .45, y, -.42]); });
    rivets(door, pts, .08);
    add(door, TOR(.55, .09), m.bronze, side * -1.05, 4.8, -.5);
    return hinge;
  });
  add(gate, CYL(.34, .4, 8.6, 12), m.woodD, 0, 4.8, -.95, { rz: Math.PI / 2 });  // 巨型門閂
  refs.gateBolt = gate.children[gate.children.length - 1];
  [-1, 1].forEach(s => {                                                        // 門側石像
    const st = grp(gate, s * 7.6, 0, -1.6);
    add(st, RB(2.4, 1.4, 2.4, .18), m.stoneD, 0, .7, 0);
    add(st, RB(1.7, 3.6, 1.3, .3), m.stone, 0, 3.2, 0);
    add(st, RB(1.15, 1.25, 1.1, .3), m.stone, 0, 5.6, 0);
    add(st, RB(.2, .8, 1.3, .06), m.bronze, 0, 6.6, 0);
    add(st, RB(.62, 3.4, .62, .16), m.stoneD, -s * 1.15, 3.4, .3);
    add(st, CYL(.09, .13, 5.6, 9), m.steelD, -s * 1.15, 2.8, .75);              // 石像長槍
  });

  /* 火盆 ×4（可點燃機關）：銅盆＋柴＋火焰錐＋點光源（預設熄滅） */
  for (let i = 0; i < C.props.braziers; i++) {
    const a = i / C.props.braziers * kernel.TAU + Math.PI / 4;
    const x = Math.cos(a) * (R - 7), z = Math.sin(a) * (R - 7);
    const b = grp(g, x, 0, z);
    add(b, CYL(.55, .95, 1.5, 12), m.stoneD, 0, .75, 0);
    add(b, CYL(1.25, .7, .75, 16), m.bronze, 0, 1.85, 0);
    add(b, TOR(1.25, .1), m.bronze, 0, 2.22, 0, { rx: Math.PI / 2 });
    for (let j = 0; j < 5; j++) add(b, CYL(.09, .12, 1.5, 7), m.woodD,
      Math.cos(j * 1.26) * .35, 2.35, Math.sin(j * 1.26) * .35, { rz: Math.cos(j * 1.26) * .7, rx: -Math.sin(j * 1.26) * .7 });
    const flame = add(b, CYL(.05, .58, 2.3, 12), m.flame.clone(), 0, 3.35, 0, { noShadow: true });
    flame.castShadow = flame.receiveShadow = false; flame.visible = false;
    const light = new T.PointLight(0xff9a44, 0, 26, 1.7); light.position.set(0, 3.6, 0); b.add(light);
    refs.braziers.push({ group: b, x, z, flame, light, lit: false });
    refs.flames.push(flame);
  }
  /* 環牆火把（常亮，氛圍） */
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * kernel.TAU + .31;
    const x = Math.cos(a) * (R + 1.6), z = Math.sin(a) * (R + 1.6);
    add(g, CYL(.09, .13, 2.6, 8), m.woodD, x, 3.4, z, { rx: Math.sin(a) * .3, rz: -Math.cos(a) * .3 });
    const f = add(g, CYL(.04, .42, 1.15, 10), m.flame.clone(), x * .985, 5.15, z * .985, { noShadow: true });
    f.castShadow = f.receiveShadow = false; refs.flames.push(f);
  }
  const amb = new T.HemisphereLight(0xbfd4e6, 0x4a3a28, .55); g.add(amb);
  const key = new T.DirectionalLight(0xffe8c4, 1.15);                          // 天窗主光
  key.position.set(6, 34, 4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -40;
  key.shadow.camera.right = key.shadow.camera.top = 40;
  key.shadow.camera.far = 80; key.shadow.bias = -.0006;
  g.add(key, key.target);

  /* 可推倒石柱 ×4（機關）：裂紋柱身，推向場心倒下砸 Boss */
  for (let i = 0; i < C.props.pillars; i++) {
    const a = i / C.props.pillars * kernel.TAU + Math.PI / 4 + .4;
    const x = Math.cos(a) * 19, z = Math.sin(a) * 19;
    const base = grp(g, x, 0, z); base.rotation.y = -a - Math.PI / 2;          // 倒向場心
    add(base, RB(2.6, 1.1, 2.6, .16), m.stoneD, 0, .55, 0);
    const pivot = grp(base, 0, 1.1, 0);
    add(pivot, CYL(.78, .95, 7.6, 14), m.stone, 0, 3.8, 0);
    add(pivot, TOR(.92, .12), m.bronze, 0, 1.1, 0, { rx: Math.PI / 2 });
    add(pivot, TOR(.84, .1), m.steelD, 0, 6.4, 0, { rx: Math.PI / 2 });
    add(pivot, RB(2.1, .75, 2.1, .14), m.stoneD, 0, 7.95, 0);
    add(pivot, new T.OctahedronGeometry(.4, 0), m.core, 0, 8.75, 0, { sy: 1.4, noShadow: true });
    refs.pillars.push({ base, pivot, x, z, angle: a, state: "standing", t: 0 });
  }

  /* 吊燈鐵鏈 ×2（機關）：穹頂吊掛尖刺燈籠，斬絞盤放落 */
  [-1, 1].forEach((s, i) => {
    const x = s * 13, z = -6;
    const hang = grp(g, x, 19.5, z);
    for (let j = 0; j < 9; j++) add(hang, TOR(.3, .07), m.steelD, 0, -j * .62, 0, { ry: j % 2 ? Math.PI / 2 : 0 });
    const lamp = grp(hang, 0, -6.2, 0);
    add(lamp, CYL(.25, 1.7, 1.5, 14), m.bronze, 0, .9, 0);
    add(lamp, CYL(1.7, .5, 1.3, 14), m.steelD, 0, -.4, 0);
    for (let j = 0; j < 8; j++) { const a = j / 8 * kernel.TAU;
      add(lamp, CYL(.02, .16, 1.5, 7), m.steel, Math.cos(a) * 1.45, -1.5, Math.sin(a) * 1.45,
        { rx: Math.sin(a) * .5, rz: -Math.cos(a) * .5 }); }
    const glow = add(lamp, SPH(.85, 16, 12), m.flame.clone(), 0, .1, 0, { noShadow: true });
    glow.material.opacity = .5; glow.castShadow = false; refs.flames.push(glow);
    const light = new T.PointLight(0xffc98a, 60, 30, 1.8); light.position.set(0, 0, 0); lamp.add(light);
    /* 絞盤在牆邊（互動點） */
    const wx = s * (R - 4.5), wz = -6;
    const winch = grp(g, wx, 0, wz);
    add(winch, RB(1.5, 1.7, 1.1, .14), m.wood, 0, .85, 0);
    add(winch, CYL(.42, .42, 1.3, 12), m.woodD, 0, 1.55, 0, { rz: Math.PI / 2 });
    add(winch, TOR(.62, .09), m.bronze, s * .8, 1.55, 0, { ry: Math.PI / 2 });
    refs.chandeliers.push({ hang, lamp, x, z, winchX: wx, winchZ: wz, state: "hanging", t: 0, cd: 0 });
  });

  /* 補給箱 ×2（機關）：木箱＋銅箍＋發光藥水 */
  [-1, 1].forEach(s => {
    const x = s * (R - 6), z = 13;
    const c = grp(g, x, 0, z); c.rotation.y = -s * .5;
    add(c, RB(1.7, 1.05, 1.15, .1), m.wood, 0, .55, 0);
    [-.55, .55].forEach(dx => add(c, RB(.22, 1.12, 1.22, .04), m.bronze, dx, .55, 0));
    const lid = grp(c, 0, 1.08, -.55);
    add(lid, RB(1.74, .3, 1.18, .1), m.woodD, 0, .14, .55);
    const potion = add(c, SPH(.3, 14, 10),
      new T.MeshStandardMaterial({ color: 0x1a3a2a, emissive: 0x37d67a, emissiveIntensity: 1.6 }),
      0, 1.0, 0, { sy: 1.25, noShadow: true });
    potion.visible = false; potion.userData.keep = true;
    refs.crates.push({ group: c, lid, potion, x, z, used: false });
  });

  /* 碎石散佈（InstancedMesh） */
  const rubble = new T.InstancedMesh(new T.DodecahedronGeometry(.5, 0), m.stoneD, 52);
  const R2 = kernel.mulberry(777);
  for (let i = 0; i < 52; i++) {
    const a = R2() * kernel.TAU, rr = 6 + R2() * (R - 5);
    e.set(R2() * 3, R2() * 3, R2() * 3); q.setFromEuler(e);
    const s = .3 + R2() * .75;
    m4.compose(v.set(Math.cos(a) * rr, s * .3, Math.sin(a) * rr), q, sc.set(s, s * .7, s));
    rubble.setMatrixAt(i, m4);
  }
  rubble.castShadow = rubble.receiveShadow = true; g.add(rubble);

  mergeDeep(g, [...refs.gateDoors,
    ...refs.pillars.map(x => x.base),
    ...refs.chandeliers.map(x => x.hang),
    ...refs.crates.map(x => x.group),
    ...refs.braziers.map(x => x.group)]);
  mergeStatic(g);
  g.visible = false;
  return refs;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildColossus = buildColossus;
  kernel.buildMinion = buildMinion;
  kernel.buildBossArena = buildBossArena;
  kernel.buildThrowBolt = buildThrowBolt;
}

/** 本模組無頂層場景敘述，建模由 boss.js 在 init 時呼叫。 */
export async function init(context) {
  kernel = context;
}
