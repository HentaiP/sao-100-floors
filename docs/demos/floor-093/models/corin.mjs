// 劍士 Corin（共用模型庫 npc_swordsman_corin，作者 Michael Wan，CC BY-SA 4.0），第二名隊友。
// 上游規定共用模型不能複製進樓層（CONTRIBUTING.md「禁止複製貼上共用引擎與二進位資產」），所以引用原檔，載入後在記憶體裡調整：
//   身高縮到清冊建議的 1.68 公尺；衣襬與馬尾補上會甩的骨頭；右手握拳；披肩跟著手臂，袖子不再穿出來；
//   腰上那把刀已經拔出來了，拿掉刀柄，留下刀鞘；貼圖縮小，省顯示記憶體。
// 部位用貼圖的區塊與位置來認。原檔改版、認不出來的話就跳過那一項，不會壞掉。
import * as THREE from 'three';
import { sin, cos, max, abs, atan2, hypot, clamp, mix } from '../core/math.mjs';

const TALL = 1.68,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  ramp = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
// 它的骨頭名稱 → 我們的
const NAMES = { Hips: 'Pelvis' };
for (const s of ['L', 'R'])
  Object.assign(NAMES, {
    ['UpperArm' + s]: 'Arm' + s,
    ['LowerArm' + s]: 'Forearm' + s,
    ['UpperLeg' + s]: 'Thigh' + s,
    ['LowerLeg' + s]: 'Calf' + s,
  });
// 各部位在身體那張貼圖上的區塊：[左, 上, 右, 下]
const AREA = {
  coat: [0.275, 0.495, 0.745, 0.745], hem: [0.145, 0.525, 0.195, 0.545], shawl: [0.275, 0.365, 0.675, 0.495],
  sleeve: [0.735, 0.805, 0.915, 1.01], glove: [-0.01, 0.595, 0.235, 0.725], metal: [0.965, 0.84, 1.01, 1.01],
};

