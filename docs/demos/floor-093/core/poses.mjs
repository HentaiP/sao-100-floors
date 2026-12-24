// 玩家與隊友的姿勢（層內共用）。攻擊、劍技、閃避、格擋都是時間軸：蓄力 → 出劍 → 收勢，中間不停頓。
// 劍技的軌跡照上游 systems/skills/sword-skills/；判定時間仍由 rules/ 決定，這裡只管看起來怎麼動。
// 腳步、過渡、各部位先後由 core/motion.mjs 處理。眠櫻庭要經過 boss/poses/court-poses.mjs 轉接：庭院只收兩個回傳值。
import * as base from '../models/poses.mjs';
import { pose, REST } from '../models/captain.mjs';
import { timeline } from './motion.mjs';
import { rebound } from './rebound.mjs';
import { clamp, smooth, sin, max, PI } from './math.mjs';
export const { idle } = base;

// 站姿：+z 正前方、+x 左手邊；dx dy dz 是劍尖方向。hz 是重心前後，hyaw 是髖部轉向，twist 是胸口相對髖部的轉向
const S = {
    hy: -0.06, hz: 0, hyaw: -0.12, lean: 0.1, twist: -0.08, rx: -0.26, ry: 0.97, rz: 0.31, dx: -0.06, dy: 0.4, dz: 1, re: -0.5,
    lx: 0.25, ly: 1, lz: 0.23, le: -0.55, lfx: 0.13, lfz: 0.18, rfx: -0.15, rfz: -0.17, rfa: -0.5, air: 0, spin: 0,
  },
  K = o => ({ ...REST, ...S, ...o });
// 水平斬的三個位置：劍在右後、正前、左後。重心由後腳移到前腳，髖先轉
const RIGHT = {
  hy: -0.17, hz: -0.07, hyaw: -0.42, lean: 0.17, twist: -0.86, rx: -0.53, ry: 1.12, rz: -0.02, dx: -0.85, dy: 0.1, dz: -0.55,
  lfz: 0.26, rfz: -0.3, lx: 0.2, ly: 1.12, lz: 0.4,
};
const MID = {
  hy: -0.17, hz: 0.07, hyaw: 0.04, lean: 0.27, twist: 0.06, rx: -0.09, ry: 1.09, rz: 0.56, dx: 0, dy: 0, dz: 1, lfz: 0.36,
  rfz: -0.33, lx: 0.38, ly: 1.03, lz: 0.04,
};
const LEFT = {
  hy: -0.17, hz: 0.09, hyaw: 0.36, lean: 0.22, twist: 0.84, rx: 0.27, ry: 1.07, rz: 0.37, dx: 1, dy: 0, dz: -0.16, lfz: 0.34,
  rfz: -0.32, lx: 0.43, ly: 1, lz: -0.24,
};
// 換右腳在前：連擊時每一劍都上一步，不是釘在同一個弓步上只扭上半身
const STEP = { lfx: 0.14, lfz: -0.27, lfa: 0.42, rfx: -0.13, rfz: 0.34, rfa: -0.06 };
const HIGH = {
  hy: 0, hz: -0.06, hyaw: -0.18, lean: -0.15, twist: -0.24, nod: -0.04, rx: -0.19, ry: 1.78, rz: -0.04, dx: 0.04, dy: 0.58,
  dz: -0.86, re: -0.35, lx: 0.16, ly: 1.44, lz: 0.2, lfz: 0.22, rfz: -0.24,
};
const LOW = {
  hy: -0.29, hz: 0.13, hyaw: 0.14, lean: 0.47, twist: 0.26, rx: 0.03, ry: 0.68, rz: 0.47, dx: 0.18, dy: -0.82, dz: 0.6, lfz: 0.42,
  rfz: -0.36, lx: 0.42, ly: 0.92, lz: -0.12,
};

