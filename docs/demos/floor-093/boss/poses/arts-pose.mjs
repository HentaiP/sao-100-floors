// 團長前三條血的動作（批次 3 起改成時間軸）：每一招都有起手、出劍、收勢，中間不停頓。只管看起來怎麼動，判定在 combat.mjs。
// 時間以「劍落下的那一刻」為 0：負的是前兆，正的是出劍之後。+z 正前方、+x 她的左手邊；dx dy dz 是劍尖方向。
// open 雙翼張開、wrap 往前合、raise 往上抬；air 離地；spin 整個人轉身（弧度）。腳步與各部位先後由 core/motion.mjs 處理。
import { REST } from '../../models/captain.mjs';
import { timeline } from '../../core/motion.mjs';
import { rebound } from '../../core/rebound.mjs';
import { smooth, clamp, sin, cos, PI, min } from '../../core/math.mjs';

const B = {
    open: 0, wrap: 0, raise: 0, re: -0.3, le: -0.35, hz: 0, hyaw: 0, side: 0, nod: 0, look: 0, lfx: 0.14, lfz: 0.2, lfy: 0,
    lfa: 0.15, rfx: -0.15, rfz: -0.2, rfy: 0, rfa: -0.45, air: 0, spin: 0,
  },
  P = o => ({ ...REST, ...B, ...o });
// 站定：劍低低指著對手的腳前，重心在後腳
export const READY = {
  hy: -0.04, hz: -0.02, hyaw: -0.22, lean: 0.05, twist: 0.06, nod: 0.04, rx: -0.33, ry: 0.85, rz: 0.2, dx: -0.06, dy: -0.34,
  dz: 1, lx: 0.3, ly: 0.92, lz: 0.04,
};
// 劍在右後
export const CR = {
  hy: -0.14, hz: -0.09, hyaw: -0.5, lean: 0.1, twist: -0.92, rx: -0.55, ry: 1.12, rz: -0.05, dx: -0.82, dy: 0.02, dz: -0.6,
  lx: 0.14, ly: 1.18, lz: 0.42, lfz: 0.28, rfz: -0.32,
};
// 正前方，劍落下
export const CF = {
  hy: -0.17, hz: 0.09, hyaw: 0.05, lean: 0.28, twist: 0.06, rx: -0.08, ry: 1.1, rz: 0.58, dx: 0, dy: 0, dz: 1, lx: 0.42, ly: 1.04,
  lz: 0, lfz: 0.42, rfz: -0.35,
};
// 劍在左後
export const CL = {
  hy: -0.17, hz: 0.11, hyaw: 0.42, lean: 0.23, twist: 0.94, rx: 0.28, ry: 1.07, rz: 0.36, dx: 1, dy: 0.02, dz: -0.16, lx: 0.46,
  ly: 1.03, lz: -0.28, lfz: 0.4, rfz: -0.34,
};
// 往右掃完
export const ER = {
  ...CR, hz: 0.08, hyaw: -0.36, lean: 0.24, twist: -0.8, rx: -0.57, ry: 1.04, rz: 0.16, dx: -1, dy: -0.04, dz: 0.02, lx: 0.3,
  ly: 1.06, lz: 0.26, lfz: 0.38,
};
// 高舉過頭
export const OH = {
  hy: 0.01, hz: -0.08, hyaw: -0.2, lean: -0.2, twist: -0.22, nod: -0.06, rx: -0.16, ry: 1.8, rz: -0.04, dx: 0.02, dy: 0.5,
  dz: -0.9, lx: 0.2, ly: 1.44, lz: 0.24, lfz: 0.22, rfz: -0.27,
};
// 劈到底
export const LO = {
  hy: -0.31, hz: 0.15, hyaw: 0.1, lean: 0.52, twist: 0.22, rx: 0, ry: 0.7, rz: 0.5, dx: 0.1, dy: -0.74, dz: 0.7, lx: 0.43,
  ly: 0.92, lz: -0.18, lfz: 0.48, rfz: -0.39,
};
// 收劍在耳側，劍尖對準
export const TC = {
  hy: -0.25, hz: -0.15, hyaw: -0.52, lean: 0.12, twist: -0.72, rx: -0.42, ry: 1.24, rz: -0.2, dx: 0.12, dy: -0.03, dz: 1, lx: 0.1,
  ly: 1.26, lz: 0.5, lfz: 0.3, rfz: -0.42,
};
// 送到底
export const TE = {
  hy: -0.33, hz: 0.2, hyaw: 0.24, lean: 0.58, twist: 0.55, rx: 0.03, ry: 1.14, rz: 0.64, dx: 0, dy: -0.01, dz: 1, lx: 0.42, ly: 1,
  lz: -0.42, lfz: 0.58, rfz: -0.46,
};
// 行禮
export const SAL = {
  hy: 0, hyaw: -0.04, lean: -0.03, twist: 0, nod: 0.12, rx: -0.05, ry: 1.2, rz: 0.29, dx: 0.02, dy: 1, dz: 0.06, lx: 0.23,
  ly: 0.79, lz: 0.02, lfx: 0.08, lfz: 0.01, rfx: -0.08, rfz: 0, rfa: -0.2,
};
export const FLY = { lfy: 0.13, lfa: 0.45, lfz: 0.5, rfy: 0.24, rfa: -1.15, rfz: -0.62 },
  HOP = { lfy: 0.1, lfa: 0.3, lfz: 0.26, rfy: 0.16, rfa: -0.9, rfz: -0.4 }; // 貼地衝過去時兩腳離地，不在地上拖
const WIDE = { lfx: 0.3, lfz: 0.22, lfa: 0.5, rfx: -0.28, rfz: -0.22, rfa: -0.5 },
  arc = f => ({
    ...WIDE, hy: -0.25, lean: 0.5, twist: f * 0.45, hyaw: f * 0.12, side: -f * 0.12, nod: 0.32, rx: -0.1 + sin(f) * 0.36,
    ry: 0.68, rz: 0.22 + cos(f) * 0.24, dx: sin(f) * 0.88, dy: -0.52, dz: cos(f) * 0.88, lx: 0.46 - f * 0.1, ly: 1.02, lz: -0.2,
  });