export function fitCorin(scene, { low = false } = {}) {
  const B = {},
    M = {};
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (o.isBone) B[(o.name = NAMES[o.name] ?? o.name)] = o;
    if (o.isSkinnedMesh) M[o.name] = o;
  });
  const body = M.Body,
    hair = M.Hair;
  if (!body || !hair || !B.HandR || !B.Head) return scene;

  // 在原本的大小上認部位、改形狀，最後再一起縮放
  const at = Object.fromEntries(Object.entries(B).map(([k, b]) => [k, b.getWorldPosition(V())])),
    G = body.geometry,
    thighs = raiseLegs(G, at),
    P = G.attributes.position,
    N = G.attributes.normal,
    U = G.attributes.uv,
    inside = (k, i) => {
      const [a, b, c, d] = AREA[k],
        u = U.getX(i),
        v = U.getY(i);
      return u > a && u < c && v > b && v < d;
    },
    pick = test => {
      const list = [];
      for (let i = 0; i < P.count; i++) if (test(i, P.getX(i), P.getY(i), P.getZ(i))) list.push(i);
      return list;
    };

  /* ---------- 骨頭與權重 ---------- */
  const order = body.skeleton.bones.map(b => b.name);
  // 補一根骨頭，方向沿著衣服往下（和其他角色的衣襬一樣）
  const bone = (name, parent, p, q) => {
    const b = new THREE.Bone(),
      y = q.clone().sub(p).normalize(),
      x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(),
      m = new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(p);
    b.name = name;
    parent.updateWorldMatrix(true, false);
    m.premultiply(parent.matrixWorld.clone().invert()).decompose(b.position, b.quaternion, b.scale);
    parent.add(b);
    b.updateMatrixWorld(true);
    B[name] = b;
    order.push(name);
  };
  const weigh = (g, i, list) => {
    const w = list
        .filter(([, v]) => v > 0.004)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
      sum = w.reduce((s, [, v]) => s + v, 0) || 1;
    for (let k = 0; k < 4; k++) {
      g.attributes.skinIndex.setComponent(i, k, w[k] ? order.indexOf(w[k][0]) : 0);
      g.attributes.skinWeight.setComponent(i, k, w[k] ? w[k][1] / sum : 0);
    }
  };
  const weights = (g, i) =>
    [0, 1, 2, 3].map(k => [order[g.attributes.skinIndex.getComponent(i, k)], g.attributes.skinWeight.getComponent(i, k)]);

  // 大衣：前、側、後各兩節，左右共六串。原本跟著大腿走，抬腿時整片被拉歪
  const coat = pick((i, x, y) => y > 0.7 && y < 1.115 && abs(x) < 0.24 && (inside('coat', i) || inside('hem', i)));
  if (coat.length > 500) {
    const top = 1.05,
      mid = 0.9,
      end = 0.735,
      WAY = [
        ['Back', 'R', -2.62],
        ['Side', 'R', -1.57],
        ['Front', 'R', -0.5],
        ['Front', 'L', 0.5],
        ['Side', 'L', 1.57],
        ['Back', 'L', 2.62],
      ],
      cx = at.Pelvis.x,
      cz = at.Pelvis.z,
      angle = i => atan2(P.getX(i) - cx, P.getZ(i) - cz);
    // 那個方向、那個高度的衣服離中心多遠
    const round = (a, y) => {
      let s = 0,
        n = 0;
      for (const i of coat)
        if (abs(P.getY(i) - y) < 0.035 && cos(angle(i) - a) > 0.93) {
          s += hypot(P.getX(i) - cx, P.getZ(i) - cz);
          n++;
        }
      return n ? s / n : 0.16;
    };
    for (const [k, s, a] of WAY) {
      const p = y => V(cx + sin(a) * round(a, y), y, cz + cos(a) * round(a, y));
      bone(k + 1 + s, B.Pelvis, p(top), p(mid));
      bone(k + 2 + s, B[k + 1 + s], p(mid), p(end));
    }
    for (const i of coat) {
      const y = P.getY(i),
        a = angle(i),
        hip = ramp(top - 0.02, top + 0.03, y),
        tip = ramp(mid + 0.05, mid - 0.05, y),
        // 靠近大腿的布跟著腿走一部分，抬腿時才蓋得住；背後少一點，留給它甩
        leg = (1 - hip) * mix(0.3, 0.62, ramp(2.4, 0.9, abs(a))) * ramp(top, mid - 0.04, y),
        left = ramp(-0.05, 0.05, P.getX(i) - cx),
        soft = 1 - hip - leg,
        list = [
          ['Pelvis', hip],
          ['ThighL', leg * left],
          ['ThighR', leg * (1 - left)],
        ];
      // 落在哪兩串中間，就分給那兩串
      for (let j = 0; j < 6; j++) {
        const [k, s, a0] = WAY[j],
          a1 = WAY[(j + 1) % 6][2] + (j === 5 ? 6.283 : 0),
          [k1, s1] = WAY[(j + 1) % 6],
          x = a < a0 ? a + 6.283 : a;
        if (x < a0 || x > a1) continue;
        const t = ramp(a0, a1, x);
        for (const [n, m, w] of [
          [k, s, 1 - t],
          [k1, s1, t],
        ])
          list.push([n + 1 + m, soft * w * (1 - tip)], [n + 2 + m, soft * w * tip]);
        break;
      }
      weigh(G, i, list);
    }
  }
  for (const [i, s, h] of thighs)
    weigh(G, i, [
      ['Thigh' + s, 1 - h],
      ['Pelvis', h],
    ]);

  // 披肩：靠肩膀外側的跟著上臂走
  const shawl = pick((i, x, y) => inside('shawl', i) || (inside('metal', i) && y > 1.27));
  for (const i of shawl) {
    const x = P.getX(i),
      k = 0.86 * ramp(0.09, 0.23, abs(x)),
      arm = x > 0 ? 'ArmL' : 'ArmR',
      rest = weights(G, i).filter(([n]) => !/^(Arm|Forearm)/.test(n)),
      sum = rest.reduce((s, [, v]) => s + v, 0) || 1;
    weigh(G, i, [[arm, k], ...rest.map(([n, v]) => [n, (v / sum) * (1 - k)])]);
  }
  // 袖子：蓋在披肩底下的那一段收細
  for (const i of pick((i, x, y) => inside('sleeve', i) && y > 1.29)) {
    const s = P.getX(i) > 0 ? 'L' : 'R',
      a = at['Arm' + s],
      d = at['Forearm' + s].clone().sub(a),
      p = V().fromBufferAttribute(P, i),
      q = a.clone().addScaledVector(d, clamp(p.clone().sub(a).dot(d) / d.lengthSq())),
      k = 1 - 0.42 * ramp(1.29, 1.35, p.y);
    p.sub(q).multiplyScalar(k).add(q);
    P.setXYZ(i, p.x, p.y, p.z);
  }

  // 馬尾：綁在頸後，往下三節
  const tail = [],
    H = hair.geometry,
    hp = H.attributes.position;
  for (let i = 0; i < hp.count; i++) if (hp.getZ(i) < -0.112 && hp.getY(i) < 1.6 && abs(hp.getX(i)) < 0.035) tail.push(i);
  if (tail.length > 200) {
    const knot = [V(0, 1.578, -0.135), V(0, 1.508, -0.158), V(0, 1.44, -0.166), V(0, 1.372, -0.162)];
    for (let k = 0; k < 3; k++) bone('ManeC' + (k + 1), k ? B['ManeC' + k] : B.Head, knot[k], knot[k + 1]);
    for (const i of tail) {
      const y = hp.getY(i),
        w = [ramp(1.575, 1.59, y)];
      const a = ramp(1.525, 1.49, y),
        b = ramp(1.457, 1.422, y);
      weigh(H, i, [
        ['Head', w[0]],
        ['ManeC1', (1 - w[0]) * (1 - a)],
        ['ManeC2', (1 - w[0]) * a * (1 - b)],
        ['ManeC3', (1 - w[0]) * b],
      ]);
    }
  }

  /* ---------- 右手握住劍柄 ---------- */
  // 手骨的座標：Y 沿著手往指尖，axis 橫過指節（劍柄的方向），palm 朝手心
  const toHand = B.HandR.matrixWorld.clone().invert(),
    axis = V(-0.54, 0, -0.84),
    palm = V(0.84, 0, -0.54),
    glove = pick((i, x) => x < 0 && inside('glove', i));
  if (glove.length > 300) {
    const L = new Map(),
      turn = (q, y0, p0, a) => {
        const y = q.y - y0,
          p = q.p - p0;
        q.y = y0 + y * cos(a) - p * sin(a);
        q.p = p0 + y * sin(a) + p * cos(a);
      };
    for (const i of glove) {
      const v = V().fromBufferAttribute(P, i).applyMatrix4(toHand),
        n = V().fromBufferAttribute(N, i).transformDirection(toHand);
      L.set(i, { y: v.y, a: v.dot(axis), p: v.dot(palm), n });
    }
    const thumb = split(G, L);
    for (const [i, q] of L) {
      let bent = 0;
      if (thumb.has(i)) {
        // 拇指從手心這一側壓在劍柄上
        const k = ramp(0.072, 0.092, q.y);
        q.p += 0.017 * k;
        q.a -= 0.004 * k;
        q.y -= 0.012 * k;
      } else {
        const one = 1.02 * ramp(0.058, 0.076, q.y),
          two = 1.5 * ramp(0.09, 0.106, q.y);
        turn(q, 0.098, 0.004, two);
        turn(q, 0.066, -0.002, one);
        bent = one + two;
      }
      const v = V(0, q.y, 0).addScaledVector(axis, q.a).addScaledVector(palm, q.p).applyMatrix4(B.HandR.matrixWorld);
      P.setXYZ(i, v.x, v.y, v.z);
      if (bent) {
        const ny = q.n.y,
          np = q.n.dot(palm),
          na = q.n.dot(axis),
          y = ny * cos(bent) - np * sin(bent),
          p = ny * sin(bent) + np * cos(bent),
          m = V(0, y, 0).addScaledVector(axis, na).addScaledVector(palm, p).transformDirection(B.HandR.matrixWorld);
        N.setXYZ(i, m.x, m.y, m.z);
      }
    }
  }

  /* ---------- 刀柄拿掉、縮放、收尾 ---------- */
  const hilt = new Set(pick((i, x, y, z) => inside('metal', i) && x > 0.148 && x < 0.208 && y > 1.055 && y < 1.24 && z > 0)),
    index = G.index.array;
  if (hilt.size > 80) {
    const keep = [];
    for (let k = 0; k < index.length; k += 3)
      if (!hilt.has(index[k]) || !hilt.has(index[k + 1]) || !hilt.has(index[k + 2]))
        keep.push(index[k], index[k + 1], index[k + 2]);
    G.setIndex(keep);
  }
  let high = 0;
  for (const m of Object.values(M)) {
    m.geometry.computeBoundingBox();
    high = max(high, m.geometry.boundingBox.max.y);
  }
  const size = TALL / high;
  for (const m of Object.values(M)) m.geometry.scale(size, size, size);
  for (const m of [M.Eyes, M.Face])
    for (const list of Object.values(m?.geometry.morphAttributes ?? {}))
      for (const q of list) for (let k = 0; k < q.array.length; k++) q.array[k] *= size;
  // 身體沒有表情，少算一份
  body.geometry.morphAttributes = {};
  body.updateMorphTargets();
  for (const b of Object.values(B)) b.position.multiplyScalar(size);
  scene.updateMatrixWorld(true);
  for (const m of Object.values(M))
    m.bind(new THREE.Skeleton(m === body || m === hair ? order.map(n => B[n]) : m.skeleton.bones), m.bindMatrix);
  scene.animations = [];
  // 劍柄在手心的位置（手骨的座標）
  scene.userData.grip = V(0, 0.068, 0).addScaledVector(palm, 0.024).multiplyScalar(size);
  // 身體與頭髮是大片平塗，縮一半看不出來；眼睛與臉只在手機縮
  for (const m of low ? Object.values(M) : [body, hair]) shrink(m.material.map);
  return scene;
}

