// 花影與碎裂的畫面（本機試做）。模型沿用團長戰的分身；花瓣往身體聚攏，散開時往外飛。
import * as THREE from 'three';
import { buildCaptain } from '../models/captain.mjs';
import { fighterPose } from '../core/poses.mjs'; // 和玩家同一份，模仿的起手式才會一樣
import { COVER, covered } from '../core/rebound.mjs';
import { SHADE, MIMIC, SPOTS } from './shade.mjs';
import { clamp, ease, smooth, wrap } from '../core/math.mjs';
const { sin, cos, min, max, PI, exp } = Math;

export function createShadeView({ scene, env, CFG, height }) {
  const bodies = SPOTS.map((s, i) => {
    const b = buildCaptain({ env, echo: true, seed: 940 + i });
    b.gone.value = 1;
    b.root.visible = b.world.visible = false;
    b.root.name = 'shade-' + (i + 1);
    // 學到的劍技：根劍亮起和玩家劍技同一種藍光，出招完就暗掉
    const mk = (w, o) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.2, w, 1.15, 8).translate(0, 0.6, 0),
        new THREE.MeshBasicMaterial({
          color: '#60c8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      m.userData.o = o;
      b.sword.group.add(m);
      return m;
    };
    b.aura = [mk(0.035, 0.95), mk(0.085, 0.4)];
    b.softMat.emissiveIntensity = b.armorMat.emissiveIntensity = 0.85;
    scene.add(b.root, b.world);
    return b;
  });
  // 花瓣：每具 PER 片，繞著身體往內收
  const PER = 110,
    petals = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.06, 6).scale(1, 0.66, 1),
      new THREE.MeshBasicMaterial({ color: '#e58ea8', side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
      PER * SPOTS.length,
    );
  petals.frustumCulled = false;
  petals.name = 'shade-petals';
  scene.add(petals);
  const zones = Object.fromEntries(
    Object.entries(MIMIC).map(([id, m]) => {
      const g = m.lane
        ? new THREE.PlaneGeometry(m.lane * 2, m.reach).rotateX(-PI / 2).translate(0, 0, m.reach / 2)
        : new THREE.RingGeometry(0.5, m.reach, 48, 1, PI / 2 - (m.half * PI) / 180, (m.half * PI) / 90).rotateX(PI / 2);
      const o = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          color: '#f09ab4', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
      o.visible = false;
      o.userData.r = m.reach;
      o.name = 'shade-zone';
      scene.add(o);
      return [id, o];
    }),
  );
  // 碎裂：發光的多邊形碎片，沒有流血
  const N = 120,
    shards = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.062),
      new THREE.MeshBasicMaterial({ color: '#2f9fd6', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
      N,
    );
  shards.frustumCulled = false;
  shards.visible = false;
  shards.name = 'shards';
  scene.add(shards);
  const seeds = Array.from({ length: N }, (_, i) => {
    const h = k => {
      const v = sin(i * 127.1 + k * 311.7) * 43758.5;
      return v - Math.floor(v);
    };
    return {
      x: (h(1) - 0.5) * 0.55, y: 0.15 + h(2) * 1.6, z: (h(3) - 0.5) * 0.4, a: h(4) * PI * 2, v: 0.4 + h(5) * 1.5,
      up: 0.5 + h(6) * 1.5, s: 0.5 + h(7) * 1.3, r: h(8) * 6,
    };
  });
  const O = new THREE.Object3D(),
    burst = SPOTS.map(() => 9);
  let shatter = null;
  return {
    bodies,
    scatter(i) {
      burst[i] = 0;
    },
    shatter(x, y, z) {
      shatter = { t: 0, x, y, z };
    },
    reset() {
      shatter = null;
      shards.visible = false;
      burst.fill(9);
      for (const b of bodies) {
        b.gone.value = 1;
        b.reset();
      }
    },
    update(g, dt, clock, calm) {
      const p = g.player;
      for (const id in zones) zones[id].visible = false;
      g.shades.forEach((e, i) => {
        const b = bodies[i],
          d = Math.hypot(e.x - p.x, e.z - p.z),
          y = height(e.x, e.z) * 0.5;
        burst[i] += dt;
        const want =
          e.state === 'form'
            ? 1 - smooth(e.t / e.dur)
            : e.state === 'slip'
              ? 0.25 + 0.75 * sin(clamp(e.t / e.dur) * PI)
              : e.state === 'hide' || e.state === 'gone'
                ? 1
                : e.state === 'tele' && e.mv.shift
                  ? smooth((e.t / e.dur - 0.02) / 0.12) * (1 - smooth((e.t / e.dur - e.mv.shift.to + 0.04) / 0.12))
                  : 0;
        b.gone.value += (want - b.gone.value) * (1 - exp(-dt * (e.state === 'gone' ? 7 : 14)));
        const show = b.gone.value < 0.98;
        if (show && !b.root.visible) b.reset();
        b.root.visible = b.world.visible = show;
        if (show) {
          // 出劍前踏上去，劍才真的到對手身上（同空甲，armour-strike.mjs）。突進的招自己會衝過去
          const since = e.state === 'tele' ? e.t - e.dur : e.state === 'strike' ? e.t : null,
            k = since === null || e.mv.leap ? 0 : smooth(1 - (e.mv.hits[0][0] - since) / 0.15);
          b.more = max(
            (b.more ?? 0) * (1 - (e.state === 'strike' ? 0 : ease(5, dt))),
            k * clamp(d - 1.7 - (covered(p) ? COVER : 0), 0, 1.2),
          );
          b.root.position.set(e.x + sin(e.f) * b.more, y, e.z + cos(e.f) * b.more);
          b.root.rotation.y -= b.spun ?? 0;
          b.root.rotation.y += wrap(e.f - b.root.rotation.y) * (1 - exp(-dt * 16));
          // 起手和玩家同一個姿勢：前兆停在第一格，出手才往下走
          const K = CFG.skills[e.copy],
            n = { behind: 2, ring: 1 }[e.copy] ?? 0,
            // 從哪裡開始播：規則判定的那一刻，正好播到劍砍到人的那一格
            t0 = (K ? K.hits[0][0] : CFG.attack.combo[n].hit) - e.mv.hits[0][0],
            act = e.state === 'tele' ? 0 : e.state === 'strike' ? t0 + e.t : null,
            like =
              act === null
                ? { who: 'player', state: 'free', t: 0 }
                : K
                  ? { who: 'player', state: 'skill', skill: e.copy, t: act }
                  : { who: 'player', state: 'attack', combo: n, t: act };
          const [to, rate, spin = 0] = fighterPose(like, {}, CFG);
          b.spun = spin;
          b.root.rotation.y += spin;
          b.pose(to, rate, dt);
          b.update(dt);
          const lit = K && act !== null ? (e.state === 'tele' ? smooth(e.t / 0.3) : 1) : 0;
          for (const m of b.aura) {
            m.material.opacity += (lit * m.userData.o - m.material.opacity) * (1 - exp(-dt * 12));
            m.visible = m.material.opacity > 0.01;
          }
        }
        const near = d < SHADE.hint,
          on = e.state === 'gone' ? burst[i] < 1.1 : near;
        for (let k = 0; k < PER; k++) {
          const n = i * PER + k,
            h1 = sin(k * 127.1 + 3) * 43758.5,
            h2 = sin(k * 311.7 + 7) * 43758.5,
            u = (clock * 0.38 + h1 - Math.floor(h1)) % 1,
            a = (h2 - Math.floor(h2)) * PI * 2 + u * 2.2;
          if (!on) {
            O.scale.setScalar(0);
            O.updateMatrix();
            petals.setMatrixAt(n, O.matrix);
            continue;
          }
          let r, h, s;
          if (e.state === 'gone') {
            const q = burst[i];
            r = 0.2 + (1 - exp(-q * 3)) * (1 + (k % 7) * 0.3);
            h = 0.3 + (k / PER) * 1.5 - q * q * 0.5;
            s = max(0, 1 - q / 1.1);
          } else {
            r = 3.4 * (1 - u) ** 1.3 + 0.2;
            h = 0.2 + (k / PER) * 1.6 + (1 - u) * 0.7;
            s = min(1, u * 5) * min(1, (1 - u) * 6) * (e.state === 'hide' ? smooth((SHADE.hint - d) / 8) : 1);
          }
          O.position.set(e.x + sin(a) * r, y + h, e.z + cos(a) * r);
          O.rotation.set(clock * 2 + k, a, k);
          O.scale.setScalar(s);
          O.updateMatrix();
          petals.setMatrixAt(n, O.matrix);
        }
        if (e.state === 'tele' || (e.state === 'strike' && e.t < 0.12)) {
          const m = zones[e.copy],
            o = e.state === 'tele' ? e : e.from;
          m.visible = !(e.state === 'tele' && e.mv.shift && e.t / e.dur < e.mv.shift.to);
          m.position.set(
            o.x,
            0.05 + max(height(o.x, o.z), height(o.x - m.userData.r, o.z), height(o.x + m.userData.r, o.z)),
            o.z,
          );
          m.rotation.y = e.f;
          m.material.opacity = e.state === 'tele' ? 0.06 + 0.26 * smooth(e.t / e.dur) : 0.5;
        }
      });
      petals.instanceMatrix.needsUpdate = true;
      if (shatter) {
        const q = shatter;
        q.t += dt;
        const k = q.t;
        shards.visible = k < 1.9;
        shards.material.opacity = (calm ? 0.5 : 0.8) * smooth(k / 0.12) * (1 - smooth((k - 0.9) / 1));
        seeds.forEach((s, i) => {
          const w = max(0, k - 0.12);
          O.position.set(q.x + s.x + sin(s.a) * s.v * w, q.y + s.y + s.up * w * 0.8, q.z + s.z + cos(s.a) * s.v * w);
          O.rotation.set(s.r + k * 3, s.r * 2 + k * 2, 0);
          O.scale.setScalar(s.s * (1 - 0.5 * smooth(k / 1.9)));
          O.updateMatrix();
          shards.setMatrixAt(i, O.matrix);
        });
        shards.instanceMatrix.needsUpdate = true;
        if (k > 1.9) shatter = null;
      }
    },
  };
}