/* ---------- 劍技：[秒, 姿勢]。hits 的時間落在劍尖朝正前方的那一格 ---------- */
// 每一招都分四段（層主 2026-12-23：優化放劍技時的動作）：
//   蓄力：髖與後腳先坐下去，胸口往反方向擰到底，劍最後才到位
//   出劍：後腳蹬、髖先轉、胸口跟上，劍尖最快；重心整個壓到前腳
//   殘心：身體打開、左手甩到另一側，停住一拍
//   收勢：先收腰，再收劍
export const TRACK = {
  // 斜斬：由右下往左上。前腳大步踩出去，腰擰開，把劍帶上去
  slant: [
    [0, { ...RIGHT, hy: -0.22, twist: -0.72, rx: -0.47, ry: 0.8, rz: 0.02, dx: -0.78, dy: -0.55, dz: -0.2, lfz: 0.2 }],
    [
      0.15,
      {
        hy: -0.34, hz: -0.15, hyaw: -0.56, lean: 0.4, side: 0.1, twist: -1.12, nod: -0.1, rx: -0.52, ry: 0.64, rz: -0.12,
        dx: -0.74, dy: -0.62, dz: -0.46, lfz: 0.26, rfz: -0.36, lfy: 0.05, lx: 0.14, ly: 1.08, lz: 0.44,
      },
    ],
    [
      0.25,
      {
        ...MID, hy: -0.2, hz: 0.14, hyaw: 0.1, lean: 0.2, twist: 0.1, dx: -0.1, dy: 0.1, ry: 1.1, rz: 0.6, lfz: 0.46, rfz: -0.42,
        rfa: -0.7, lx: 0.44, ly: 0.98, lz: -0.06,
      },
    ],
    [
      0.31,
      {
        hy: -0.29, hz: 0.2, hyaw: 0.46, lean: -0.02, side: -0.1, twist: 0.86, nod: -0.06, rx: 0.32, ry: 1.62, rz: 0.32, dx: 0.7,
        dy: 0.74, dz: 0.04, lfz: 0.48, rfz: -0.4, rfa: -0.8, lx: 0.5, ly: 0.88, lz: -0.32,
      },
    ],
    [
      0.42,
      {
        hy: -0.21, hz: 0.2, hyaw: 0.5, lean: -0.07, side: -0.12, twist: 0.98, nod: -0.06, rx: 0.32, ry: 1.62, rz: 0.2, dx: 0.74,
        dy: 0.62, dz: -0.3, lfz: 0.47, rfz: -0.31, rfa: -0.8, lx: 0.5, ly: 0.86, lz: -0.34,
      },
    ],
    [
      0.52,
      {
        hy: -0.09, hz: 0.08, hyaw: 0.14, lean: 0.08, twist: 0.36, rx: 0.02, ry: 1.32, rz: 0.36, dx: 0.34, dy: 0.8, dz: 0.46,
        lfz: 0.32, rfz: -0.26, lx: 0.38, ly: 0.95, lz: -0.02,
      },
    ],
    [0.6, {}],
  ],
  // 音速衝擊：坐到底再蹬地躍出，空中身體後仰、劍拉到腦後，落地連人帶劍砸下去
  sonic_leap: [
    [
      0,
      {
        hy: -0.28, hz: -0.08, hyaw: -0.3, lean: 0.36, twist: -0.6, rx: -0.42, ry: 1.46, rz: -0.16, dx: -0.3, dy: 0.5, dz: -0.8,
        lfz: 0.34, rfz: -0.36, lx: 0.28, ly: 1.04, lz: 0.38,
      },
    ],
    [
      0.13,
      {
        hy: -0.47, hz: -0.13, hyaw: -0.42, lean: 0.6, twist: -0.8, nod: -0.3, rx: -0.46, ry: 1.22, rz: -0.32, dx: -0.3, dy: 0.34,
        dz: -0.92, lfz: 0.36, rfz: -0.42, lx: 0.24, ly: 0.84, lz: 0.44,
      },
    ],
    [
      0.2,
      {
        hy: -0.02, hz: 0.1, hyaw: -0.34, lean: 0.3, twist: -0.84, nod: -0.2, rx: -0.42, ry: 1.66, rz: -0.2, dx: -0.24, dy: 0.7,
        dz: -0.72, lfy: 0.26, lfz: 0.3, rfy: 0.02, rfz: -0.6, rfa: -1.1, lx: 0.42, ly: 1.2, lz: 0.4, air: 0.7,
      },
    ],
    [
      0.27,
      {
        hy: 0.05, hz: 0.04, hyaw: -0.3, lean: -0.08, twist: -0.82, nod: 0.06, rx: -0.32, ry: 1.84, rz: -0.16, dx: -0.1, dy: 0.5,
        dz: -0.88, lfy: 0.4, lfz: 0.34, lfa: 0.3, rfy: 0.26, rfz: -0.44, rfa: -1.1, lx: 0.42, ly: 1.36, lz: 0.34, air: 1,
      },
    ],
    [
      0.35,
      {
        ...MID, hy: -0.18, hz: 0.12, lean: 0.54, twist: 0.12, dx: 0.06, dy: 0, lfz: 0.46, rfz: -0.42, lx: 0.46, ly: 1, lz: -0.14,
        air: 0.12,
      },
    ],
    [
      0.4,
      {
        hy: -0.38, hz: 0.15, hyaw: 0.36, lean: 0.62, twist: 0.72, nod: -0.1, rx: 0.24, ry: 0.66, rz: 0.4, dx: 0.66, dy: -0.68,
        dz: 0.32, lfz: 0.46, rfz: -0.4, lx: 0.5, ly: 0.96, lz: -0.34,
      },
    ],
    [
      0.5,
      {
        hy: -0.41, hz: 0.15, hyaw: 0.36, lean: 0.6, twist: 0.84, nod: -0.16, rx: 0.28, ry: 0.63, rz: 0.26, dx: 0.82, dy: -0.54,
        dz: 0.02, lfz: 0.46, rfz: -0.4, lx: 0.5, ly: 0.96, lz: -0.36,
      },
    ],
    [
      0.575,
      {
        hy: -0.24, hz: 0.06, hyaw: 0.12, lean: 0.34, twist: 0.34, rx: 0, ry: 0.82, rz: 0.4, dx: 0.44, dy: -0.12, dz: 0.88,
        lfz: 0.34, rfz: -0.3, lx: 0.38, ly: 0.95, lz: -0.04,
      },
    ],
    [0.65, {}],
  ],
  // 垂直弧形斬：高舉過頭劈到底，膝蓋接住力道，再從腳底把劍頂回去，畫出 V 字
  vertical_arc: [
    [0, { ...HIGH, lean: -0.06, ry: 1.66, rz: 0.02, dy: 0.8, dz: -0.6 }],
    [
      0.2,
      {
        ...HIGH, hy: 0.02, hz: -0.12, hyaw: -0.3, lean: -0.3, twist: -0.36, nod: 0.08, ry: 1.85, rz: -0.12, dy: 0.36, dz: -1,
        lfz: 0.16, lfy: 0.1, lfa: 0.2, rfz: -0.28, lx: 0.16, ly: 1.5, lz: 0.28,
      },
    ],
    [0.32, { ...MID, hy: -0.2, hz: 0.12, lean: 0.44, twist: 0.1, dx: 0.1, dy: 0.1, lfz: 0.46, rfz: -0.38 }],
    [
      0.37,
      {
        ...LOW, hy: -0.4, hz: 0.16, lean: 0.64, twist: 0.34, nod: -0.1, ry: 0.62, dx: 0.3, dy: -0.86, dz: 0.4, lfz: 0.46,
        rfz: -0.36, lx: 0.48, ly: 0.94, lz: -0.26,
      },
    ],
    [0.45, { ...MID, hy: -0.22, hz: 0.14, twist: -0.04, dx: 0.1, dy: -0.05, lean: 0.3, lfz: 0.44, rfz: -0.36 }],
    [
      0.51,
      {
        hy: -0.14, hz: 0.12, hyaw: -0.38, lean: -0.18, twist: -0.68, nod: 0.04, rx: -0.4, ry: 1.8, rz: 0.12, dx: -0.5, dy: 0.86,
        dz: -0.06, lfz: 0.4, rfz: -0.3, rfa: -0.8, lx: 0.42, ly: 0.92, lz: 0.02,
      },
    ],
    [
      0.66,
      {
        hy: -0.12, hz: 0.1, hyaw: -0.42, lean: -0.22, side: 0.08, twist: -0.78, nod: 0.06, rx: -0.44, ry: 1.78, rz: -0.02,
        dx: -0.58, dy: 0.68, dz: -0.44, lfz: 0.4, rfz: -0.3, rfa: -0.8, lx: 0.42, ly: 0.9, lz: 0,
      },
    ],
    [
      0.81,
      {
        hy: -0.07, hz: 0.02, hyaw: -0.22, lean: 0.04, twist: -0.3, rx: -0.36, ry: 1.28, rz: 0.18, dx: -0.34, dy: 0.8, dz: 0.46,
        lfz: 0.26, rfz: -0.22, lx: 0.32, ly: 0.97, lz: 0.18,
      },
    ],
    [0.93, {}],
  ],
  // 水平四方斬：左右來回三道，一道比一道低；最後轉一整圈橫掃，貼地煞住，劍停在身側
  horizontal_square: [
    [0, { ...RIGHT, twist: -0.7 }],
    [
      0.24,
      {
        ...RIGHT, hy: -0.28, hz: -0.14, hyaw: -0.58, side: 0.08, twist: -1.12, rx: -0.55, rz: -0.1, dz: -0.8, lfy: 0.06, lx: 0.12,
        ly: 1.16, lz: 0.45,
      },
    ],
    [0.35, { ...MID, hz: 0.12, lfz: 0.42, rfz: -0.38 }],
    [
      0.4,
      {
        ...LEFT, hy: -0.21, hz: 0.14, hyaw: 0.46, side: -0.08, twist: 1.02, lfz: 0.42, rfz: -0.38, rfa: -0.7, lx: 0.5, ly: 0.94,
        lz: -0.34,
      },
    ],
    [
      0.45,
      { ...LEFT, hy: -0.2, hz: 0.12, hyaw: 0.5, twist: 1.04, dz: -0.36, lfz: 0.27, rfz: -0.13, lx: 0.5, ly: 0.94, lz: -0.34 },
    ],
    // 第二擊：右腳上步
    [0.53, { ...MID, ...STEP, hy: -0.21, hz: 0.12, hyaw: 0.2, twist: -0.24 }],
    [
      0.58,
      {
        ...RIGHT, ...STEP, hy: -0.27, hz: 0.14, hyaw: -0.14, side: 0.1, lean: 0.24, twist: -1.16, dz: -0.28, lx: 0.3, ly: 1.02,
        lz: 0.3,
      },
    ],
    [
      0.63,
      {
        ...RIGHT, ...STEP, hy: -0.17, hz: 0.02, hyaw: -0.2, twist: -1.2, dz: -0.54, lfz: -0.1, rfz: 0.24, lx: 0.24, ly: 1.04,
        lz: 0.36,
      },
    ],
    // 第三擊：左腳再上步
    [0.72, { ...MID, hy: -0.27, hz: 0.03, lfz: 0.3, rfz: -0.24 }],
    [
      0.77,
      { ...LEFT, hy: -0.28, hz: 0.13, hyaw: 0.5, side: -0.1, twist: 1.1, lfz: 0.32, rfz: -0.26, lx: 0.5, ly: 0.92, lz: -0.34 },
    ],
    // 轉圈：重心收到左腳上，右腳離地帶過去，不是兩腳貼著地打轉
    [
      0.84,
      {
        ...LEFT, hx: 0.05, hy: -0.16, hz: 0.02, twist: 1, lean: 0.2, dz: -0.36, lfx: 0.05, lfz: 0.02, rfx: -0.16, rfz: -0.16,
        rfy: 0.24, rfa: -0.3, spin: -PI * 0.8,
      },
    ],
    [
      0.94,
      { ...MID, hx: 0.03, hy: -0.26, lean: 0.36, lfx: 0.07, lfz: 0.08, rfx: -0.18, rfz: -0.3, rfy: 0.08, spin: -PI * 2 + 0.1 },
    ],
    [
      1,
      {
        ...RIGHT, hy: -0.4, hz: 0.13, hyaw: -0.4, side: 0.12, lean: 0.42, twist: -0.98, nod: -0.12, rx: -0.57, ry: 0.96, rz: 0.2,
        dx: -1, dy: -0.12, dz: 0.1, lfz: 0.46, rfz: -0.42, lx: 0.34, ly: 1.16, lz: 0.42, spin: -PI * 2 - 0.14,
      },
    ],
    [
      1.2,
      {
        ...RIGHT, hy: -0.43, hz: 0.12, hyaw: -0.42, side: 0.12, lean: 0.44, twist: -1.02, nod: -0.14, rx: -0.57, ry: 0.92,
        rz: 0.1, dx: -0.94, dy: -0.22, dz: -0.16, lfz: 0.46, rfz: -0.42, lx: 0.34, ly: 1.14, lz: 0.42, spin: -PI * 2 - 0.06,
      },
    ],
    [
      1.4,
      {
        ...RIGHT, hy: -0.26, hz: 0.05, hyaw: -0.22, lean: 0.32, twist: -0.54, rx: -0.46, ry: 0.84, rz: 0.22, dx: -0.7, dy: -0.4,
        dz: 0.5, nod: 0, lfz: 0.36, rfz: -0.34, lx: 0.3, ly: 1.06, lz: 0.32, spin: -PI * 2,
      },
    ],
    [1.6, { spin: -PI * 2 }],
  ],
};
const line = (list, key) =>
    timeline(
      list.map(([t, o]) => [t, K(o)]),
      key,
      1 / 60,
    ),
  LINE = {};