// 手套上拇指是單獨的一截：從指根的高度切開，看哪些點連在一起
function split(G, L) {
  const up = new Map(),
    spot = new Map(),
    find = i => {
      while (up.get(i) !== i) i = up.get(i);
      return i;
    };
  for (const [i, q] of L)
    if (q.y > 0.076) {
      // 接縫兩側的點位置相同，當成同一點
      const k = [q.y, q.a, q.p].map(x => Math.round(x * 2e4)).join();
      if (!spot.has(k)) {
        spot.set(k, i);
        up.set(i, i);
      } else up.set(i, spot.get(k));
    }
  const I = G.index.array;
  for (let k = 0; k < I.length; k += 3)
    for (const [a, b] of [
      [0, 1],
      [1, 2],
    ])
      if (up.has(I[k + a]) && up.has(I[k + b])) up.set(find(I[k + a]), find(I[k + b]));
  const groups = new Map();
  for (const i of up.keys()) groups.set(find(i), [...(groups.get(find(i)) ?? []), i]);
  const small = [...groups.values()].sort((a, b) => a.length - b.length)[0] ?? [],
    tip = new Set(small.length < 120 ? small : []);
  if (!tip.size) return tip;
  // 連同指根往下的一小段，才不會折出一條縫
  const mid = [...tip].reduce((s, i) => s + L.get(i).a, 0) / tip.size,
    deep = [...tip].reduce((s, i) => s + L.get(i).p, 0) / tip.size;
  for (const [i, q] of L) if (q.y > 0.06 && q.y <= 0.076 && abs(q.a - mid) < 0.013 && abs(q.p - deep) < 0.013) tip.add(i);
  return tip;
}

