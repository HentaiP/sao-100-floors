// 把上游的角色模型穿到我們的動作骨架上（層內共用）。
// 判定、姿勢、腳步仍由原本的骨架算（core/motion.mjs、core/poses.mjs），這裡每格把結果搬到新模型：軀幹與手臂照轉、腿用反向運動學踩到同一個腳印、劍改掛在新模型的手上。
// 大衣與頭髮是一串會甩的點，碰到腿會被推開；另外管握拳與眨眼。
// 模型：docs/shared/models/players/（專案共用，CC BY-SA 4.0，出處見 README「角色」）。不使用原著角色的專屬劍技。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { min, max, sqrt, clamp, smooth } from './math.mjs';
import { fitCorin } from '../models/corin.mjs';
import { FILE as ARMS, armUp, keepArms } from '../models/arms.mjs';

// 每個人的模型在共用模型庫的哪裡。low：有沒有手機用的低面數版；fit：載入後要先調整的（models/corin.mjs）
export const CAST = {
  player: { file: 'players/hero_kirito', low: true }, ally: { file: 'players/hero_asuna', low: true },
  ally2: { file: 'npcs/npc_swordsman_corin', fit: fitCorin },
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = () => new THREE.Quaternion(),
  DOWN = V(0, -1, 0),
  store = new Map(),
  HOME = new URL('../../../shared/models/', import.meta.url);
// 手機用低面數版（約 1.2 萬面；Corin 沒有，用原檔），電腦用完整版（約 3～4 萬面）。要用到誰才抓誰：同一個人只抓一次，抓失敗的下次再試
const coming = new Map();
export function loadCast({ low = false, roles = Object.keys(CAST) } = {}) {
  const get = role => {
    const c = CAST[role];
    return new GLTFLoader().loadAsync(new URL(c.file + (low && c.low ? '_low' : '') + '.glb', HOME).href).then(
      g => {
        store.set(role, c.fit ? c.fit(g.scene, { low }) : g.scene);
      },
      e => {
        coming.delete(role);
        throw e;
      },
    );
  };
  for (const role of roles) if (!coming.has(role)) coming.set(role, get(role));
  // 武器沒有載到就用原本的劍，不影響遊戲
  if (!coming.has('arms'))
    coming.set(
      'arms',
      new GLTFLoader().loadAsync(new URL(ARMS, HOME).href).then(
        g => keepArms(g.scene),
        () => coming.delete('arms'),
      ),
    );
  return Promise.all([...roles, 'arms'].map(k => coming.get(k)));
}

// 原本骨架的站姿：手臂與腿都垂直往下，所有骨頭沒有旋轉
const SRC = {
  Hips: null, Spine: 'Hips', Chest: 'Spine', Neck: 'Chest', Head: 'Neck', LeftArm: 'Chest', LeftForeArm: 'LeftArm',
  LeftHand: 'LeftForeArm', RightArm: 'Chest', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftUpLeg: 'Hips',
  LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg',
};
const SAG = 0.025; // 腿快要打直時，身體提早多少公尺開始降
const ANKLE = 0.085,
  HIP = 0.93;
const LIMBS = [
    ['L', 'Left', 1],
    ['R', 'Right', -1],
  ],
  SWING = { Front: 1.05, Side: 0.95, Back: 1.15 }; // 大衣三片各自最多翻起幾弧度
const CHAINS = [
  ...['Front', 'Side', 'Back'].flatMap(k =>
    ['L', 'R'].map(s => ({ base: k, side: s, on: 'Pelvis', soft: k === 'Front' ? 0.15 : 0.1 })),
  ),
  ...['ManeC', 'ManeL', 'ManeR', 'LockL', 'LockR'].map(base => ({ base, side: '', on: 'Head', soft: 0.09, hair: true })),
];

// 邊光：夜裡深色的衣服和石板分不開，沿著輪廓補一圈冷光，肩頭與頭頂亮一點。顏色、強度
const RIM = { player: ['#9fc4ff', 0.85], ally: ['#fff0dc', 0.35], ally2: ['#bfe6dc', 0.4] };
function rimLight(m, [color, power]) {
  const uRim = { value: new THREE.Color(color).multiplyScalar(power) };
  m.onBeforeCompile = s => {
    s.uniforms.uRim = uRim;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat edge = pow(1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 3.4); totalEmissiveRadiance += uRim * (edge * (.4 + .6 * smoothstep(-.3, .9, normal.y)) + .006);',
      );
  };
  m.customProgramCacheKey = () => 'hero-rim';
  return uRim.value;
}

