// 讓人形動得像人（層內共用）。包在正式 Demo 的人形外面：姿勢資料與判定都不變，這裡只管「怎麼從一個姿勢到下一個姿勢」。
//   腳：踩下去就固定在地上，要移動就抬起來跨步，不會滑。
//   走跑：步頻與步幅跟著速度；橫移時髖部轉向移動方向，上半身仍面向對手。
//   過渡：起步、停下都有加減速。髖先動，軀幹跟上，手再跟上，劍尖最後。
//   時間軸動作（姿勢帶 exact）：照時間軸走，只在切換的瞬間把差距慢慢收掉。
// 姿勢可以多帶幾個記號：act 是動作中（腳照姿勢站，不跑步）、exact 是時間軸、stride 是動作中也照常邁步、air 是離地（0～1）、plant 是這幾格不准換腳、skid 是兩腳貼地滑（被撞退）、stab 是刻意把劍插進地裡幾公尺（平常劍尖碰到地就停住）。
import * as THREE from 'three';
import { createJoints } from './joints.mjs';
import { sin, cos, PI, min, max, abs, hypot, exp, atan2, sqrt, pow, clamp, mix, smooth, ease, wrap } from './math.mjs';

const KEYS = [
    'hx',
    'hy',
    'hz',
    'hyaw',
    'lean',
    'side',
    'twist',
    'nod',
    'look',
    'rx',
    'ry',
    'rz',
    'dx',
    'dy',
    'dz',
    're',
    'lx',
    'ly',
    'lz',
    'le',
    'open',
    'wrap',
    'raise',
  ],
  FEET = ['lfx', 'lfz', 'lfy', 'lfa', 'rfx', 'rfz', 'rfy', 'rfa'];
// 誰先動：大於 1 較快到位，小於 1 較慢
const LEAD = {
  hx: 1.3, hy: 1.25, hz: 1.3, hyaw: 1.3, lean: 1.1, side: 1.1, twist: 1.12, nod: 0.75, look: 0.75, dx: 0.8, dy: 0.8, dz: 0.8,
  lx: 0.85, ly: 0.85, lz: 0.85, le: 0.8, open: 0.7, wrap: 0.75, raise: 0.7,
};
// 速度（m/s）→ 走完一個左右循環的秒數、腳踩在地上的比例
const GAIT = [
  [0, 1.1, 0.68],
  [1.2, 0.84, 0.6],
  [2.4, 0.66, 0.44],
  [3.8, 0.57, 0.33],
  [5, 0.53, 0.27],
  [7.5, 0.46, 0.21],
  [11, 0.38, 0.17],
];
const gait = v => {
  let i = 0;
  while (i < GAIT.length - 2 && v > GAIT[i + 1][0]) i++;
  const [a, T, B] = GAIT[i],
    [b, U, D] = GAIT[i + 1],
    k = clamp((v - a) / (b - a));
  return [mix(T, U, k), mix(B, D, k)];
};
// 抬腳的高度，0～1～0。起落的瞬間速度都是 0：以前用半個正弦，腳一離地就是全速，膝蓋會彈一下
const hop = u => pow(0.5 - 0.5 * cos(2 * PI * clamp(u)), 0.72);
const DIP = 0.06,
  REACH = 0.5; // 腳離髖部的水平距離超過這個，就得換腳

const WRIST = 1.95, // 手腕最多折到約 112 度，再多就像斷掉
  CLEAR = 0.035; // 劍尖離地至少這麼高：外面那層光比劍身粗一點
const Q = Array.from({ length: 4 }, () => new THREE.Quaternion()),
  A = new THREE.Vector3(),
  D = new THREE.Vector3(),
  X = new THREE.Vector3();