// 褲管只到大腿中段，上緣沒有封口，衣襬掀起來會看到裡面是空的：往上接到髖部。
// 回傳新的點 [編號, 哪一腿, 跟著髖部幾成]，權重之後再給
function raiseLegs(G, at) {
  const P = G.attributes.position,
    U = G.attributes.uv,
    base = P.count,
    made = [],
    copy = [],
    I = [...G.index.array];
  for (const s of ['L', 'R']) {
    const side = s === 'L' ? 1 : -1,
      rim = [],
      c = V(),
      ring = [];
    for (let i = 0; i < base; i++)
      if (U.getX(i) < 0.275 && U.getY(i) > 0.725 && P.getX(i) * side > 0 && P.getY(i) > 0.785 && P.getY(i) < 0.81) rim.push(i);
    if (rim.length < 12) return [];
    for (const i of rim) c.add(V(P.getX(i), 0, P.getZ(i)));
    c.multiplyScalar(1 / rim.length);
    // 照角度排成一圈，同一個方向只留最高的那一點
    for (const i of rim.sort((a, b) => P.getY(b) - P.getY(a))) {
      const a = atan2(P.getX(i) - c.x, P.getZ(i) - c.z);
      if (!ring.some(q => abs(atan2(sin(q.a - a), cos(q.a - a))) < 0.14)) ring.push({ i, a });
    }
    ring.sort((a, b) => a.a - b.a);
    const n = ring.length,
      from = base + copy.length,
      hip = at['Thigh' + s];
    // [高度, 粗細, 跟著髖部幾成]。第一圈塞進原本的褲管裡，接得起來
    for (const [y, r, h] of [
      [null, 0.97, 0],
      [0.9, 1.05, 0.35],
      [1, 1, 0.8],
    ])
      for (const { i, a } of ring) {
        const t = y ? (y - 0.8) / 0.2 : 0;
        copy.push({
          i,
          a,
          p: [
            mix(c.x, hip.x * 0.9, t) + (P.getX(i) - c.x) * r,
            y ?? P.getY(i) - 0.006,
            mix(c.z, hip.z, t) + (P.getZ(i) - c.z) * r,
          ],
        });
        made.push([base + copy.length - 1, s, h]);
      }
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < n; k++) {
        const a = from + j * n + k,
          b = from + j * n + ((k + 1) % n);
        I.push(a, b, b + n, a, b + n, a + n);
      }
  }
  for (const k in G.attributes) {
    const q = G.attributes[k],
      size = q.itemSize,
      list = new q.array.constructor(q.array.length + copy.length * size);
    list.set(q.array);
    copy.forEach((o, j) => {
      for (let e = 0; e < size; e++) list[(base + j) * size + e] = q.array[o.i * size + e];
      if (k === 'position') list.set(o.p, (base + j) * 3);
      if (k === 'normal') list.set([sin(o.a), 0, cos(o.a)], (base + j) * 3);
    });
    G.setAttribute(k, new THREE.BufferAttribute(list, size, q.normalized));
  }
  G.setIndex(I);
  return made;
}

// 貼圖長寬各縮一半，顯示記憶體剩四分之一
function shrink(t) {
  const q = t?.image;
  if (!q?.width || q.width < 1024) return;
  const c = document.createElement('canvas');
  c.width = q.width / 2;
  c.height = q.height / 2;
  c.getContext('2d').drawImage(q, 0, 0, c.width, c.height);
  t.image = c;
  t.needsUpdate = true;
}