for (const k in TRACK) LINE[k] = line(TRACK[k], k);
export function skillPose(id, t) {
  const o = LINE[id](t);
  return { pose: o, spin: o.spin };
}

/* ---------- 普通攻擊：右到左、左到右、高舉直劈。每一劍的終點就是下一劍的起點 ---------- */
const COMBO = [
  line(
    [
      [0, { ...RIGHT, hyaw: -0.3, twist: -0.66 }],
      [0.06, { ...RIGHT, hz: -0.1, hyaw: -0.5, twist: -0.98 }],
      [0.15, { ...MID, hz: 0.1 }],
      [0.2, { ...LEFT, hz: 0.12, hyaw: 0.42, twist: 0.94, lx: 0.47, lz: -0.3 }],
      [0.36, { ...LEFT, hy: -0.13, hyaw: 0.32, twist: 0.9, dz: -0.3, dy: 0.14, ry: 1.1 }],
    ],
    'combo0',
  ),
  line(
    [
      [0, { ...LEFT, hyaw: 0.32, twist: 0.84, dz: -0.2 }],
      [0.06, { ...LEFT, hy: -0.12, hz: 0.12, hyaw: 0.44, twist: 1.02, dy: 0.14, dz: -0.42, rfz: -0.2 }],
      [0.15, { ...MID, ...STEP, hz: 0.11, hyaw: 0.18, twist: -0.22 }],
      [
        0.2,
        {
          ...RIGHT, ...STEP, hy: -0.22, hz: 0.13, hyaw: -0.12, twist: -1.1, rx: -0.56, ry: 1.04, rz: 0.16, dx: -1, dy: -0.06,
          dz: 0, lx: 0.28, ly: 1.06, lz: 0.34,
        },
      ],
      [
        0.36,
        {
          ...RIGHT, ...STEP, hy: -0.13, hz: 0.08, hyaw: -0.1, twist: -0.98, rx: -0.52, ry: 1.12, rz: 0.06, dx: -0.85, dy: 0.22,
          dz: -0.24, lfz: -0.26, rfz: 0.32,
        },
      ],
    ],
    'combo1',
  ),
  line(
    [
      [0, { ...HIGH, ...STEP, lfz: -0.24, rfz: 0.28, hz: 0.04, ry: 1.5, rx: -0.36, dx: -0.2, lean: -0.02 }],
      [0.13, { ...HIGH, hz: 0.02, lean: -0.22, lfz: 0.16, lfy: 0.12, rfz: 0.02 }],
      [0.24, { ...MID, hz: 0.12, lean: 0.4, dy: 0.12, lfz: 0.44, rfz: -0.36 }],
      [0.3, { ...LOW, hy: -0.35, hz: 0.16, lean: 0.56, lfz: 0.44, rfz: -0.34 }],
      [0.43, { ...LOW, hy: -0.36, hz: 0.16, lean: 0.54, dy: -0.78, dz: 0.55, lfz: 0.44, rfz: -0.34 }],
      [
        0.58,
        {
          ...LOW, hy: -0.2, hz: 0.06, lean: 0.3, twist: 0.14, rx: -0.08, ry: 0.8, rz: 0.44, dx: 0.06, dy: -0.3, dz: 0.95,
          lfz: 0.32, rfz: -0.28, lx: 0.36, ly: 0.94, lz: 0.02,
        },
      ],
    ],
    'combo2',
  ),
];

