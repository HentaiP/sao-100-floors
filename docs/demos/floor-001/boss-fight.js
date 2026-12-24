// 伊爾方決戰的規則：身體碰撞、三種攻擊的範圍與時間、同時看見英雄和 Boss 的鏡頭。
// 只做數學，不匯入 three.js，node 可直接測試。鏡頭防穿牆由共用模組 S21 負責。
import { createFollowCamera, clearDistance, fadeFor } from '../../shared/camera/follow-camera.js';

export const BODY = { boss: 1.35, hero: 0.45, ally: 0.4, minion: 0.8 };
export const MINIONS = [{ x: -6.8, z: -13 }, { x: 6.8, z: -13 }];

export const PARRY_WINDOW = 0.45;   // 按下彈反後可接招的秒數
export const PARRY_TIME = 0.5;      // 彈反動作全長
export const FLASH_LEAD = 0.42;     // 命中前多久亮起，比 PARRY_WINDOW 短：看見閃光就按必定來得及
export const AIM_LOCK = 0.35;       // 出招前多久不再轉向，讓側移有效
export const STRIKE = 0.36;         // 出招動作全長
export const HIT_AT = 0.38;         // 重斬與震地在出招動作的這個比例命中
export const BREATHER = 0.35;       // 收招後到下一次前搖的最短間隔
const CHARGE_FRONT = BODY.boss + 0.9;

const PHASE = [
  { reach: 5.5, speed: 12.0, recover: 1.6, windup: { cleave: 1.0, charge: 1.0, slam: 1.2 } },
  { reach: 6.2, speed: 15.5, recover: 1.15, windup: { cleave: 0.85, charge: 0.85, slam: 1.0 } },
];
export const phaseData = phase => PHASE[phase === 2 ? 1 : 0];

// 地面標示與傷害判定共用同一份形狀，畫到哪裡就打到哪裡。
export function attackShape(kind, phase) {
  const { reach, speed } = phaseData(phase);
  if (kind === 'charge') return { type: 'lane', length: speed * STRIKE + CHARGE_FRONT, half: 1.7 };
  if (kind === 'slam') return { type: 'circle', reach, wave: 10.5 };
  return { type: 'arc', reach, half: Math.PI / 3 };
}

export function inShape(shape, origin, yaw, p) {
  const dx = p.x - origin.x, dz = p.z - origin.z, s = Math.sin(yaw), c = Math.cos(yaw);
  const along = dx * s + dz * c, side = dx * c - dz * s;
  if (shape.type === 'lane') return along >= 0 && along <= shape.length && Math.abs(side) <= shape.half;
  if (Math.hypot(dx, dz) > shape.reach) return false;
  return shape.type === 'circle' || Math.abs(Math.atan2(side, along)) <= shape.half;
}

// 衝撞是移動中的攻擊：身體前緣碰到英雄才算命中。
export function chargeTouches(shape, origin, yaw, travelled, p) {
  const along = (p.x - origin.x) * Math.sin(yaw) + (p.z - origin.z) * Math.cos(yaw);
  return inShape(shape, origin, yaw, p) && along <= travelled + CHARGE_FRONT;
}

// 震波推進到 r 時碰到離中心 distance 的人。畫出的外圈以外不受傷。
export const waveHits = (r, maxR, distance) => distance <= maxR && Math.abs(distance - r) < 1.1;

// 北側王座的兩層圓台（中心、半徑、檯面高度）。地面標示要在檯面上再畫一次才看得見。
export const DAIS = [{ x: 0, z: -16.8, r: 5.55, y: 0.445 }, { x: 0, z: -17.3, r: 4.15, y: 0.885 }];

// 前搖結束後多久命中。
export function hitDelay(kind, phase, distance) {
  if (kind !== 'charge') return STRIKE * HIT_AT;
  return Math.min(STRIKE, Math.max(0, (distance - CHARGE_FRONT) / phaseData(phase).speed));
}
export const parryOpen = (kind, phase, distance, windupLeft) => windupLeft + hitDelay(kind, phase, distance) <= FLASH_LEAD;

// 把 ent 推出圓柱。只去掉朝內的分量，所以貼著身體移動會滑過去。
export function pushOut(ent, radius, body, bodyRadius) {
  const dx = ent.x - body.x, dz = ent.z - body.z, d = Math.hypot(dx, dz), min = radius + bodyRadius;
  if (d >= min) return false;
  const nx = d > 1e-4 ? dx / d : 0, nz = d > 1e-4 ? dz / d : 1;
  ent.x = body.x + nx * min;
  ent.z = body.z + nz * min;
  return true;
}

