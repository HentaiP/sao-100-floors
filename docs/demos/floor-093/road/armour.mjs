// 空甲：只借玩家人形的骨架與反向運動學，身體、兵器與盾都是 armour-look.mjs 的造型。姿勢寫法同 models/poses.mjs。
import * as THREE from 'three';
import { buildCaptain, pose } from '../models/captain.mjs';
import { buildLook } from './armour-look.mjs';
import { buildKnight } from '../models/knights.mjs';
import { MOVES } from './moves.mjs';
import { beatOf, strikeLines, turnOf } from './armour-strike.mjs';
import { enliven } from '../core/motion.mjs';
import { rebound } from '../core/rebound.mjs';
import { clamp, smooth } from '../core/math.mjs';
const { sin, cos, min, max, PI } = Math;

// 細根的亮度：站著等的時候很弱，起手時變亮，跪下讓路後熄掉
const LIFE = { wait: 0.3, greet: 1, tele: 1.7, strike: 2, stagger: 0.5, yield: 0.4, kneel: 0 };
// i：第幾具（0–5），有給就用第二版造型（world/models/knights.mjs）；沒給用第一版
export function buildArmour({ kind, v = 0, i = -1, env, first = false }) {
  // 接上動作層：腳踩住不滑、姿勢之間有過渡、手肘不翻面，和主角、團長同一套
  const f = enliven(buildCaptain({ env, plain: true, short: true, noSkirt: true }), { role: 'armour' }),
    look = i >= 0 && !first ? buildKnight({ i, env, rig: f }) : buildLook({ kind, v, env, rig: f }),
    { shield, U } = look;
  for (const m of f.meshes) {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }
  f.head.removeFromParent();
  f.sword.group.clear();
  f.sword.group.add(look.weapon);
  f.root.add(look.body);
  if (shield) f.root.add(shield);
  if (look.veil) f.root.add(look.veil);
  f.root.scale.setScalar(look.scale);
  // 兵器尖端在握把往上多遠：弧光照它實際走的路畫
  const long = new THREE.Box3();
  look.weapon.traverse(o => {
    if (!o.geometry) return;
    o.geometry.computeBoundingBox();
    long.union(o.geometry.boundingBox);
  });
  f.root.rotation.order = 'YXZ';
  let life = 0.3,
    t = 0;
  const tilt = [0, 0],
    push = [0, 0];
  return {
    ...f,
    kind,
    point: long.max.y,
    shield,
    look,
    meshes: [look.body],
    update(dt, o) {
      f.update(dt, o);
      t += dt;
      U.uT.value = t;
    },
    follow(e, dt = 1 / 60) {
      const h = min(dt, 0.04);
      for (const i of [0, 1]) {
        push[i] -= (tilt[i] * 190 + push[i] * 17) * h;
        tilt[i] += push[i] * h;
      }
      f.root.rotation.x = tilt[0];
      f.root.rotation.z = tilt[1];
      life += ((e ? (LIFE[e.state] ?? 0.9) : 0.9) - life) * (1 - Math.exp(-dt * (e?.state === 'kneel' ? 1.2 : 7)));
      U.uLife.value = life;
      if (!shield) return;
      const fly = e?.state === 'strike' && MOVES[e.m].thrown;
      if (fly) {
        const k = clamp((e.t - 0.02) / 0.86),
          d = sin(k * PI) * 8.6;
        shield.position.set(sin(k * PI * 2) * 0.5, 1, 0.5 + d);
        shield.rotation.set(PI / 2, 0, e.t * 22);
        return;
      }
      const n = f.now,
        a = n.twist * 0.5;
      shield.position.set(n.lx * cos(a) + 0.1 * sin(a), max(0.64, n.ly - 0.12), n.lz + 0.1);
      shield.rotation.set(n.lean * 0.25, a, 0);
    },
    // 挨打時整具往後一頓、往旁邊一歪，再晃回來。k 是輕重，side 是從哪一側打來
    nudge(k, side = 0) {
      push[0] -= k;
      push[1] += side * k;
    },
    // 停用時釋放材質與形狀
    drop() {
      look.drop();
      f.dispose();
    },
  };
}