// 被人或東西擋住時，隔著它透出自己的輪廓（層主 2026-12-24：她連續出招時看不到操作的角色）。
// 只畫「前面 BACK 公尺外有東西擋著」的部分，自己擋住自己不算（弓步時兩腳前後差到 1.2 公尺）；取較亮的顏色，重疊的地方不會越疊越亮
const BACK = 1.3;
function shade(skins) {
  const m = new THREE.ShaderMaterial({
    depthFunc: THREE.GreaterDepth, depthWrite: false, transparent: true, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uC: { value: new THREE.Color('#5fa8e6') }, uA: { value: 1 } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying float vE;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vE = 1. - abs(normalize(transformedNormal).z);
        vec4 q = projectionMatrix * (mvPosition + vec4(0., 0., ${BACK.toFixed(2)}, 0.));
        gl_Position.z = q.z / q.w * gl_Position.w;
      }`,
    fragmentShader:
      'uniform vec3 uC; uniform float uA; varying float vE; void main(){ gl_FragColor = vec4(uC * (.2 + .8 * vE * vE) * uA, 1.); }',
  });
  for (const s of skins) {
    const o = new THREE.SkinnedMesh(s.geometry, m);
    o.name = 'hero.behind';
    o.bind(s.skeleton, s.bindMatrix);
    o.frustumCulled = false;
    o.renderOrder = 6;
    s.parent.add(o);
  }
  return m;
}

// 桐人的褲子在大衣裡面，抬腿時臀部會從布裡擠出來。載入時把褲子後側往內收一點，那裡永遠被大衣蓋著。
// 只改記憶體裡的形狀，不動共用的模型檔。褲子是一塊獨立的布片：從小腿的頂點出發，沿著三角形走到的都算
function tuck(m) {
  const g = m.geometry;
  if (g.userData.tucked) return;
  g.userData.tucked = true;
  const P = g.attributes.position,
    I = g.index,
    J = g.attributes.skinIndex,
    w = g.attributes.skinWeight,
    n = P.count,
    calf = m.skeleton.bones.findIndex(b => b.name === 'CalfL'),
    up = Int32Array.from({ length: n }, (_, i) => i),
    find = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    },
    seen = new Map();
  let seed = -1;
  for (let i = 0; i < n; i++) {
    // 同一個位置的頂點（貼圖接縫）算同一點
    const k = `${Math.round(P.getX(i) * 5e3)},${Math.round(P.getY(i) * 5e3)},${Math.round(P.getZ(i) * 5e3)}`;
    if (seen.has(k)) up[find(i)] = find(seen.get(k));
    else seen.set(k, i);
    if (seed < 0 && J.getX(i) === calf && w.getX(i) > 0.95 && P.getY(i) > 0.3) seed = i;
  }
  if (seed < 0) return;
  for (let i = 0; i < I.count; i += 3) {
    const a = find(I.getX(i));
    up[find(I.getX(i + 1))] = a;
    up[find(I.getX(i + 2))] = a;
  }
  const own = find(seed);
  for (let i = 0; i < n; i++) {
    if (find(i) !== own) continue;
    const y = P.getY(i),
      z = P.getZ(i),
      k = smooth((y - 0.7) / 0.1) * smooth((1.03 - y) / 0.05);
    if (k > 0 && z < 0.02) P.setXYZ(i, P.getX(i) * (1 - 0.1 * k), y, z - (z - 0.02) * 0.3 * k);
  }
  P.needsUpdate = true;
}

export function wear(f, role) {
  const from = store.get(role);
  if (!from) return f;
  const hero = clone(from),
    B = {},
    rest = {};
  const skins = [],
    rims = [];
  hero.updateMatrixWorld(true);
  hero.traverse(o => {
    if (o.isBone) {
      B[o.name] = o;
      rest[o.name] = { p: o.getWorldPosition(V()), q: o.getWorldQuaternion(Q()) };
    }
    if (o.isSkinnedMesh) skins.push(o);
  });
  hero.name = 'hero.' + role;
  if (role === 'player') skins.forEach(tuck);
  const env = f.softMat.envMap,
    skin = skins[0],
    // 會眨眼的部分：有的模型臉和眼睛分開
    lids = skins.filter(s => s.morphTargetInfluences?.length);
  for (const s of skins) {
    s.frustumCulled = false;
    s.material = s.material.clone();
    s.material.envMap = env;
    s.material.envMapIntensity = 0.55;
    const lit = rimLight(s.material, RIM[role]);
    rims.push([lit, lit.clone()]);
  }
  for (const o of [...f.meshes, f.head]) if (o) o.visible = false;
  f.root.add(hero);
  const behind = role === 'player' ? shade(skins) : null;
  // 每根骨頭的修正：先把新模型的站姿（手臂斜垂）轉成跟原本一樣直垂，再套原本的旋轉
  const down = (a, b) => Q().setFromUnitVectors(rest[b].p.clone().sub(rest[a].p).normalize(), DOWN),
    fix = {},
    set = (name, src, align) => {
      fix[name] = { src, k: (align || Q()).clone().multiply(rest[name].q) };
    };
  for (const [a, b] of [
    ['Pelvis', 'Hips'],
    ['Spine', 'Spine'],
    ['Chest', 'Chest'],
    ['Neck', 'Neck'],
    ['Head', 'Head'],
  ])
    set(a, b);
  for (const [s, S] of LIMBS) {
    set('Arm' + s, S + 'Arm', down('Arm' + s, 'Forearm' + s));
    set('Forearm' + s, S + 'ForeArm', down('Forearm' + s, 'Hand' + s));
    // 沒有手指的模型，手掌的方向就照前臂
    set('Hand' + s, S + 'Hand', B['Fingers' + s] ? down('Hand' + s, 'Fingers' + s) : down('Forearm' + s, 'Hand' + s));
    set('Thigh' + s, S + 'UpLeg', down('Thigh' + s, 'Calf' + s));
    set('Calf' + s, S + 'Leg', down('Calf' + s, 'Foot' + s));
    set('Foot' + s, S + 'Foot');
    if (B['Clavicle' + s]) set('Clavicle' + s, 'Chest');
  }
  const len = (a, b) => rest[a].p.distanceTo(rest[b].p),
    tall = rest.Pelvis.p.y / HIP,
    ankle = rest.FootL.p.y,
    leg = { a: len('ThighL', 'CalfL'), b: len('CalfL', 'FootL') };
  // 劍：握把落在新模型的掌心，方向和原本完全一樣，所以劍光與判定的視覺都對得上
  const grip = new THREE.Group();
  grip.name = 'hero.grip';
  grip.position.copy(from.userData.grip ?? V(0.016, 0.072, -0.004));
  grip.quaternion.copy(fix.HandR.k).invert().multiply(f.socket.quaternion);
  B.HandR.add(grip);
  grip.add(f.sword.group);
  // 要掛在手上的東西（藥瓶、誓痕）：回傳一個和原本手骨同方向的空物件，掛法就和原本一樣
  const hold = s => {
    const o = new THREE.Group();
    o.quaternion.copy(fix['Hand' + s].k).invert();
    B['Hand' + s].add(o);
    return o;
  };
  // 掛在身上的東西（劍鞘）：位置照站直時的公尺，方向和站直時相同
  const hang = (k, p) => {
    const o = new THREE.Group(),
      inv = rest[k].q.clone().invert();
    o.quaternion.copy(inv);
    o.position.copy(p.applyQuaternion(inv));
    B[k].add(o);
    return o;
  };
  const stow = armUp(f, role, { hang, env });
  // 握拳：右手一直握著劍，左手半鬆
  const curl = (n, a) => {
    B[n]?.quaternion.multiply(Q().setFromAxisAngle(V(0, 0, 1), a));
  };
  const loose = Object.fromEntries(['FingersR', 'TipsR', 'ThumbR'].filter(k => B[k]).map(k => [k, B[k].quaternion.clone()]));
  curl('FingersR', -1.3);
  curl('TipsR', -1.45);
  curl('ThumbR', -0.5);
  const fist = Object.fromEntries(Object.keys(loose).map(k => [k, B[k].quaternion.clone()]));
  curl('FingersL', 0.42);
  curl('TipsL', 0.5);

  /* ---------- 大衣與頭髮 ---------- */
  const chains = CHAINS.flatMap(c => {
    const n = [];
    for (let i = 1; B[c.base + i + c.side]; i++) n.push(c.base + i + c.side);
    if (!n.length) return [];
    const on = rest[c.on],
      inv = on.q.clone().invert(),
      at = n.map(k => rest[k].p),
      end =
        at.length > 1
          ? at
              .at(-1)
              .clone()
              .sub(at.at(-2))
              .normalize()
              .multiplyScalar(at.at(-1).distanceTo(at.at(-2)))
              .add(at.at(-1))
          : at[0].clone().add(V(0, -0.2, 0)),
      pts = [...at.slice(1), end];
    return [
      {
        ...c,
        names: n, root: at[0].clone().sub(on.p).applyQuaternion(inv),
        rest: pts.map(p => p.clone().sub(on.p).applyQuaternion(inv)),
        len: pts.map((p, i) => p.distanceTo(at[i])),
        q: n.map(k => inv.clone().multiply(rest[k].q)),
        dir: pts.map((p, i) => p.clone().sub(at[i]).normalize().applyQuaternion(inv)),
        p: pts.map(() => V()),
        old: pts.map(() => V()),
        fresh: true,
      },
    ];
  });

  const P = {},
    R = {},
    dq = {},
    dp = {};
  for (const k in SRC) {
    P[k] = V();
    R[k] = Q();
  }
  for (const k in B) {
    dq[k] = Q();
    dp[k] = V();
  }
  const t1 = V(),
    t2 = V(),
    t3 = V(),
    n = V(),
    side = V(),
    mid = V(),
    u0 = V(),
    u1 = V(),
    q1 = Q(),
    q2 = Q(),
    last = V();
  let blink = 2,
    shut = 0,
    asleep = 0,
    first = true;
  const parentOf = k => (B[k].parent?.isBone ? B[k].parent.name : null),
    put = (k, q) => {
      dq[k].copy(q);
      const p = parentOf(k);
      B[k].quaternion.copy(p ? q1.copy(dq[p]).invert().multiply(q) : q);
    },
    place = k => {
      const p = parentOf(k);
      dp[k].copy(B[k].position);
      if (p) dp[k].applyQuaternion(dq[p]).add(dp[p]);
      return dp[k];
    };
  // 兩段骨頭的反向運動學：從 a 走到 c，膝蓋朝 hint
  const bend = (a, c, hint, A, C) => {
    n.subVectors(c, a);
    const D = clamp(n.length(), Math.abs(A - C) + 0.01, A + C - 0.001);
    n.normalize();
    side.subVectors(hint, a);
    side.addScaledVector(n, -side.dot(n));
    if (side.lengthSq() < 1e-8) side.set(0, 0, 1).addScaledVector(n, -n.z);
    side.normalize();
    const x = (A * A + D * D - C * C) / (2 * D);
    mid
      .copy(a)
      .addScaledVector(n, x)
      .addScaledVector(side, sqrt(max(0, A * A - x * x)));
    u0.subVectors(mid, a).normalize();
    u1.copy(a).addScaledVector(n, D).sub(mid).normalize();
  };

  function drive(dt) {
    for (const k in SRC) {
      const b = f.bones[k],
        p = SRC[k];
      if (p) {
        P[k].copy(b.position).applyQuaternion(R[p]).add(P[p]);
        R[k].copy(R[p]).multiply(b.quaternion);
      } else {
        P[k].copy(b.position);
        R[k].copy(b.quaternion);
      }
    }
    const go = k => put(k, q2.copy(R[fix[k].src]).multiply(fix[k].k));
    // 髖部：照身高縮放。腳踩得太遠、腿不夠長時，身體跟著降低
    dp.Pelvis.set(P.Hips.x, P.Hips.y * tall, P.Hips.z);
    go('Pelvis');
    const foot = S => t3.copy(P[S + 'Foot']).setY(P[S + 'Foot'].y - ANKLE + ankle);
    for (let i = 0; i < 2; i++)
      for (const [s, S] of LIMBS) {
        t1.copy(B['Thigh' + s].position)
          .applyQuaternion(dq.Pelvis)
          .add(dp.Pelvis);
        foot(S);
        const h = hyp(t1.x - t3.x, t1.z - t3.z),
          // 留一點彎：膝蓋完全打直的那一格會卡一下
          reach = (leg.a + leg.b) * 0.988,
          y = t3.y + sqrt(max(0.02, reach * reach - h * h));
        // 快到底時就開始降，不是到底才硬停
        const over = t1.y - y + SAG;
        // 只有踩在地上的腳才拉低身體；抬起來的腳搆不到就算了
        const down = 1 - clamp((t3.y - ankle - 0.02) / 0.06);
        if (over > 0) dp.Pelvis.y -= down * (over > 2 * SAG ? over - SAG : (over * over) / (4 * SAG));
      }
    B.Pelvis.position.copy(dp.Pelvis);
    for (const k of ['Spine', 'Chest', 'Neck', 'Head']) {
      place(k);
      go(k);
    }
    for (const [s, S] of LIMBS) {
      // 肩膀：手臂抬高時，鎖骨跟著抬一點
      if (B['Clavicle' + s]) {
        place('Clavicle' + s);
        t1.copy(DOWN).applyQuaternion(R[S + 'Arm']);
        t2.copy(DOWN).applyQuaternion(R.Chest);
        q2.setFromUnitVectors(t2, t1);
        q1.identity().slerp(q2, 0.2);
        q2.copy(q1)
          .multiply(R.Chest)
          .multiply(fix['Clavicle' + s].k);
        put('Clavicle' + s, q2.clone());
      }
      place('Arm' + s);
      go('Arm' + s);
      place('Forearm' + s);
      go('Forearm' + s);
      place('Hand' + s);
      go('Hand' + s);
      place('Thigh' + s);
      foot(S);
      bend(dp['Thigh' + s], t3, P[S + 'Leg'], leg.a, leg.b);
      const a = u0.clone(),
        c = u1.clone();
      t1.copy(DOWN).applyQuaternion(R[S + 'UpLeg']);
      q2.setFromUnitVectors(t1, a)
        .multiply(R[S + 'UpLeg'])
        .multiply(fix['Thigh' + s].k);
      put('Thigh' + s, q2.clone());
      place('Calf' + s);
      t1.copy(DOWN).applyQuaternion(R[S + 'Leg']);
      q2.setFromUnitVectors(t1, c)
        .multiply(R[S + 'Leg'])
        .multiply(fix['Calf' + s].k);
      put('Calf' + s, q2.clone());
      place('Foot' + s);
      go('Foot' + s);
    }
    cloth(dt);
    face(dt);
  }
  const hyp = (x, z) => sqrt(x * x + z * z),
    W = Q(),
    O = V(),
    wp = V(),
    wq = Q(),
    aim = V(),
    a0 = V(),
    b0 = V();
  // 被腿或身體推開
  const away = (p, a, b, r) => {
    t1.subVectors(b, a);
    const k = clamp(t2.subVectors(p, a).dot(t1) / t1.lengthSq());
    t1.multiplyScalar(k).add(a);
    t2.subVectors(p, t1);
    const d = t2.length();
    if (d < r && d > 1e-5) p.addScaledVector(t2, (r - d) / d);
  };
  // 布一定在腿的外面：後片在腿後面、前片在腿前面、側片在腿外側。
  // 每一片只有兩三個控制點，只把點推離腿的話，往後抬的小腿、往外開的大腿會從點與點之間鑽出來
  const PER_LEG = 8,
    legs = { L: Array.from({ length: PER_LEG }, () => V()), R: Array.from({ length: PER_LEG }, () => V()) },
    ahead = V(),
    aside = V(),
    // gap：布離腿的中線多遠。上段（大腿）少一點，不然整片轉太多，臀部會從布裡擠出來
    HEM = { gap: [0.09, 0.115], wide: 0.2, tall: 0.16 };
  // 沿著兩條腿取樣（世界座標）。ahead：面朝的方向；aside：左手邊
  function sampleLegs() {
    ahead.set(0, 0, 1).applyQuaternion(W);
    aside.set(1, 0, 0).applyQuaternion(W);
    for (const s of ['L', 'R']) {
      const a = dp['Thigh' + s],
        b = dp['Calf' + s],
        c = dp['Foot' + s];
      [0.12, 0.4, 0.7, 1].forEach((k, i) => legs[s][i].lerpVectors(a, b, k));
      [0.25, 0.5, 0.75, 1].forEach((k, i) => legs[s][i + 4].lerpVectors(b, c, k));
      for (const q of legs[s]) q.applyQuaternion(W).add(O);
    }
  }
  // 往 way（sign 是正負）推到腿的外面；across：和 way 垂直的水平方向，離得太開的腿不算
  const drape = (p, list, way, sign, across, gap) => {
    let most = 0;
    for (const q of list) {
      t1.subVectors(p, q);
      const y = Math.abs(t1.y) / HEM.tall,
        x = Math.abs(t1.dot(across)) / HEM.wide;
      if (y > 1 || x > 1) continue;
      // 離得越遠，讓得越少，布才會順著彎過去
      most = max(most, gap * (1 - 0.5 * y * y - 0.6 * x * x) - t1.dot(way) * sign);
    }
    if (most > 0) p.addScaledVector(way, most * sign);
  };
  function cloth(dt) {
    f.root.getWorldPosition(O);
    f.root.getWorldQuaternion(W);
    if (dt > 0) sampleLegs();
    const jump = first || last.distanceToSquared(O) > 1.5,
      rise = jump ? 0 : (O.y - last.y) * 0.75;
    last.copy(O); // rise：跳起來時布跟著身體走一大半，不然落地會整件翻到臉上
    first = false;
    const h = min(dt, 1 / 30);
    for (const c of chains) {
      wq.copy(W).multiply(dq[c.on]);
      wp.copy(dp[c.on]).applyQuaternion(W).add(O);
      a0.copy(c.root).applyQuaternion(wq).add(wp);
      const leg_ = c.side && dt > 0;
      for (let i = 0; i < c.p.length; i++) {
        const p = c.p[i],
          o = c.old[i],
          stiff = 1 - Math.pow(1 - c.soft * (i ? 0.55 : 1.6), h * 60);
        aim.copy(c.rest[i]).applyQuaternion(wq).add(wp);
        if (jump || c.fresh) {
          p.copy(aim);
          o.copy(aim);
        }
        p.y += rise;
        o.y += rise;
        t3.subVectors(p, o).multiplyScalar(Math.pow(0.9, h * 60));
        o.copy(p);
        p.add(t3);
        p.y -= (c.hair ? 5 : 7) * h * h;
        p.lerp(aim, stiff);
        if (leg_) {
          const s = c.side;
          away(
            p,
            b0
              .copy(dp['Thigh' + s])
              .applyQuaternion(W)
              .add(O),
            t3
              .copy(dp['Calf' + s])
              .applyQuaternion(W)
              .add(O),
            0.098,
          );
          if (i)
            away(
              p,
              t3,
              b0
                .copy(dp['Foot' + s])
                .applyQuaternion(W)
                .add(O),
              0.078,
            );
          const gap = HEM.gap[min(i, 1)];
          if (c.base === 'Back') for (const k in legs) drape(p, legs[k], ahead, -1, aside, gap);
          else if (c.base === 'Front') drape(p, legs[s], ahead, 1, aside, gap);
          else drape(p, legs[s], aside, s === 'L' ? 1 : -1, ahead, gap);
        } else if (c.hair && c.base.startsWith('Mane'))
          away(p, b0.copy(dp.Spine).applyQuaternion(W).add(O), t3.copy(dp.Neck).applyQuaternion(W).add(O), 0.125);
        const q = i ? c.p[i - 1] : a0;
        t3.subVectors(p, q).normalize();
        p.copy(q).addScaledVector(t3, c.len[i]);
        if (p.y < 0.03) p.y = 0.03;
        t3.subVectors(p, q).normalize();
        t1.copy(c.dir[i]).applyQuaternion(wq);
        const over = t1.angleTo(t3) / (c.hair ? 1.5 : SWING[c.base]);
        // 最多翻到這個角度
        if (over > 1) {
          q2.setFromUnitVectors(t1, t3);
          q2.copy(q1.identity().slerp(q2, 1 / over));
          t3.copy(t1).applyQuaternion(q2);
          p.copy(q).addScaledVector(t3, c.len[i]);
          o.lerp(p, 0.5);
        }
        q2.setFromUnitVectors(t1, t3).multiply(wq).multiply(c.q[i]);
        q2.premultiply(q1.copy(W).invert());
        put(c.names[i], wq2.copy(q2));
      }
      c.fresh = false;
    }
  }
  const wq2 = Q();
  function face(dt) {
    if ((blink -= dt) < 0) {
      blink = 2.4 + Math.random() * 3.6;
      shut = 0.16;
    }
    shut = max(0, shut - dt);
    const k = max(asleep, shut > 0 ? 1 - Math.abs(shut - 0.08) / 0.08 : 0);
    for (const s of lids) s.morphTargetInfluences[s.morphTargetDictionary?.Blink ?? 0] = clamp(k * 1.2);
  }
  const update = f.update,
    reset = f.reset;
  f.update = (dt, o) => {
    update(dt, o);
    drive(dt);
  };
  f.reset = () => {
    reset();
    first = true;
  };
  f.hero = {
    root: hero,
    skin,
    bones: B,
    grip,
    hold,
    sleep: v => {
      asleep = v;
    },
    refresh: () => drive(0),
    // 收劍：劍插回背上的鞘，右手放鬆
    stow: on => {
      stow?.(on);
      for (const k in loose) B[k].quaternion.slerpQuaternions(fist[k], loose[k], on ? 0.72 : 0);
    },
    // 被擋住時的輪廓要多亮（0～1）。只有操作的角色有
    behind: k => {
      if (behind) behind.uniforms.uA.value = k;
    },
    // 輪廓光加亮：0 是平常，1 是最亮。全場熄燈時，自己的角色還要看得到
    outline: k => {
      for (const [now, base] of rims) now.copy(base).multiplyScalar(1 + 2.4 * k);
    },
  };
  return f;
}
