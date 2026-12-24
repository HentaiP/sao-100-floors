// 花落之日（十三劍）的動作。每一劍都從上一劍的收勢接出來，中間沒有停格；等待的時間長，就把蓄力拉長。
// 時間以「劍落下的那一刻」為 0。每劍六格：上一劍的收勢 → 起手 → 蓄滿 → 接觸 → 劈過去 → 收勢。分鏡照 boss.md 的十三劍順序。
// 她一路追著目標走：走得快時兩腳離地、貼地滑過去（go），不是站著平移。判定在 finale.mjs，這裡只管看起來怎麼動。
import { READY, CR, CF, CL, ER, OH, LO, TC, TE, SAL, FLY, P as base } from './arts-pose.mjs';
import { timeline } from '../../core/motion.mjs';
import { smooth, clamp, mix, abs, hypot, sin, cos, PI } from '../../core/math.mjs';
const P = o => base({ open: 0, ...o }),
  LOW = { hy: -0.36, lean: 0.5, lfz: 0.4, rfz: -0.42 };
const GUARD = { ...READY, hy: -0.1, lean: 0.12, ry: 0.9 }; // 兩組之間：劍低低指著，隨時能出手
// [起手, 蓄滿, 接觸, 劈過去, 收勢]
const ART = [
  /* 1 低劍探步 */ [
    { ...TC, ...LOW, hz: -0.14, lean: 0.4, rx: -0.42, ry: 0.78, rz: -0.12, dx: 0.06, dy: -0.2, dz: 1 },
    { ...TC, ...LOW, hz: -0.22, lean: 0.44, twist: -0.86, rx: -0.46, ry: 0.76, rz: -0.26, dx: 0.05, dy: -0.12, dz: 1, rfz: -0.5 },
    { ...TE, hy: -0.36, ry: 0.92, rz: 0.5, dy: 0.02 },
    { ...TE, hy: -0.36, ry: 0.98, rz: 0.64, dy: 0.08 },
    { ...TE, hy: -0.3, lean: 0.44, ry: 1.02, rx: 0.1, rz: 0.5, dx: 0.35, dy: 0.02 },
  ],
  /* 2 轉腰橫斬 */ [
    { ...CR, hy: -0.2 },
    { ...CR, hy: -0.24, hz: -0.13, twist: -1.16, hyaw: -0.6, dz: -0.78 },
    { ...CF, hy: -0.22 },
    { ...CL, hy: -0.22, twist: 1.1 },
    { ...CL, hy: -0.2, twist: 0.98, dz: -0.36, dy: 0.1 },
  ],
  /* 3 長步送劍 */ [
    { ...TC, hy: -0.22 },
    { ...TC, hy: -0.36, hz: -0.24, lean: 0.2, twist: -0.92, rz: -0.3, rfz: -0.52 },
    { ...TE, hz: 0.14, rz: 0.54 },
    { ...TE, hy: -0.36, hz: 0.24, lean: 0.64, lfz: 0.62, rfz: -0.5 },
    { ...TE, hy: -0.32, lean: 0.5, rx: -0.02, dy: -0.14 },
  ],
  /* 4 沉肩封線（重）：左手抵住劍背，整個人撞過來 */ [
    {
      hy: -0.3, hz: -0.14, hyaw: 0.3, lean: 0.26, side: 0.2, twist: 0.8, rx: 0.1, ry: 1.02, rz: 0.2, dx: 0.9, dy: 0.34, dz: -0.1,
      lx: 0.3, ly: 1.06, lz: 0.26, le: 0.2, lfz: 0.3, rfz: -0.36,
    },
    {
      hy: -0.38, hz: -0.22, hyaw: 0.42, lean: 0.3, side: 0.26, twist: 1, rx: 0.16, ry: 1, rz: 0.12, dx: 0.86, dy: 0.4, dz: -0.3,
      lx: 0.34, ly: 1.04, lz: 0.18, le: 0.2, lfz: 0.28, rfz: -0.48,
    },
    {
      hy: -0.28, hz: 0.14, hyaw: 0.04, lean: 0.5, side: 0.06, twist: 0.3, rx: -0.06, ry: 1.12, rz: 0.54, dx: 1, dy: 0.08,
      dz: 0.24, lx: 0.22, ly: 1.12, lz: 0.54, lfz: 0.5, rfz: -0.42,
    },
    {
      hy: -0.3, hz: 0.22, hyaw: -0.1, lean: 0.58, side: 0, twist: 0.06, rx: -0.14, ry: 1.14, rz: 0.62, dx: 1, dy: 0.02, dz: 0.12,
      lx: 0.2, ly: 1.12, lz: 0.62, lfz: 0.6, rfz: -0.48,
    },
    {
      hy: -0.26, hz: 0.14, lean: 0.42, twist: 0, rx: -0.18, ry: 1.1, rz: 0.5, dx: 0.96, dy: -0.12, dz: 0.2, lx: 0.24, ly: 1.06,
      lz: 0.46, lfz: 0.5, rfz: -0.42,
    },
  ],
  /* 5 踏步上挑 */ [
    { ...CR, hy: -0.32, lean: 0.46, ry: 0.66, rx: -0.46, rz: 0.02, dx: -0.4, dy: -0.72, dz: 0.1 },
    {
      ...CR, hy: -0.4, hz: -0.12, lean: 0.54, twist: -0.9, ry: 0.56, rx: -0.48, rz: -0.08, dx: -0.4, dy: -0.8, dz: -0.34,
      rfz: -0.42,
    },
    { ...CF, hy: -0.14, lean: 0.12, ry: 1.16, dy: 0.3 },
    {
      hy: 0.02, hz: 0.1, hyaw: 0.2, lean: -0.18, twist: 0.4, nod: -0.14, rx: 0.02, ry: 1.78, rz: 0.26, dx: 0.12, dy: 1, dz: -0.1,
      lx: 0.46, ly: 0.94, lz: -0.24, lfz: 0.42, rfz: -0.3,
    },
    {
      hy: 0.01, hz: 0.06, hyaw: 0.1, lean: -0.14, twist: 0.2, rx: -0.1, ry: 1.76, rz: 0.16, dx: 0, dy: 0.92, dz: -0.36, lx: 0.4,
      ly: 1.06, lz: -0.1, lfz: 0.36, rfz: -0.28,
    },
  ],
  /* 6 回身斜切：轉滿一圈 */ [
    { ...CL, hy: -0.24, hz: -0.06, hyaw: 0.5, twist: 0.8, ry: 1.3, dy: 0.5, dz: -0.3 },
    { ...CL, hy: -0.32, hz: -0.08, hyaw: 0.6, twist: 1.05, ry: 1.24, dy: 0.4, dz: -0.5, spin: -0.5, lfz: 0.24, rfz: -0.24 },
    { ...CF, hy: -0.26, ry: 1.1, dx: -0.2, dy: 0.1, spin: -PI * 1.9, lfz: 0.3, rfz: -0.24 },
    { ...ER, hy: -0.34, lean: 0.44, ry: 0.78, dy: -0.5, spin: -PI * 2, lfz: 0.42, rfz: -0.36 },
    { ...ER, hy: -0.3, lean: 0.34, ry: 0.84, dy: -0.34, dz: 0.3, spin: -PI * 2, lfz: 0.4, rfz: -0.36 },
  ],
  /* 7 提燈垂劍 */ [
    {
      hy: -0.02, hyaw: -0.1, lean: -0.08, twist: -0.1, nod: 0.16, rx: -0.24, ry: 1.7, rz: 0.26, dx: -0.1, dy: -0.9, dz: 0.3,
      lx: 0.1, ly: 1.5, lz: 0.3, lfz: 0.2, rfz: -0.2,
    },
    {
      hy: 0.03, hyaw: -0.1, lean: -0.18, twist: -0.12, nod: 0.1, rx: -0.2, ry: 1.88, rz: 0.2, dx: -0.04, dy: -0.98, dz: 0.1,
      lx: 0.02, ly: 1.8, lz: 0.2, lfz: 0.16, rfz: -0.2,
    },
    {
      hy: -0.24, hz: 0.1, lean: 0.4, nod: 0.3, rx: -0.06, ry: 1.16, rz: 0.5, dx: 0, dy: -0.94, dz: 0.4, lx: 0.06, ly: 1.26,
      lz: 0.46, lfz: 0.44, rfz: -0.36,
    },
    {
      hy: -0.36, hz: 0.14, lean: 0.56, nod: 0.36, rx: -0.04, ry: 0.92, rz: 0.54, dx: 0, dy: -1, dz: 0.24, lx: 0.08, ly: 1.04,
      lz: 0.5, lfz: 0.48, rfz: -0.4,
    },
    {
      hy: -0.34, hz: 0.1, lean: 0.5, nod: 0.3, rx: -0.12, ry: 0.88, rz: 0.46, dx: -0.3, dy: -0.86, dz: 0.4, lx: 0.2, ly: 0.96,
      lz: 0.36, lfz: 0.46, rfz: -0.4,
    },
  ],
  /* 8 伏膝剪枝（重）：貼地一圈橫掃 */ [
    {
      ...CR, hy: -0.46, hz: -0.1, lean: 0.46, ry: 0.62, rz: -0.06, dy: -0.12, dz: -0.6, lx: 0.2, ly: 0.66, lz: 0.44, lfz: 0.34,
      rfz: -0.42,
    },
    {
      ...CR, hy: -0.54, hz: -0.16, lean: 0.5, twist: -1.14, hyaw: -0.6, ry: 0.54, rz: -0.12, dy: -0.1, dz: -0.8, lx: 0.16,
      ly: 0.6, lz: 0.46, lfz: 0.36, rfz: -0.48,
    },
    { ...CF, hy: -0.5, lean: 0.54, ry: 0.56, rz: 0.54, dy: -0.1, lx: 0.4, ly: 0.6, lz: 0.1, lfz: 0.46, rfz: -0.44 },
    { ...CL, hy: -0.52, lean: 0.5, twist: 1.12, ry: 0.56, dy: -0.02, lx: 0.48, ly: 0.62, lz: -0.2, lfz: 0.46, rfz: -0.46 },
    {
      ...CL, hy: -0.42, lean: 0.4, twist: 0.94, ry: 0.66, dy: -0.06, dz: 0.1, lx: 0.44, ly: 0.7, lz: -0.12, lfz: 0.44, rfz: -0.42,
    },
  ],
  /* 9 退步回割 */ [
    { ...CL, hy: -0.24, hz: -0.14, lean: 0, twist: 0.8, ry: 1.1, dz: -0.4, lfz: 0.12, rfz: -0.46 },
    { ...CL, hy: -0.3, hz: -0.24, lean: -0.1, twist: 1.1, hyaw: 0.54, ry: 1.12, dz: -0.6, lfz: 0.08, rfz: -0.52 },
    { ...CF, hy: -0.24, hz: 0.02, lean: 0.24, twist: -0.06 },
    { ...ER, hy: -0.26, twist: -1.04, lean: 0.3 },
    { ...ER, hy: -0.22, twist: -0.9, dz: 0.3, ry: 1.08 },
  ],
  /* 10 定腕刻線 */ [
    {
      hy: -0.1, hz: -0.08, hyaw: -0.24, lean: 0.02, twist: -0.26, nod: 0.14, rx: -0.1, ry: 1.46, rz: 0.3, dx: 0.04, dy: 0.74,
      dz: 0.6, lx: 0.06, ly: 1.34, lz: 0.4, lfz: 0.24, rfz: -0.28,
    },
    {
      hy: -0.12, hz: -0.14, hyaw: -0.3, lean: -0.06, twist: -0.36, nod: 0.1, rx: -0.14, ry: 1.58, rz: 0.16, dx: 0.04, dy: 0.94,
      dz: 0.24, lx: 0.04, ly: 1.46, lz: 0.32, lfz: 0.2, rfz: -0.36,
    },
    { ...CF, hy: -0.22, hz: 0.12, lean: 0.34, ry: 1.14, dy: -0.1, lx: 0.06, ly: 1.12, lz: 0.52, lfz: 0.46 },
    {
      ...CF, hy: -0.28, hz: 0.18, lean: 0.46, ry: 0.94, rz: 0.58, dy: -0.46, dz: 0.9, lx: 0.06, ly: 0.94, lz: 0.54, lfz: 0.5,
      rfz: -0.4,
    },
    {
      ...CF, hy: -0.26, hz: 0.12, lean: 0.4, ry: 0.92, rz: 0.5, dy: -0.5, dz: 0.84, lx: 0.12, ly: 0.92, lz: 0.44, lfz: 0.48,
      rfz: -0.4,
    },
  ],
  /* 11 舉肘落鎚：躍起，從頭頂砸下 */ [
    {
      ...LO, hy: -0.44, lean: 0.5, ry: 0.74, rx: -0.24, rz: 0.26, dx: -0.2, dy: -0.6, dz: 0.4, lx: 0.3, ly: 0.74, lz: 0.2,
      lfz: 0.28, rfz: -0.32,
    },
    {
      ...OH, hy: 0.02, lean: -0.3, ry: 1.86, rz: -0.1, dy: 0.3, dz: -1, lx: 0.04, ly: 1.78, lz: 0.06, lfx: 0.12, lfz: 0.3,
      lfy: 0.14, lfa: 0.4, rfx: -0.12, rfz: -0.44, rfy: 0.22, rfa: -1.1, air: 1,
    },
    {
      ...LO, hy: -0.36, hz: 0.1, lean: 0.5, ry: 0.98, rz: 0.6, dy: -0.3, dz: 1, lx: 0.04, ly: 0.94, lz: 0.54, lfz: 0.48,
      rfz: -0.42, air: 0.3,
    },
    {
      ...LO, hy: -0.5, hz: 0.1, lean: 0.64, ry: 0.58, rz: 0.56, dy: -0.84, dz: 0.56, lx: 0.04, ly: 0.54, lz: 0.5, lfz: 0.5,
      rfz: -0.44,
    },
    { ...LO, hy: -0.46, lean: 0.54, ry: 0.64, rz: 0.5, dy: -0.8, dz: 0.56, lx: 0.1, ly: 0.62, lz: 0.42, lfz: 0.48, rfz: -0.42 },
  ],
  /* 12 橫劍守門（重）：雙手橫推，關上最後一道門 */ [
    {
      hy: -0.2, hz: -0.12, lean: 0.04, nod: 0.1, rx: -0.26, ry: 1.24, rz: 0.22, dx: 1, dy: 0.04, dz: -0.04, lx: 0.3, ly: 1.24,
      lz: 0.24, lfx: 0.2, rfx: -0.2, lfz: 0.2, rfz: -0.3,
    },
    {
      hy: -0.32, hz: -0.24, lean: -0.02, nod: 0.16, rx: -0.28, ry: 1.2, rz: 0.1, dx: 1, dy: 0.02, dz: -0.06, lx: 0.3, ly: 1.2,
      lz: 0.12, lfx: 0.2, rfx: -0.2, lfz: 0.18, rfz: -0.46,
    },
    {
      hy: -0.26, hz: 0.14, lean: 0.36, nod: 0.02, rx: -0.24, ry: 1.2, rz: 0.52, dx: 1, dy: 0, dz: 0.06, lx: 0.32, ly: 1.2,
      lz: 0.54, lfx: 0.2, rfx: -0.2, lfz: 0.5, rfz: -0.42,
    },
    {
      hy: -0.32, hz: 0.24, lean: 0.52, nod: -0.04, rx: -0.24, ry: 1.2, rz: 0.62, dx: 1, dy: 0, dz: 0.08, lx: 0.32, ly: 1.2,
      lz: 0.64, lfx: 0.2, rfx: -0.2, lfz: 0.62, rfz: -0.5,
    },
    {
      hy: -0.26, hz: 0.12, lean: 0.38, rx: -0.24, ry: 1.12, rz: 0.5, dx: 0.98, dy: -0.1, dz: 0.16, lx: 0.32, ly: 1.1, lz: 0.48,
      lfx: 0.18, rfx: -0.18, lfz: 0.5, rfz: -0.42,
    },
  ],
];
const HEAVY = i => i % 4 === 3,
  FIRST = i => i % 4 === 0;