const SWORD = {
  hy: -0.05, lean: 0.08, rx: -0.28, ry: 0.96, rz: 0.28, dx: -0.1, dy: 0.5, dz: 1, lx: 0.3, ly: 0.9, lz: 0.12, lfx: 0.13,
  lfz: 0.16, rfx: -0.15, rfz: -0.15, rfa: -0.5,
};
const SPEAR = {
  hy: -0.07, lean: 0.1, twist: -0.35, rx: -0.3, ry: 0.92, rz: 0.02, dx: 0.22, dy: 0.12, dz: 1, lx: 0.1, ly: 1.02, lz: 0.42,
  lfx: 0.12, lfz: 0.26, rfx: -0.16, rfz: -0.24, rfa: -0.6,
};
const SHIELD = {
  hy: -0.12, lean: 0.16, rx: -0.42, ry: 0.98, rz: 0, dx: -0.15, dy: 0.7, dz: 0.6, lx: 0.1, ly: 1.05, lz: 0.42, lfx: 0.15,
  lfz: 0.22, rfx: -0.17, rfz: -0.2, rfa: -0.5,
};
const BASE = { 劍: SWORD, 槍: SPEAR, 盾: SHIELD };
const KNEEL = {
  hy: -0.46, hz: 0.02, lean: 0.34, nod: 0.6, rx: -0.2, ry: 0.74, rz: 0.4, dx: 0, dy: -1, dz: 0.1, lfx: 0.14, lfz: 0.26, lfa: 0.1,
  rfx: -0.13, rfz: -0.34, lx: 0.22, ly: 0.56, lz: 0.32,
};
// 跪下讓路：劍尖點地立在身前，槍直立拄地，盾立在地上
const KNEELS = {
  劍: { ...KNEEL, rx: -0.1, ry: 0.99, rz: 0.34, dz: 0.3 },
  槍: { ...KNEEL, rx: -0.36, ry: 0.88, rz: 0.32, dy: 1, dz: 0.02 },
  盾: { ...KNEEL, ry: 0.8, lx: 0.26, ly: 0.76, lz: 0.53 },
};