// 份量（層主 2026-12-23）：重招落劍前先抬腳踏穩（lift → plant），劍留在背後到最後一刻才甩出來；落地之後身體再往下沉一截（sink），停一下，才把劍從地上拖起來（DRAG）
const lift = (q, z = 0.06) => ({ ...q, lfz: z, lfy: 0.17, lfa: 0.25 }),
  plant = (q, z = 0.4) => ({ ...q, lfz: z, lfy: 0, lfa: 0.1 }),
  sink = (q, k = 1) => ({
    ...q,
    hy: q.hy - 0.05 * k,
    hz: (q.hz ?? 0) + 0.03 * k,
    lean: q.lean + 0.08 * k,
    nod: (q.nod ?? 0) + 0.08 * k,
    ry: q.ry - 0.05 * k, rz: q.rz + 0.02 * k, ly: q.ly - 0.05 * k,
  });
const DRAG = {
  hy: -0.13, hz: -0.01, hyaw: -0.08, lean: 0.24, twist: -0.12, nod: 0.16, rx: -0.26, ry: 0.76, rz: 0.2, dx: -0.22, dy: -0.66,
  dz: 0.66, lx: 0.31, ly: 0.88, lz: 0.02, lfz: 0.3, rfz: -0.3,
};
// 直劈落地之後
const SMASH = [
  [0, CF],
  [0.05, LO],
  [0.13, sink(LO, 1.35)],
  [0.3, { ...LO, hy: -0.3, lean: 0.54 }],
  [0.56, { ...LO, hy: -0.26, lean: 0.44, nod: 0.22 }],
  [0.86, DRAG],
  [1.16, READY],
];