/* ---------- 閃避：蹬地、壓低貼地掠過、前腳煞住。side 是往哪邊傾 ---------- */
const HOLD = { rx: -0.36, ry: 0.72, rz: 0.12, dx: -0.45, dy: -0.25, dz: -0.7, lx: 0.34, ly: 0.84, lz: 0.16 },
  SHIFT = {
    left: [
      {
        hx: 0.06, hy: -0.3, hyaw: 0.5, twist: -0.3, side: -0.5, lean: 0.3, lfx: 0.34, lfz: 0.12, rfx: -0.3, rfz: -0.06, lfy: 0.06,
        air: 0.6,
      },
      {
        hx: 0.02, hy: -0.36, hyaw: 0.56, twist: -0.34, side: -0.42, lean: 0.36, lfx: 0.4, lfz: 0.06, rfx: -0.36, rfz: -0.02,
        lfy: 0.05, rfy: 0.08, air: 1,
      },
      {
        hx: -0.06, hy: -0.3, hyaw: 0.3, twist: -0.2, side: 0.14, lean: 0.2, lfx: 0.38, lfz: 0.1, rfx: -0.18, rfz: -0.1, air: 0.5,
      },
    ],
    right: [
      {
        hx: -0.06, hy: -0.3, hyaw: -0.6, twist: 0.3, side: 0.5, lean: 0.3, rfx: -0.34, rfz: 0.1, lfx: 0.3, lfz: 0.04, rfy: 0.06,
        air: 0.6,
      },
      {
        hx: -0.02, hy: -0.36, hyaw: -0.66, twist: 0.34, side: 0.42, lean: 0.36, rfx: -0.4, rfz: 0.04, lfx: 0.36, lfz: 0.02,
        rfy: 0.05, lfy: 0.08, air: 1,
      },
      {
        hx: 0.06, hy: -0.3, hyaw: -0.4, twist: 0.22, side: -0.14, lean: 0.2, rfx: -0.38, rfz: -0.06, lfx: 0.18, lfz: 0.14,
        air: 0.5,
      },
    ],
    fwd: [
      { hz: 0.08, hy: -0.32, lean: 0.5, lfz: 0.4, rfz: -0.44, lfy: 0.06, air: 0.6 },
      { hz: 0.06, hy: -0.42, lean: 0.68, lfz: 0.46, rfz: -0.5, lfy: 0.06, rfy: 0.08, air: 1 },
      { hz: -0.06, hy: -0.3, lean: 0.2, lfz: 0.44, rfz: -0.26, air: 0.5 },
    ],
    back: [
      { hz: -0.06, hy: -0.2, lean: 0.06, lfz: 0.3, rfz: -0.3, rfy: 0.05, air: 0.6 },
      { hz: -0.02, hy: -0.12, lean: 0.02, lfz: 0.34, rfz: -0.3, lfy: 0.12, rfy: 0.07, air: 1 },
      { hz: 0.06, hy: -0.27, lean: 0.36, lfz: 0.22, rfz: -0.38, air: 0.5 },
    ],
  };