// 十八招的蓄力與出手，順序同 MOVES。蓄力在前兆的前 45% 擺好，之後停住，讓人看清楚
const WIND = [
  { ...SWORD, hy: -0.2, lean: 0.34, rx: -0.36, ry: 0.82, rz: 0.02, dx: 0.1, dy: -0.38, dz: 1, lfz: 0.36, rfz: -0.28 },
  {
    ...SWORD, hy: -0.12, lean: 0.1, twist: -1.15, hyaw: -0.35, rx: -0.5, ry: 1.12, rz: -0.18, dx: -0.55, dy: 0.15, dz: -1,
    lx: 0.2, ly: 1.12, lz: 0.34,
  },
  {
    ...SPEAR, hy: -0.22, lean: 0.14, twist: -0.7, rx: -0.4, ry: 1.02, rz: -0.3, dx: 0.14, dy: 0.02, dz: 1, lx: 0.02, ly: 1.1,
    lz: 0.36, lfz: 0.34, rfz: -0.52,
  },
  { ...SHIELD, hy: -0.32, lean: 0.52, nod: -0.25, lx: 0.06, ly: 0.8, lz: 0.46, lfz: 0.38, rfz: -0.36 },
  {
    ...SPEAR, hy: -0.16, lean: 0.4, twist: -0.3, rx: -0.34, ry: 0.94, rz: 0.12, dx: 0.12, dy: -0.62, dz: 1, lx: 0.06, ly: 0.86,
    lz: 0.42,
  },
  {
    ...SHIELD, hy: -0.1, lean: 0.12, twist: -0.5, rx: -0.4, ry: 1.5, rz: -0.05, dx: -0.4, dy: 0.8, dz: -0.3, lx: 0.3, ly: 1.05,
    lz: 0.3,
  },
  // 退步返斬：低身，劍拖在身後
  {
    ...SWORD, hy: -0.34, lean: 0.5, twist: -0.6, rx: -0.5, ry: 0.8, rz: -0.34, dx: -0.2, dy: 0.1, dz: -1, lx: 0.2, ly: 0.8,
    lz: 0.4, lfz: 0.42, rfz: -0.4,
  },
  // 落霜劈：雙手舉過頭
  {
    ...SWORD, hy: 0.02, lean: -0.2, rx: -0.12, ry: 1.8, rz: -0.02, dx: 0.02, dy: 0.9, dz: -0.5, re: -0.3, lx: 0.12, ly: 1.7,
    lz: 0.02, lfz: 0.2, rfz: -0.16,
  },
  { ...SWORD, hy: -0.1, lean: 0.12, twist: 0.95, rx: 0.3, ry: 1.3, rz: 0.16, dx: 1, dy: 0.5, dz: -0.3, lx: 0.4, ly: 1.3, lz: 0 }, // 迴風連斬：劍收到左肩
  // 滑步側斬：劍舉在側面
  {
    ...SWORD, hy: -0.24, lean: 0.24, twist: -0.7, rx: -0.56, ry: 1.3, rz: 0.1, dx: -0.7, dy: 0.7, dz: 0.1, lx: 0.4, ly: 1.05,
    lz: 0.3, lfx: 0.3, rfx: -0.3,
  },
  // 掃雪迴桿：長桿橫放
  {
    ...SPEAR, hy: -0.3, lean: 0.3, twist: -1.1, rx: -0.5, ry: 0.9, rz: -0.1, dx: -1, dy: -0.12, dz: -0.1, lx: -0.1, ly: 0.95,
    lz: 0.3, lfx: 0.26, rfx: -0.28,
  },
  { ...SPEAR, hy: -0.34, lean: 0.3, rx: -0.16, ry: 1.72, rz: 0.2, dx: 0.04, dy: -1, dz: 0.3, lx: 0.14, ly: 1.4, lz: 0.3 }, // 躍空下刺：槍尖朝下
  { ...SHIELD, hy: 0.02, lean: -0.22, lx: 0.06, ly: 1.86, lz: 0.2, rx: -0.5, ry: 0.9, dy: -0.6, dz: -0.4 }, // 砸盾震地：盾舉過頭
  // 盾後藏鋒：盾往旁邊開
  {
    ...SHIELD, hy: -0.16, lean: 0.2, twist: -0.6, lx: 0.4, ly: 1.05, lz: 0.3, rx: -0.36, ry: 1.12, rz: -0.24, dx: 0.1, dy: 0.02,
    dz: 1,
  },
  // 三連點刺：槍舉在肩上
  {
    ...SPEAR, hy: -0.14, lean: 0.1, twist: -0.5, rx: -0.36, ry: 1.34, rz: -0.28, dx: 0.1, dy: -0.08, dz: 1, lx: 0.04, ly: 1.36,
    lz: 0.4,
  },
  // 撐竿躍背：長桿收在背後
  {
    ...SPEAR, hy: -0.2, lean: 0.2, twist: -0.9, rx: -0.4, ry: 1.5, rz: -0.3, dx: -0.6, dy: 0.5, dz: -0.6, lx: 0.2, ly: 1.3,
    lz: 0.3, lfz: 0.3,
  },
  { ...SHIELD, hy: -0.14, lean: 0.06, twist: 1.1, lx: 0.5, ly: 1.2, lz: -0.36, lfz: -0.2, rfz: 0.24 }, // 擲盾迴旋：盾拉到身後
  // 折步迫近：低身，劍在後
  {
    ...SHIELD, hy: -0.34, lean: 0.5, twist: -0.5, rx: -0.5, ry: 1.2, rz: -0.2, dx: -0.5, dy: 0.6, dz: -0.5, lx: 0.1, ly: 0.96,
    lz: 0.46, lfz: 0.36, rfz: -0.34,
  },
];
const HIT = [
  {
    ...SWORD, hy: -0.18, lean: 0.46, twist: 0.35, rx: -0.06, ry: 1.12, rz: 0.52, dx: 0.02, dy: 0.05, dz: 1, lfz: 0.42, rfz: -0.36,
  },
  {
    ...SWORD, hy: -0.14, lean: 0.28, twist: 1, rx: 0.2, ry: 1.08, rz: 0.4, dx: 1, dy: -0.05, dz: 0.25, lx: 0.44, ly: 1, lz: -0.2,
  },
  {
    ...SPEAR, hy: -0.2, lean: 0.5, twist: 0.45, rx: -0.06, ry: 1.18, rz: 0.5, dx: 0.02, dy: 0.02, dz: 1, lx: 0.36, ly: 1.05,
    lz: 0.1, lfz: 0.5, rfz: -0.46,
  },
  { ...SHIELD, hy: -0.2, lean: 0.5, twist: 0.3, lx: 0.08, ly: 1.08, lz: 0.52, lfz: 0.44, rfz: -0.4 },
  {
    ...SPEAR, hy: -0.02, lean: -0.12, twist: 0.3, rx: -0.12, ry: 1.36, rz: 0.4, dx: 0.05, dy: 0.95, dz: 0.6, lx: 0.16, ly: 1.5,
    lz: 0.4,
  },
  {
    ...SHIELD, hy: -0.16, lean: 0.4, twist: 0.7, rx: 0.14, ry: 0.9, rz: 0.44, dx: 0.8, dy: -0.45, dz: 0.4, lx: 0.44, ly: 1,
    lz: -0.1,
  },
  {
    ...SWORD, hy: -0.16, lean: 0.4, twist: 0.8, rx: 0.16, ry: 1.3, rz: 0.44, dx: 0.7, dy: 0.5, dz: 0.5, lfz: 0.46, rfz: -0.42,
    lx: 0.4, ly: 1, lz: -0.2,
  },
  {
    ...SWORD, hy: -0.22, lean: 0.5, rx: -0.04, ry: 0.8, rz: 0.5, dx: 0.02, dy: -0.6, dz: 1, lx: 0.1, ly: 0.84, lz: 0.44,
    lfz: 0.36, rfz: -0.3,
  },
  {
    ...SWORD, hy: -0.14, lean: 0.26, twist: -0.9, rx: -0.54, ry: 1.06, rz: 0.24, dx: -1, dy: -0.1, dz: 0.3, lx: 0.36, ly: 1,
    lz: 0.2, lfz: 0.34,
  },
  {
    ...SWORD, hy: -0.18, lean: 0.36, twist: 0.7, rx: 0.16, ry: 0.9, rz: 0.44, dx: 0.8, dy: -0.5, dz: 0.5, lx: 0.44, ly: 1,
    lz: -0.1, lfz: 0.34,
  },
  {
    ...SPEAR, hy: -0.28, lean: 0.3, twist: 1, rx: 0.16, ry: 0.84, rz: 0.4, dx: 1, dy: -0.14, dz: 0.3, lx: 0.4, ly: 0.95, lz: 0.1,
    lfx: 0.26, rfx: -0.28,
  },
  {
    ...SPEAR, hy: -0.36, lean: 0.36, rx: -0.05, ry: 1.42, rz: 0.4, dx: 0.02, dy: -1, dz: 0.45, lx: 0.06, ly: 1.1, lz: 0.54,
    lfz: 0.24, rfz: -0.3,
  },
  { ...SHIELD, hy: -0.4, lean: 0.66, lx: 0.06, ly: 0.52, lz: 0.56, lfz: 0.34, rfz: -0.36, rx: -0.46, ry: 0.8 },
  {
    ...SHIELD, hy: -0.18, lean: 0.4, twist: 0.5, lx: 0.46, ly: 1, lz: 0.1, rx: -0.04, ry: 1.14, rz: 0.54, dx: 0.02, dy: 0, dz: 1,
    lfz: 0.4, rfz: -0.36,
  },
  {
    ...SPEAR, hy: -0.16, lean: 0.42, twist: 0.4, rx: -0.06, ry: 1.24, rz: 0.5, dx: 0.02, dy: -0.06, dz: 1, lx: 0.3, ly: 1.2,
    lz: 0.2, lfz: 0.44, rfz: -0.4,
  },
  {
    ...SPEAR, hy: -0.2, lean: 0.34, twist: 0.9, rx: 0.18, ry: 1, rz: 0.42, dx: 1, dy: -0.1, dz: 0.4, lx: 0.4, ly: 1, lz: -0.1,
    lfz: 0.3,
  },
  { ...SHIELD, hy: -0.16, lean: 0.4, twist: -0.8, lx: -0.04, ly: 1.2, lz: 0.56, lfz: 0.4, rfz: -0.34 },
  {
    ...SHIELD, hy: -0.18, lean: 0.42, twist: 0.8, rx: 0.18, ry: 0.96, rz: 0.46, dx: 0.9, dy: -0.3, dz: 0.4, lx: 0.4, ly: 1, lz: 0,
    lfz: 0.4,
  },
];
const LINE = strikeLines(WIND, HIT, pose);
// 腳怎麼動，交給動作層（world/core/motion.mjs）：走路、繞到旁邊時照常邁步；躍起、往後跳時離地；其他時候腳照姿勢站
function footwork(e, q) {
  const s = MOVES[e.m]?.shift,
    k = e.dur ? e.t / e.dur : 0,
    away = e.state === 'tele' && s && k > s.from && k < s.to;
  if (e.air > 0 || e.state === 'hop' || (away && (s.mark || s.air))) return Object.assign(q, { act: 1, air: 0.8 });
  if (['move', 'return'].includes(e.state) || away) return q;
  return Object.assign(q, { act: 1 });
}
// 回傳 [姿勢, 靠近的速率, 額外的轉身角度]
export function armourPose(e) {
  const r = stance(e);
  footwork(e, r[0]);
  return r;
}
function stance(e) {
  const B = BASE[e.d.kind],
    i = e.m,
    m = MOVES[i],
    beat = beatOf(e);
  // 正在揮：照時間軸走，判定的那一刻兵器正好在對手身上（armour-strike.mjs）
  if (beat !== null && LINE[i] && !(e.state === 'tele' && m.shift && e.t / e.dur < m.shift.to))
    return [
      e.guarded && e.state === 'strike' ? rebound(LINE[i], beat, (m.hits ?? [[0]])[Math.max(0, e.hitN - 1)][0]) : LINE[i](beat),
      180,
      turnOf(e, i),
    ];
  switch (e.state) {
    case 'wait':
      return [pose({ ...B, hy: -0.02, lean: 0.16, nod: 0.55, dy: e.d.kind === '劍' ? -0.8 : B.dy, dz: 0.5 }), 4, 0];
    case 'greet': {
      const k = smooth(e.t / 0.5) * (1 - smooth((e.t - 0.9) / 0.4));
      return [
        pose({
          ...B, nod: 0.1 + 0.3 * k, rx: B.rx + 0.18 * k, ry: B.ry + 0.26 * k, dx: B.dx * (1 - k), dy: B.dy + (1.4 - B.dy) * k,
          dz: B.dz * (1 - k) + 0.05,
        }),
        9,
        0,
      ];
    }
    case 'sign':
      return [pose({ ...B, nod: 0.22, rx: B.rx + 0.18, ry: B.ry + 0.26, dx: 0, dy: 1.4, dz: 0.05 }), 15, 0]; // 立了「不背擊」：出招前先舉劍示意
    case 'tele':
      {
        if (m.shift) {
          const s = m.shift,
            k = e.t / e.dur;
          if (k > s.from && k < s.to) {
            if (s.mark) return [pose({ ...HIT[i], hy: 0, lfy: 0.3, rfy: 0.42, lfz: 0.1, rfz: -0.2 }), 9, 0];
            if (s.air) return [pose({ ...WIND[i], hy: -0.04, lean: s.add ? -0.2 : 0.3, lfy: 0.24, rfy: 0.3 }), 14, 0];
            return [pose({ ...WIND[i], hy: -0.34, lean: 0.5, lfx: 0.3, rfx: -0.3 }), 14, 0];
          }
        }
      }
      return [pose(WIND[i]), 11, turnOf(e, i)];
    case 'strike':
      // 只剩擲盾會走到這裡：丟出去之後伸手等盾飛回來
      if (e.hitN > 0 && e.t > 0.3) return [pose({ ...SHIELD, twist: 0.2, lx: 0.2, ly: 1.2, lz: 0.5 }), 12, 0];
      return [pose(HIT[i]), 38, 0];
    case 'recover':
      // 被擋住：不把剩下的半下揮完，直接收回來
      if (e.guarded) return [pose({ ...B, hy: -0.16, lean: 0.24, nod: 0.3 }), 7, turnOf(e, i)];
      return [pose({ ...HIT[i], hy: -0.2, lean: 0.42, nod: 0.4 }), 6, turnOf(e, i)];
    case 'hop':
      return [pose({ ...B, hy: -0.16, lean: -0.12, lfz: 0.3, rfz: -0.1 }), 16, 0];
    case 'stagger':
      return [
        pose({
          ...B, lean: -0.36, side: -0.15, nod: -0.2, rx: -0.62, ry: 1.36, rz: -0.04, dx: -0.55, dy: 0.55, dz: -0.5, lfz: 0.22,
          rfx: -0.2, rfz: -0.3, lx: 0.5, ly: 1.2, lz: 0.2,
        }),
        14,
        0,
      ];
    case 'yield':
      return [pose(B), 8, 0];
    case 'kneel':
      return [pose(KNEELS[e.d.kind]), 4, 0];
  }
  return [pose(B), 9, 0];
}