// 模型沒有骨架，只能整個身體傾斜，並以拳頭為軸轉動武器。
export const POSES = {
  rest:   { lean: 0,     twist: 0,    lift: 0,    arm: [0, 0, 0],         shield: 0 },
  cleave: { lean: 0.06,  twist: -0.8, lift: 0,    arm: [-0.25, 0, 1.15],  shield: 0 },
  charge: { lean: 0.42,  twist: 0.3,  lift: 0,    arm: [-1.35, 0, 0.1],   shield: 0.9 },
  slam:   { lean: -0.2,  twist: 0,    lift: 0.45, arm: [0.1, 0, -0.1],    shield: 0 },
  cleaveHit: { lean: 0.16, twist: 0.8, lift: 0,   arm: [1.2, 0, 0.7],     shield: 0 },
  chargeHit: { lean: 0.5,  twist: 0.2, lift: 0,   arm: [-1.35, 0, 0.1],   shield: 1.0 },
  slamHit:   { lean: 0.42, twist: 0,   lift: 0,   arm: [1.35, 0, 0],      shield: 0 },
  stagger:   { lean: -0.24, twist: 0.35, lift: 0, arm: [-0.5, 0, 0.7],    shield: 0 },
};

/* ---------- 鏡頭 ---------- */
const BOSS_TOP = 5.05,   // 震地時身體會抬高
   BOSS_SIDE = 1.8, HERO_TOP = 1.85;
export const SAFE = { top: 0.72, bottom: 0.74, side: 0.92 };   // 沒被介面蓋住的範圍（NDC）
const NEAR = 5, FAR = 17, PITCH = 0.24;
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75];
const TILTS = [0, 0.2, 0.4, 0.7, 1.0];
const SEARCH_EVERY = 0.1;   // 秒。每格都重找角度對手機太重，轉動本來就有緩和
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (rate, dt) => -Math.expm1(-rate * dt);

function subjects(hero, boss, yaw) {
  const rx = Math.cos(yaw) * BOSS_SIDE, rz = -Math.sin(yaw) * BOSS_SIDE;
  return [
    [hero.x, 0, hero.z], [hero.x, HERO_TOP, hero.z],
    [boss.x + rx, 0.2, boss.z + rz], [boss.x - rx, 0.2, boss.z - rz],
    [boss.x + rx, BOSS_TOP, boss.z + rz], [boss.x - rx, BOSS_TOP, boss.z - rz],
  ];
}

// 從 eye 看出去，把所有點置中的視線方向；ok 表示全部落在安全範圍內。
export function aimAt(eye, points, tanV, aspect, safe = SAFE) {
  const tanH = tanV * aspect, { top, bottom, side: edge } = safe;
  let mx = 0, mz = 0;
  for (const p of points) { const x = p[0] - eye.x, z = p[2] - eye.z, d = Math.hypot(x, z) || 1; mx += x / d; mz += z / d; }
  const mid = Math.atan2(mx, mz);
  let l = Infinity, r = -Infinity, lo = Infinity, hi = -Infinity;
  for (const p of points) {
    const a = wrap(Math.atan2(p[0] - eye.x, p[2] - eye.z) - mid);
    l = Math.min(l, a); r = Math.max(r, a);
  }
  const yaw = mid + (l + r) / 2, s = Math.sin(yaw), c = Math.cos(yaw);
  for (const p of points) {
    const e = Math.atan2(p[1] - eye.y, Math.max(0.05, (p[0] - eye.x) * s + (p[2] - eye.z) * c));
    lo = Math.min(lo, e); hi = Math.max(hi, e);
  }
  const pitch = (lo + hi) / 2 - Math.atan((top - bottom) / 2 * tanV);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  let ok = true;
  for (const p of points) {
    const x = p[0] - eye.x, y = p[1] - eye.y, z = p[2] - eye.z, flat = x * s + z * c;
    const depth = flat * cp + y * sp, up = (y * cp - flat * sp) / (depth * tanV), side = (x * c - z * s) / (depth * tanH);
    if (depth < 0.3 || up > top || up < -bottom || Math.abs(side) > edge) ok = false;
  }
  return { x: s * cp, y: sp, z: c * cp, ok };
}