const DODGE = {};
for (const k in SHIFT) {
  const [a, b, c] = SHIFT[k];
  DODGE[k] = line(
    [
      [0, { ...HOLD, ...a, hy: a.hy + 0.08 }],
      [0.18, { ...HOLD, ...a }],
      [0.45, { ...HOLD, ...b }],
      [0.82, { ...HOLD, ...c }],
      [1, { ...HOLD, ...c, hy: c.hy + 0.12, air: 0, dy: 0.1, dz: 0.3, dx: -0.4, rz: 0.22 }],
    ],
    'dodge-' + k,
  );
}

// 格擋：劍橫在身前，左手扶著劍身；身體藏在劍後面，重心壓低
const GUARD = K({
    hy: -0.15, hz: -0.03, hyaw: -0.2, lean: 0.13, twist: 0.02, nod: 0.06, rx: -0.2, ry: 1.16, rz: 0.4, dx: 0.9, dy: 0.44,
    dz: 0.06, lx: 0.2, ly: 1.36, lz: 0.4, le: 0.1, lfz: 0.25, rfz: -0.27,
  }),
  // 對付矮的野獸（熔渣蜥、噬鋼獸）：蹲低，劍橫在腰前。牠們咬的是腿，劍舉在胸前擋不到
  GUARD_LOW = K({
    hy: -0.33, hz: -0.05, hyaw: -0.22, lean: 0.34, twist: 0.04, nod: -0.12, rx: -0.3, ry: 0.8, rz: 0.46, dx: 0.96, dy: -0.06,
    dz: 0.14, lx: 0.22, ly: 0.82, lz: 0.52, le: 0.2, lfz: 0.38, rfz: -0.38,
  }),
  // 被撞退：身體往前頂、重心再低一點，兩腳前後撐開貼著地滑（motion.mjs 的 skid）
  braced = g => ({ ...g, skid: 1, hy: g.hy - 0.07, hz: g.hz - 0.09, lean: g.lean + 0.15, lfz: g.lfz + 0.1, rfz: g.rfz - 0.12 }),
  STANCE = K({});
const LOW_BEASTS = ['lizard', 'eater'];
// 對手是矮的野獸：格擋、彈反與火花都要放低
export const isLow = foe => LOW_BEASTS.includes(foe?.kind);
const PARRIED = line(
  [
    [0, { ...GUARD, hz: 0.02 }],
    [
      0.05,
      {
        ...GUARD, hz: 0.1, hy: -0.18, lean: 0.24, twist: 0.3, rx: -0.02, ry: 1.3, rz: 0.54, dx: 0.7, dy: 0.7, dz: 0.1, lx: 0.3,
        ly: 1.16, lz: 0.3, lfz: 0.34,
      },
    ],
    [
      0.2,
      {
        hy: -0.1, hz: 0.06, hyaw: 0.1, lean: 0.14, twist: 0.3, rx: 0.02, ry: 1.36, rz: 0.42, dx: 0.5, dy: 0.85, dz: 0.1, lfz: 0.3,
        rfz: -0.26, lx: 0.34, ly: 1.04, lz: 0.14,
      },
    ],
    [0.42, {}],
  ],
  'parried',
);
// 挨打：胸口被帶歪、後腳撐住，再往前折腰護住傷處。手不舉高，劍一直垂在身側
const HURT = line(
  [
    [
      0,
      {
        hy: -0.1, hz: -0.06, hyaw: -0.2, lean: -0.06, twist: -0.36, nod: -0.16, side: 0.06, rx: -0.45, ry: 0.98, rz: 0.14,
        dx: -0.6, dy: -0.05, dz: 0.7, lx: 0.27, ly: 1.06, lz: 0.26, lfz: 0.28, rfz: -0.28,
      },
    ],
    [
      0.08,
      {
        hy: -0.17, hz: -0.17, hyaw: -0.4, lean: -0.2, twist: -0.6, nod: -0.06, side: -0.12, rx: -0.56, ry: 0.88, rz: -0.04,
        dx: -0.8, dy: -0.4, dz: 0.2, lx: 0.15, ly: 1.1, lz: 0.27, lfz: 0.34, rfz: -0.44,
      },
    ],
    [
      0.22,
      {
        hy: -0.29, hz: -0.07, hyaw: -0.22, lean: 0.4, twist: -0.2, nod: 0.4, side: 0.06, rx: -0.42, ry: 0.7, rz: 0.2, dx: -0.5,
        dy: -0.7, dz: 0.5, lx: 0.06, ly: 0.98, lz: 0.25, lfz: 0.34, rfz: -0.38,
      },
    ],
    [
      0.42,
      {
        hy: -0.16, hz: 0, hyaw: -0.16, lean: 0.24, twist: -0.1, nod: 0.16, side: 0, rx: -0.32, ry: 0.86, rz: 0.28, dx: -0.3,
        dy: -0.1, dz: 0.9, lx: 0.2, ly: 0.98, lz: 0.26, lfz: 0.24, rfz: -0.26,
      },
    ],
    [0.6, {}],
  ],
  'hurt',
);
// 隊友的普通攻擊：命中都在第 .2 秒（規則決定），各人輪流用自己的幾式。都是一般的刺與砍，不用原著的專屬劍技
//   亞絲娜：刺、刺、橫斬。步子大、身體拉直，刺完馬上收回
//   Corin：上挑、反手斬、轉腰橫斬。重心低，整個人跟著劍跑
const POKE = {
    hy: -0.2, hz: -0.13, hyaw: -0.52, lean: 0.04, twist: -0.72, rx: -0.34, ry: 1.2, rz: -0.04, dx: 0.04, dy: 0.02, dz: 1,
    lfz: 0.22, rfz: -0.32, lx: 0.14, ly: 1.2, lz: 0.46,
  },
  LUNGE = {
    hy: -0.33, hz: 0.16, hyaw: 0.24, lean: 0.46, twist: 0.56, nod: -0.14, rx: 0.02, ry: 1.2, rz: 0.66, dx: 0, dy: 0, dz: 1,
    lfz: 0.5, rfz: -0.42, rfa: -0.8, lx: 0.5, ly: 1.02, lz: -0.42,
  };
