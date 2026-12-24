// 櫻花山的野獸：動作與更新。熔渣蜥、噬鋼獸的造型在 crawlers.mjs，寄櫻狼在 wolf.mjs，都是自己做的；背上的櫻枝在這裡。
import * as THREE from 'three';
import { V, flower, limb, merge } from '../core/build.mjs';
import { lizard, eater } from './crawlers.mjs';
import { buildWolf, dropCoats, moveWolf } from './wolf.mjs';
import { createKick } from '../core/kick.mjs';
import { BITES, stroll, surge } from './beast-steps.mjs';
import { sin, cos, PI, min, max, mix, clamp, smooth, ease, lehmer } from '../core/math.mjs';
const TELE = (e, a, b) => smooth((e.t / e.dur - a) / (b - a));
// v：每秒走幾公尺，倒退是負的；look：頭要往哪邊轉才看得到人
function move(b, e, dt, clock, v, [back, turn, up], look) {
  b.walk += v * dt * 3.4;
  const q = b.walk,
    on = min(1, Math.abs(v) / 1.2),
    tele = e.state === 'tele',
    hit = e.state === 'strike',
    dead = e.state === 'dead',
    S = (b.S ??= { crouch: 0, tail: 0, head: 0, open: 0, roll: 0, yaw: 0 }),
    to = { crouch: 0, tail: 0.1, head: 0, open: 0, roll: 0, yaw: 0 };
  if (tele) {
    const k = TELE(e, 0, 0.45);
    if (['bite', 'leap'].includes(e.id)) Object.assign(to, { crouch: 0.16 * k, head: 0.2 * k, open: 0.5 * k, tail: 0.5 * k });
    if (['tail', 'quake'].includes(e.id)) Object.assign(to, { tail: 1.5 * k, crouch: 0.08 * k });
    if (e.id === 'burrow') to.crouch = e.t / e.dur < 0.58 ? 0.62 : 0;
    if (e.id === 'claw') Object.assign(to, { head: -0.35 * k, crouch: -0.1 * k });
    if (e.id === 'roll') to.crouch = 0.12 * k;
  }
  if (hit) {
    if (['tail', 'quake'].includes(e.id))
      Object.assign(to, { tail: e.id === 'quake' ? -0.35 : 0.1, yaw: e.id === 'tail' ? PI * 2 * smooth(e.t / 0.3) : 0 });
    if (['bite', 'burrow'].includes(e.id)) Object.assign(to, { open: e.t < 0.14 ? 0.9 : 0, head: -0.1 });
    if (e.id === 'claw') to.head = 0.25;
  }
  if (e.state === 'stagger') Object.assign(to, { head: 0.4, roll: 0.16 * sin(clock * 9), crouch: 0.1 });
  if (dead) Object.assign(to, { crouch: b.high * 0.62, roll: 1.2, head: 0.4, tail: -0.1 });
  for (const k in S) if (k !== 'yaw') S[k] += (to[k] - S[k]) * ease(hit ? 26 : dead ? 4 : 9, dt);
  S.yaw = to.yaw;
  b.core.position.y = max(0.1, b.high - S.crouch + sin(q * 2) * 0.02 * on);
  b.core.position.z = -back;
  b.core.rotation.set(-up * 0.12, S.yaw + sin(q) * 0.07 * on + turn * 0.14, S.roll);
  b.neck.rotation.set(S.head - up + sin(clock * 1.4 + e.i) * 0.04, turn + clamp(look * 0.8, -0.7, 0.7) - sin(q) * 0.12 * on, 0);
  b.jaw.rotation.x = S.open + back * 1.6;
  b.chain.forEach((g, i) => {
    g.rotation.set((S.tail / b.chain.length) * (1.4 - i * 0.1), sin(q - i * 0.7 + clock * 0.8) * (0.1 + 0.12 * on), 0);
  });
  for (const f of b.feet) {
    const a = q + (f.s * f.f > 0 ? 0 : PI),
      lift = max(0, sin(a)) * on,
      paw =
        e.id === 'claw' && f.f > 0 && (tele || hit)
          ? tele
            ? TELE(e, 0.1, 0.5)
            : e.t < 0.12 || (e.t > 0.3 && e.t < 0.5)
              ? 0.9
              : -0.2
          : 0;
    f.hip.rotation.set(0, cos(a) * 0.42 * on * -f.s, f.s * (lift * 0.3 + paw * 0.7));
    f.shin.rotation.set(-paw * 0.9, 0, -f.s * (lift * 0.3 + paw * 0.4 + S.crouch * 0.9));
  }
}
// 背上的櫻枝：狼群每隻都有，帶頭的長得最盛
function boughs(rnd, n, len) {
  const rr = (a, b) => a + rnd() * (b - a),
    wood = [],
    petals = [];
  for (let i = 0; i < n; i++) {
    const o = V(rr(-0.07, 0.07), 0, mix(-0.32, 0.3, n > 1 ? i / (n - 1) : 0.5)),
      d = V(rr(-0.5, 0.5), 1, rr(-0.7, 0.1)).normalize(),
      L = len * rr(0.7, 1.15),
      m = o
        .clone()
        .addScaledVector(d, L * 0.5)
        .add(V(rr(-0.08, 0.08), 0, rr(-0.08, 0.08))),
      e = o.clone().addScaledVector(d, L);
    wood.push({ g: limb([o, m, e], 0.03, 0.008, 6, 5, i), c: '#4b3a37' });
    for (const p of [m, m.clone().lerp(e, 0.35), m.clone().lerp(e, 0.7), e, e])
      for (let k = 0; k < 9; k++) {
        const q = V(rr(-1, 1), rr(-0.7, 1), rr(-1, 1)).normalize(),
          z = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), q);
        petals.push({
          g: flower(rr(0.022, 0.034)),
          m: new THREE.Matrix4().compose(p.clone().addScaledVector(q, rr(0.03, 0.085)), z, V(1, 1, 1)),
          c: ['#f3c2cf', '#efb6c6', '#e09bb0', '#f6d3dc'][k % 4],
        });
      }
  }
  // 櫻根：從枝條的根部沿著背脊往兩側爬，鑽進毛裡
  for (let i = 0; i < n + 3; i++) {
    const s = i % 2 ? 1 : -1,
      z = mix(-0.3, 0.3, (i + 0.5) / (n + 3)),
      far = rr(1.1, 1.75) * (n > 4 ? 1.15 : 1),
      on = k => {
        const a = s * far * k,
          q = z + rr(-0.03, 0.03) - 0.1 * k;
        return V(
          sin(a) * (0.16 + 0.025 * smooth((q + 0.1) / 0.3)),
          -0.155 + cos(a) * (0.175 + 0.045 * smooth((q + 0.1) / 0.3)),
          q,
        );
      };
    wood.push({ g: limb([on(0), on(0.3), on(0.62), on(1)], 0.021, 0.006, 9, 5, i), c: i % 3 ? '#4b3a37' : '#5d4640' });
  }
  return [merge(wood), merge(petals)];
}