export function createDuelCamera({ pillars = [], wall = 20.9 } = {}) {
  const boss = { capsules: [{ a: [0, 0, 0], b: [0, 0, 0], radius: BODY.boss }] };
  // 圓形外牆：從裡面往外的射線與圓的交點。
  const cast = (o, d) => {
    const a = d.x * d.x + d.z * d.z, b = o.x * d.x + o.z * d.z, c = o.x * o.x + o.z * o.z - wall * wall;
    return a < 1e-9 || c > 0 ? Infinity : (-b + Math.sqrt(b * b - a * c)) / a;
  };
  const arm = createFollowCamera({
    distance: 7, height: 1.5, easeOut: 30, follow: 30, cast,
  });
  // Boss 的膠囊體用來挑角度，不直接夾住鏡頭：他是要看的對象，夾住時英雄一繞到他身後，
  // 鏡頭就會在一格內從八公尺縮到三十公分。
  // 柱子、王座與護衛也只影響選哪個角度。真的隔在中間時由 S21 的 see-through 變透，
  // 不讓鏡頭突然拉近好幾公尺。
  const props = {
    bodies: [boss],
    boxes: [{ min: [-1.6, 0, -18.9], max: [1.6, 6.7, -16.8] }],
    capsules: [
      ...pillars.map(p => ({ a: [p.x, 0, p.z], b: [p.x, 15, p.z], radius: 1.5 })),
      ...MINIONS.map(m => ({ a: [m.x, 0.7, m.z], b: [m.x, 2, m.z], radius: BODY.minion })),
    ],
  };
  let yaw = null, pitch = PITCH, dist = 7, turn = 0, tilt = 0, wait = 0, safe = SAFE;

  // 這個方向要退多遠才裝得下兩人。
  function need(points, mid, y, p, tanV, aspect, tries = 9) {
    const cp = Math.cos(p), sp = Math.sin(p), sy = Math.sin(y), cy = Math.cos(y);
    const fits = d => aimAt({ x: mid.x + sy * cp * d, y: 1.5 + sp * d, z: mid.z + cy * cp * d }, points, tanV, aspect, safe).ok;
    let a = NEAR, b = FAR;
    if (fits(a)) return a;
    if (!fits(b)) return Infinity;
    for (let i = 0; i < tries; i++) { const m = (a + b) / 2; if (fits(m)) b = m; else a = m; }
    return b;
  }

  // 先試正後方，擋住時依序改變角度或抬高。上一次的選擇優先，避免來回切換。
  function choose(hero, foe, mid, base, tanV, aspect) {
    const options = [];
    for (const t of TURNS) for (const k of TILTS) options.push([Math.abs(t) * 0.8 + k + 0.35 * (Math.abs(t - turn) + Math.abs(k - tilt)), t, k]);
    options.sort((a, b) => a[0] - b[0]);
    const pivot = { x: mid.x, y: 1.5, z: mid.z }, shapes = { ...arm.options, ...props, probeRadius: 0.4 };
    let best = [turn, tilt], room = -Infinity;
    for (const [, t, k] of options) {
      const y = base + t, p = PITCH + k, cp = Math.cos(p);
      const want = need(subjects(hero, foe, y), mid, y, p, tanV, aspect, 6);
      if (want === Infinity) continue;
      const spare = clearDistance(pivot, { x: Math.sin(y) * cp, y: Math.sin(p), z: Math.cos(y) * cp }, want, shapes) - want;
      if (spare > room) { room = spare; best = [t, k]; }
      if (spare >= -0.05) break;
    }
    [turn, tilt] = best;
  }

  return {
    state: arm.state,
    // 介面蓋住的上下範圍，由畫面量出來。
    setSafe(area) { safe = { ...SAFE, ...area }; wait = 0; },
    reset() { yaw = null; turn = tilt = wait = 0; arm.reset(); },
    // 回傳 {position, look, opacity}。locked 為 false 時鏡頭不繞著 Boss 轉，只在快看不見時跟上。
    update(hero, foe, { fov, aspect, locked = true, dt }) {
      const tanV = Math.tan(fov * Math.PI / 360);
      const cap = boss.capsules[0];
      cap.a = [foe.x, BODY.boss, foe.z]; cap.b = [foe.x, 3.6, foe.z];
      const behind = Math.atan2(hero.x - foe.x, hero.z - foe.z) + (aspect < 1 ? 0.1 : 0.18);
      const first = yaw === null;
      let base = behind;
      if (!locked && !first) base = behind + Math.max(-0.5, Math.min(0.5, wrap(yaw - behind)));

      // 以兩人的中點為軸：英雄繞著 Boss 快跑時，鏡頭不會被 Boss 擋住而突然拉近。
      const mid = { x: (hero.x + foe.x) / 2, y: 0, z: (hero.z + foe.z) / 2 };
      wait -= dt;
      if (wait <= 0) {
        wait = SEARCH_EVERY;
        choose(hero, foe, mid, base, tanV, aspect);
      }

      if (first) { yaw = base + turn; pitch = PITCH + tilt; }
      const step = (gap, rate, most) => Math.max(-most * dt, Math.min(most * dt, gap * ease(rate, dt)));
      yaw = wrap(yaw + step(wrap(base + turn - yaw), 4.5, 2.4));
      pitch += step(PITCH + tilt - pitch, 4, 1.2);
      const points = subjects(hero, foe, yaw), want = Math.min(FAR, need(points, mid, yaw, pitch, tanV, aspect));
      dist = first ? want : dist + step(want - dist, want > dist ? 14 : 2.2, 20);
      arm.setOptions({ distance: dist });
      if (first) arm.reset();
      const s = arm.update(mid, yaw, pitch, dt);
      const f = aimAt(s.position, points, tanV, aspect, safe);
      const reach = Math.hypot(foe.x - s.position.x, foe.z - s.position.z) || 1;
      return {
        position: s.position, framed: f.ok,
        opacity: fadeFor(Math.hypot(hero.x - s.position.x, 1.5 - s.position.y, hero.z - s.position.z)),
        look: { x: s.position.x + f.x * reach, y: s.position.y + f.y * reach, z: s.position.z + f.z * reach },
      };
    },
  };
}