const stab = (dy, ry, key) =>
  line(
    [
      [0, { ...POKE, ry }],
      [0.12, { ...POKE, hz: -0.17, twist: -0.94, ry, rz: -0.16, dy: dy * 0.4, lfy: 0.08 }],
      [0.2, { ...LUNGE, ry: ry + dy * 0.3, dy }],
      [0.27, { ...LUNGE, hy: -0.35, hz: 0.19, ry: ry + dy * 0.32, dy, rz: 0.69 }],
      [0.42, { ...LUNGE, hy: -0.27, hz: 0.1, lean: 0.32, twist: 0.2, ry, rz: 0.5 }],
      [0.7, {}],
    ],
    key,
  );
const SETS = {
  ally: [
    stab(0.06, 1.22, 'ally-stab-high'),
    stab(-0.16, 1.1, 'ally-stab-low'),
    line(
      [
        [0, RIGHT],
        [0.12, { ...RIGHT, hz: -0.11, hyaw: -0.54, twist: -1.04 }],
        [0.2, { ...MID, hz: 0.12, lfz: 0.42 }],
        [0.26, { ...LEFT, hz: 0.14, hyaw: 0.46, twist: 1, lfz: 0.42, rfz: -0.36, lx: 0.5, ly: 0.95, lz: -0.32 }],
        [0.42, { ...LEFT, hz: 0.1, twist: 0.9, lfz: 0.4 }],
        [0.7, {}],
      ],
      'ally-cut',
    ),
  ],
  ally2: [
    line(
      [
        [0, { ...RIGHT, hy: -0.26, ry: 0.78, dy: -0.55, dx: -0.75, dz: -0.3 }],
        [
          0.12,
          {
            hy: -0.38, hz: -0.14, hyaw: -0.56, lean: 0.42, twist: -1.1, rx: -0.52, ry: 0.62, rz: -0.12, dx: -0.72, dy: -0.6,
            dz: -0.48, lfz: 0.26, rfz: -0.34, lx: 0.14, ly: 1.04, lz: 0.44,
          },
        ],
        [0.2, { ...MID, hy: -0.22, hz: 0.13, dy: 0.08, lfz: 0.44, rfz: -0.4 }],
        [
          0.26,
          {
            hy: -0.26, hz: 0.18, hyaw: 0.48, lean: -0.04, twist: 0.9, rx: 0.32, ry: 1.62, rz: 0.3, dx: 0.7, dy: 0.72, dz: 0,
            lfz: 0.46, rfz: -0.38, rfa: -0.8, lx: 0.5, ly: 0.88, lz: -0.32,
          },
        ],
        [
          0.44,
          {
            hy: -0.16, hz: 0.12, hyaw: 0.36, lean: 0.02, twist: 0.74, rx: 0.24, ry: 1.5, rz: 0.26, dx: 0.7, dy: 0.6, dz: -0.2,
            lfz: 0.4, rfz: -0.32, lx: 0.46, ly: 0.92, lz: -0.24,
          },
        ],
        [0.7, {}],
      ],
      'ally2-rise',
    ),
    line(
      [
        [0, { ...LEFT, twist: 0.8, dz: -0.24, dy: 0.2, ry: 1.2 }],
        [0.12, { ...LEFT, hy: -0.28, hyaw: 0.5, twist: 1.08, dy: 0.26, dz: -0.46, ry: 1.24 }],
        [0.2, { ...MID, hy: -0.26, hz: 0.1 }],
        [
          0.26,
          {
            ...RIGHT, hy: -0.3, hz: 0.1, hyaw: -0.5, lean: 0.3, twist: -1, rx: -0.56, ry: 0.9, rz: 0.16, dx: -0.94, dy: -0.3,
            dz: 0.06, lfz: 0.42, rfz: -0.36, lx: 0.28, ly: 1.08, lz: 0.38,
          },
        ],
        [0.44, { ...RIGHT, hy: -0.26, hz: 0.06, twist: -0.9, ry: 0.9, dy: -0.3, lfz: 0.38 }],
        [0.7, {}],
      ],
      'ally2-back',
    ),
    line(
      [
        [0, RIGHT],
        [0.12, { ...RIGHT, hy: -0.3, hz: -0.12, hyaw: -0.58, twist: -1.12, dz: -0.72 }],
        [0.2, { ...MID, hy: -0.27, hz: 0.12, lfz: 0.42 }],
        [
          0.26,
          {
            ...LEFT, hy: -0.32, hz: 0.13, hyaw: 0.52, side: -0.1, twist: 1.1, lfz: 0.42, rfz: -0.38, lx: 0.5, ly: 0.92, lz: -0.34,
          },
        ],
        [0.44, { ...LEFT, hy: -0.28, hz: 0.1, twist: 1, lfz: 0.4 }],
        [0.7, {}],
      ],
      'ally2-cut',
    ),
  ],
};