export const LEAD = 0.8,
  SWING = 0.34,
  REST = 0.16; // 時間軸從 -LEAD 開始；最後 SWING 秒照實際時間播，前面依間隔拉長；接下一劍前先播 REST 秒的收勢
const lineOf = ([a, b, c, d, e], i, from, key) =>
  timeline(
    [
      [-LEAD, P(from)],
      [-SWING, P(a)],
      [-0.12, P(b)],
      [0, P(c)],
      [0.05, P(d)],
      ...(HEAVY(i)
        ? [
            [0.22, P({ ...d, hy: d.hy - 0.03 })],
            [0.42, P(e)],
            [0.8, P(GUARD)],
          ]
        : [[REST, P(e)]]),
    ],
    key,
  );
const LINE = ART.map((k, i) => lineOf(k, i, FIRST(i) ? GUARD : ART[i - 1][4], 'x' + i));

// 被擋下的一劍（f.met）：劍停在對方的劍上，順著來的方向彈回大約四十度，下一劍就從彈回來的地方起手，不會穿過人掃到另一邊
const STOP = 0.035,
  TURN = 0.7;
const bladeOf = q => {
  const l = hypot(q.dx, q.dy, q.dz);
  return [q.dx / l, q.dy / l, q.dz / l];
};
const BOUNCE = ART.map(([, , c], i) => {
  const hit = bladeOf(LINE[i](0));
  // 往回找：劍身離接觸的方向四十度，最多退 0.06 秒（直刺的方向不變，只把手收回來）
  let u = 0,
    q = LINE[i](0);
  while (u < 0.06) {
    u += 0.004;
    q = LINE[i](-u);
    const [x, y, z] = bladeOf(q);
    if (x * hit[0] + y * hit[1] + z * hit[2] < cos(TURN)) break;
  }
  const { exact, act, at, ...o } = q;
  // 第六劍是轉身帶劍：身體收不回一整圈，只把劍往來的那一側彈開
  if (c.spin) Object.assign(o, { ...P(c), dx: c.dx + 0.75, dy: 0.24, twist: (c.twist ?? 0) + 0.3 });
  return { ...o, hz: o.hz - 0.04, lean: o.lean - 0.07, ry: o.ry + 0.05, dy: o.dy + 0.12, air: 0 };
});
const CATCH = ART.map(([, , c], i) =>
  timeline(
    [
      [0, P(c)],
      [STOP, P(c)],
      ...(HEAVY(i)
        ? [
            [0.2, BOUNCE[i]],
            [0.8, P(GUARD)],
          ]
        : [[REST, BOUNCE[i]]]),
    ],
    'c' + i,
  ),
);
const AGAIN = ART.map((k, i) => (FIRST(i) ? LINE[i] : lineOf(k, i, BOUNCE[i - 1], 'y' + i)));