// open 是這條血平常的雙翼張開量，會加在每一格上；w: 這一格自己指定雙翼
// 整圈轉身：重心收在左腳上，右腳離地帶過去。兩腳都貼著地轉會像在冰上滑
const AXIS = { lfx: 0.05, lfz: 0.03, rfx: -0.16, rfz: -0.18, rfy: 0.2 };
const LIST = o => ({
  refuse: [
    [-1.2, READY],
    [-0.96, arc(-1.25)],
    [-0.62, arc(0)],
    [-0.36, arc(1.2)],
    [-0.15, { ...CL, hy: -0.27, hz: -0.05, lean: 0.3, ry: 0.92, dy: -0.14, lfz: 0.34 }],
    [0, { ...CF, ...WIDE, hy: -0.2, lfz: 0.38 }],
    [0.06, { ...ER, ...WIDE, lfz: 0.36 }],
    [0.14, { ...ER, ...WIDE, hy: -0.27, hz: 0.13, hyaw: -0.46, lean: 0.32, twist: -1, lfz: 0.36, dz: -0.2 }],
    [0.34, { ...ER, ...WIDE, hy: -0.23, lfz: 0.34, lean: 0.26, dy: -0.2 }],
    [0.62, { ...DRAG, twist: -0.6, rx: -0.5, dx: -0.62, dz: 0.36 }],
    [1.02, READY],
  ],
  salute: [
    [-1.5, READY],
    [-1.22, SAL],
    [-0.95, { ...SAL, ry: 1.22 }],
    [-0.58, { ...SAL, ry: 1.24, nod: 0.08 }],
    [-0.44, lift({ ...OH, lean: -0.06, ry: 1.6, dz: -0.3, dy: 0.95 })],
    [-0.32, plant({ ...OH, hy: -0.13, hz: -0.1, lean: -0.22, ry: 1.72, dz: -0.9, dy: 0.4 })],
    [-0.14, plant({ ...OH, hy: -0.13, hz: -0.05, lean: -0.31, ry: 1.76, dz: -1, dy: 0.16 })],
    ...SMASH,
  ],
  wing: [
    [-1, READY],
    [
      -0.72,
      {
        ...READY, open: 0.8, wrap: 0.3, lean: -0.12, twist: 0, lx: 0.5, ly: 1.2, lz: 0.1, rx: -0.52, ry: 1.06, dx: -0.5, dy: -0.5,
        dz: 0.6,
      },
    ],
    [
      -0.3,
      {
        ...READY, hy: -0.1, open: 0.92, wrap: 1.3, lean: 0.12, twist: 0, nod: 0.25, lx: 0.24, ly: 1.12, lz: 0.34, rx: -0.3,
        ry: 1.04, rz: 0.26, dx: -0.1, dy: -0.7, dz: 0.6,
      },
    ],
    [
      -0.1,
      {
        ...READY, hy: -0.15, open: 0.92, wrap: 1.5, lean: 0.2, twist: 0, nod: 0.3, lx: 0.16, ly: 1.12, lz: 0.4, rx: -0.24,
        ry: 1.04, rz: 0.34, dx: 0, dy: -0.8, dz: 0.6,
      },
    ],
    [
      0.04,
      {
        hy: -0.12, hz: 0.08, open: 1, wrap: -0.35, raise: 0.22, lean: 0.36, twist: 0, nod: -0.1, lx: 0.54, ly: 1.12, lz: 0.06,
        rx: -0.56, ry: 1.1, rz: 0.02, dx: -0.6, dy: -0.4, dz: 0.5, lfz: 0.34, rfz: -0.28,
      },
    ],
    [
      0.2,
      {
        hy: -0.1, hz: 0.06, open: 1, wrap: -0.5, raise: 0.16, lean: 0.3, twist: 0, nod: -0.06, lx: 0.52, ly: 1.08, lz: 0.04,
        rx: -0.54, ry: 1.06, rz: 0, dx: -0.6, dy: -0.5, dz: 0.5, lfz: 0.32, rfz: -0.26,
      },
    ],
  ],
  dash: [
    [-1.1, READY],
    [-0.7, { ...TC, hy: -0.3, lean: 0.5, open: 0.6, wrap: -0.7, raise: 0.2, ry: 0.98 }],
    [
      -0.14,
      { ...TC, hy: -0.4, hz: -0.18, lean: 0.66, open: 0.55, wrap: -1.1, raise: 0.32, ry: 0.9, rz: -0.26, lfz: 0.34, rfz: -0.48 },
    ],
    [0.02, { ...TE, ...FLY, lean: 0.8, open: 0.45, wrap: -1.2, raise: 0.25, air: 1 }],
    [0.24, { ...TE, ...FLY, lean: 0.78, open: 0.5, wrap: -1.1, raise: 0.2, air: 1 }],
    [0.34, { ...TE, hy: -0.36, lean: 0.5, open: 0.6, wrap: -0.4, air: 0 }],
  ],
  roots: [
    [-1.3, READY],
    [
      -1.02,
      {
        hy: 0.02, lean: -0.12, twist: 0, nod: 0.1, rx: -0.06, ry: 1.52, rz: 0.3, dx: 0.02, dy: -1, dz: 0.04, lx: 0.06, ly: 1.44,
        lz: 0.3, open: 0.6, raise: 0.2, lfx: 0.2, rfx: -0.2, lfz: 0.04, rfz: -0.06,
      },
    ],
    [
      -0.8,
      {
        hy: -0.2, lean: 0.38, twist: 0, nod: 0.4, rx: -0.04, ry: 0.9, rz: 0.36, dx: 0.02, dy: -1, dz: 0.06, lx: 0.05, ly: 0.82,
        lz: 0.36, open: 0.5, raise: 0, lfx: 0.22, rfx: -0.22, lfz: 0.02, rfz: -0.12,
      },
    ],
    [
      -0.5,
      {
        hy: -0.2, lean: 0.36, twist: 0, nod: 0.36, rx: -0.04, ry: 0.92, rz: 0.36, dx: 0.02, dy: -1, dz: 0.06, lx: 0.05, ly: 0.84,
        lz: 0.36, open: 0.62, raise: 0.12, lfx: 0.22, rfx: -0.22, lfz: 0.02, rfz: -0.12,
      },
    ],
    [
      -0.16,
      {
        hy: 0.02, hz: -0.05, lean: -0.16, twist: 0, nod: -0.05, rx: -0.05, ry: 1.6, rz: 0.26, dx: 0.02, dy: -1, dz: 0.06,
        lx: 0.06, ly: 1.52, lz: 0.26, open: 0.95, raise: 0.5, lfx: 0.22, rfx: -0.22, lfz: 0.04, rfz: -0.12,
      },
    ],
    [
      0.02,
      {
        hy: -0.36, hz: 0.05, lean: 0.56, twist: 0, nod: 0.5, rx: -0.03, ry: 0.76, rz: 0.46, dx: 0.02, dy: -1, dz: 0.06, lx: 0.05,
        ly: 0.68, lz: 0.44, open: 1, raise: 0.1, wrap: 0.25, lfx: 0.26, rfx: -0.26, lfz: 0.1, rfz: -0.2,
      },
    ],
    [
      0.12,
      {
        hy: -0.42, hz: 0.06, lean: 0.64, twist: 0, nod: 0.58, rx: -0.03, ry: 0.69, rz: 0.48, dx: 0.02, dy: -1, dz: 0.06, lx: 0.05,
        ly: 0.61, lz: 0.46, open: 1, raise: 0.34, lfx: 0.26, rfx: -0.26, lfz: 0.1, rfz: -0.2,
      },
    ],
    [
      0.44,
      {
        hy: -0.36, lean: 0.52, twist: 0, nod: 0.46, rx: -0.04, ry: 0.78, rz: 0.42, dx: 0.02, dy: -1, dz: 0.06, lx: 0.06, ly: 0.7,
        lz: 0.4, open: 0.85, raise: 0.18, lfx: 0.24, rfx: -0.24, lfz: 0.08, rfz: -0.18,
      },
    ],
    [0.8, { ...DRAG, open: 0.7 }],
    [1.2, READY],
  ],
  echo: [
    [-1.3, READY],
    [
      -0.72,
      { ...OH, ry: 1.56, rx: -0.42, rz: 0.06, dy: 0.85, dz: -0.1, twist: -0.5, hyaw: -0.3, lean: 0.02, open: 0.8, raise: 0.2 },
    ],
    [
      -0.14,
      {
        ...OH, ry: 1.66, rx: -0.44, rz: -0.02, dy: 0.66, dz: -0.62, twist: -0.74, hyaw: -0.42, lean: -0.08, open: 0.85,
        raise: 0.3,
      },
    ],
    [0, { ...CF, open: 0.9 }],
    [0.05, { ...LO, hyaw: 0.3, twist: 0.66, rx: 0.2, dx: 0.72, open: 0.9 }],
    [0.14, sink({ ...LO, hyaw: 0.36, twist: 0.8, rx: 0.26, dx: 0.86, dz: 0.4, open: 0.9 }, 1.1)],
    [0.36, { ...LO, hy: -0.28, hyaw: 0.28, twist: 0.66, rx: 0.22, dx: 0.8, dz: 0.4, open: 0.8 }],
    [0.66, { ...DRAG, twist: 0.3, rx: 0.06, dx: 0.5, open: 0.7 }],
    [1.05, READY],
  ],
  shadow: [
    [-0.66, { ...CR, ry: 1.46, dy: 0.62, dz: -0.4, dx: -0.6, open: 0.9, raise: 0.3 }],
    [-0.13, { ...CR, hz: -0.13, ry: 1.56, dy: 0.62, dz: -0.72, dx: -0.4, twist: -1.05, open: 1, raise: 0.36, lean: -0.02 }],
    [0, { ...CF, open: 0.9 }],
    [0.05, { ...LO, hyaw: 0.34, twist: 0.74, rx: 0.22, dx: 0.86, dz: 0.3, open: 0.9 }],
    [0.14, sink({ ...LO, hyaw: 0.42, twist: 0.9, rx: 0.28, dx: 0.95, dz: 0.05, open: 0.9 }, 1.3)],
    [0.4, { ...LO, hy: -0.29, hyaw: 0.3, twist: 0.72, rx: 0.24, dx: 0.9, dz: 0.1, open: 0.8 }],
    [0.72, { ...DRAG, twist: 0.3, rx: 0.06, dx: 0.5, open: 0.7 }],
    [1.1, READY],
  ],
  embrace: [
    [-1.5, READY],
    [
      -1.1,
      {
        hy: -0.02, lean: -0.14, twist: 0, nod: -0.16, rx: -0.62, ry: 1.22, rz: 0.08, dx: -0.75, dy: -0.5, dz: 0.4, lx: 0.62,
        ly: 1.24, lz: 0.08, open: 1, raise: 0.3, lfz: 0.1, rfz: -0.1,
      },
    ],
    [
      -0.7,
      {
        hy: -0.02, lean: -0.08, twist: 0, nod: -0.08, rx: -0.58, ry: 1.2, rz: 0.14, dx: -0.7, dy: -0.5, dz: 0.4, lx: 0.56,
        ly: 1.22, lz: 0.14, open: 1, raise: 0.24, lfz: 0.1, rfz: -0.1,
      },
    ],
    [
      -0.06,
      {
        hy: -0.05, lean: 0.12, twist: 0, nod: 0.3, rx: -0.32, ry: 1.12, rz: 0.32, dx: -0.25, dy: -0.7, dz: 0.4, lx: 0.26,
        ly: 1.16, lz: 0.34, open: 0.9, raise: 0.04, lfz: 0.08, rfz: -0.08,
      },
    ],
    [
      0.1,
      {
        hy: -0.08, lean: 0.24, twist: 0, nod: 0.52, rx: -0.2, ry: 1.14, rz: 0.36, dx: -0.1, dy: -1, dz: 0.12, lx: 0.08, ly: 1.2,
        lz: 0.36, open: 0.3, raise: -0.05, lfz: 0.06, rfz: -0.06,
      },
    ],
    [
      0.5,
      {
        hy: -0.07, lean: 0.2, twist: 0, nod: 0.44, rx: -0.22, ry: 1.12, rz: 0.34, dx: -0.1, dy: -1, dz: 0.14, lx: 0.1, ly: 1.16,
        lz: 0.34, open: 0.35, raise: -0.02, lfz: 0.06, rfz: -0.06,
      },
    ],
    [1.2, READY],
  ],
  aurora: [
    [-1.6, READY],
    [-1.12, { ...OH, ry: 1.74, dz: -0.2, dy: 1, lx: 0.1, ly: 1.7, lz: 0.12, open: 1, raise: 0.4, lean: -0.1 }],
    [-0.66, lift({ ...OH, ry: 1.8, lx: 0.1, ly: 1.75, lz: 0.08, dz: -0.4, dy: 0.9, open: 1, raise: 0.5, lean: -0.14 })],
    [
      -0.5,
      plant(
        { ...OH, hy: -0.14, ry: 1.72, lx: 0.1, ly: 1.66, lz: 0.06, dz: -0.8, dy: 0.6, open: 1, raise: 0.5, lean: -0.24 },
        0.42,
      ),
    ],
    [
      -0.16,
      plant(
        { ...OH, hy: -0.15, ry: 1.76, lx: 0.1, ly: 1.68, lz: 0.02, dz: -1, dy: 0.2, open: 1, raise: 0.56, lean: -0.33 },
        0.42,
      ),
    ],
    [0, { ...CF, dy: 0.1, lfz: 0.52, open: 1, wrap: -0.2 }],
    [0.06, { ...LO, lfz: 0.52, lx: 0.12, ly: 0.72, lz: 0.46, open: 1, wrap: -0.45 }],
    [0.17, sink({ ...LO, lfz: 0.52, lx: 0.12, ly: 0.7, lz: 0.46, open: 1, wrap: -0.5 }, 1.7)],
    [0.45, { ...LO, lfz: 0.52, hy: -0.34, lx: 0.14, ly: 0.7, lz: 0.44, open: 0.95, wrap: -0.3 }],
    [0.9, { ...DRAG, open: 0.8 }],
  ],
  // —— 批次 3 ——
  triple: [
    [-0.95, READY],
    [-0.6, { ...CR, twist: -0.7 }],
    [-0.12, { ...CR, hz: -0.12, twist: -1, dz: -0.72 }],
    [0, CF],
    [0.05, CL],
    [0.16, { ...CL, dz: -0.3, dy: 0.12, ry: 1.12 }],
  ],
  triple2: [
    [-0.5, { ...CL, dz: -0.3, dy: 0.12, ry: 1.12 }],
    [-0.14, { ...CL, hy: -0.2, twist: 1.02, dz: -0.5, dy: 0.14, ry: 1.14, lfz: 0.3 }],
    [0, { ...CF, twist: -0.04 }],
    [0.05, ER],
    [0.16, { ...ER, dy: 0.16, dz: -0.2, ry: 1.16 }],
  ],
  triple3: [
    [-0.8, { ...ER, dy: 0.16, dz: -0.2, ry: 1.16 }],
    [-0.5, lift({ ...OH, ry: 1.68, lean: -0.08, dz: -0.4, dy: 0.9 })],
    [-0.34, plant({ ...OH, hy: -0.13, hz: -0.1, lean: -0.24, ry: 1.72, dz: -0.95, dy: 0.42 })],
    [-0.13, plant({ ...OH, hy: -0.13, hz: -0.05, lean: -0.31, ry: 1.76, dz: -1, dy: 0.16 })],
    ...SMASH,
  ],
  spin: [
    [-0.9, READY],
    [-0.5, { ...CL, hy: -0.26, ry: 0.98, dz: -0.4, open: o * 0.6 }],
    [-0.1, { ...CL, hy: -0.37, hyaw: 0.56, twist: 1.08, ry: 0.92, dz: -0.6, lfz: 0.26, rfz: -0.26, open: o * 0.5 }],
    // 判定的那一刻，劍正好掃過正前方：腰先帶、人跟著轉。原本這時劍已經轉到背後，過 0.07 秒才又掃回來（tools/lab/contact.mjs）
    [
      0,
      {
        ...CF, hy: -0.3, lean: 0.24, hyaw: 0.3, twist: 0.56, dx: 0.6, dy: 0, dz: 0.8, rx: 0.12, rz: 0.52, spin: -PI * 0.2,
        ...AXIS, rfz: -0.2, rfy: 0.1,
      },
    ],
    [0.1, { ...CF, hy: -0.26, lean: 0.2, twist: 0.1, spin: -PI * 0.98, ...AXIS }],
    [0.2, { ...ER, hy: -0.26, spin: -PI * 1.8, ...AXIS, lfz: 0.1, rfz: -0.24, rfy: 0.08 }],
    [0.27, { ...ER, hy: -0.3, spin: -PI * 2, lfz: 0.36, rfz: -0.32 }],
    [0.35, { ...ER, hy: -0.34, hyaw: -0.5, twist: -1, lean: 0.32, spin: -PI * 2, lfz: 0.38, rfz: -0.34 }],
    [0.56, { ...ER, hy: -0.26, dy: -0.3, spin: -PI * 2, lfz: 0.36, rfz: -0.32 }],
    [1, { ...READY, spin: -PI * 2 }],
  ],
  rush: [
    [-0.9, READY],
    [-0.5, { ...TC, open: o * 0.8, wrap: -0.3 * o }],
    [-0.2, { ...TC, hy: -0.4, hz: -0.22, lean: 0.34, ry: 1.06, rz: -0.28, rfz: -0.5, open: o, wrap: -0.7 * o }],
    [-0.1, { ...TC, ...FLY, hy: -0.33, hz: 0.02, lean: 0.56, ry: 1.1, rz: 0.02, air: 1, open: o, wrap: -0.8 * o }],
    [0, { ...TE, lfy: 0.05, air: 0.6, open: o * 0.8, wrap: -0.6 * o }],
    [0.1, TE],
    [0.18, { ...TE, hy: -0.42, hz: 0.23, lean: 0.66, rz: 0.68, lfz: 0.6 }],
    [0.4, { ...TE, hy: -0.32, lean: 0.52 }],
    [0.68, { ...DRAG, hy: -0.18 }],
    [1.05, READY],
  ],
  stance: [
    [-1.75, READY],
    [
      -1.44,
      {
        ...SAL, hy: -0.08, hz: -0.02, hyaw: -0.3, twist: 0.16, nod: 0.04, rx: -0.02, ry: 1.12, rz: 0.42, dx: 0.06, dy: 1,
        dz: -0.02, lx: 0.12, ly: 1.2, lz: 0.4, lfz: 0.2, rfz: -0.22, rfx: -0.14, lfx: 0.12,
      },
    ],
    [
      -0.8,
      {
        ...SAL, hy: -0.1, hz: -0.03, hyaw: -0.32, twist: 0.16, nod: 0.06, rx: -0.02, ry: 1.13, rz: 0.41, dx: 0.04, dy: 1,
        dz: -0.04, lx: 0.12, ly: 1.22, lz: 0.39, lfz: 0.2, rfz: -0.22, rfx: -0.14, lfx: 0.12,
      },
    ],
    [
      0,
      {
        ...SAL, hy: -0.08, hz: -0.02, hyaw: -0.3, twist: 0.14, nod: 0.08, rx: -0.02, ry: 1.12, rz: 0.42, dx: 0.06, dy: 1, dz: 0,
        lx: 0.12, ly: 1.2, lz: 0.4, lfz: 0.2, rfz: -0.22, rfx: -0.14, lfx: 0.12,
      },
    ],
    [0.4, { ...READY, lean: 0.16, nod: 0.3, ry: 0.8, dy: -0.8, dz: 0.6, lx: 0.24, ly: 0.8, lz: 0.1, hy: -0.05 }],
    [1.2, { ...READY, lean: 0.14, nod: 0.26, ry: 0.8, dy: -0.8, dz: 0.6, lx: 0.24, ly: 0.8, lz: 0.1, hy: -0.05 }],
    [1.6, READY],
  ],
  riposte: [
    [-0.85, { ...CL, hz: -0.06, lean: -0.08, twist: 0.5, ry: 1.4, rx: 0.1, dy: 0.7, dz: 0.3 }],
    [-0.66, { ...OH, twist: 0.1, dx: 0.5, dz: -0.3, dy: 0.7 }],
    [-0.42, lift({ ...CR, ry: 1.38, dy: 0.55, dz: -0.6, twist: -0.8 })],
    [-0.28, plant({ ...CR, hz: -0.12, ry: 1.36, dy: 0.46, dz: -0.76, twist: -0.95 })],
    [-0.12, plant({ ...CR, hz: -0.14, ry: 1.32, dy: 0.34, dz: -0.92, twist: -1.1 })],
    [0, { ...CF, hz: 0.15, dy: 0.04, lfz: 0.46 }],
    [0.05, { ...CL, dy: -0.3, ry: 0.94, hy: -0.24, lfz: 0.46 }],
    [0.14, sink({ ...CL, hyaw: 0.52, twist: 1.06, dy: -0.42, dz: -0.36, ry: 0.92, hy: -0.25, lfz: 0.46 }, 1.1)],
    [0.38, { ...CL, dy: -0.4, ry: 0.88, hy: -0.26, lfz: 0.46 }],
    [0.68, { ...DRAG, twist: 0.4, rx: 0.1, dx: 0.56 }],
    [1.08, READY],
  ],
  flurry: [
    [-0.95, READY],
    [-0.55, { ...CR, twist: -0.7, open: o * 0.8 }],
    [-0.12, { ...CR, twist: -1, dz: -0.7, open: o * 0.8 }],
    [0, CF],
    [0.05, CL],
    [0.16, { ...CL, dz: -0.34 }],
  ],
  flurry2: [
    [-0.42, { ...CL, dz: -0.34 }],
    [-0.13, { ...CL, twist: 1, dz: -0.5, dy: 0.1, lfz: 0.28 }],
    [0, { ...CF, twist: -0.04 }],
    [0.05, ER],
    [0.16, { ...ER, dy: -0.24, dz: -0.3, ry: 0.92 }],
  ],
  flurry3: [
    [-0.42, { ...ER, dy: -0.24, dz: -0.3, ry: 0.92 }],
    [-0.13, { ...CR, hy: -0.26, ry: 0.8, dy: -0.55, dz: -0.5, dx: -0.7 }],
    [0, { ...CF, dy: 0.12 }],
    [0.05, { ...CL, hy: -0.06, lean: 0.06, ry: 1.52, dy: 0.66, dx: 0.72 }],
    [0.16, { ...CL, hy: -0.05, lean: 0.02, ry: 1.56, dy: 0.66, dz: -0.36, dx: 0.66 }],
  ],
  flurry4: [
    [-0.36, { ...CL, hy: -0.05, lean: 0.02, ry: 1.56, dy: 0.66, dz: -0.36, dx: 0.66 }],
    [-0.12, { ...CL, hy: -0.04, lean: -0.04, ry: 1.62, dy: 0.6, dz: -0.56, dx: 0.6, lfz: 0.3 }],
    [0, { ...CF, twist: -0.06 }],
    [0.05, { ...ER, hy: -0.3, lean: 0.4, ry: 0.74, dy: -0.6, dz: 0.3, dx: -0.76 }],
    [0.16, { ...ER, hy: -0.29, lean: 0.36, ry: 0.78, dy: -0.4, dz: 0.5, dx: -0.7 }],
  ],
  flurry5: [
    [-0.92, { ...ER, hy: -0.29, lean: 0.36, ry: 0.78, dy: -0.4, dz: 0.5, dx: -0.7 }],
    [-0.62, { ...TC, open: o }],
    [-0.44, lift({ ...TC, hz: -0.18, open: o }, 0.1)],
    [-0.32, plant({ ...TC, hy: -0.3, hz: -0.2, rfz: -0.48, open: Math.min(1, o + 0.3), raise: 0.2 }, 0.4)],
    [
      -0.14,
      {
        ...TC,
        hy: -0.36, hz: -0.23, rz: -0.3, twist: -0.94, lean: 0.06, lfz: 0.4, rfz: -0.5,
        open: Math.min(1, o + 0.3),
        raise: 0.2,
      },
    ],
    [0, { ...TE, hz: 0.12, rz: 0.5, open: o }],
    [0.06, { ...TE, hz: 0.21 }],
    [0.15, { ...TE, hy: -0.42, hz: 0.23, lean: 0.66, rz: 0.68, lfz: 0.6 }],
    [0.42, { ...TE, hy: -0.33, hz: 0.22, lean: 0.54 }],
    [0.8, { ...DRAG, hy: -0.18 }],
    [1.25, READY],
  ],
  fall: [
    [-1.5, READY],
    [
      -1.18,
      {
        ...READY, hy: -0.42, lean: 0.46, nod: 0.1, rx: -0.4, ry: 0.7, rz: -0.1, dx: -0.4, dy: -0.3, dz: -0.8, lx: 0.4, ly: 0.74,
        lz: -0.1, lfz: 0.26, rfz: -0.3, open: 0.7, wrap: -0.3, raise: 0.5,
      },
    ],
    [
      -1,
      {
        hy: 0.04, lean: -0.06, nod: 0.3, twist: -0.1, rx: -0.34, ry: 1.7, rz: 0.1, dx: -0.1, dy: 0.9, dz: -0.3, lx: 0.3, ly: 1.6,
        lz: 0.16, lfx: 0.1, lfz: 0.12, rfx: -0.12, rfz: -0.42, open: 1, raise: -0.5, air: 1,
      },
    ],
    [
      -0.62,
      {
        hy: 0.02, lean: 0.1, nod: 0.55, twist: -0.1, rx: -0.12, ry: 1.82, rz: 0.06, dx: 0, dy: 0.7, dz: -0.7, lx: 0.04, ly: 1.76,
        lz: 0.06, lfx: 0.12, lfz: 0.3, rfx: -0.12, rfz: -0.36, open: 1, raise: 0.6, air: 1,
      },
    ],
    [
      -0.2,
      {
        hy: -0.04, lean: 0.34, nod: 0.5, twist: 0, rx: -0.1, ry: 1.8, rz: 0.16, dx: 0, dy: 0.5, dz: -0.9, lx: 0.02, ly: 1.72,
        lz: 0.16, lfx: 0.14, lfz: 0.34, rfx: -0.12, rfz: -0.44, open: 0.9, wrap: -0.8, raise: 0.7, air: 1,
      },
    ],
    [
      0,
      {
        hy: -0.44, hz: 0.06, lean: 0.56, nod: 0.3, twist: 0.06, rx: -0.02, ry: 0.74, rz: 0.58, dx: 0, dy: -0.8, dz: 0.6, lx: 0.04,
        ly: 0.66, lz: 0.52, lfx: 0.16, lfz: 0.44, rfx: -0.14, rfz: -0.42, open: 0.9, wrap: 0.4, raise: -0.1, air: 0.1,
      },
    ],
    [
      0.16,
      {
        hy: -0.48, hz: 0.04, lean: 0.62, nod: 0.4, twist: 0.06, rx: -0.02, ry: 0.68, rz: 0.54, dx: 0, dy: -0.94, dz: 0.34,
        lx: 0.04, ly: 0.6, lz: 0.48, lfx: 0.16, lfz: 0.42, rfx: -0.14, rfz: -0.42, open: 0.6, wrap: 0.2, raise: 0,
      },
    ],
    [
      0.8,
      {
        hy: -0.44, hz: 0, lean: 0.54, nod: 0.44, twist: 0.04, rx: -0.03, ry: 0.7, rz: 0.5, dx: 0, dy: -0.96, dz: 0.28, lx: 0.06,
        ly: 0.6, lz: 0.44, lfx: 0.16, lfz: 0.4, rfx: -0.14, rfz: -0.4, open: 0.4,
      },
    ],
    [
      1.35,
      {
        hy: -0.2, hz: -0.04, lean: 0.2, nod: 0.2, twist: -0.2, rx: -0.3, ry: 0.94, rz: 0.3, dx: -0.1, dy: -0.7, dz: 0.7, lx: 0.3,
        ly: 0.86, lz: 0.1,
      },
    ],
    [1.8, READY],
  ],
  cross: [
    [-1.15, READY],
    [-0.85, { ...CR, hy: -0.26, lean: 0.5, twist: -0.7, ry: 0.96, dy: -0.2, dz: -0.9, ...HOP, air: 1, open: o, wrap: -0.6 * o }],
    [-0.5, { ...CR, hy: -0.24, lean: 0.4, ry: 1.02, dy: -0.1, dz: -0.9, ...HOP, lfy: 0.04, air: 0.7, open: o, wrap: -0.3 * o }],
    [
      -0.12,
      { ...CR, hy: -0.34, hz: -0.14, lean: 0.4, twist: -1, ry: 1, dz: -0.8, lfz: 0.34, rfz: -0.44, open: o, wrap: -0.7 * o },
    ],
    [0.02, { ...CF, ...FLY, hy: -0.28, lean: 0.62, air: 1, open: o, wrap: -1 * o }],
    [0.16, { ...CL, ...FLY, hy: -0.28, lean: 0.54, air: 1, open: o, wrap: -0.9 * o }],
    [0.28, { ...CL, ...HOP, hy: -0.3, lean: 0.4, air: 0.7, open: o, wrap: -0.4 * o }],
  ],
  cross2: [
    [-0.62, { ...CL, ...HOP, hy: -0.3, lean: 0.36, air: 0.8, open: o, wrap: -0.4 * o }],
    [
      -0.34,
      {
        ...CL, hy: -0.24, side: 0.2, lean: 0.34, twist: 0.8, dz: -0.5, air: 1, lfx: 0.3, lfz: 0.16, lfy: 0.12, lfa: 0.2,
        rfx: -0.34, rfz: -0.1, rfy: 0.16, rfa: -0.7, open: o, wrap: -0.3 * o,
      },
    ],
    [-0.1, { ...CL, hy: -0.34, lean: 0.4, twist: 1.02, dz: -0.6, air: 0.1, open: o, wrap: -0.7 * o }],
    [0.02, { ...CF, ...FLY, hy: -0.28, lean: 0.62, air: 1, open: o, wrap: -1 * o }],
    [0.16, { ...ER, ...FLY, hy: -0.28, lean: 0.54, air: 1, open: o, wrap: -0.9 * o }],
    [0.3, { ...ER, hy: -0.36, lean: 0.36, open: o, wrap: -0.3 * o }],
  ],
});
const made = {},
  lines = bar =>
    (made[bar] ??= (() => {
      const o = bar ? 0.62 : 0,
        L = LIST(o),
        r = {};
      for (const k in L)
        r[k] = timeline(
          L[k].map(([t, q]) => [t, P({ open: o, raise: bar ? 0.05 : 0, ...q })]),
          k,
        );
      return r;
    })());