// f.onStep(腳, 速度)：有一隻腳踏下時呼叫，沒有設就不叫
export function enliven(f, { role = 'player' } = {}) {
  const { now, S, root, bones } = f,
    base = { pose: f.pose, update: f.update, reset: f.reset };
  const cur = { ...now },
    vel = Object.fromEntries(KEYS.map(k => [k, 0])),
    off = { ...vel },
    offV = { ...vel },
    M = {
      exact: false, to: { ...now }, first: true, vx: 0, vz: 0, px: 0, pz: 0, pyaw: 0, ph: 0, run: false, back: false, k: 0,
      hip: 0, sk: 0, skV: 0, sz: 0, szV: 0, hair: 0, hairV: 0, sink: 0, jolt: [0, 0, 0], joltV: [0, 0, 0], T: 0,
    };
  const foot = s => ({ s, x: 0, y: 0, z: 0, a: 0, on: true, t: 0, T: 0.2, h: 0.04, fx: 0, fz: 0, fa: 0, fy: 0, toe: 0 }),
    L = foot(1),
    R = foot(-1),
    pair = [L, R],
    joints = createJoints(f);
  // 臨界阻尼彈簧的精確解：再大的格距也不會爆掉
  const spring = (x, v, to, w, dt) => {
    const e = exp(-w * dt),
      d = x - to,
      j = v + w * d;
    return [to + (d + j * dt) * e, (v - w * j * dt) * e];
  };

  f.pose = (to, rate = 12, dt = 1 / 60) => {
    M.to = to;
    if (M.first) {
      for (const k of KEYS) {
        cur[k] = to[k];
        vel[k] = off[k] = offV[k] = 0;
      }
      M.exact = !!to.exact;
    } else if (to.exact) {
      if (!M.exact || M.exact !== to.exact || to.at < M.at - 0.02) {
        for (const k of KEYS) {
          off[k] = cur[k] - to[k];
          offV[k] = vel[k] * 0.6;
        }
        M.exact = to.exact;
      }
      M.at = to.at; // 換到新的時間軸，或同一條從頭再來（連續挨打）：記下差距，慢慢收掉
      for (const k of KEYS) {
        [off[k], offV[k]] = spring(off[k], offV[k], 0, (to.blend || 24) * (LEAD[k] || 1), dt);
        const x = to[k] + off[k];
        vel[k] = (x - cur[k]) / max(dt, 0.001);
        cur[k] = x;
      }
    } else {
      M.exact = false;
      for (const k of KEYS) [cur[k], vel[k]] = spring(cur[k], clamp(vel[k], -14, 14), to[k], rate * 2.05 * (LEAD[k] || 1), dt);
    }
    for (const k of KEYS) now[k] = cur[k];
    for (const k of FEET) now[k] = to[k];
    S.first = false;
  };
  f.reset = () => {
    base.reset();
    joints.reset();
    M.first = true;
  };
  // 受擊、格擋的震動：往後、往下、往側面
  f.jolt = (x, y, z) => {
    M.joltV[0] += x;
    M.joltV[1] += y;
    M.joltV[2] += z;
  };

  // 空甲比人高大（root.scale）：腳步在縮回原寸的座標裡算，步幅才會跟著身材放大。其他人的 scale 是 1，沒有差別
  const spot = k => root.position[k] / root.scale.x,
    world = (x, z, yaw) => [spot('x') + x * cos(yaw) + z * sin(yaw), spot('z') - x * sin(yaw) + z * cos(yaw)];
  const local = (q, yaw) => {
    const x = q.x - spot('x'),
      z = q.z - spot('z');
    return [x * cos(yaw) - z * sin(yaw), x * sin(yaw) + z * cos(yaw)];
  };
  const lift = q => {
    q.on = false;
    q.t = 0;
    q.fx = q.x;
    q.fz = q.z;
    q.fa = q.a;
    q.fy = q.y;
  };

  function feet(dt) {
    const yaw = root.rotation.y,
      to = M.to,
      x = spot('x'),
      z = spot('z'),
      jump = hypot(x - M.px, z - M.pz);
    if (M.first || jump > 2.2) {
      for (const q of pair) {
        const n = q.s > 0 ? 'lf' : 'rf';
        [q.x, q.z] = world(to[n + 'x'], to[n + 'z'], yaw);
        q.a = yaw + to[n + 'a'];
        q.y = 0;
        q.on = true;
      }
      M.vx = M.vz = 0;
      M.px = x;
      M.pz = z;
      M.pyaw = yaw;
      M.first = false;
    }
    const was = () => {
        const c = cos(M.pyaw),
          n = sin(M.pyaw);
        return pair.map(q => {
          const dx = q.x - M.px,
            dz = q.z - M.pz;
          return [dx * c - dz * n, dx * n + dz * c];
        });
      },
      held = (to.air || 0) > 0.02 ? was() : null; // 離地時腳跟著身體走，不留在原地
    const h = max(dt, 0.001),
      ks = ease(16, dt);
    M.vx += (clamp((x - M.px) / h, -12, 12) - M.vx) * ks;
    M.vz += (clamp((z - M.pz) / h, -12, 12) - M.vz) * ks;
    // 出劍時往前送的那一步不算在走路：腳照弓步踩，不換成跑步
    const [ox, oz] = M.push ?? [0, 0],
      [wx, wz] = M.pushed ?? [ox, oz];
    M.pvx = (M.pvx ?? 0) + (clamp((ox - wx) / h, -12, 12) - (M.pvx ?? 0)) * ks;
    M.pvz = (M.pvz ?? 0) + (clamp((oz - wz) / h, -12, 12) - (M.pvz ?? 0)) * ks;
    M.pushed = [ox, oz];
    const spin = wrap(yaw - M.pyaw) / h;
    const mx = x - M.px,
      mz = z - M.pz,
      step = hypot(mx, mz) / h;
    M.px = x;
    M.pz = z;
    M.pyaw = yaw;
    const v = hypot(M.vx, M.vz),
      lx = M.vx * cos(yaw) - M.vz * sin(yaw),
      lz = M.vx * sin(yaw) + M.vz * cos(yaw),
      air = to.air || 0;
    M.v = v;
    M.lx = lx;
    M.lz = lz;
    M.acc = (M.acc || 0) + ((v - (M.pv ?? v)) / h - (M.acc || 0)) * ease(20, dt);
    M.pv = v;
    const own = to.stride ? hypot(M.vx - M.pvx, M.vz - M.pvz) : v,
      go = (!to.act || (to.stride && !air)) && own > (M.run ? (M.acc < -7 ? 3 : 0.45) : M.acc < -7 ? 3.4 : 0.8); // 急停：還有一點速度就開始收步，不等腳照原本的速度落到遠處
    if (!go && M.run)
      for (const q of pair)
        // 走到一半停下或出招：抬著的腳從現在的位置落地
        if (!q.on) {
          lift(q);
          q.T = 0.16;
          q.h = 0.02;
        }
    // 起步：落在後面的那隻腳先抬
    if (go && !M.run) {
      const d = pair.map(q => (q.x - x) * M.vx + (q.z - z) * M.vz),
        b = gait(v)[1];
      M.ph = d[0] < d[1] ? b : b + 0.5;
      for (const q of pair) q.on = true;
    }
    M.run = go;
    M.k += ((go ? 1 : 0) - M.k) * ease(go ? 12 : 9, dt);
    if (air > 0.02) {
      // 離地：兩腳照姿勢走，落地時就地踩下
      pair.forEach((q, i) => {
        const n = q.s > 0 ? 'lf' : 'rf',
          k = ease(26, dt) * smooth(air * 2.5),
          g = smooth(air * 2.5),
          [ox, oz] = held[i],
          [wx, wz] = world(ox + (to[n + 'x'] - ox) * k, oz + (to[n + 'z'] - oz) * k, yaw);
        q.x += (wx - q.x) * g;
        q.z += (wz - q.z) * g;
        q.y += (to[n + 'y'] - q.y) * ease(26, dt);
        q.a += wrap(yaw + to[n + 'a'] - q.a) * k;
        q.on = true;
      });
    } else if (to.skid) {
      // 被撞退：兩腳貼著地跟身體一起滑，不抬起來換步
      const k = ease(16, dt);
      for (const q of pair) {
        const n = q.s > 0 ? 'lf' : 'rf',
          [wx, wz] = world(to[n + 'x'], to[n + 'z'], yaw);
        q.x += mx + (wx - q.x - mx) * k;
        q.z += mz + (wz - q.z - mz) * k;
        q.a += wrap(yaw + to[n + 'a'] - q.a) * k;
        q.y -= q.y * ease(30, dt);
        q.on = true;
      }
    } else if (go) {
      const a = atan2(lx, lz);
      M.back = abs(a) > (M.back ? 1.65 : 1.95);
      const turn = M.back ? wrap(a - PI) : a,
        hip = clamp(turn, -1, 1) * smooth(v / 2.2),
        [T, B] = gait(v),
        wide = mix(0.115, 0.06, smooth((v - 1.5) / 4));
      M.hip += (hip - M.hip) * ease(9, dt);
      let late = 0;
      for (const [q, o] of [
        [L, 0],
        [R, 0.5],
      ])
        if ((M.ph + o) % 1 < B) late = max(late, -((q.x - x) * M.vx + (q.z - z) * M.vz) / v);
      // 踩地的腳落後太多（起步、急轉）才加快。門檻要比正常一步的落後量大：以前固定 0.34，時速 5 公尺的每一步都會觸發，
      // 腳在一格內往前跳十幾公分，膝蓋和手肘跟著跳
      M.ph = (M.ph + (dt / T) * (1 + 2 * smooth((late - max(0.34, B * T * v * 0.58 + 0.05)) / 0.12))) % 1;
      M.T = T;
      for (const [q, o] of [
        [L, 0],
        [R, 0.5],
      ]) {
        const p = (M.ph + o) % 1,
          ya = yaw + M.hip;
        if (p < B) {
          // 踩地：腳掌固定，落到身後時腳跟先抬起來
          if (!q.on) f.onStep?.(q, v);
          q.on = true;
          const [ox, oz] = local(q, yaw),
            d = hypot(ox, oz),
            back = v > 0.1 ? -((q.x - x) * M.vx + (q.z - z) * M.vz) / v : 0;
          q.toe *= exp(-dt * 20);
          q.y += (smooth((back - 0.1) / 0.36) * 0.12 * smooth(v / 3) - q.y) * ease(30, dt);
          if (d > REACH + 0.06) {
            const e = (REACH + 0.06) / d;
            [q.x, q.z] = world(ox * e, oz * e, yaw);
          }
        } else {
          if (q.on) lift(q);
          const u = (p - B) / (1 - B),
            rest = (1 - u) * (1 - B) * T + B * T * 0.42,
            tx = x + M.vx * rest + q.s * wide * cos(ya),
            tz = z + M.vz * rest - q.s * wide * sin(ya),
            k = u * u * (3 - 2 * u);
          q.x = mix(q.fx, tx, k);
          q.z = mix(q.fz, tz, k);
          q.a = q.fa + wrap(ya + q.s * 0.12 - q.fa) * k;
          // 往前走時腳跟先著地；倒退與橫移沒有這個動作
          const ahead = M.back ? 0 : max(0, cos(M.hip * 0.9)) * smooth(v / 1.6);
          q.toe += (0.34 * ahead * smooth((u - 0.5) / 0.4) - q.toe) * ease(24, dt);
          const kick = smooth((v - 2.5) / 4);
          q.y = mix(q.fy, 0, u) * (1 - u) + hop(pow(u, mix(1, 0.8, kick))) * mix(0.07, 0.26, kick);
        }
      }
    } else {
      M.hip += (0 - M.hip) * ease(10, dt);
      const thr = to.act ? 0.065 : 0.15,
        want = pair
          .map(q => {
            const n = q.s > 0 ? 'lf' : 'rf',
              [wx, wz] = world(to[n + 'x'], to[n + 'z'], yaw);
            return {
              q,
              wx,
              wz,
              wa: yaw + to[n + 'a'],
              up: to[n + 'y'],
              d: hypot(wx - q.x, wz - q.z),
              lead: (wx - q.x) * M.vx + (wz - q.z) * M.vz,
            };
          })
          .sort((m, n) => n.lead + n.d - (m.lead + m.d));
      // 出招時身體還在往前衝（弓步）：腳瞄準落地那一刻的位置，不然一踩下去就被拖著滑
      const dash = to.act ? step : 0;
      const rush = to.act ? smooth((v - 1.2) / 2) : 0;
      // 衝得很快時，兩腳一起離地、跟著身體走，弓步整段都保持著。
      // 原本一次只抬一隻，又照世界座標慢慢移過去，追不上身體：兩腳被甩在身後，看起來像跌出去
      const carry = smooth((dash - 5) / 5);
      const whirl = abs(spin) > 6; // 整圈轉身：以腳掌為軸跟著轉
      for (const w of want) {
        const { q } = w,
          mate = q === L ? R : L,
          [ox, oz] = local(q, yaw),
          far = hypot(ox, oz) > REACH && w.d > 0.12;
        if (whirl) {
          q.x = w.wx;
          q.z = w.wz;
          q.a = w.wa;
          // 快速轉身時，離軸心遠的腳要抬起來帶過去（掠翼突刺落地後回頭、邊衝邊轉）；軸心腳留在地上
          const swept = dash > 2.5 || hypot(...local({ x: w.wx, z: w.wz }, yaw)) > 0.17;
          if (swept) q.y = max(q.y, 0.05);
          q.y += (max(w.up, swept ? 0.08 : 0) - q.y) * ease(20, dt);
          q.on = true;
          continue;
        }
        if (
          q.on &&
          !to.plant &&
          (w.d > thr || abs(wrap(w.wa - q.a)) > 0.5) &&
          (mate.on || mate.t / mate.T > 0.6 - 0.3 * rush || far || carry > 0.4)
        ) {
          lift(q);
          q.T = to.act ? clamp(0.085 + w.d * 0.1, 0.1, 0.19) : clamp(0.17 + w.d * 0.16, 0.19, 0.32);
          q.h = clamp(0.03 + w.d * 0.16, 0.03, 0.15);
        }
        // 真的拉太開就拖著走
        if (!q.on) {
          q.t += dt;
          q.fx += mx * carry;
          q.fz += mz * carry;
          // 弓步：身體還在往前衝就先不落地，慢下來才踩實。落地點跟著身體跑，太早踩下去會貼著地滑
          if (dash > 2.5) {
            q.t = min(q.t, q.T * 0.68);
            q.h = max(q.h, 0.075);
          }
          const u = min(1, q.t / q.T),
            k = smooth(u),
            ahead = max(0, q.T - q.t) * 0.6 * rush;
          q.x = mix(q.fx, w.wx + M.vx * ahead, k);
          q.z = mix(q.fz, w.wz + M.vz * ahead, k);
          q.a = q.fa + wrap(w.wa - q.fa) * k;
          q.y = q.fy * (1 - k) + w.up * k + (to.act ? sin(PI * u) : hop(u)) * q.h; // 出招時的快步要馬上離地，慢慢抬會變成擦著地面滑
          if (u >= 1) {
            q.on = true;
            if (to.act) f.onStep?.(q, 1);
          }
        } else {
          q.y += (w.up - q.y) * ease(18, dt);
          // 身體這一格就衝出去了：搆不到的腳當場離地跟上，不要貼著地被拖走。用這一格的實際速度，平滑過的會慢半拍
          if (dash > 2.5 && !to.plant && hypot(ox, oz) > REACH - 0.06) {
            q.y = max(q.y, 0.05);
            lift(q);
            q.T = 0.11;
            q.h = 0.05;
          } else if (hypot(ox, oz) > REACH + 0.12) {
            const e = (REACH + 0.12) / hypot(ox, oz);
            [q.x, q.z] = world(ox * e, oz * e, yaw);
          }
        }
      }
    }
    for (const q of pair) {
      const n = q.s > 0 ? 'lf' : 'rf',
        [ox, oz] = local(q, yaw);
      now[n + 'x'] = ox;
      now[n + 'z'] = oz;
      now[n + 'y'] = q.y;
      now[n + 'a'] = wrap(q.a - yaw);
    }
    // 離地時腿是收起來的，不把身體往下拉
    if (air > 0) {
      const c = cos(now.hyaw),
        s = sin(now.hyaw);
      for (const [n, k] of [
        ['lf', 0.09],
        ['rf', -0.09],
      ]) {
        const d = hypot(now[n + 'x'] - now.hx - k * c, now[n + 'z'] - now.hz + k * s),
          need = 0.93 + now.hy - 0.13 - sqrt(max(0.04, 0.785 * 0.785 - d * d));
        now[n + 'y'] = max(now[n + 'y'], need * smooth(air * 1.6));
      }
    }
    // 踩得太遠的腳：寧可腳先離地，也不把身體往下拉（最多拉低 DIP）
    {
      const c = cos(now.hyaw),
        n = sin(now.hyaw),
        more = max(0, squat(to));
      for (const [q, k, o] of [
        ['lf', 0.09, L],
        ['rf', -0.09, R],
      ]) {
        const d = hypot(now[q + 'x'] - now.hx - k * c, now[q + 'z'] - now.hz + k * n),
          need = 0.93 + now.hy - 0.13 - sqrt(max(0.04, 0.785 * 0.785 - d * d)) - (o.on || !go ? DIP : 0) - more; // 走路時，還在空中的腳不拉低身體
        if (need > now[q + 'y']) now[q + 'y'] = need;
      }
    }
    if (!go) for (const q of pair) q.toe *= exp(-dt * 16);
    M.sink += (max(0, squat(now) - squat(to)) - M.sink) * ease(45, dt);
  }
  // 腳站多開，髖部就得降多少（和人形骨架的算法相同）
  const squat = P => {
    let top = 0.93 + now.hy;
    const most = top,
      c = cos(now.hyaw),
      s = sin(now.hyaw);
    for (const [n, k] of [
      ['lf', 0.09],
      ['rf', -0.09],
    ]) {
      const d = hypot(P[n + 'x'] - now.hx - k * c, P[n + 'z'] - now.hz + k * s);
      top = min(top, sqrt(max(0.04, 0.785 * 0.785 - d * d)) + 0.13 + P[n + 'y']);
    }
    return most - top;
  };

  // 走跑時的身體：髖帶路、胸口反向扭、手臂擺動、重心起伏、往移動方向傾
  function body(dt) {
    now.ry -= M.sink * 0.9;
    now.ly -= M.sink * 0.9;
    const k = M.k,
      v = M.v || 0,
      // 走路時肩髖也要反向扭、手也要擺，跑起來再加大。以前時速低於 2 m/s 完全不動，走路像用平移的
      fast = max(0.5 * smooth(v / 1.8), smooth((v - 2) / 4.5)) * k,
      w = 2 * PI * M.ph,
      c = cos(w),
      P = now,
      arm = M.to.act ? 0.25 : 1;
    P.hyaw += M.hip * k - c * 0.13 * fast;
    P.twist += -M.hip * k * 0.82 + c * 0.24 * fast * arm;
    P.hy -= 0.02 * k + 0.025 * fast - cos(2 * w + 0.9) * 0.022 * k * (1 + fast);
    P.lean += (M.back ? -0.04 : 0.13) * fast * cos(M.hip) + 0.02 * k;
    P.side -= clamp((M.lx || 0) / 7.5, -1, 1) * 0.13 * k + c * 0.03 * fast;
    P.lz -= c * 0.2 * fast * arm;
    P.ly += c * c * 0.05 * fast * arm;
    P.lx -= 0.02 * fast * arm;
    P.rz += c * 0.1 * fast * arm;
    P.ry += sin(2 * w) * 0.012 * k;
    // 站著：重心慢慢左右換，劍尖跟著呼吸起伏
    if (!M.to.exact) {
      const q = (1 - k) * 0.9,
        t = S.t;
      P.hx += sin(t * 0.83) * 0.011 * q;
      P.hyaw += sin(t * 0.61 + 1) * 0.022 * q;
      P.twist -= sin(t * 0.61 + 0.7) * 0.02 * q;
      P.ry += sin(t * 1.4 + 0.5) * 0.006 * q;
      P.dy += sin(t * 1.4 - 0.6) * 0.022 * q;
      P.dx += sin(t * 0.9) * 0.018 * q;
      P.ly += sin(t * 1.4 + 0.2) * 0.006 * q;
    }
    // 震動：受擊與格擋。往後仰、手跟著盪
    for (let i = 0; i < 3; i++) [M.jolt[i], M.joltV[i]] = spring(M.jolt[i], M.joltV[i], 0, 17, dt);
    const [jb, jd, js] = M.jolt;
    P.lean -= jb;
    P.nod -= jb * 0.5;
    P.rz -= jb * 0.35;
    P.lz -= jb * 0.3;
    P.hy -= jd;
    P.ry -= jd * 0.6;
    P.side += js;
    P.twist += js * 0.7;
  }

  // 前臂和劍的夾角太大時，把手轉回可以做到的角度
  function wrist() {
    if (!f.sword || !bones.RightHand) return;
    const q = Q[0]
      .copy(bones.Hips.quaternion)
      .multiply(bones.Spine.quaternion)
      .multiply(bones.Chest.quaternion)
      .multiply(bones.RightArm.quaternion)
      .multiply(bones.RightForeArm.quaternion);
    A.set(0, -1, 0).applyQuaternion(q);
    D.set(0, 0, 1).applyQuaternion(Q[1].copy(q).multiply(bones.RightHand.quaternion));
    const a = Math.acos(clamp(A.dot(D), -1, 1));
    M.wrist = a;
    if (a < WRIST) return;
    X.crossVectors(D, A);
    if (X.lengthSq() < 1e-5) return;
    Q[2].setFromAxisAngle(X.normalize(), a - WRIST).multiply(Q[1]);
    bones.RightHand.quaternion.copy(q.invert().multiply(Q[2]));
  }

  // 劍尖碰到地就停在地面上：手不動，把劍抬到剛好搆到地的角度，不會插進石板裡（量法：tools/lab/tip-check.mjs）。
  // 刻意插地的招，姿勢帶 stab：准許插進去幾公尺。f.ground(x, z)：那裡的地面多高，由各地圖給；沒有給就用腳下的高度
  // 空甲的兵器長短不一，插地的那一招另外調過（armour.mjs），不走這裡
  const reach = f.sword && role !== 'armour' ? f.sword.tip + 0.02 : 0;
  function rest() {
    const hand = bones.RightHand;
    if (!reach || !hand) return;
    hand.updateWorldMatrix(true, false);
    A.setFromMatrixPosition(hand.matrixWorld);
    Q[1].setFromRotationMatrix(hand.matrixWorld);
    D.set(0, 0, 1).applyQuaternion(Q[1]);
    // 主角與隊友的模型比動作骨架矮一點：用上一格模型的手低了多少，算出真正的手高
    const shown = f.hero?.bones.HandR,
      low = shown && M.handY !== undefined ? clamp(shown.matrixWorld.elements[13] - M.handY, -0.3, 0.1) : 0;
    M.handY = A.y;
    A.y += low;
    const level = f.ground ? f.ground(A.x + D.x * reach, A.z + D.z * reach) : root.position.y - (f.lift?.() ?? 0),
      m = (level + CLEAR - (M.to.stab ?? 0) - A.y) / reach;
    if (D.y >= m || m > 0.9) return;
    // 往原本的方向抬。劍幾乎垂直時，改往面前倒
    const x = D.x + 0.12 * sin(root.rotation.y),
      z = D.z + 0.12 * cos(root.rotation.y),
      k = sqrt(1 - m * m) / (hypot(x, z) || 1);
    Q[2].setFromUnitVectors(D, X.set(x * k, m, z * k)).multiply(Q[1]);
    hand.quaternion.copy(Q[0].setFromRotationMatrix(hand.parent.matrixWorld).invert().multiply(Q[2]));
  }

  f.update = (dt, o) => {
    if (f.lift) root.position.y = f.lift();
    // 出劍時往前送的一步（boss/lunge.mjs）。各地圖每一格都會把人擺回規則裡的位置，所以這裡只要加上去
    if (f.lunge) {
      const o = f.lunge(dt);
      root.position.x += o.x;
      root.position.z += o.z;
      M.push = [o.x, o.z];
    }
    if (role !== 'player' && M.to.spin) root.rotation.y += M.to.spin; // 團長的離地高度與整圈轉身。玩家的轉身由各地圖加
    feet(dt);
    body(dt);
    // 原本的走路是把腳前後擺，會滑，所以把它看到的速度歸零
    S.px = root.position.x;
    S.pz = root.position.z;
    S.vx = S.vz = 0;
    S.walk = 0;
    base.update(dt, o);
    joints.update(dt, [L.toe, R.toe]);
    wrist();
    rest();
    // 裙襬與髮梢：被大腿頂開、被速度往後帶，慢半拍
    const fwd = max(now.lfz, now.rfz),
      rear = min(now.lfz, now.rfz),
      lz = clamp(M.lz || 0, -8, 8),
      lx = clamp(M.lx || 0, -8, 8);
    [M.sk, M.skV] = spring(M.sk, M.skV, clamp(lz * 0.075, -0.6, 0.6) + sin(S.t * 0.9) * 0.02, 11, dt);
    [M.sz, M.szV] = spring(M.sz, M.szV, clamp(-lx * 0.05, -0.4, 0.4), 10, dt);
    [M.hair, M.hairV] = spring(M.hair, M.hairV, clamp(lz * 0.06, -0.5, 0.5) + now.lean * 0.5 + sin(S.t * 1.1) * 0.03, 9, dt);
    bones.SkirtF?.rotation.set(min(0.2, M.sk * 0.5) - max(0, fwd - 0.1) * 0.85 - now.lean * 0.1, 0, M.sz * 0.6);
    bones.SkirtB?.rotation.set(max(-0.1, M.sk) + max(0, -rear - 0.12) * 0.75 - now.lean * 0.1, 0, M.sz);
    bones.HairTip?.rotation.set(M.hair - now.nod * 0.4, 0, M.sz * 0.5);
  };
  f.motion = M;
  return f;
}

