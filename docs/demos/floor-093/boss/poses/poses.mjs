// 團長第四階段的姿勢：停劍、斬斷主根、十三劍、對劍、把背留給玩家、壓住主根。前三條血沿用正式 Demo。
// 十三劍在 boss/poses/thirteen.mjs。+z 是正前方，+x 是她的左手邊，dx dy dz 是劍尖方向。
import { captainPose as before } from '../../models/poses.mjs';
import { pose } from '../../models/captain.mjs';
import { smooth, clamp, PI, sin } from '../../core/math.mjs';
import { FINALE } from '../rules/config.mjs';
import { thirteenPose } from './thirteen.mjs';
import { artPose, claimPose } from './arts-pose.mjs'; // 前三條血的每一招：時間軸
const P = o => pose({ open: 0, lx: 0.3, ly: 0.95, lz: 0.12, lfx: 0.14, lfz: 0.18, rfx: -0.15, rfz: -0.18, rfa: -0.45, ...o });
const LUNGE = { lfz: 0.46, rfz: -0.44, hy: -0.24 };
const DUEL = {
  chop: [
    {
      hy: -0.04, lean: -0.04, twist: -0.35, rx: -0.32, ry: 1.62, rz: -0.1, dx: -0.05, dy: 0.45, dz: -0.9, lx: 0.24, ly: 1.15,
      lz: 0.34, lfz: 0.24,
    },
    {
      hy: -0.26, lean: 0.48, rx: -0.05, ry: 0.84, rz: 0.52, dx: 0, dy: -0.42, dz: 1, lx: 0.36, ly: 0.9, lz: -0.16, lfz: 0.42,
      rfz: -0.34,
    },
  ],
  sweep: [
    {
      hy: -0.22, lean: 0.24, twist: -1, rx: -0.54, ry: 1, rz: -0.06, dx: -0.8, dy: -0.08, dz: -0.55, lx: 0.2, ly: 1.08, lz: 0.4,
      lfz: 0.26, rfz: -0.56,
    },
    {
      hy: -0.24, lean: 0.3, twist: 1, rx: 0.28, ry: 1, rz: 0.36, dx: 1, dy: 0, dz: 0.15, lx: 0.48, ly: 0.98, lz: -0.26, lfz: 0.32,
      rfz: -0.4,
    },
  ],
  thrust: [
    {
      hy: -0.16, lean: 0.1, twist: -0.75, rx: -0.4, ry: 1.3, rz: -0.16, dx: 0.12, dy: -0.04, dz: 1, lx: 0.1, ly: 1.3, lz: 0.46,
      lfz: 0.3, rfz: -0.36,
    },
    {
      ...LUNGE, hy: -0.32, lfz: 0.56, lean: 0.58, twist: 0.5, rx: 0.02, ry: 1.14, rz: 0.62, dx: 0, dy: 0, dz: 1, lx: 0.42, ly: 1,
      lz: -0.38,
    },
  ],
};
for (const k in DUEL) DUEL[k] = DUEL[k].map(P);
const READY = P({ hy: -0.05, lean: 0.06, nod: 0, rx: -0.32, ry: 0.86, rz: 0.24, dx: -0.05, dy: -0.25, dz: 1 }),
  SALUTE = P({
    lean: -0.02, nod: 0, rx: -0.05, ry: 1.2, rz: 0.29, dx: 0.02, dy: 1, dz: 0.04, re: 0.2, lfx: 0.08, lfz: 0, rfx: -0.08, rfz: 0,
    rfa: -0.2, lx: 0.23, ly: 0.79, lz: 0.02,
  });
const HANG = P({
  hy: -0.04, lean: 0.26, nod: 0.6, rx: -0.3, ry: 0.8, rz: 0.14, dx: -0.08, dy: -0.96, dz: 0.24, lx: 0.26, ly: 0.76, lz: 0.1,
  lfz: 0.08, rfz: -0.06,
});
const BOW = P({
    hy: -0.01, lean: 0.03, nod: 0.5, rx: -0.3, ry: 0.85, rz: 0.1, dx: -0.12, dy: -0.92, dz: 0.32, lx: 0.26, ly: 0.82, lz: 0.05,
    lfx: 0.1, lfz: 0.02, rfx: -0.1, rfz: -0.03,
  }),
  LOOK = { ...BOW, nod: -0.04, lean: 0 }; // 在中央聚起來時垂著頭，花瓣落盡才抬眼
