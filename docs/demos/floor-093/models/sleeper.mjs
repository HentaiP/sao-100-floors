// 根壁裡的沉睡者，近景用：有五官的頭，披著結霜的毯子，細根橫過膝上，胸口繫著一束往天上去的光。
// 遠處的沉睡者仍是正式 Demo 的 scene/court-scene.mjs。臉與頭髮在 folk.mjs（閉著眼），身體都在毯子裡。
import * as THREE from 'three';
import { buildCaptain, pose } from './captain.mjs';
import { newHead } from './folk.mjs';
import { V, at, merge, limb } from '../core/build.mjs';
import { sin, cos, PI, atan2, smooth, hash, mix } from '../core/math.mjs';
// 皮膚泛青白，眉毛結霜，根痕爬到下顎
const FACE = {
  skin: '#dcccc6', brow: 'rgba(92,72,62,.75)', bold: 0.0008, lash: '#3a2a28', tired: 0.5, flush: 0.12,
  lip: ['rgba(150,112,120,.55)', 'rgba(172,136,142,.45)'], frost: 1.6, vein: true, jaw: 1.03,
};
// 把正式 Demo 的頭髮與脖子從軟布那個網格裡拿掉：只留下不是跟著頭頸動的三角形
function dropHair(mesh) {
  const g = mesh.geometry,
    bones = mesh.skeleton.bones.map(b => b.name),
    head = new Set(['Head', 'HairTip', 'Neck'].map(n => bones.indexOf(n))),
    S = g.attributes.skinIndex,
    W = g.attributes.skinWeight,
    keep = [];
  const hairy = i => {
    for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > 0.4 && head.has(S.getComponent(i, k))) return true;
    return false;
  };
  for (let i = 0; i < g.index.count; i += 3) {
    const t = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)];
    if (!t.some(hairy)) keep.push(...t);
  }
  g.setIndex(keep);
}
export function createSleeper({ env, hair = '#6a5546', hairDark = '#392c24', blanket = '#4f4450', low = false }) {
  const f = buildCaptain({ env, plain: true, short: true, noSkirt: true, hair, hairDark, seed: 41 }),
    g = new THREE.Group();
  dropHair(f.meshes[1]);
  newHead(f, env, { tones: [hair, hairDark], hair: 'mop', face: FACE }, { low, eyes: [-1], seed: 77 });
  f.sword.group.visible = false;
  f.world.visible = false;
  g.name = 'sleeper';
  g.add(f.root);
  f.pose(
    pose({
      hy: -0.45, lean: 0.1, nod: 0.95, side: 0.12, look: 0.18, lx: 0.1, ly: 0.6, lz: 0.22, rx: -0.1, ry: 0.58, rz: 0.22, le: -0.4,
      re: -0.4, lfz: 0.12, rfz: 0.1, lfx: 0.07, rfx: -0.07, lfa: 0, rfa: 0,
    }),
    99,
    1,
  );
  f.update(0.016);
  f.root.position.set(0, -0.03, -0.06);
  // 毯子：肩膀寬、往下散開，膝蓋把前面撐起來
  const prof = [
      [0.085, 1.0],
      [0.14, 0.975],
      [0.235, 0.915],
      [0.285, 0.82],
      [0.295, 0.68],
      [0.31, 0.5],
      [0.35, 0.32],
      [0.42, 0.13],
      [0.46, 0],
    ],
    wrap = new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      56,
    ),
    p = wrap.attributes.position,
    C = new Float32Array(p.count * 3),
    base = new THREE.Color(blanket),
    ice = new THREE.Color('#c9d3e0'),
    q = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = atan2(p.getX(i), p.getZ(i)),
      fold = 1 + (0.045 * sin(a * 9 + y * 5) + 0.03 * sin(a * 17 - y * 9)) * (1 - y),
      knee = cos(a) > 0 ? 1 + cos(a) * 1.15 * smooth((0.66 - y) / 0.32) * (0.86 + 0.14 * cos(a * 4)) : 0.78;
    p.setX(i, p.getX(i) * fold * (y > 0.7 ? 1.12 : 1.05));
    p.setZ(i, p.getZ(i) * fold * knee);
    q.copy(base)
      .lerp(ice, 0.5 * smooth((y - 0.1) / 0.8) * hash(i, 3) * (1 - smooth(y / 0.3) * 0.3))
      .multiplyScalar(mix(0.7, 1.05, hash(i, 8)));
    q.toArray(C, i * 3);
  }
  wrap.setAttribute('color', new THREE.BufferAttribute(C, 3));
  wrap.computeVertexNormals();
  g.add(
    new THREE.Mesh(
      wrap,
      new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.96, side: THREE.DoubleSide, emissive: '#16282b', emissiveIntensity: 0.5,
      }),
    ),
  );
  // 肩上的霜：被拂掉的那一側會慢慢變少
  const frostG = new THREE.LatheGeometry(
      [
        [0.15, 0.985],
        [0.24, 0.925],
        [0.292, 0.83],
        [0.302, 0.74],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    ),
    fp = frostG.attributes.position,
    fa = new Float32Array(fp.count * 4);
  for (let i = 0; i < fp.count; i++) {
    const y = fp.getY(i),
      a = atan2(fp.getX(i), fp.getZ(i));
    fp.setX(i, fp.getX(i) * 1.14);
    fp.setZ(i, fp.getZ(i) * (cos(a) > 0 ? 1.02 : 0.8));
    fa.set(
      [0.78, 0.85, 0.95, smooth((y - 0.74) / 0.1) * smooth((hash(Math.round(a * 9), Math.round(y * 60)) - 0.2) / 0.4)],
      i * 4,
    );
  }
  frostG.setAttribute('color', new THREE.BufferAttribute(fa, 4));
  frostG.computeVertexNormals();
  const uGone = { value: 0 },
    fm = new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, roughness: 0.8, depthWrite: false, emissive: '#8fa3ba', emissiveIntensity: 0.5,
    });
  fm.onBeforeCompile = s => {
    s.uniforms.uGone = uGone;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vX;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = position.x;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vX; uniform float uGone;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a *= 1. - uGone * smoothstep(.06, -.06, vX);',
      );
  };
  g.add(new THREE.Mesh(frostG, fm));
  // 橫過膝上的細根
  const roots = [
    [0.56, 0.5, 0.05],
    [0.34, 0.66, 0.042],
    [0.2, 0.82, 0.036],
  ].map(([y, z, r], i) => ({
    g: limb(
      [
        V(-1.25 - i * 0.1, -0.18, -0.35 + i * 0.1),
        V(-0.95, y * 0.45, -0.05),
        V(-0.46, y, z * 0.74),
        V(0.05, y + 0.05, z),
        V(0.48, y - 0.03, z * 0.72),
        V(1, y * 0.4, -0.05),
        V(1.3 + i * 0.1, -0.18, -0.3),
      ],
      r,
      r * 0.62,
      30,
      7,
      i * 3 + 1,
    ),
  }));
  g.add(
    new THREE.Mesh(
      merge(roots),
      new THREE.MeshStandardMaterial({ color: '#40322c', roughness: 0.95, emissive: '#0f2b27', emissiveIntensity: 0.3 }),
    ),
  );
  const strand = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(V(0, 0.72, 0.16), V(0.05, 2.6, -0.2), V(0.2, 8.5, -1.6)),
      24,
      0.007,
      5,
    ),
    new THREE.MeshBasicMaterial({
      color: '#7fe8d6', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  g.add(strand);
  void at;
  void PI;
  return {
    root: g,
    brush(k) {
      uGone.value = k;
    },
    breathe(t) {
      f.root.position.y = -0.03 + sin(t * 0.9) * 0.004;
      strand.material.opacity = 0.45 + 0.15 * sin(t * 1.7);
    },
    dispose() {
      f.dispose();
    },
  };
}
