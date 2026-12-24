// 三個人手上的劍與身上的鞘。桐人與亞絲娜用共用模型庫的武器組（weapons/arms.glb，作者 tas287，CC BY-SA 4.0，全部樓層可用），
// 直接引用、沒有複製；Corin 的彎刀是本層用程式做的，配他腰上那把彎的鞘。
// 劍尖的位置和原本的劍一樣（f.sword.tip），所以劍光、弧線與判定的畫面都不用改。
import * as THREE from 'three';
import { PI } from '../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 武器組裡的名稱；guard：護手在模型的哪個高度。鞘掛在哪根骨頭：at 鞘口、to 鞘尖的方向（站直時，x 左、y 上、z 前）
const KIT = {
  player: {
    sword: 'Sword_K', guard: 0.066, sheath: 'Scabbard_K', on: 'Chest', at: [-0.15, 0.2, -0.125], to: [0.5, -0.86, -0.03],
  },
  ally: { sword: 'Sword_A', guard: 0.05, sheath: 'Scabbard_A', on: 'Pelvis', at: [0.135, 0.07, 0.03], to: [0.16, -0.66, -0.74] },
};
export const FILE = 'weapons/arms.glb';
let kit = null;
export const keepArms = scene => {
  kit = scene;
};

// 劍身吃環境光；放劍技時只有護手以上發亮
function finish(m, env, from, color) {
  const k = { value: 0 },
    c = { value: new THREE.Color(color) };
  Object.assign(m, { envMap: env, envMapIntensity: 1.25, metalness: 0.55, roughness: 0.34 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGlow: k, uTone: c });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp; uniform float uGlow; uniform vec3 uTone;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\ntotalEmissiveRadiance += uTone * uGlow * 2.2 * smoothstep(${from.toFixed(3)}, ${(from + 0.04).toFixed(3)}, vUp);`,
      );
  };
  m.customProgramCacheKey = () => 'arms' + from.toFixed(3);
  return k;
}

// 彎刀：單刃，越往刀尖越彎。銅色護手連到柄尾，深藍的柄
function sabre(env) {
  const g = new THREE.Group(),
    P = [],
    I = [],
    N = 22;
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      y = 0.1 + 0.86 * t,
      x = 0.062 * t * t - 0.006 * t,
      w = 0.0165 * (1 - 0.22 * t) * (t > 0.84 ? Math.sqrt(Math.max(0, 1 - ((t - 0.84) / 0.16) ** 2)) : 1) + 0.0006,
      d = 0.0034 * (1 - 0.5 * t);
    // 刃、正面、背、反面
    P.push(x - w, y, 0, x + w * 0.35, y, d, x + w, y, 0, x + w * 0.35, y, -d);
  }
  for (let i = 0; i < N; i++)
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k,
        b = i * 4 + ((k + 1) % 4);
      I.push(a, b, b + 4, a, b + 4, a + 4);
    }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  blade.setIndex(I);
  const flat = blade.toNonIndexed();
  flat.computeVertexNormals();
  const steel = new THREE.MeshStandardMaterial({ color: '#c3cedb', side: THREE.DoubleSide }),
    copper = new THREE.MeshStandardMaterial({ color: '#c07a45', metalness: 0.8, roughness: 0.36, envMap: env }),
    navy = new THREE.MeshStandardMaterial({ color: '#25344f', roughness: 0.6, metalness: 0.1, envMap: env }),
    glow = finish(steel, env, 0.09, '#ffc08a'),
    add = (q, m) => g.add(new THREE.Mesh(q, m));
  steel.metalness = 0.9;
  steel.roughness = 0.26;
  add(flat, steel);
  add(new THREE.CylinderGeometry(0.0125, 0.0145, 0.17, 10), navy);
  for (const y of [-0.05, 0, 0.05])
    add(new THREE.TorusGeometry(0.0138, 0.0014, 5, 14).rotateX(PI / 2).translate(0, y, 0), copper);
  add(new THREE.SphereGeometry(0.019, 12, 8).scale(1, 0.8, 1).translate(0, -0.093, 0), copper);
  // 護手：一片橢圓的盤，外加一條護住手指的弓
  add(new THREE.CylinderGeometry(0.044, 0.05, 0.007, 20).scale(1, 1, 0.62).translate(-0.006, 0.09, 0), copper);
  const bow = new THREE.CatmullRomCurve3([
    V(-0.045, 0.088, 0),
    V(-0.062, 0.05, 0),
    V(-0.058, -0.02, 0),
    V(-0.03, -0.08, 0),
    V(-0.008, -0.094, 0),
  ]);
  add(new THREE.TubeGeometry(bow, 18, 0.0042, 6), copper);
  return { g, glow };
}

// f：動作骨架；hang(骨頭, 位置)：回傳掛在新模型身上、方向和站直時相同的空物件
export function armUp(f, role, { hang, env }) {
  const S = f.sword,
    old = S.glow,
    light = [];
  let blade = null,
    kept = null;
  if (role === 'ally2') {
    const { g, glow } = sabre(env);
    blade = g;
    light.push(glow);
  } else {
    const c = KIT[role],
      from = c && kit?.getObjectByName(c.sword);
    if (!from) return null;
    const m = new THREE.Mesh(from.geometry, from.material.clone());
    from.geometry.computeBoundingBox();
    // 護手對到原本護手的高度、劍尖對到原本的劍尖
    const top = from.geometry.boundingBox.max.y,
      k = (S.tip - 0.09) / (top - c.guard);
    m.scale.set(1, k, 1);
    m.position.y = 0.09 - c.guard * k;
    light.push(finish(m.material, env, c.guard + 0.01, '#60c8ff'));
    blade = m;
    const pod = kit.getObjectByName(c.sheath);
    if (pod) {
      const h = hang(c.on, V(...c.at)),
        s = new THREE.Mesh(pod.geometry, pod.material.clone());
      Object.assign(s.material, { envMap: env, envMapIntensity: 0.9, roughness: 0.5, metalness: 0.2 });
      s.quaternion.setFromUnitVectors(V(0, -1, 0), V(...c.to).normalize());
      s.name = 'hero.sheath';
      h.add(s);
      // 收起來的樣子：同一把劍插在鞘裡，護手貼著鞘口
      const way = V(...c.to).normalize();
      kept = new THREE.Mesh(from.geometry, m.material);
      kept.scale.copy(m.scale);
      kept.quaternion.setFromUnitVectors(V(0, 1, 0), way);
      kept.position.copy(way).multiplyScalar(m.position.y - 0.1);
      kept.visible = false;
      kept.name = 'hero.stowed';
      h.add(kept);
    }
  }
  // 原本的劍藏起來，只留外面那層光
  for (const o of S.group.children) if (!o.material?.transparent) o.visible = false;
  blade.name = 'hero.blade';
  S.group.add(blade);
  S.glow = k => {
    old(k);
    for (const u of light) u.value = k;
  };
  // 回傳：收劍（true）或拿在手上。沒有鞘的人永遠拿在手上
  return on => {
    if (!kept) return;
    kept.visible = on;
    S.group.visible = !on;
  };
}