const CHARGE = K({
  hy: -0.2, hz: 0.1, hyaw: -0.2, lean: 0.5, twist: -0.42, nod: -0.3, rx: -0.46, ry: 0.84, rz: -0.2, dx: -0.42, dy: -0.08,
  dz: -0.9, lx: 0.34, ly: 1.02, lz: 0.3,
});
const RUN = K({
  hy: -0.1, hz: 0.05, hyaw: -0.12, lean: 0.31, twist: -0.24, nod: -0.2, rx: -0.46, ry: 0.86, rz: 0.02, dx: -0.56, dy: -0.36,
  dz: -0.6, lx: 0.32, ly: 1.02, lz: 0.2,
});
// 收劍入鞘：劍舉過右肩、劍尖朝下順著背送進去，SHEATHED 秒時換成插在鞘裡，手再放下。拔劍是倒過來
export const SHEATHED = 0.46;
const OVER = {
    hy: -0.02, hz: 0, hyaw: 0.05, lean: -0.02, twist: 0.12, nod: 0.12, rx: -0.2, ry: 1.7, rz: -0.02, dx: 0.44, dy: -0.86,
    dz: -0.24, re: 0.5, lx: 0.24, ly: 0.9, lz: 0.12,
  },
  EASY = {
    hy: -0.03, hz: 0, hyaw: 0, lean: 0.05, twist: 0, rx: -0.27, ry: 0.84, rz: 0.04, dx: 0, dy: -0.1, dz: 1, re: 0, lx: 0.27,
    ly: 0.84, lz: 0.04,
  };
export const STOW = line(
  [
    [0, { ...EASY, dx: -0.15, dy: -0.6, dz: -0.7 }],
    [0.3, { ...OVER, ry: 1.78, rz: 0.03 }],
    [SHEATHED, { ...OVER, ry: 1.56, rz: -0.07 }],
    [0.6, { ...OVER, ry: 1.52, rz: -0.06, dz: 0.3, dy: -0.6 }],
    [0.95, EASY],
  ],
  'stow',
);
export const DRAW = line(
  [
    [0, EASY],
    [0.16, { ...OVER, ry: 1.54, rz: -0.06 }],
    [0.34, { ...OVER, ry: 1.88, rz: 0.04, lean: -0.06 }],
    [0.5, { rx: -0.42, ry: 1.3, rz: 0.36, dx: -0.4, dy: 0.5, dz: 0.75 }],
    [0.72, {}],
  ],
  'draw',
);
export const DRAWN = 0.17;
// 喝藥：劍垂在身側，左手舉到嘴邊仰頭。結晶：左手舉到胸前捏緊，再往上張開
const LOWER = {
    hy: -0.03, hz: -0.02, hyaw: -0.1, lean: 0.02, twist: -0.06, rx: -0.34, ry: 0.82, rz: 0.1, dx: -0.2, dy: -0.8, dz: 0.5,
  },
  DRINK = line(
    [
      [0, {}],
      [0.14, { ...LOWER, lx: 0.22, ly: 0.96, lz: 0.26, nod: 0.1 }],
      [0.32, { ...LOWER, lx: 0.07, ly: 1.46, lz: 0.2, le: 0.2, nod: -0.16, lean: -0.04 }],
      [0.72, { ...LOWER, lx: 0.06, ly: 1.52, lz: 0.17, le: 0.25, nod: -0.34, lean: -0.09 }],
      [0.88, { ...LOWER, lx: 0.26, ly: 1.1, lz: 0.3, nod: 0.02 }],
      [1.05, {}],
    ],
    'drink',
  );
const CRUSH = line(
  [
    [0, {}],
    [0.14, { ...LOWER, lx: 0.1, ly: 1.24, lz: 0.36, le: 0.1, nod: 0.16 }],
    [0.4, { ...LOWER, lx: 0.08, ly: 1.3, lz: 0.38, le: 0.1, nod: 0.12, hy: -0.06 }],
    [0.5, { ...LOWER, lx: 0.26, ly: 1.62, lz: 0.26, le: -0.2, nod: -0.12, lean: -0.05 }],
    [0.7, {}],
  ],
  'crush',
);

// 拔起「負曉」（boss/last-act.mjs）：雙手握住倒插的劍，沉一下、拔起來，往外繞半圈，立在面前。時間以握住的那一刻為 0
const RELIC = line(
  [
    [
      -0.6,
      { hy: -0.02, lean: 0.06, nod: 0.16, rx: -0.3, ry: 0.86, rz: 0.1, dx: -0.1, dy: -0.9, dz: 0.4, lx: 0.28, ly: 0.86, lz: 0.1 },
    ],
    [0, { hy: -0.08, lean: 0.24, nod: 0.34, rx: -0.03, ry: 1.12, rz: 0.4, dx: 0, dy: -1, dz: 0.03, lx: 0.05, ly: 1.2, lz: 0.4 }],
    [
      0.14,
      { hy: -0.16, lean: 0.32, nod: 0.36, rx: -0.03, ry: 1.08, rz: 0.38, dx: 0, dy: -1, dz: 0.03, lx: 0.05, ly: 1.16, lz: 0.38 },
    ],
    [
      0.4,
      { hy: 0, lean: -0.05, nod: 0.12, rx: -0.05, ry: 1.52, rz: 0.4, dx: -0.12, dy: -1, dz: 0.16, lx: 0.08, ly: 1.5, lz: 0.36 },
    ],
    [
      0.66,
      {
        hy: -0.03, lean: 0.02, nod: 0.06, twist: -0.3, rx: -0.4, ry: 1.3, rz: 0.36, dx: -0.95, dy: -0.05, dz: 0.4, lx: 0.24,
        ly: 1.04, lz: 0.2,
      },
    ],
    [
      0.95,
      { hy: 0, lean: -0.02, nod: -0.04, rx: -0.05, ry: 1.2, rz: 0.36, dx: -0.04, dy: 1, dz: 0.1, lx: 0.03, ly: 1.1, lz: 0.34 },
    ],
    [
      1.8,
      { hy: 0, lean: -0.03, nod: -0.08, rx: -0.06, ry: 1.22, rz: 0.35, dx: -0.04, dy: 1, dz: 0.08, lx: 0.03, ly: 1.12, lz: 0.33 },
    ],
  ],
  'relic',
);
// 花眠：跪坐下來，頭垂著，手鬆開，劍收在身側、尖端朝後，整個人都在樹根繭裡面（boss/fx/nest.mjs）。呼吸很慢
const SLEEP = K({
  hy: -0.56, hz: -0.04, hyaw: 0.06, lean: 0.56, twist: 0.04, side: 0.07, nod: 0.78, rx: -0.3, ry: 0.3, rz: 0.24, dx: -0.06,
  dy: -0.12, dz: -1, lx: 0.17, ly: 0.28, lz: 0.32, lfx: 0.12, lfz: 0.18, rfx: -0.14, rfz: -0.34,
});
// 砍樹根：纏在腿上、長在地上的東西，蹲低往低處砍；手收短一點，劍尖只掃過樹根，不從睡著的隊友身上劃過去
const stoop = q => ({
  ...q, hy: q.hy - 0.19, hz: q.hz - 0.1, lean: q.lean + 0.2, nod: q.nod - 0.1, ry: q.ry - 0.46, rz: q.rz - 0.37, dy: q.dy - 0.24,
  ly: q.ly - 0.24, lfz: q.lfz + 0.06, rfz: q.rfz - 0.08,
});
// 隊友舉劍擋：她鎖定自己、前兆過了 0.3 秒起，一直舉到劍落下、被撞退停住為止；十三劍砍的是自己時也一樣
const braces = (a, b) =>
  a.plan !== 'dodge' &&
  (!!a.knock ||
    (b.target === a.who &&
      (b.state === 'strike' ||
        (b.state === 'tele' && b.t > 0.3) ||
        (b.state === 'finale' && ['swords', 'raise'].includes(b.fin?.phase)))));