export const ready = bar => P({ ...READY, open: bar ? 0.62 : 0, raise: bar ? 0.05 : 0 });

// 落櫻斬：前兆完全不動，不能洩漏方向；出劍時沿著縫的角度劃過整個身體
function petal(b) {
  const a = b.petal?.ang ?? 0,
    x = cos(a),
    y = sin(a),
    t = b.state === 'strike' ? b.t : 0.2 + b.t,
    s =
      -1 +
      2 *
        smooth(b.met && b.state === 'strike' ? min(t, 0.055) / 0.11 - 0.2 * sin(PI * 0.62 * clamp((t - 0.09) / 0.19)) : t / 0.11),
    rest = smooth((t - 0.42) / 0.55),
    after = Math.sin(PI * clamp((t - 0.1) / 0.34)) * 0.06,
    r = ready(b.bar),
    up = 1 - s * s,
    o = P({
      open: 0.9, hy: -0.16 - 0.06 * up - after, hz: 0.1 + after * 0.5, lean: 0.3 + after * 1.4, hyaw: 0.3 * x * s,
      twist: 0.8 * x * s, rx: -0.12 + x * 0.4 * s, ry: 1.12 + y * 0.42 * s, rz: 0.4 + 0.2 * up, dx: x * s * 0.95,
      dy: y * s * 0.95 - 0.03, dz: 0.16 + 0.84 * up, lx: 0.44, ly: 1.1, lz: -0.1, lfz: 0.4, rfz: -0.34,
    });
  for (const k in o) if (k in r) o[k] += (r[k] - o[k]) * rest;
  o.exact = 'petal';
  o.act = 1;
  o.blend = 60;
  return o;
}
// 被彈開：劍盪高、上身後仰、後腳撐住；破綻長的話劍尖點地喘一口氣，最後半秒收回架式
const HURT = {
  base: [
    [0, { ...CF, dy: 0.5, ry: 1.3 }],
    [
      0.09,
      {
        hy: -0.08, hz: -0.14, hyaw: -0.3, lean: -0.34, side: -0.12, twist: -0.5, nod: -0.2, rx: -0.6, ry: 1.46, rz: -0.04,
        dx: -0.6, dy: 0.7, dz: -0.4, lx: 0.5, ly: 1.22, lz: 0.16, lfz: 0.24, rfz: -0.4,
      },
    ],
    [
      0.25,
      {
        hy: -0.2, hz: -0.13, hyaw: -0.28, lean: -0.02, side: -0.09, twist: -0.44, nod: 0.1, rx: -0.54, ry: 1.02, rz: 0.02,
        dx: -0.72, dy: -0.42, dz: 0.2, lx: 0.35, ly: 1.05, lz: 0.3, lfz: 0.22, rfz: -0.44,
      },
    ],
    [
      0.5,
      {
        hy: -0.23, hz: -0.06, hyaw: -0.24, lean: 0.22, side: -0.04, twist: -0.32, nod: 0.26, rx: -0.44, ry: 0.8, rz: 0.14,
        dx: -0.4, dy: -0.74, dz: 0.52, lx: 0.2, ly: 0.92, lz: 0.34, lfz: 0.27, rfz: -0.38,
      },
    ],
    [
      0.74,
      {
        hy: -0.2, hz: -0.04, hyaw: -0.22, lean: 0.17, side: -0.03, twist: -0.26, nod: 0.2, rx: -0.42, ry: 0.83, rz: 0.16,
        dx: -0.36, dy: -0.7, dz: 0.6, lx: 0.22, ly: 0.94, lz: 0.3, lfz: 0.26, rfz: -0.36,
      },
    ],
  ],
  long: [
    [
      0.98,
      {
        hy: -0.3, hz: 0, hyaw: -0.1, lean: 0.44, twist: -0.06, nod: 0.5, rx: -0.18, ry: 0.84, rz: 0.42, dx: 0, dy: -1, dz: 0.1,
        lx: 0.2, ly: 0.66, lz: 0.36, lfx: 0.18, lfz: 0.3, rfx: -0.18, rfz: -0.32,
      },
    ],
    [
      1.7,
      {
        hy: -0.27, hz: 0, hyaw: -0.1, lean: 0.38, twist: -0.04, nod: 0.44, rx: -0.18, ry: 0.86, rz: 0.42, dx: 0, dy: -1, dz: 0.1,
        lx: 0.2, ly: 0.7, lz: 0.34, lfx: 0.18, lfz: 0.3, rfx: -0.18, rfz: -0.32,
      },
    ],
  ],
};
const hurtLine = {};
const hurt = (b, long) =>
  (hurtLine[`${b.bar}${long}`] ??= timeline(
    [...HURT.base, ...(long ? HURT.long : [])].map(([t, q]) => [t, P({ open: b.bar ? 0.75 : 0.1, raise: 0.1, ...q })]),
    'hurt' + long,
  ));