/* ---------- 第十三劍 ---------- */
const LAST = {
  hy: 0.02, hz: -0.06, hyaw: -0.12, lean: -0.12, twist: -0.12, nod: 0.04, rx: -0.06, ry: 1.84, rz: 0.06, dx: 0.02, dy: 1,
  dz: -0.12, lx: 0.04, ly: 1.76, lz: 0.1, lfz: 0.2, rfz: -0.24,
};
const DOWN = {
  hy: -0.3, hz: 0.2, hyaw: 0.06, lean: 0.54, twist: 0.08, nod: -0.06, rx: -0.02, ry: 1.06, rz: 0.6, dx: 0, dy: -0.12, dz: 1,
  lx: 0.05, ly: 1, lz: 0.54, lfz: 0.56, rfz: -0.46,
};
const OPENED = {
  hy: -0.12, hz: -0.16, hyaw: -0.34, lean: -0.36, side: -0.12, twist: -0.56, nod: -0.22, rx: -0.62, ry: 1.4, rz: -0.06, dx: -0.7,
  dy: 0.6, dz: -0.4, lx: 0.52, ly: 1.2, lz: 0.12, lfz: 0.22, rfz: -0.46,
};
const TIRED = {
  hy: -0.26, hz: -0.02, hyaw: -0.18, lean: 0.34, twist: -0.2, nod: 0.42, rx: -0.36, ry: 0.8, rz: 0.24, dx: -0.24, dy: -0.92,
  dz: 0.3, lx: 0.22, ly: 0.74, lz: 0.3, lfz: 0.28, rfz: -0.36,
};
const KNEELED = {
  ...TIRED, hy: -0.34, lean: 0.46, nod: 0.5, rx: -0.2, ry: 0.8, rz: 0.4, dx: 0, dy: -1, dz: 0.08, lx: 0.2, ly: 0.64, lz: 0.34,
  lfz: 0.3, rfz: -0.36,
};
const RAISE = timeline(
  [
    [-1.5, P({ ...GUARD, hy: -0.06, lean: 0.08 })],
    [-1.16, P({ ...SAL, hy: -0.04 })],
    [-0.7, P({ ...LAST, ry: 1.7, rz: 0.16, lean: -0.04 })],
    [-0.3, P(LAST)],
    [-0.13, P({ ...LAST, hy: 0.04, hz: -0.12, lean: -0.26, ry: 1.9, rz: -0.06, dy: 0.8, dz: -0.6 })],
    [0, P(DOWN)],
  ],
  'xiii',
);
// 兩劍相抵，再被推開；之後撐著劍喘氣
const CAUGHT = timeline(
  [
    [0, P(DOWN)],
    [0.1, P({ ...DOWN, hy: -0.34, lean: 0.6, ry: 1.12 })],
    [0.36, P({ ...DOWN, hy: -0.36, hz: 0.22, lean: 0.62, ry: 1.16, dy: 0.02 })],
    [0.48, P(OPENED)],
    [0.8, P({ ...OPENED, hy: -0.2, lean: -0.04, nod: 0.1, ry: 1.02, dy: -0.4, dz: 0.2, lx: 0.36, ly: 1.04, lz: 0.28 })],
    [1.3, P(TIRED)],
    [2, P(KNEELED)],
    [3.4, P({ ...KNEELED, hy: -0.31, lean: 0.4, ry: 0.83, ly: 0.68 })],
    [4.3, P(KNEELED)],
    [5, P(READY)],
  ],
  'xiii-caught',
);
const MISSED = timeline(
  [
    [0, P(DOWN)],
    [0.06, P({ ...DOWN, hy: -0.4, lean: 0.62, ry: 0.7, dy: -0.7, dz: 0.7, ly: 0.68 })],
    [0.4, P({ ...DOWN, hy: -0.36, lean: 0.54, ry: 0.7, dy: -0.76, dz: 0.6, ly: 0.68 })],
    [
      0.95,
      P({
        hy: -0.06, lean: 0.2, nod: 0.5, rx: -0.3, ry: 0.82, rz: 0.16, dx: -0.1, dy: -0.94, dz: 0.3, lx: 0.26, ly: 0.78, lz: 0.1,
        lfz: 0.1, rfz: -0.1,
      }),
    ],
    [1.3, P({ ...GUARD, hy: -0.06, lean: 0.08 })],
  ],
  'xiii-missed',
);