// 登場：跪在沉睡者面前，左手拂去肩上的霜；起身時雙翼由散開收攏
const TEND = {
  hy: -0.44, lean: 0.4, nod: 0.42, twist: -0.18, rx: -0.34, ry: 0.52, rz: 0.02, dx: -0.2, dy: -0.86, dz: 0.42, lx: 0.1, ly: 0.92,
  lz: 0.56, le: 0.1, lfx: 0.15, lfz: 0.3, lfa: 0.1, rfx: -0.14, rfz: -0.32, open: 0,
};
// 刻意把劍插進石板的時候：單挑開場、根潮、墜櫻、第十三劍被接住之後跪著撐住、拔不出來。其他時候劍尖碰到地就停住（core/motion.mjs 的 rest）
const STAB = 0.26,
  STABS = { roots: ['tele', 'strike', 'recover'], fall: ['tele', 'strike', 'recover'] };
const stabbed = b =>
  ['claim', 'crack'].includes(b.state) ||
  (b.state === 'finale' && b.fin?.phase === 'caught' && b.fin.t > 0.8) ||
  (b.bar < 3 && !!STABS[b.move]?.includes(b.state));
export function captainPose(b) {
  const [o, ...rest] = stance(b);
  return [stabbed(b) ? { ...o, stab: STAB } : o, ...rest];
}
function stance(b) {
  const f = b.fin,
    k = b.dur ? clamp(b.t / b.dur) : 0;
  if (b.state === 'intro' && b.honour && (b.tend ? b.t > 5.3 : b.t < b.dur - 0.4)) return [SALUTE, 6]; // 玩家立了「信念不可動搖」：登場時向他行禮
  if (b.state === 'intro' && b.tend) {
    const t = b.t;
    if (t < 3.75) return [P({ ...TEND, lx: 0.1 + 0.13 * sin(t * 6.6), ly: 0.92 + 0.025 * sin(t * 13.2), look: -0.1 }), 16];
    if (t < 4.1) return [P({ ...TEND, lx: 0.22, ly: 0.8, lz: 0.4, nod: 0.3 }), 9];
    return [
      P({
        hy: -0.02, lean: 0.02, nod: 0.16 - 0.12 * smooth((t - 4.9) / 0.6), rx: -0.3, ry: 0.84, rz: 0.12, dx: -0.12, dy: -0.82,
        dz: 0.5, lx: 0.26, ly: 0.82, lz: 0.06, lfx: 0.12, lfz: 0.06, rfx: -0.12, rfz: -0.05,
        open: 0.95 * (1 - smooth((t - 4.75) / 1)), raise: 0.3 * (1 - smooth((t - 4.75) / 0.9)),
      }),
      6,
    ];
  }
  switch (b.state) {
    case 'sign':
      return [{ ...SALUTE, open: b.bar ? 0.4 : 0, raise: b.bar ? 0.05 : 0 }, 15]; // 玩家立了「不背擊」：出招前先舉劍示意
    case 'claim':
      return [claimPose(b), 60]; // 單挑開場：劍插進石板
    case 'cough':
      // 停劍；聽見咳嗽聲，抬頭往根壁看
      return [
        {
          ...HANG, open: 0.3 * (1 - k), raise: -0.1, nod: 0.6 - 0.75 * smooth((b.t - 3.2) / 1.4),
          look: 0.7 * sin(smooth((b.t - 3) / 2) * PI),
        },
        4,
      ];
    case 'oath':
      if (b.t < 1.5)
        // 反手，劍伸到背後
        return [
          P({
            open: 0.4, hy: -0.12, lean: 0.1, twist: -0.7, rx: -0.44, ry: 1.3, rz: -0.24, dx: 0.3, dy: 0.4, dz: -0.86, lx: 0.4,
            ly: 1, lz: 0.1, lfz: 0.16,
          }),
          9,
        ];
      if (b.t < 2.2)
        // 斬斷背後的主根
        return [
          P({
            open: 0.9, hy: -0.16, lean: 0.34, twist: 0.7, rx: -0.52, ry: 0.9, rz: -0.34, dx: -0.7, dy: -0.1, dz: -0.7, lx: 0.46,
            ly: 1.1, lz: -0.2, lfz: 0.3,
          }),
          40,
        ];
      if (b.t < FINALE.reform.move) return [{ ...HANG, open: 0, nod: 0.4, lean: 0.12 }, 5];
      if (b.t < FINALE.reform.clear - 0.1) return [BOW, 9];
      if (b.t < FINALE.reform.clear + 0.5) return [LOOK, 4];
      return [SALUTE, 6]; // 化成花瓣，在中央現身，抬眼，行禮
    case 'finale':
      return f.phase === 'still' ? [SALUTE, 10] : thirteenPose(b) || [READY, 9]; // 十三劍：boss/poses/thirteen.mjs
    case 'shield':
      return [
        P({
          hy: -0.2, lean: 0.2, rx: -0.2, ry: 1.24, rz: 0.42, dx: 0.85, dy: 0.5, dz: 0.1, lx: 0.3, ly: 1.2, lz: 0.4, lfx: 0.26,
          rfx: -0.26, lfz: 0.14, rfz: -0.14,
        }),
        26,
      ];
    // 主根撞上來之前：回頭看著它，站穩；撞上的那一刻胸口被往前頂
    case 'pull':
      if (b.t < b.dur * 0.6)
        return [
          P({
            hy: -0.12, lean: 0.06, nod: -0.05, twist: 0.42, rx: -0.36, ry: 0.98, rz: 0.2, dx: -0.3, dy: -0.6, dz: 0.5, lx: 0.42,
            ly: 1.05, lz: 0.02, lfx: 0.24, lfz: 0.18, rfx: -0.2, rfz: -0.22,
          }),
          9,
        ];
      return [
        P({
          hy: -0.2, lean: -0.32, nod: -0.3, rx: -0.56, ry: 1.1, rz: -0.1, dx: -0.6, dy: 0.1, dz: 0.6, lx: 0.52, ly: 1.1, lz: -0.1,
          lfz: 0.34, rfz: -0.1,
        }),
        22,
      ];
    case 'crack':
      return [
        P({
          hy: -0.48, lean: 0.56 + 0.02 * sin(b.t * 17), nod: -0.35, rx: -0.16, ry: 0.66, rz: 0.44, dx: 0, dy: -1, dz: 0.1,
          lx: 0.16, ly: 0.62, lz: 0.44, lfz: 0.28, rfz: -0.36,
        }),
        8,
      ];
  }
  if (b.bar === 3) {
    const D = DUEL[b.move];
    if (b.state === 'tele' && D) return [b.dur - b.t < 0.12 ? D[1] : D[0], b.dur - b.t < 0.12 ? 42 : 14];
    if (b.state === 'strike' && D) return [D[1], 46];
    if (b.state === 'recover' && D && b.t < 0.25) return [D[1], 20];
    if (['move', 'recover', 'link'].includes(b.state)) return [READY, 9];
  }
  if (b.bar < 3) {
    const a = artPose(b);
    if (a) return a;
  }
  const [o, r] = before(b);
  if (!['dim', 'root', 'pause'].includes(b.state)) return [o, r];
  if (b.state === 'pause') return [{ ...o, act: 1 }, r];
  const br = sin(b.t * 3.3),
    be = sin(b.t * 3.3 - 0.7);
  // 光環轉暗、被主根拉住時：喘息
  return [
    {
      ...o, act: 1, lean: o.lean + 0.028 * br, nod: o.nod + 0.03 * be, ry: o.ry + 0.012 * br, ly: o.ly + 0.016 * br,
      open: o.open + 0.04 * be,
    },
    r,
  ];
}
