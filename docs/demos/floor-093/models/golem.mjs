// 黑鋼騎士人偶：高約 6 m，整塊黑鋼鍛成，沒有接縫；左臂是從肩到地的塔盾，右手空著、掌心朝外（monsters.md §3）。
// 借玩家人形的骨架與反向運動學，做法同 avenue/armour.mjs。
import * as THREE from 'three';
import { buildCaptain, pose } from './captain.mjs';
import {
  C, SIDES, grid, tube, plate, prim, T, RX, RY, RZ, SC, put, shell, Soup, trunkW, neckW, bend, tassetW, material, V, mix, smooth,
  step, blend, dim, lin, hang,
} from './armour-kit.mjs';
import { art } from './art-atlas.mjs';
import { clamp, ease } from '../core/math.mjs';
import { enliven, timeline } from '../core/motion.mjs';
const { sin, cos, PI, min, max, abs, pow } = Math,
  IRON = lin('#2B3039'),
  EDGE = lin('#6F7A88'),
  SIZE = 3.3;
const tone =
  (k = 1) =>
  (u, v) =>
    blend(dim(IRON, k * (0.85 + 0.3 * v)), EDGE, step(0.86, 1, v) * 0.35);

export function createGolem({ env }) {
  // 接上動作層：橫移擋路時一步一步踩過去，不是原地踏步滑過去
  const f = enliven(buildCaptain({ env, plain: true, short: true, noSkirt: true }), { role: 'armour' }),
    sk = f.meshes[0].skeleton,
    bind = f.meshes[0].bindMatrix,
    index = Object.fromEntries(sk.bones.map((b, k) => [b.name, k]));
  const uni = () => ({
      uT: { value: 0 }, uLife: { value: 0.15 }, uFrost: { value: 1 }, uLift: { value: 0.2 }, uRim: { value: 0.5 },
      uFlat: { value: 0 }, uHue: { value: 0.1 },
    }),
    U = uni(),
    US = uni(),
    mat = material(env, U),
    matS = material(env, US),
    A = new Soup();
  const body = shell(
    [
      [0.9, 0.2, 0.16],
      [1, 0.175, 0.145],
      [1.08, 0.165, 0.14],
      [1.18, 0.205, 0.175, 0.01],
      [1.3, 0.245, 0.2, 0.014],
      [1.4, 0.235, 0.165, 0],
      [1.47, 0.15, 0.12, -0.004],
    ],
    { n: 2.6, ridge: 0.03, keel: 0.6 },
  );
  // 軀幹是一整塊；胸口有刻紋，黑鋼的冶煉法就是從這裡抄下來的
  A.add(
    plate(44, 20, (u, t) => body((u - 0.5) * PI * 2, mix(0.9, 1.47, t)), { wrap: true, on: '', tint: tone() }),
    trunkW,
  );
  A.add(
    plate(24, 12, (u, t) => body((u - 0.5) * 1.9, mix(1.13, 1.4, t), 0.006), {
      on: '', tint: tone(1.05),
      art: art('curtain', 0.1, 0, 0.9, 1),
    }),
    'Chest',
  );
  // 頭：一頂平頂的筒盔，只有一道橫縫，裡面是暗的
  const H = shell(
    [
      [1.47, 0.088, 0.096],
      [1.56, 0.1, 0.112, 0.004],
      [1.68, 0.1, 0.114, 0.004],
      [1.76, 0.086, 0.096, 0],
      [1.79, 0.03, 0.034, 0],
    ],
    { n: 2.8, ridge: 0.02, keel: 0.5 },
  );
  A.add(
    plate(36, 14, (u, t) => H((u - 0.5) * PI * 2, mix(1.47, 1.79, t)), { wrap: true, on: '', tint: tone(1.1) }),
    'Head',
  );
  A.add(
    plate(20, 1, (u, t) => H((u - 0.5) * 1.7, 1.632 + t * 0.016, 0.004), {
      on: 'tl', rim: 0.004, tint: [0.004, 0.005, 0.007], k: [0, 0, 0], edge: EDGE,
    }),
    'Head',
  );
  A.add(
    tube(
      [
        [1.65, 0],
        [1.72, 0],
        [1.79, 0],
      ].map(([y]) => V(...H(0, y, 0.008))),
      0.01,
      0.008,
      { seg: 6, tint: EDGE },
    ),
    'Head',
  );
  A.add(
    plate(
      24,
      3,
      (u, t) => {
        const a = (u - 0.5) * PI * 2,
          r = mix(0.17, 0.118, t);
        return [sin(a) * r, 1.42 + 0.1 * t, cos(a) * r * 0.9];
      },
      { wrap: true, on: 'l', tint: tone(0.95), rim: 0.006, edge: EDGE },
    ),
    'Chest',
  );
  void neckW;
  // 四肢：粗、平滑、沒有甲縫
  const pipe = (list, w, o = {}) =>
    A.add(
      tube(
        list.map(p => V(...p)),
        1,
        1,
        { seg: 16, sides: 14, tint: IRON },
      ).constructor &&
        grid(
          16,
          16,
          (u, v) => {
            const q = v * (list.length - 1),
              i = Math.min(list.length - 2, Math.floor(q)),
              k = smooth(q - i),
              a = list[i],
              b = list[i + 1],
              r = mix(a[3], b[3], k),
              an = u * PI * 2;
            return [mix(a[0], b[0], k) + sin(an) * r, mix(a[1], b[1], k), mix(a[2], b[2], k) + cos(an) * r * (o.deep || 1.05)];
          },
          { wrap: true, out: [list[0][0], null, 0], tint: tone(o.k || 1) },
        ),
      w,
    );
  for (const [n, s] of SIDES) {
    const x = s * 0.235,
      q = s * 0.115,
      arm = n + 'Arm',
      fore = n + 'ForeArm',
      hand = n + 'Hand',
      up = n + 'UpLeg',
      leg = n + 'Leg',
      foot = n + 'Foot';
    A.add(
      put(
        prim(new THREE.SphereGeometry(0.128, 22, 14), dim(IRON, 1.12)),
        T(s * 0.25, 1.375, -0.005),
        RZ(s * 0.35),
        SC(1.05, 0.86, 1.05),
      ),
      () => [
        [arm, 0.4],
        ['Chest', 0.6],
      ],
    );
    A.add(
      tube(
        Array.from({ length: 19 }, (_, i) => {
          const a = (i / 18) * PI * 2;
          return V(s * 0.25 + sin(a) * 0.128, 1.33, -0.005 + cos(a) * 0.13);
        }),
        0.007,
        0.007,
        { seg: 24, closed: false, tint: EDGE },
      ),
      () => [
        [arm, 0.4],
        ['Chest', 0.6],
      ],
    );
    pipe(
      [
        [x, 1.36, 0, 0.082],
        [x, 1.24, 0, 0.08],
        [x, 1.13, 0, 0.07],
        [x, 1.05, 0, 0.086],
        [x, 0.94, 0, 0.078],
        [x, 0.88, 0, 0.06],
      ],
      bend(arm, fore, 1.08, 1.17),
    );
    if (s < 0) {
      A.add(
        put(prim(new THREE.SphereGeometry(0.06, 14, 10), dim(IRON, 1.15)), T(x + 0.055, 0.845, 0), SC(0.62, 1.05, 1.1)),
        hand,
      );
      for (let i = 0; i < 4; i++)
        A.add(
          tube(
            [V(x + 0.055, 0.81, -0.045 + i * 0.03), V(x + 0.052, 0.755, -0.05 + i * 0.033), V(x + 0.06, 0.7, -0.05 + i * 0.033)],
            0.0185,
            0.015,
            { seg: 6, sides: 7, tint: dim(IRON, 1.2) },
          ),
          hand,
        );
      A.add(
        tube([V(x + 0.06, 0.85, 0.055), V(x + 0.06, 0.81, 0.09), V(x + 0.06, 0.77, 0.1)], 0.019, 0.015, {
          seg: 6, sides: 7,
          tint: dim(IRON, 1.2),
        }),
        hand,
      );
    } else A.add(put(prim(new THREE.SphereGeometry(0.068, 12, 8), IRON), T(x - 0.05, 0.84, 0)), hand);
    pipe(
      [
        [q, 0.95, 0, 0.115],
        [q, 0.78, 0, 0.108],
        [q, 0.6, 0, 0.09],
        [q, 0.5, 0.004, 0.088],
        [q, 0.4, -0.004, 0.084],
        [q, 0.24, 0, 0.075],
        [q, 0.1, 0, 0.09],
        [q, 0.03, 0, 0.1],
      ],
      (X, y) => (y > 0.3 ? bend(up, leg, 0.44, 0.55)(X, y) : bend(leg, foot, 0.06, 0.13)(X, y)),
      { deep: 1.12 },
    );
    A.add(
      grid(
        16,
        8,
        (u, v) => {
          const a = u * PI * 2,
            w = 0.092 * pow(sin(PI * clamp(v * 0.8 + 0.17)), 0.5),
            h = mix(0.12, 0.05, v);
          return [q + cos(a) * w, max(0, h * 0.5 + sin(a) * h * 0.6), -0.1 + 0.33 * v];
        },
        { wrap: true, out: [q, 0.04, 0.05], tint: tone(1) },
      ),
      foot,
    );
  }
  hang(
    A,
    [
      [0, 0.2, 1, 0.3, 0.2, 0.12],
      [0.95, 0.21, 0.99, 0.3, 0.2, 0.16],
      [-0.95, 0.21, 0.99, 0.3, 0.2, 0.16],
      [1.9, 0.2, 0.99, 0.28, 0.2, 0.16],
      [-1.9, 0.2, 0.99, 0.28, 0.2, 0.16],
      [PI, 0.19, 0.99, 0.3, 0.22, 0.14],
    ].map(r => [...r, { base: IRON, edge: EDGE }]),
    tassetW,
  );
  const bodyM = new THREE.SkinnedMesh(A.merge(index), mat);
  bodyM.bind(sk, bind);
  bodyM.frustumCulled = false;
  bodyM.name = 'golem.body';
  // 塔盾：微彎的一整塊，中央一道稜，下緣是尖的
  const S = new Soup(),
    sw = v => 0.36 * (1 - 0.1 * pow(max(0, 1 - v * 5), 2)) * (1 - pow(max(0, v - 0.8) / 0.2, 2) * 0.75),
    face = (u, v, o = 0) => {
      const q = u * 2 - 1,
        w = sw(v);
      return [q * w, 0.78 - v * 1.56, 0.06 - 0.13 * q * q + 0.035 * max(0, 1 - abs(q) * 5) + o];
    };
  S.add(plate(22, 24, (u, v) => face(u, v), { rim: 0.014, edge: EDGE, out: [0, null, -2], tint: tone(1.05) }));
  S.add(
    plate(
      22,
      24,
      (u, v) => {
        const p = face(1 - u, v);
        p[2] -= 0.05;
        return p;
      },
      { rim: 0.01, edge: dim(EDGE, 0.6), out: [0, null, 3], tint: tone(0.7) },
    ),
  );
  S.add(
    plate(12, 14, (u, v) => face(mix(0.2, 0.8, u), mix(0.12, 0.82, v), 0.008), {
      on: 'tlab', rim: 0.006, edge: EDGE, out: [0, null, -2], tint: tone(1.1),
      art: art('vine', 0.1, 0, 0.9, 1),
    }),
  );
  const shield = new THREE.Group(),
    slab = new THREE.Mesh(S.merge(), matS);
  shield.add(slab);
  // 裂紋：驟冷之後才出現
  const cr = [],
    crk = (u, v, a, L, n) => {
      for (let i = 0; i < 6; i++) {
        const u2 = clamp(u + sin(a) * L, 0.06, 0.94),
          v2 = clamp(v + cos(a) * L, 0.04, 0.9);
        cr.push(
          tube(
            [V(...face(u, v, 0.014)), V(...face((u + u2) / 2, (v + v2) / 2, 0.014)), V(...face(u2, v2, 0.014))],
            0.009 * (1 - i * 0.11),
            0.006 * (1 - i * 0.11),
            { seg: 3, sides: 4, tint: [1, 1, 1] },
          ),
        );
        if (n && i % 2) crk(u2, v2, a + (i % 4 > 1 ? 1 : -1), L * 0.7, n - 1);
        u = u2;
        v = v2;
        a += sin(i * 7.3 + L * 90) * 0.8;
      }
    };
  for (let i = 0; i < 6; i++) crk(0.52, 0.42, (i / 6) * PI * 2 + 0.3, 0.085, 1);
  const CS = new Soup();
  CS.add(cr);
  const cracks = new THREE.Mesh(CS.merge(), new THREE.MeshBasicMaterial({ color: '#ff8a4a' }));
  cracks.visible = false;
  shield.add(cracks);
  for (const m of f.meshes) {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }
  f.head.removeFromParent();
  f.sword.group.clear();
  f.root.add(bodyM, shield);
  f.root.scale.setScalar(SIZE);
  f.root.name = 'golem';
  let glow = 0,
    t = 0;

  const BASE = {
      hy: -0.04, lean: 0.03, rx: -0.36, ry: 0.92, rz: 0.16, dx: 0, dy: 1, dz: 0.1, re: 0.1, lx: 0.2, ly: 0.98, lz: 0.34,
      lfx: 0.16, lfz: 0.1, rfx: -0.17, rfz: -0.08,
    },
    P = {
      hum: { ...BASE, hy: -0.2, lean: 0.16, lx: 0.04, ly: 0.9, lz: 0.42, lfz: 0.3, rfz: -0.3 },
      kneel: {
        ...BASE, hy: -0.42, lean: 0.34, nod: 0.5, lx: 0.05, ly: 0.86, lz: 0.38, rx: -0.2, ry: 0.8, rz: 0.34, lfz: 0.26,
        rfz: -0.36,
      },
      cover: {
        ...BASE, hy: -0.02, lean: 0.12, lx: 0.12, ly: 1.75, lz: 0.34, le: 0.3, rx: -0.34, ry: 1.02, rz: 0.3, lfz: 0.26,
        rfz: -0.26,
      },
      stagger: { ...BASE, lean: -0.2, side: -0.12, nod: 0.3, lx: 0.44, ly: 0.96, lz: 0.2, rfz: -0.3 },
      aside: { ...BASE, rx: -0.22, ry: 0.84, rz: 0.3, lx: 0.24, ly: 0.96, lz: 0.3, nod: 0.25 },
    };
  // 推返：蹲低、右腳踏上前，手掌貼著地面以上一公尺推出去。它高快六公尺，站直了推只會從人的頭上過去。
  // 時間以碰到人的那一刻為 0
  const low = o => pose({ ...BASE, lx: 0.3, ly: 0.82, lz: 0.3, ...o }),
    WIND = { hy: -0.32, hz: -0.1, lean: 0.4, twist: -0.8, nod: -0.2, rx: -0.46, ry: 0.6, rz: -0.28, lfz: 0.3, rfz: -0.32 },
    TOUCH = { hy: -0.46, hz: 0.12, lean: 0.85, twist: 0.45, nod: -0.4, rx: -0.1, ry: 0.27, rz: 0.86, lfz: -0.36, rfz: 0.5 },
    PUSH = timeline(
      [
        [-1.32, pose(BASE)],
        [-0.62, low(WIND)],
        [-0.2, low({ ...WIND, hy: -0.38, hz: -0.14, twist: -0.92, rz: -0.34 })],
        [0, low(TOUCH)],
        [0.14, low({ ...TOUCH, hz: 0.18, lean: 0.92, twist: 0.72, rz: 0.94 })],
        [0.5, low({ ...TOUCH, hz: 0.12, lean: 0.8, twist: 0.6 })],
        [1.5, pose(BASE)],
      ],
      'golem-push',
    ),
    // 手掌伸到身前幾公尺（TOUCH 乘上體型）；最多再踏上前幾公尺；提早幾秒起步
    PALM = { reach: 2.75, step: 1.8, lead: 0.28 };
  let step = 0,
    rock = 0,
    rockV = 0;
  return {
    ...f,
    // 被砍中：整塊鋼往後震一下。它太重，頭頂只晃幾公分
    nudge(k) {
      rockV -= 0.25 * k;
    },
    shield,
    cracks,
    draw(e, dt, clock, y, who) {
      t += dt;
      const push = e.id === 'push' && ['tele', 'strike', 'recover'].includes(e.state),
        hit = push ? e.mv.hits[0][0] : 0,
        // 離碰到人還有幾秒（負的）、過了幾秒
        at = !push ? 0 : e.state === 'tele' ? e.t - e.dur - hit : e.state === 'strike' ? e.t - hit : 0.5 - hit + e.t,
        near = push && who ? clamp(1 + at / PALM.lead) * (e.state === 'recover' ? 0 : 1) : 0;
      step -= step * ease(2.4, dt);
      if (near > 0)
        step = max(
          step,
          smooth(near) *
            clamp(Math.hypot(who.x - e.x, who.z - e.z) - PALM.reach - (who.state === 'guard' ? 0.4 : 0), 0, PALM.step),
        );
      f.root.position.set(e.x + sin(e.f) * step, y, e.z + cos(e.f) * step);
      const h = min(dt, 0.04);
      rockV -= (rock * 120 + rockV * 14) * h;
      rock += rockV * h;
      f.root.rotation.set(rock, e.f, 0, 'YXZ');
      let p = { ...BASE, hy: BASE.hy + sin(clock * 0.8) * 0.004 },
        r = 3;
      if (e.moving && e.state === 'stand') {
        // 它很重：每一步身體往踩地的那一側晃
        p = { ...p, side: 0.05 * sin(clock * 4.4) };
      }
      if (e.state === 'tele') [p, r] = [P.hum, 5];
      if (push) [p, r] = [PUSH(at), 60];
      if (e.state === 'hum') {
        const j = sin(clock * 90) * 0.004;
        [p, r] = [{ ...P.hum, lx: P.hum.lx + j, hy: P.hum.hy + j }, 20];
      }
      if (e.state === 'kneel') [p, r] = [P.kneel, 3.4];
      if (e.state === 'cover') [p, r] = [P.cover, 5];
      if (e.state === 'stagger') [p, r] = [P.stagger, 7];
      if (e.state === 'yield' || e.state === 'aside') [p, r] = [P.aside, 3];
      if (e.state === 'fallen') {
        [p, r] = [P.kneel, 2.4];
        f.root.position.y = y - 0.12 * smooth(e.t / 1.6);
      }
      // 只有站著移動時在走路，其他時候腳照姿勢站
      f.pose(e.state === 'stand' ? pose(p) : { ...pose(p), act: 1 }, r, dt);
      f.update(dt);
      const n = f.now,
        a = n.twist * 0.5,
        up = smooth((n.ly - 1.2) / 0.5);
      shield.position.set(n.lx * cos(a) + 0.1 * sin(a), max(0.78, n.ly - 0.1) + 0.1 * up, n.lz + 0.12);
      shield.rotation.set(n.lean * 0.2 - up * 1.35, a, 0);
      glow += ((e.hot > 0 ? 0.35 + 0.65 * smooth(e.hot / 6) : 0) - glow) * ease(e.hot > 0 ? 2 : 5, dt);
      matS.emissive.setRGB(1.5 * glow, 0.34 * glow, 0.06 * glow);
      U.uT.value = US.uT.value = t;
      US.uLift.value = 0.2 + (e.state === 'hum' ? 0.5 + 0.4 * sin(clock * 60) : 0);
      cracks.visible = e.crack > 0 || e.state === 'fallen';
      if (cracks.visible)
        cracks.material.color.setRGB(
          ...(e.state === 'fallen'
            ? [0.02, 0.02, 0.03]
            : [0.9 * clamp(e.crack / 12) + 0.15, 0.3 * clamp(e.crack / 12) + 0.12, 0.12]),
        );
    },
    drop() {
      bodyM.geometry.dispose();
      slab.geometry.dispose();
      cracks.geometry.dispose();
      cracks.material.dispose();
      mat.dispose();
      matS.dispose();
      f.dispose();
    },
  };
  void RX;
  void RY;
  void C;
}