const SD = k =>
  k === 'stance' ? 0 : ['dash', 'rush', 'cross', 'cross2'].includes(k) ? 0.28 : /^(triple2?|flurry[234]?)$/.test(k) ? 0.16 : 0.2; // 出劍狀態多長（和 combat.mjs 相同）
const AFTER = { aurora: 0.72, wing: 0.3, dash: 0.3, cross2: 0.3 };
// 回傳 [姿勢, 速率]；不歸這裡管就回傳 null
// 從身邊衝過去、或不是用劍打的招
const PASSING = ['dash', 'cross', 'cross2', 'wing', 'roots', 'embrace', 'stance'];
export function artPose(b) {
  const k = b.move,
    L = lines(b.bar),
    T = L[k],
    st = b.state;
  if (st === 'move') return [ready(b.bar), 9];
  if (st === 'stagger') {
    const long = b.dur > 1.8,
      left = b.dur - b.t;
    return left < 0.45 ? [{ ...ready(b.bar), act: 1 }, 7] : [hurt(b, long)(b.t), 60];
  }
  if (k === 'petal')
    return st === 'tele'
      ? [ready(b.bar), 9]
      : st === 'strike' || (st === 'recover' && b.t < 0.95 && !b.met)
        ? [petal(b), 60]
        : [ready(b.bar), 8];
  if (!T) return null;
  // 光熄滅時貼地疾走，腳步交給 core/motion.mjs
  if (st === 'tele') {
    if (k === 'shadow' && b.dur - b.t > 0.66)
      return [P({ open: 0.3, hy: -0.12, lean: 0.4, twist: -0.2, rx: -0.42, ry: 0.9, rz: -0.1, dx: -0.3, dy: -0.2, dz: -1 }), 14];
    return [T(b.t - b.dur), 60];
  }
  // 被擋住：劍停在對方的劍上彈回去，接著直接收回架式，不把剩下的半劍揮完。衝過身邊的招不停
  const met = b.met && !PASSING.includes(k);
  if (st === 'strike') return [met ? rebound(T, b.t) : T(b.t), 60];
  if (met && (st === 'recover' || st === 'link')) return [{ ...ready(b.bar), act: 1 }, st === 'link' ? 14 : 8];
  if (st === 'recover' || (st === 'link' && b.t < 0.1)) return [T(SD(k) + b.t), 60];
  // 打完光環會轉暗的招：先把餘勢做完，才換成喘息的姿勢。被擋住就沒有餘勢
  if (st === 'dim' && !met && b.t < (AFTER[k] ?? 0)) return [T(SD(k) + b.t), 60];
  if (st === 'link') return [{ ...ready(b.bar), open: min(1, (b.bar ? 0.62 : 0) + 0.3), raise: 0.2, act: 1 }, 14];
  return null;
}
// 單挑開場：雙手倒握大劍舉過頭，插進石板（1.15 秒，crew.mjs 的 take），樹根從那裡竄出去抓人；抬頭看向玩家，拔劍指著他
const DOWN = { twist: 0, hyaw: 0, dx: 0.02, dy: -1, dz: 0.06, open: 1 },
  claimLine = timeline(
    [
      [0, READY],
      [
        0.3,
        {
          ...DOWN, hy: 0, lean: -0.06, nod: 0.1, rx: -0.08, ry: 1.3, rz: 0.32, lx: 0.06, ly: 1.2, lz: 0.3, open: 0.8, raise: 0.2,
          lfz: 0.08, rfz: -0.14,
        },
      ],
      [
        0.8,
        {
          ...DOWN, hy: 0.03, hz: -0.07, lean: -0.24, nod: -0.22, rx: -0.05, ry: 1.78, rz: 0.2, lx: 0.06, ly: 1.68, lz: 0.18,
          raise: 0.55, lfz: 0.14, rfz: -0.2,
        },
      ],
      [
        1.02,
        {
          ...DOWN, hy: 0.03, hz: -0.08, lean: -0.27, nod: -0.24, rx: -0.05, ry: 1.81, rz: 0.18, lx: 0.06, ly: 1.71, lz: 0.16,
          raise: 0.6, lfz: 0.14, rfz: -0.2,
        },
      ],
      [
        1.14,
        {
          ...DOWN, hy: -0.42, hz: 0.08, lean: 0.62, nod: 0.44, rx: -0.03, ry: 0.7, rz: 0.5, lx: 0.05, ly: 0.62, lz: 0.46,
          wrap: 0.3, raise: -0.12, lfx: 0.24, lfz: 0.34, rfx: -0.22, rfz: -0.36,
        },
      ],
      [
        1.34,
        {
          ...DOWN, hy: -0.37, hz: 0.07, lean: 0.54, nod: 0.36, rx: -0.03, ry: 0.76, rz: 0.48, lx: 0.05, ly: 0.68, lz: 0.44,
          wrap: 0.1, raise: 0.05, lfx: 0.24, lfz: 0.34, rfx: -0.22, rfz: -0.36,
        },
      ],
      [
        1.62,
        {
          ...DOWN, hy: -0.35, hz: 0.06, lean: 0.46, nod: -0.3, rx: -0.03, ry: 0.8, rz: 0.46, lx: 0.05, ly: 0.72, lz: 0.42,
          raise: 0.1, lfx: 0.22, lfz: 0.32, rfx: -0.2, rfz: -0.34,
        },
      ],
      [
        1.86,
        {
          ...READY, hy: -0.12, lean: 0.14, nod: -0.06, twist: -0.2, rx: -0.32, ry: 1.12, rz: 0.22, dx: -0.12, dy: -0.5, dz: 0.86,
          open: 0.8, raise: 0.1, lfz: 0.28, rfz: -0.28,
        },
      ],
      [
        2.08,
        {
          hy: -0.08, hyaw: -0.28, lean: 0.1, nod: 0, twist: 0.3, rx: -0.14, ry: 1.26, rz: 0.6, dx: 0, dy: 0.02, dz: 1, lx: 0.36,
          ly: 0.92, lz: -0.08, open: 0.8, raise: 0.1, lfz: 0.3, rfz: -0.28,
        },
      ],
    ].map(([t, q]) => [t, P(q)]),
    'claim',
  );
export const claimPose = b => claimLine(b.t);
export { P, clamp };