/* ---------- 時間軸：關鍵姿勢之間用不停頓的曲線接起來 ---------- */
// 揮劍掃過正前方（碰到人）的那一格要最快。曲線在每個關鍵格都會慢一點，那一格剛好又是關鍵格，
// 所以原本每一劍都是碰到人之前先煞車、碰到之後才又加速（tools/lab/body-check.mjs 量的：命中時只有最快的四、五成）。
// 關鍵姿勢與時間都不變，只把那一格前後的時間擠過去。from、full：前後每秒都轉多少弧度才算揮到一半；gain：快幾成
const SNAP = { from: 7, full: 15, gain: 0.45, turn: 0.2 };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = a => {
    const l = hypot(...a) || 1;
    return a.map(v => v / l);
  },
  arc = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)),
  // 球面上由 a 走到 b
  slerp = (a, b, t) => {
    const w = arc(a, b),
      n = sin(w);
    if (n < 1e-4) return unit(a.map((v, i) => v + (b[i] - v) * t));
    const p = sin(w * (1 - t)) / n,
      q = sin(w * t) / n;
    return a.map((v, i) => v * p + b[i] * q);
  },
  // 從 a 沿著切線 v 走一段
  along = (a, v) => {
    const l = hypot(...v);
    return l < 1e-6 ? a : a.map((x, i) => x * cos(l) + (v[i] / l) * sin(l));
  };
