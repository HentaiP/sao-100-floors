// 彎曲、會上下坡的路（層內共用）：一串點連成走廊，每一點有高度與半寬。沒有依賴 three，Node 測試直接讀。
// 點：[x, z, 高度, 半寬]。走廊的邊界是「離中線的距離減去那一處的半寬」。
import { hypot, min, max, clamp, mix } from '../core/math.mjs';
export function createTrail(points, { pad = 0.35, blocks = [] } = {}) {
  const segs = [];
  let L = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i],
      b = points[i + 1],
      len = hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, len, s: L });
    L += len;
  }
  // 最近的一段：d 是離中線多遠，out 是超出邊界多少（負的在裡面），s 是沿路走了幾公尺
  function near(x, z) {
    let best = null;
    for (const g of segs) {
      const dx = g.b[0] - g.a[0],
        dz = g.b[1] - g.a[1],
        k = clamp(((x - g.a[0]) * dx + (z - g.a[1]) * dz) / (g.len * g.len)),
        px = g.a[0] + dx * k,
        pz = g.a[1] + dz * k,
        d = hypot(x - px, z - pz),
        half = mix(g.a[3], g.b[3], k),
        out = d - half;
      if (!best || out < best.out)
        best = {
          x: px, z: pz, d, half, out, s: g.s + g.len * k, side: ((x - px) * -dz + (z - pz) * dx) / g.len, dx: dx / g.len,
          dz: dz / g.len,
        };
    }
    return best;
  }
  // 高度用距離加權，轉角與寬的平台才不會有階梯
  function stand(x, z) {
    let w = 0,
      y = 0;
    for (const g of segs) {
      const dx = g.b[0] - g.a[0],
        dz = g.b[1] - g.a[1],
        k = clamp(((x - g.a[0]) * dx + (z - g.a[1]) * dz) / (g.len * g.len)),
        d = hypot(x - g.a[0] - dx * k, z - g.a[1] - dz * k),
        q = 1 / (d * d + 0.04) ** 2;
      w += q;
      y += q * mix(g.a[2], g.b[2], k);
    }
    return y / w;
  }
  function at(s) {
    const g = segs.find(q => s <= q.s + q.len) ?? segs.at(-1),
      k = clamp((s - g.s) / g.len);
    return {
      x: mix(g.a[0], g.b[0], k),
      z: mix(g.a[1], g.b[1], k),
      y: mix(g.a[2], g.b[2], k),
      half: mix(g.a[3], g.b[3], k),
      dx: (g.b[0] - g.a[0]) / g.len, dz: (g.b[1] - g.a[1]) / g.len,
    };
  }
  const push = (p, k) => {
    const n = near(p.x, p.z);
    if (n.out > -k) {
      const r = max(0, n.half - k) / (n.d || 1);
      p.x = n.x + (p.x - n.x) * r;
      p.z = n.z + (p.z - n.z) * r;
      return true;
    }
    return false;
  };
  function limit(p, k = pad) {
    let hit = push(p, k);
    for (const [x, z, r] of blocks) {
      const R = r + 0.3,
        d = hypot(p.x - x, p.z - z);
      if (d < R) {
        const q = R / (d || 1);
        p.x = d ? x + (p.x - x) * q : x + R;
        p.z = z + (p.z - z) * q;
        hit = true;
      }
    }
    push(p, k);
    return hit;
  }
  const inside = (x, z, k = 0) => near(x, z).out <= -k;
  const reach = (px, pz, ex, ez, spare = 1.2, least = 0.3) => {
    let k = 1;
    for (; k > least; k -= 0.04) if (near(px + (ex - px) * k, pz + (ez - pz) * k).out <= spare) break;
    return max(least, min(1, k));
  };
  return { points, length: L, near, stand, at, limit, inside, reach, blocks };
}