export function createBeasts({ parent, env, list, height }) {
  const uT = { value: 0 },
    rnd = lehmer(9331),
    woodM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    petalM = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 1, side: THREE.DoubleSide, emissive: '#8a4a5c', emissiveIntensity: 0.45,
    });
  const views = list.map(e => {
    const root = new THREE.Group();
    root.name = 'beast-' + e.kind;
    parent.add(root);
    const v = { e, root, px: e.x, pz: e.z, sink: 0, kick: createKick(e.kind, e.lead) };
    if (e.kind === 'wolf') {
      v.w = buildWolf({ env, lead: e.lead });
      v.w.root.scale.setScalar(e.lead ? 1.32 : 1.08);
      const [wood, petals] = boughs(rnd, e.lead ? 9 : 4, e.lead ? 0.62 : 0.34);
      v.boughs = new THREE.Group();
      v.boughs.add(new THREE.Mesh(wood, woodM), new THREE.Mesh(petals, petalM));
      // 長在背脊上，跟著背一起彎
      v.boughs.position.set(0, 0.145, 0.05);
      v.w.B.spine.add(v.boughs);
      root.add(v.w.root);
    } else {
      v.b = (e.kind === 'lizard' ? lizard : eater)({ env, uT });
      if (e.kind === 'lizard') v.b.root.scale.setScalar(1.25);
      root.add(v.b.root);
    }
    return v;
  });
  let flip = 1;
  return {
    views,
    // 被砍中：頭往劍走的方向甩。way 是劍尖最後走的方向
    struck(i, how, way) {
      const v = views[i];
      v?.kick.struck(how, v.e.f + (v.veer ?? 0), way);
    },
    // 咬、抓在玩家的劍上：頭被頂起來，整隻往後退。尾巴、花吠、震地、滾過來的不是用嘴，不彈
    stopped(i, how) {
      const v = views[i];
      if (v && BITES.includes(v.e.id) && v.e.id !== 'roll') v.kick.stopped(how, (flip = -flip));
    },
    update(dt, clock, p) {
      uT.value = clock;
      for (const v of views) {
        const e = v.e,
          near = Math.hypot(e.x - p.x, e.z - p.z) < 75,
          hide = (e.state === 'dead' && e.t > 4) || (e.state === 'flee' && e.t > 2.8);
        v.root.visible = near && !hide;
        stroll(v, e, dt);
        if (!near || hide) continue;
        const y = height(e.x, e.z),
          sink = e.state === 'dead' ? smooth((e.t - 2) / 2) * 0.9 : 0;
        const go = surge(v, e, p, dt);
        v.kick.step(dt);
        // 照坡度傾斜，前後腳才都踩在地上。reach 是前後腳離身體中心多遠
        const reach = { wolf: 0.45, lizard: 0.75, eater: 0.95 }[e.kind],
          x = e.x + sin(e.f) * go,
          z = e.z + cos(e.f) * go,
          to = e.f + v.veer,
          fore = height(x + sin(to) * reach, z + cos(to) * reach),
          rear = height(x - sin(to) * reach, z - cos(to) * reach),
          lean = clamp(Math.atan2(rear - fore, reach * 2), -0.5, 0.5);
        v.lean = (v.lean ?? lean) + (lean - (v.lean ?? lean)) * ease(9, dt);
        v.root.position.set(x, mix((fore + rear) / 2, y, 0.3) + e.air - sink, z);
        v.root.rotation.set(v.lean, to, 0, 'YXZ');
        if (v.b) {
          move(v.b, e, dt, clock, v.back ? -v.speed : v.speed, v.kick.x, -v.veer);
          v.b.uHeat.value = e.state === 'dead' ? 0 : 0.08 + 0.92 * smooth(e.heat);
          if (v.b.ball) {
            const roll = e.id === 'roll' && ((e.state === 'tele' && e.t / e.dur > 0.35) || e.state === 'strike');
            v.b.ball.visible = roll;
            v.b.core.visible = !roll;
            if (roll) {
              v.b.ball.position.y = 0.95;
              v.b.ball.rotation.x += dt * (e.state === 'strike' ? 22 : 9 * smooth(e.t / e.dur));
            }
          }
        } else {
          moveWolf(v.w, e, dt, clock, v.back ? -v.speed : v.speed, v.kick.x, -v.veer);
          // 花吠：背上的櫻枝先張開，花瓣往外炸
          v.boughs.scale.setScalar(1 + (e.state === 'tele' && e.id === 'howl' ? 0.35 * smooth(e.t / e.dur) : 0));
        }
      }
    },
    dispose() {
      for (const v of views) v.w?.dispose();
      dropCoats();
      woodM.dispose();
      petalM.dispose();
    },
  };
}