// 回傳 [姿勢, 靠近的速率, 額外轉身]。庭院不能直接用這個函式，見 boss/poses/court-poses.mjs
export function fighterPose(a, b, CFG) {
  const act = (o, rate) => [{ ...o, act: 1 }, rate, 0];
  if (a.who === 'player' && a.relic !== undefined) return [RELIC(a.relic), 60, 0];
  if (a.who === 'player')
    switch (a.state) {
      case 'skill': {
        const r = skillPose(a.skill, a.t);
        // 砍在盾牌或硬殼上：彈開（walk-zone.mjs 記下是第幾秒碰到的）。連續技接著打，不停
        if (a.stopped != null && a.t < a.stopped + 0.16) return [rebound(LINE[a.skill], a.t, a.stopped), 60, r.spin];
        return [a.roots ? stoop(r.pose) : r.pose, 60, r.spin];
      }
      case 'attack':
        if (a.roots) return [stoop(COMBO[a.combo](a.t)), 60, 0];
        return [a.stopped != null ? rebound(COMBO[a.combo], a.t, a.stopped) : COMBO[a.combo](a.t), 60, 0];
      case 'dodge':
        return [DODGE[a.dodge.dir]?.(clamp(a.t / CFG.dodge.t)) || DODGE.back(clamp(a.t / CFG.dodge.t)), 60, 0];
      case 'guard': {
        const g = isLow(b) ? GUARD_LOW : GUARD;
        return act(a.knock ? braced(g) : g, 26);
      }
      case 'use':
        return [(a.item === 'crystal' ? CRUSH : DRINK)(a.t), 60, 0];
    }
  else if (a.state === 'free') {
    if (braces(a, b)) return act(a.knock ? braced(GUARD) : GUARD, b.state === 'tele' ? 17 : 26);
    const every = (a.who === 'ally2' ? CFG.mate : CFG.ally).every,
      since = a.swing > every - 0.5 ? every - a.swing + 0.2 : a.swing > 0 && a.swing < 0.2 ? 0.2 - a.swing : -1;
    // cuts：揮過幾劍，每一劍換下一式；命中之後的收勢還是同一式
    if (since >= 0) {
      const set = SETS[a.who] ?? SETS.ally,
        n = max(0, (a.cuts ?? 0) - (a.swing > every - 0.5 ? 1 : 0));
      // stride：隊友揮劍時規則仍會讓他們移動，腳要照常邁步，不能站定了被拖著滑
      const cut = set[n % set.length](since);
      return [{ ...(a.roots ? stoop(cut) : cut), stride: true }, 60, 0];
    }
  }
  // 衝過去（自己跑去打或救人、Switch 接手、Corin 找到空檔）：壓低身體、劍拖在身後
  if (a.state === 'free' && (a.dashing || a.lunge || a.seek)) return [CHARGE, 13, 0];
  // 往前跑：上身前傾，劍放低到身側，不是舉在面前直挺挺地跑
  if (a.state === 'free' && a.fast) return [RUN, 9, 0];
  if (a.state === 'stun') return [HURT(a.t), 60, 0];
  if (a.state === 'sleep' || a.state === 'gone')
    return act({ ...SLEEP, hy: SLEEP.hy + 0.008 * sin(a.t * 1.5), nod: SLEEP.nod + 0.03 * sin(a.t * 1.5 - 0.6) }, 5);
  if (a.state === 'bound') {
    const [o, r] = base.fighterPose(a, b, CFG);
    return act(o, r);
  }
  return [STANCE, 11, 0];
}
// 從低處往上撥：劍貼著牠的下巴往斜上方推開
const PARRIED_LOW = line(
  [
    [0, { ...GUARD_LOW, hz: 0 }],
    [
      0.05,
      {
        ...GUARD_LOW, hz: 0.08, hy: -0.32, lean: 0.4, twist: 0.26, rx: -0.12, ry: 0.92, rz: 0.6, dx: 0.8, dy: 0.24, dz: 0.4,
        lx: 0.3, ly: 0.86, lz: 0.36, lfz: 0.44,
      },
    ],
    [
      0.2,
      {
        hy: -0.18, hz: 0.06, hyaw: 0.12, lean: 0.2, twist: 0.36, rx: 0, ry: 1.24, rz: 0.46, dx: 0.62, dy: 0.7, dz: 0.24,
        lfz: 0.38, rfz: -0.32, lx: 0.36, ly: 0.94, lz: 0.12,
      },
    ],
    [0.42, {}],
  ],
  'parried-low',
);
export const parried = (t, foe) => (isLow(foe) ? PARRIED_LOW : PARRIED)(t);
export { pose, GUARD, PARRIED };