// 單調三次曲線在第 i 個關鍵格的速度：前後同號時取加權調和平均，反向就停
const flow = (h, d, i) => {
  if (d[i - 1] * d[i] <= 0) return 0;
  const a = 2 * h[i] + h[i - 1],
    b = h[i] + 2 * h[i - 1];
  return (a + b) / (a / d[i - 1] + b / d[i]);
};
// 劍尖方向（dx dy dz）在球面上走。直接內插三個數字的話，劈下來時劍會在半空突然翻過去，到了面前反而慢
function aim(list, h) {
  const n = list.length,
    P = list.map(([, q]) => unit([q.dx, q.dy, q.dz])),
    w = h.map((x, i) => arc(P[i], P[i + 1]) / x),
    snap = new Array(n).fill(0),
    V = P.map(() => [0, 0, 0]);
  // 在 at 這一點，由 a 往 b 的行進方向
  const way = (a, b, at) => {
    const d = b.map((v, i) => v - a[i]),
      k = dot(d, at);
    return unit(d.map((v, i) => v - at[i] * k));
  };
  for (let i = 1; i < n - 1; i++) {
    const a = way(P[i - 1], P[i], P[i]),
      b = way(P[i], P[i + 1], P[i]),
      k = dot(a, b);
    if (k <= 0) continue;
    V[i] = unit(a.map((v, j) => v + b[j])).map(v => v * k * flow(h, w, i));
    // 前後都轉得快，而且是同一個方向：這是揮到一半，不是起手或收勢
    if (k > SNAP.turn) snap[i] = SNAP.gain * smooth((min(w[i - 1], w[i]) - SNAP.from) / (SNAP.full - SNAP.from));
  }
  const at = (i, s) => {
    const x = h[i] / 3,
      a = P[i],
      b = along(
        P[i],
        V[i].map(v => v * x),
      ),
      c = along(
        P[i + 1],
        V[i + 1].map(v => -v * x),
      ),
      m = slerp(b, c, s);
    return slerp(slerp(slerp(a, b, s), m, s), slerp(m, slerp(c, P[i + 1], s), s), s);
  };
  return { snap, at };
}
// 單調三次曲線（PCHIP）：經過每個關鍵格都保持速度，只在真的反向的地方停；不會衝過頭。
// hold：揮到一半的那一格（碰到人）手與劍停幾秒。規則是時間到之後的第一格才算打中，劍很快，不停一下就已經掃過去了
export function timeline(list, KEY, hold = 0) {
  const n = list.length,
    T = list.map(l => l[0]),
    h = T.slice(1).map((t, i) => t - T[i]),
    blade = list[0][1].dx === undefined ? null : aim(list, h),
    snap = blade?.snap ?? new Array(n).fill(0),
    names = Object.keys(list[0][1]).filter(k => !blade || !['dx', 'dy', 'dz'].includes(k)),
    track = {};
  for (const k of names) {
    const y = list.map(l => l[1][k]),
      d = h.map((x, i) => (y[i + 1] - y[i]) / x);
    track[k] = { y, m: y.map((_, i) => (i && i < n - 1 ? flow(h, d, i) : 0)) };
  }
  // 各部位錯開：髖早 0.03 秒，軀幹早 0.015 秒，頭最後。劍尖準時：命中那一格要正好在對手身上
  const LAG = {
    hx: 0.03, hy: 0.03, hz: 0.03, hyaw: 0.03, lean: 0.015, side: 0.015, twist: 0.018, lx: -0.02, ly: -0.02, lz: -0.02, nod: -0.03,
    look: -0.03,
  };
  // 停的那一下：[實際時間, 時間軸上的時間]。後半劍照原本的速度揮完，停掉的時間從後面的收勢補回來
  const beat = [];
  if (hold)
    snap.forEach((k, i) => {
      if (!k) return;
      beat.push([T[i], T[i]], [T[i] + hold, T[i]]);
      if (!snap[i + 1] && h[i + 1] > hold * 3) beat.push([T[i + 1] + hold, T[i + 1]], [T[i + 2], T[i + 2]]);
      else beat.push([T[i + 1], T[i + 1]]);
    });
  const pause = t => {
    const i = beat.findIndex(b => b[0] > t);
    if (i < 1) return t;
    const [[a, x], [b, y]] = [beat[i - 1], beat[i]];
    return x + ((y - x) * (t - a)) / (b - a);
  };
  // 第幾段、走到幾成
  const where = t => {
    if (t <= T[0]) return [0, 0];
    if (t >= T[n - 1]) return [n - 2, 1];
    let i = 0;
    while (t > T[i + 1]) i++;
    const u = (t - T[i]) / h[i];
    return [i, u + snap[i] * u * (1 - u) * (1 - u) - snap[i + 1] * u * u * (1 - u)];
  };
  const at = (k, t) => {
    const { y, m } = track[k],
      [i, s] = where(LAG[k] ? t : pause(t)),
      a = s * s * (3 - 2 * s),
      b = s * (1 - s) * (1 - s),
      c = -s * s * (1 - s);
    return y[i] * (1 - a) + y[i + 1] * a + (b * m[i] + c * m[i + 1]) * h[i];
  };
  return (t, lag = 1) => {
    const o = { exact: KEY || true, act: 1, at: t };
    for (const k of names) o[k] = at(k, t + (LAG[k] || 0) * lag);
    if (blade) [o.dx, o.dy, o.dz] = blade.at(...where(pause(t)));
    return o;
  };
}