// 走得快：兩腳離地貼著地面滑，上身往移動方向壓。o 會被直接改掉
// 往她的左手邊、右手邊
const HOPS = [
  { lfx: 0.3, lfz: 0.16, lfy: 0.12, lfa: 0.2, rfx: -0.34, rfz: -0.1, rfy: 0.16, rfa: -0.7 },
  { lfx: 0.32, lfz: 0.02, lfy: 0.16, lfa: 0.5, rfx: -0.3, rfz: 0.12, rfy: 0.1, rfa: -0.3 },
];
const BACK = { lfx: 0.15, lfz: 0.42, lfy: 0.16, lfa: 0.3, rfx: -0.15, rfz: -0.1, rfy: 0.06, rfa: -0.5 };
export function go(o, b, most = 1) {
  const f = b.fin,
    v = hypot(f.vx || 0, f.vz || 0),
    w = smooth((v - 2.6) / 2.6) * most;
  if (w < 0.01) return o;
  const s = sin(b.f),
    c = cos(b.f),
    lx = (f.vx * c - f.vz * s) / v,
    lz = (f.vx * s + f.vz * c) / v,
    side = abs(lx) / (abs(lx) + abs(lz)),
    A = HOPS[lx > 0 ? 0 : 1],
    B = lz > 0 ? { lfx: 0.14, rfx: -0.15, ...FLY } : BACK;
  for (const k of ['lfx', 'lfz', 'lfy', 'lfa', 'rfx', 'rfz', 'rfy', 'rfa']) o[k] = mix(o[k], mix(B[k], A[k], side), w);
  o.lean += 0.2 * w * lz;
  o.side -= 0.22 * w * lx;
  o.hy -= 0.06 * w;
  o.air = Math.max(o.air || 0, w);
  o.wrap -= 0.5 * w * Math.max(0, lz);
  o.open = Math.max(o.open, 0.35 * w);
  return o;
}
export function thirteenPose(b) {
  const f = b.fin,
    D = f.dur,
    t = f.t,
    n = f.n,
    // 上一劍收完的樣子
    past = (f.met ? CATCH : LINE)[n - 1];
  if (f.phase === 'swords') {
    const from = FIRST(n) ? 0 : REST;
    if (t < from) return [go(past(t), b, 0.6), 60]; // 先把上一劍收完
    const left = D - t,
      u = left > SWING ? -SWING - ((left - SWING) / Math.max(0.05, D - from - SWING)) * (LEAD - SWING) : -left;
    return [go((f.met ? AGAIN : LINE)[n](u), b, left > 0.1 ? 1 : 0.5), 60];
  }
  if (f.phase === 'gap') {
    if (t < 0.42) return [go(past(t), b, smooth((t - 0.16) / 0.2)), 60];
    // 換位：真的用跑的，上身仍對著目標
    if (n < 12) {
      const { exact, act, at, ...q } = past(Math.min(0.8, t));
      return [{ ...q, lean: q.lean + 0.06, open: 0.3 }, 16];
    }
    const { exact, act, at, ...q } = past(Math.min(0.8, t));
    return [{ ...q, nod: 0.2 * smooth((t - 0.6) / 0.6) }, 12];
  }
  if (f.phase === 'raise') return [go(RAISE(t - D), b, 0.8), 60];
  if (f.phase === 'sheathe') return [MISSED(t), 60];
  if (f.phase === 'caught') return [CAUGHT(t), 60];
  return null;
}
export { clamp };
