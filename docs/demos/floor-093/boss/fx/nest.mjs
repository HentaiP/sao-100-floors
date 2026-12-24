// 花眠的樹根繭（層主 2026-12-24：模型細節）：粗細不一的根從地面繞著人拱上去，在頭頂交纏，節上開著花。
// 正式 Demo 的繭是七根一樣粗的管子，睡著的人頭與劍都會穿出來。三個人共用一份形狀；砍的時候一段段斷開，看得出還剩多少。
import * as THREE from 'three';
import { V, flower, limb, merge } from '../../core/build.mjs';
import { PI, abs, cos, lehmer, max, min, mix, sin, smooth } from '../../core/math.mjs';
import { CFG } from '../rules/config.mjs';
const { ceil, sign } = Math;

// 高、半徑（公尺）；分成幾段斷開
const TALL = 1.22,
  WIDE = 0.84,
  PARTS = 4;
// 拱起來的線：f 由 0（地面）到 PI/2（頭頂），再過去就垂到另一側
const arch = (f, a, out = 0) => {
  const r = WIDE * sign(cos(f)) * abs(cos(f)) ** 0.62 + out;
  return V(sin(a) * r, TALL * abs(sin(f)) ** 0.8, cos(a) * r);
};
function build(part) {
  const rnd = lehmer(7031 + part * 97),
    rr = (a, b) => a + rnd() * (b - a),
    wood = [],
    petals = [],
    bloom = (p, size) => {
      const n = V(p.x, 0.35, p.z)
          .normalize()
          .add(V(rr(-0.5, 0.5), rr(-0.3, 0.5), rr(-0.5, 0.5)))
          .normalize(),
        q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
      petals.push({
        g: flower(size),
        m: new THREE.Matrix4().compose(p.clone().addScaledVector(n, 0.035), q, V(1, 1, 1)),
        c: ['#f3c2cf', '#efb6c6', '#e09bb0', '#f6d3dc'][petals.length % 4],
      });
    };
  // 主根：每一段四道，平均分在一圈上，才不會先斷掉同一邊
  for (let i = 0; i < 4; i++) {
    const a0 = ((i * PARTS + part) / (4 * PARTS)) * PI * 2 + rr(-0.12, 0.12),
      turn = (i % 2 ? 1 : -1) * rr(0.35, 0.95),
      thick = i % 3 === 2 ? rr(0.024, 0.032) : rr(0.042, 0.058),
      top = (PI / 2) * rr(0.98, 1.3),
      pts = [arch(0, a0, 0.24).setY(-0.06), arch(0.05, a0, 0.09)];
    for (let k = 1; k <= 7; k++) {
      const v = k / 7;
      pts.push(arch(mix(0.12, top, v), a0 + turn * v + 0.1 * sin(v * 8 + i * 2 + part), rr(-0.02, 0.03)));
    }
    wood.push({ g: limb(pts, thick, thick * 0.3, 24, 6, i + part * 3), c: ['#4b3a37', '#3b312b', '#5d4640'][(i + part) % 3] });
    for (let k = 3; k < pts.length; k++) if (rnd() < 0.42) bloom(pts[k], rr(0.04, 0.062));
  }
  // 細根：橫著繞，把主根綁在一起
  for (let i = 0; i < 2; i++) {
    const a0 = rnd() * PI * 2,
      f0 = rr(0.2, 0.95),
      long = rr(1.1, 2) * (rnd() < 0.5 ? 1 : -1),
      pts = Array.from({ length: 8 }, (_, k) => arch(f0 + 0.14 * sin(k * 1.3 + i) + k * 0.03, a0 + (long * k) / 7, 0.035));
    wood.push({ g: limb(pts, 0.015, 0.006, 18, 4, i + part), c: '#5d4640' });
    bloom(pts[7], rr(0.032, 0.045));
  }
  return [merge(wood), merge(petals)];
}

// onBreak(x, z)：斷掉一段的時候
export function createNests({ root, game, onBreak }) {
  const woodM = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.9, emissive: '#174a43', emissiveIntensity: 0.4,
    }),
    petalM = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 1, side: THREE.DoubleSide, emissive: '#a05a70', emissiveIntensity: 0.55,
    }),
    shapes = Array.from({ length: PARTS }, (_, i) => build(i)),
    views = ['player', 'ally', 'ally2'].map((who, n) => {
      const g = new THREE.Group();
      g.name = 'nest.' + who;
      g.visible = false;
      g.rotation.y = n * 1.7;
      const parts = shapes.map(([wood, petals]) => {
        const p = new THREE.Group();
        p.add(new THREE.Mesh(wood, woodM), new THREE.Mesh(petals, petalM));
        for (const m of p.children) m.frustumCulled = false;
        g.add(p);
        return p;
      });
      root.add(g);
      return { who, g, parts, left: PARTS };
    });
  return {
    update() {
      const state = game();
      for (const v of views) {
        const a = state?.[v.who],
          sunk = a?.state === 'gone' && !a.dead,
          on = !!a && (a.state === 'sleep' || (sunk && a.t < CFG.sleep.time + 2));
        v.g.visible = on;
        if (!on) {
          v.left = PARTS;
          continue;
        }
        const k = sunk ? 1 : smooth(a.t / 0.6);
        // 從地面長上來：先往外鋪開，再往上拱
        v.g.position.set(a.x, sunk ? -max(0, a.t - CFG.sleep.time) : 0, a.z);
        v.g.scale.set(mix(1.25, 1, k), max(0.01, k), mix(1.25, 1, k));
        const left = a.sealed || sunk || !a.rootMax ? PARTS : max(1, ceil(min(1, a.rootHp / a.rootMax) * PARTS));
        if (left < v.left) onBreak?.(a.x, a.z);
        v.left = left;
        v.parts.forEach((p, i) => {
          p.visible = i < left;
        });
      }
    },
  };
}
