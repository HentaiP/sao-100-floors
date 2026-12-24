// 團長的頭髮（層主 2026-12-24：分成太多束、不夠細；髮型和 boss.md 不一樣）。
// 髮型照三面圖一撮一撮排，位置在 captain-locks.mjs：側分、正中間一大撮斜過鼻樑、兩側往外翹、兩束垂到胸口、後腦剪成三層。
// 每一撮是一條弧面的髮片，貼圖上是四十多根細髮絲，往髮尾收成一點，絲與絲之間透空。反光順著髮絲走，頭後的光環會從邊緣透過來。
// 頭部座標：y 從下巴量起（公尺），x 是她的左手邊，z 是正前方。
import * as THREE from 'three';
import { lehmer, mix, smooth, clamp } from '../core/math.mjs';
import { FRONT, SIDE, OUTER, LONG, WISPS, BACK_TIPS } from './captain-locks.mjs';

const { sin, cos, PI, pow, abs, max, min, hypot, atan2 } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  step = (a, b, x) => smooth((x - a) / (b - a));

/* ---------- 髮型的外輪廓：[高, 半寬, 往前, 往後]，公釐，量自三面圖的正面、背面、左側 ---------- */
const CZ = -18, // 頭髮的中心比臉的中心後面一點
  MID = 130,
  RINGS = [
    [244, 0, 0, 0],
    [241.5, 22, 28, 32],
    [233.5, 43, 47, 57],
    [224, 54, 65, 79],
    [211, 68, 84, 97],
    [198, 80, 97, 107],
    [185, 89.5, 108, 115],
    [160, 101, 119, 125],
    [134, 107, 122.5, 131],
    [108, 111, 119.5, 132],
    [82, 111, 112, 129],
    [56, 107.5, 104, 122],
    [30, 100, 97, 110],
    [4, 87, 90, 93],
    [-20, 77, 87, 82],
    [-60, 76, 86, 80],
  ],
  LOW = RINGS.at(-1)[0],
  HIGH = RINGS[0][0];
const ringAt = y => {
  let i = 0;
  while (i < RINGS.length - 2 && y < RINGS[i + 1][0]) i++;
  const t = clamp((RINGS[i][0] - y) / (RINGS[i][0] - RINGS[i + 1][0])),
    g = (k, c) => RINGS[clamp(k, 0, RINGS.length - 1)][c];
  return [1, 2, 3].map(c => {
    // 最上面兩格照圓頂的弧，不然頭頂會是尖的
    if (!i) return g(1, c) * Math.sqrt(1 - (1 - t) ** 2);
    const [a, b, d, e] = [g(i - 1, c), g(i, c), g(i + 1, c), g(i + 2, c)];
    return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
  });
};
// 前半圈有多方：2 是橢圓。瀏海貼著臉往兩側收，所以比橢圓尖：正面看在眼尾的那一撮，側面看只在眼睛旁邊，不是鼓在前面
const SLOPE = [
    [240, 2],
    [210, 1.4],
    [188, 1.33],
    [161, 1.24],
    [125, 1.2],
    [100, 1.22],
    [60, 1.4],
    [20, 1.7],
  ],
  slope = y => {
    if (y >= SLOPE[0][0]) return SLOPE[0][1];
    for (let i = 1; i < SLOPE.length; i++)
      if (y >= SLOPE[i][0]) return mix(SLOPE[i][1], SLOPE[i - 1][1], (y - SLOPE[i][0]) / (SLOPE[i - 1][0] - SLOPE[i][0]));
    return SLOPE.at(-1)[1];
  };
// a：方向，0 是正前方、正的往她的左邊；y：高度；k：離頭皮多遠（1 是最外層）
export function onHair(a, y, k = 1) {
  const [w, f, b] = ringAt(y),
    x = sin(a),
    z = cos(a),
    n = z > 0 ? slope(y) : 2.15,
    q = pow(pow(abs(x), n) + pow(abs(z), n), -1 / n);
  return V(x * q * w * k, y - (1 - k) * 60 * step(MID, 240, y), CZ + z * q * (z > 0 ? f : b) * k);
}
const solve = (lo, hi, up, n = 16) => {
  for (let i = 0; i < n; i++) {
    const m = (lo + hi) / 2;
    if (up(m)) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
// 正面看在 (x, y)、側面看在 (z, y) 的那一點，落在髮型表面的哪裡
const faceOn = (x, y, k) =>
    onHair(
      solve(-PI / 2, PI / 2, a => onHair(a, y, k).x < x),
      y,
      k,
    ),
  sideOn = (z, y, k, s) => {
    const p = onHair(
      solve(0, PI, a => onHair(a, y, k).z > z),
      y,
      k,
    );
    p.x *= s;
    return p;
  };
// 從頭的中心往 d 看出去，碰到髮型表面的哪裡
const hit = (d, k) => {
  const a = atan2(d.x, d.z),
    th = atan2(hypot(d.x, d.z), d.y),
    y = solve(LOW, HIGH, h => {
      const p = onHair(a, h);
      return atan2(hypot(p.x, p.z - CZ), p.y - MID) > th;
    });
  return onHair(a, y, k);
};
const toward = p => V(p.x, p.y - MID, p.z - CZ).normalize();
// 沿著頭形最短的路，從 p 走到 q，像頭髮順著頭流下來
function flow(p, q, k0, k1, n, flick = 0) {
  const a = toward(p),
    b = toward(q),
    w = Math.acos(clamp(a.dot(b), -1, 1)) || 1e-4;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return hit(
      a
        .clone()
        .multiplyScalar(sin((1 - t) * w) / sin(w))
        .addScaledVector(b, sin(t * w) / sin(w)),
      mix(k0, k1, smooth(t * 1.7)) + flick * pow(t, 3.2),
    );
  });
}
// 分線：u = 0 在前額上方（偏她的右邊），u = 1 是後腦的髮旋
const partAt = (u, side = 0, k = 1) => {
  const x = mix(-30, 0, smooth(u)) + side,
    z = mix(42, -44, u);
  return onHair(
    atan2(x, z - CZ),
    solve(150, HIGH, y => {
      const p = onHair(atan2(x, z - CZ), y);
      return hypot(p.x, p.z - CZ) > hypot(x, z - CZ);
    }),
    k,
  );
};

/* ---------- 貼圖：八欄，每一欄是一整撮。0 不透空；1、2 收成一點；3、4 分成兩點；5 剪齊的亂髮尾；6 稀疏；7 幾根 ---------- */
const COLS = 8,
  KIND = { solid: [0], one: [1, 2], two: [3, 4], cut: [5], thin: [6], wisp: [7] },
  // n 幾根、tips 收成幾點、from 從哪裡開始收、w 每根多粗（2048 寬的貼圖上的像素）
  STYLE = [
    { n: 80, tips: 0, w: 5.4 },
    { n: 88, tips: 1, w: 4.4, from: 0.68 },
    { n: 82, tips: 1, w: 4.6, from: 0.6 },
    { n: 86, tips: 2, w: 4.4, from: 0.66 },
    { n: 78, tips: 2, w: 4.4, from: 0.58 },
    { n: 80, tips: 5, w: 4.2, from: 0.74 },
    { n: 24, tips: 3, w: 3.6, from: 0.4 },
    { n: 6, tips: 4, w: 3.2, from: 0.4 },
  ];
function strandsTexture(scale = 1) {
  const W = 2048 * scale,
    H = 1024 * scale,
    cw = W / COLS,
    rnd = lehmer(4099),
    [ink, mask] = [0, 1].map(() => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      return c.getContext('2d', { willReadFrequently: true });
    });
  // 髮絲之間透空的地方也填髮色，縮小看的時候邊緣才不會發黑
  ink.fillStyle = 'rgb(206,182,190)';
  ink.fillRect(0, 0, W, H);
  mask.fillStyle = '#000';
  mask.fillRect(0, 0, W, H);
  STYLE.forEach(({ n, tips, w, from = 1 }, col) => {
    const x0 = col * cw,
      pad = 8 * scale,
      wide = cw - pad * 2,
      ends =
        tips === 1
          ? [[wide * (0.42 + 0.16 * rnd()), 1]]
          : Array.from({ length: max(1, tips) }, (_, i) => [
              ((i + 0.5) / max(1, tips) + (rnd() - 0.5) * 0.12) * wide,
              i % 2 ? 0.9 + 0.1 * rnd() : 0.82 + 0.18 * rnd(),
            ]);
    if (!tips) {
      mask.fillStyle = '#fff';
      mask.fillRect(x0, 0, cw, H);
      ink.fillStyle = 'rgb(182,154,164)';
      ink.fillRect(x0, 0, cw, H);
    }
    // 先畫暗的、再畫亮的，亮的疊在上面才有前後
    const list = Array.from({ length: n }, (_, i) => ({ at: ((i + 0.15 + 0.7 * rnd()) / n) * wide, tone: rnd() })).sort(
      (a, b) => a.tone - b.tone,
    );
    for (const { at, tone } of list) {
      const [ex, el] = tips ? ends.reduce((a, b) => (abs(b[0] - at) < abs(a[0] - at) ? b : a)) : [at, 2],
        reach = wide / max(1, tips) / (tips === 1 ? 1.9 : 2),
        // 離這一撮的中線多遠：外側的髮絲先收尖，中間的留到最後
        off = tips ? clamp(abs(at - ex) / reach) : 0,
        edge = clamp(abs(at / wide - 0.5) * 2),
        len = tips ? min(1, el * mix(1, 0.8, off * off) * (0.95 + 0.07 * rnd())) : 1.02,
        bow = (rnd() - 0.5) * 11 * scale,
        ph = rnd() * 6,
        th = w * scale * (0.65 + 0.7 * rnd()),
        // 每一撮的兩側暗一點，撮與撮之間才分得開
        // 一撮裡再分幾小股，深淺慢慢變
        lit = mix(1, 0.8, pow(edge, 3)) * (0.955 + 0.045 * sin((at / wide) * 21 + col * 2.1)) * (rnd() < 0.07 ? 0.84 : 1),
        begin = tips ? 0.075 * rnd() * rnd() + 0.03 * edge : 0,
        left = [],
        right = [];
      for (let k = 0; k <= 26; k++) {
        const t = mix(begin, len, k / 26),
          g = tips ? pow(max(0, (t - from) / max(0.05, len - from)), 1.35) : 0,
          x = x0 + pad + clamp(mix(at, ex, g * 0.97) + bow * sin(t * 4 + ph) * (1 - g), 0, wide),
          half = (th / 2) * (tips ? pow(max(0, 1 - pow(t / len, 6)), 0.8) : 1) + 0.12 * scale;
        left.push([x - half, t * H]);
        right.unshift([x + half, t * H]);
      }
      const draw = (g, dx, style) => {
        g.beginPath();
        [...left, ...right].forEach(([x, y], j) => (j ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)));
        g.closePath();
        g.fillStyle = style;
        g.fill();
      };
      draw(ink, 1.2 * scale, `rgba(${160 * lit},${130 * lit},${142 * lit},.3)`);
      draw(ink, 0, `rgb(${mix(222, 252, tone) * lit},${mix(203, 243, tone) * lit},${mix(210, 246, tone) * lit})`);
      draw(mask, 0, '#fff');
    }
  });
  const a = ink.getImageData(0, 0, W, H),
    m = mask.getImageData(0, 0, W, H).data;
  for (let i = 0; i < m.length; i += 4) a.data[i + 3] = m[i];
  const t = new THREE.DataTexture(new Uint8Array(a.data.buffer), W, H, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* ---------- 髮片 ---------- */
class Cards {
  constructor(low) {
    Object.assign(this, { P: [], N: [], C: [], U: [], T: [], I: [], low });
  }
  // A、B：左右兩條邊線（同樣多點）。整片往外拱一點，看得出厚度
  span(
    A,
    B,
    out,
    { kind = 1, tone = 1, dark = 0.8, arch = 0.3, lift = 0, flip = false, soft = 1, cols = this.low ? 3 : 5 } = {},
  ) {
    const n = A.length - 1,
      base = this.P.length / 3,
      mid = A.map((p, i) => p.clone().add(B[i]).multiplyScalar(0.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        d = mid[min(n, i + 1)]
          .clone()
          .sub(mid[max(0, i - 1)])
          .normalize(),
        o = out(mid[i], t),
        x = B[i].clone().sub(A[i]),
        w = x.length() / 2;
      if (w > 1e-3) x.normalize();
      else x.copy(d).cross(o).normalize();
      const m = x.clone().cross(d).normalize();
      if (m.dot(o) < 0) m.negate();
      const half = max(1.5, w * 1.1),
        shade = tone * mix(dark, 1, smooth(t * 2.4));
      for (let j = 0; j <= cols; j++) {
        const q = (j / cols) * 2 - 1,
          p = mid[i]
            .clone()
            .addScaledVector(x, q * half)
            .addScaledVector(m, lift + (0.45 - q * q) * half * arch),
          nm = m
            .clone()
            .addScaledVector(o, 0.6)
            .addScaledVector(x, q * 0.5)
            .normalize();
        this.P.push(p.x, p.y, p.z);
        this.N.push(nm.x, nm.y, nm.z);
        this.C.push(shade, step(0.78, 1, t), soft);
        this.U.push((kind + 0.5 + (flip ? -q : q) * 0.47) / COLS, 0.998 * t);
        this.T.push(d.x, d.y, d.z);
      }
    }
    this.weave(base, n, cols);
  }
  // 圓的一束：正面、側面看都一樣寬
  rope(pts, r, { kind = 1, tone = 1, dark = 0.85, sides = this.low ? 6 : 9, flat = 0.82 } = {}) {
    const n = pts.length - 1,
      base = this.P.length / 3,
      z0 = V(0, 0, 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        d = pts[min(n, i + 1)]
          .clone()
          .sub(pts[max(0, i - 1)])
          .normalize(),
        x = d.clone().cross(z0).normalize(),
        y = x.clone().cross(d).normalize();
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * PI * 2,
          m = x.clone().multiplyScalar(cos(a)).addScaledVector(y, sin(a)),
          p = pts[i]
            .clone()
            .addScaledVector(x, cos(a) * r(t))
            .addScaledVector(y, sin(a) * r(t) * flat),
          // 一圈走過貼圖的一整欄再走回來，接縫才對得上
          u = j / sides < 0.5 ? (j / sides) * 2 : 2 - (j / sides) * 2;
        this.P.push(p.x, p.y, p.z);
        this.N.push(m.x, m.y, m.z);
        this.C.push(tone * mix(dark, 1, smooth(t * 2.4)) * mix(0.8, 1, 0.5 + 0.5 * sin(a)), step(0.8, 1, t), 1);
        this.U.push((kind + 0.5 + (u * 2 - 1) * 0.42) / COLS, 0.998 * t);
        this.T.push(d.x, d.y, d.z);
      }
    }
    this.weave(base, n, sides);
  }
  weave(base, n, cols) {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < cols; j++) {
        const a = base + i * (cols + 1) + j,
          b = a + 1,
          c = a + cols + 1;
        this.I.push(a, c, b, b, c, c + 1);
      }
  }
  // pts：中線；wide(t)：那裡的半寬；out(p, t)：朝外的方向；tone：深淺；dark：髮根多暗；arch：弧度；lift：整片往外推多少（公釐）；from：貼圖從哪裡開始用
  add(
    pts,
    wide,
    out,
    {
      kind = 1,
      tone = 1,
      dark = 0.8,
      arch = 0.45,
      lift = 0,
      flip = false,
      from = 0,
      soft = 1,
      cols = this.low ? 2 : 4,
      turn = 0,
    } = {},
  ) {
    const n = pts.length - 1,
      base = this.P.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        d = pts[min(n, i + 1)]
          .clone()
          .sub(pts[max(0, i - 1)])
          .normalize(),
        o = out(pts[i], t),
        x = d.clone().cross(o).normalize(),
        m = x.clone().cross(d).normalize();
      if (turn) {
        const c = cos(turn * t),
          s = sin(turn * t),
          x1 = x.clone().multiplyScalar(c).addScaledVector(m, s);
        m.multiplyScalar(c).addScaledVector(x, -s);
        x.copy(x1);
      }
      const half = wide(t),
        shade = tone * mix(dark, 1, smooth(t * 2.4));
      for (let j = 0; j <= cols; j++) {
        const q = (j / cols) * 2 - 1,
          p = pts[i]
            .clone()
            .addScaledVector(x, q * half)
            .addScaledVector(m, lift - q * q * half * arch),
          nm = m
            .clone()
            .addScaledVector(o, 0.7)
            .addScaledVector(x, q * 0.55)
            .normalize();
        this.P.push(p.x, p.y, p.z);
        this.N.push(nm.x, nm.y, nm.z);
        this.C.push(shade, step(0.78, 1, t), soft);
        this.U.push((kind + 0.5 + (flip ? -q : q) * 0.47) / COLS, mix(from, 0.998, t));
        this.T.push(d.x, d.y, d.z);
      }
    }
    this.weave(base, n, cols);
  }
}
const away = p => V(p.x, max(0, p.y - 120) * 1.15, p.z - CZ).normalize(),
  through = (pts, n) => {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    return Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n));
  },
  // 照每一個量測點的寬度平滑內插
  widths =
    (w, k = 1) =>
    t => {
      const f = clamp(t) * (w.length - 1),
        i = min(w.length - 2, Math.floor(f));
      return (mix(w[i], w[i + 1], smooth(f - i)) / 2) * k;
    };

function groom(low) {
  const H = new Cards(low),
    rnd = lehmer(9311),
    rr = (a, b) => a + rnd() * (b - a),
    any = list => list[(rnd() * list.length) | 0],
    N = low ? 8 : 14;
  // 一撮：底下一整片，上面再疊一片窄的、偏一邊，看得出厚度；旁邊跟一兩根散開的
  const lock = (
    pts,
    w,
    { style = 'one', tone = 1, dark = 0.82, soft = 1, over = true, loose = 0.5, arch = 0.45, out = away, n = N, turn = 0 } = {},
  ) => {
    // 貼圖上的髮絲在髮尾前就收尖了：中線多走一小段，看到的尖端才會落在量到的位置
    const a = pts.at(-2),
      b = pts.at(-1),
      long = pts.reduce((s, p, i) => (i ? s + p.distanceTo(pts[i - 1]) : 0), 0),
      line = through([...pts, b.clone().addScaledVector(b.clone().sub(a).normalize(), long * 0.075)], n);
    // 從頭頂長出來的：髮根埋進分線裡，從上面看才不會是一片一片疊著的
    if (pts[0].y > 200)
      line.forEach((p, i) => {
        const k = 1 - smooth(i / n / 0.16);
        if (k) p.add(away(p).multiplyScalar(-2.6 * k));
      });
    H.add(line, widths(w, 1.06), out, { kind: any(KIND[style]), tone, dark, soft, arch, flip: rnd() < 0.5, turn });
    if (over) {
      const s = rnd() < 0.5 ? -1 : 1,
        off = rr(0.12, 0.24) * s,
        w2 = widths(w, rr(0.52, 0.66)),
        w1 = widths(w);
      const moved = line.map((p, i) => {
        const t = i / n,
          d = line[min(n, i + 1)]
            .clone()
            .sub(line[max(0, i - 1)])
            .normalize();
        return p.clone().addScaledVector(d.cross(out(p, t)).normalize(), w1(t) * off * 2 * (1 - 0.6 * t));
      });
      H.add(moved.slice(0, n), t => w2(t * 0.94), out, {
        kind: any([1, 2, 3]),
        tone: tone * rr(1.02, 1.08),
        dark,
        soft,
        arch,
        lift: 1.3,
        flip: rnd() < 0.5,
        turn,
      });
    }
    if (!low && rnd() < loose) {
      // 髮尾岔出去的幾根
      const s = rnd() < 0.5 ? -1 : 1,
        a = max(1, Math.floor(n * 0.42)),
        tail = line.slice(a).map((p, i, l) => {
          const t = i / (l.length - 1),
            d = l[min(l.length - 1, i + 1)]
              .clone()
              .sub(l[max(0, i - 1)])
              .normalize();
          return p
            .clone()
            .addScaledVector(d.cross(out(p, t)).normalize(), s * (3 + 11 * t * t))
            .addScaledVector(out(p, t), 1.6 + 3 * t);
        });
      H.add(tail, t => 3.4 - 1.2 * t, out, {
        kind: any(KIND.wisp), tone: tone * 1.04, dark: 0.95,
        soft,
        arch: 0, from: 0.3, cols: 1,
        flip: rnd() < 0.5,
      });
    }
  };
  // 頭皮：不透空的一層，撮與撮之間看到的是暗的髮色
  {
    const c = low ? 18 : 26;
    for (let i = 0; i < c; i++) {
      const a = ((i + 0.5) / c - 0.5) * PI * 2,
        side = abs(a),
        end = side < 1 ? 196 : side < 1.95 ? 112 : 58;
      H.add(flow(onHair(a, 243.4, 0.94), onHair(a, end, 0.9), 0.94, side < 1 ? 0.88 : 0.74, 7), () => (PI * 104) / c, away, {
        kind: side < 1 ? 0 : 5,
        tone: 0.8, dark: 1.05, arch: 0, cols: 1,
      });
    }
  }
  // 後腦的底層：剪短的髮尾往正中間收。耳朵那一段空著，耳後的幾撮在 captain-locks.mjs
  for (const [count, y0, k0, y1, k1, tone, w, style] of [
    [13, 128, 0.76, -4, 0.8, 0.72, 27, 'cut'],
    [14, 152, 0.82, 12, 0.86, 0.79, 28, 'two'],
    [14, 190, 0.88, 40, 0.9, 0.86, 30, 'two'],
  ])
    for (let i = 0; i < count; i++) {
      const q = (i + 0.5) / count,
        a = mix(2.2, PI * 2 - 2.2, q) + rr(-0.05, 0.05),
        back = 1 - abs(q * 2 - 1);
      lock(
        flow(
          onHair(a, y0, k0),
          onHair(a + (PI - a) * 0.12 + rr(-0.06, 0.06), mix(y1 + 12, y1 - 10, back) + rr(-9, 9), k1),
          k0,
          k1 + rr(-0.02, 0.03),
          5,
        ),
        [w * 0.7, w, w * 0.95, w * 0.62, 2],
        { style, tone, dark: 0.72, loose: 0.25, over: !low },
      );
    }
  // 背面看得到的三輪，髮尾照背面圖的位置。最外面那一輪從髮旋長出來，中間往下收成 V
  for (const [, k0, k1, y0, tips] of [...BACK_TIPS].reverse())
    for (const [x, y] of tips) {
      const a = PI - solve(-PI / 2, PI / 2, v => onHair(PI - v, y, k1).x < x),
        s = x < 0 ? -1 : 1,
        end = onHair(a, y, k1),
        root = y0 ? onHair(PI - (PI - a) * 0.86, y0, k0) : partAt(0.97, x * 0.12, k0),
        side = step(60, 100, abs(x));
      lock(flow(root, end, k0, k1 + 0.05 * side, 6), y0 ? [18, 28, 31, 29, 20, 10, 2] : [7, 21, 33, 34, 25, 12, 2], {
        style: any(['one', 'one', 'two']),
        tone: mix(0.72, 1.01, step(0.9, 1, k0)),
        dark: y0 ? 0.72 : 0.92,
        loose: 0.6,
      });
    }
  // 太陽穴：瀏海與耳朵之間，側面看才不會露出額頭
  for (const s of [1, -1])
    for (const [a, y, u, k] of [
      [0.74, 130, 0.05, 0.935],
      [0.86, 112, 0.1, 0.945],
      [1.0, 104, 0.16, 0.945],
      [1.66, 124, 0.46, 0.94],
      [1.8, 118, 0.54, 0.93],
      [1.94, 112, 0.62, 0.92],
      [1.14, 112, 0.22, 0.955],
      [1.3, 118, 0.3, 0.95],
      [1.5, 116, 0.38, 0.945],
    ])
      lock(flow(partAt(u, s * 2, k), onHair(s * a, y + rr(-6, 6), k), k, k, 6), [14, 27, 32, 31, 24, 12, 2], {
        style: any(['one', 'two']),
        tone: 0.88, dark: 0.92, soft: 0, over: false, loose: 0.3,
      });
  // 頭頂：從分線往兩側蓋的一整層，墊在量到的那幾撮底下
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1,
      q = ((i >> 1) + 0.5) / 13,
      a = s * mix(0.06, 2.9, q);
    lock(
      flow(
        partAt(clamp(q * 1.25 - 0.1), s * -2, 0.96),
        onHair(a, mix(184, 134, step(0.62, 1.15, abs(a))) + rr(-5, 5), 0.95),
        0.96,
        0.948,
        6,
      ),
      [9, 26, 40, 42, 33, 17, 3],
      { tone: 0.97, dark: 0.98, over: false, loose: 0, soft: 0 },
    );
  }
  // 分線：一排窄的往兩邊倒，把兩邊的髮根接起來
  for (let i = 0; i < (low ? 16 : 30); i++) {
    const s = i % 2 ? 1 : -1,
      u = (i + 0.5) / (low ? 16 : 30),
      root = partAt(u, s * -1.5, 0.992),
      p = partAt(clamp(u + rr(-0.04, 0.04)), s * rr(44, 58), 0.985);
    H.add(flow(root, p, 0.992, 0.978, 7), widths([7, 15, 19, 18, 13, 3]), away, {
      kind: any([1, 2, 3]),
      tone: rr(0.98, 1.05),
      dark: 0.94, arch: 0.3, soft: 0,
      flip: rnd() < 0.5,
    });
  }
  // 三面圖上量得到的每一撮：兩條邊線各自放到髮型表面，再撐成一片。髮絲在貼圖的尾端前就收尖，所以整片多走一小段
  const edges = (A, B, k0, k1, at, { style, tone, dark, soft = 1, flare = null, n = N + 2 }) => {
    const line = (P, over) => {
        const c = new THREE.CatmullRomCurve3(
            P.map(([u, y]) => V(u, y, 0)),
            false,
            'centripetal',
          ),
          pts = [];
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * (1 + over),
            q = t <= 1 ? c.getPointAt(t) : c.getPointAt(1).addScaledVector(c.getTangentAt(1), (t - 1) * c.getLength()),
            p = at(q.x, q.y, mix(k0, k1, min(1, t)));
          if (flare) {
            const f = min(1, t) * (flare.length - 1),
              j = min(flare.length - 2, Math.floor(f));
            p.x *= mix(flare[j], flare[j + 1], f - j);
          }
          pts.push(p);
        }
        return pts;
      },
      a = line(A, 0.05),
      b = line(B, 0.05);
    H.span(a, b, away, { kind: any(KIND[style]), tone, dark, soft, flip: rnd() < 0.5 });
    // 上面再疊兩小股，中間看得出一股一股；髮尾岔出一兩根
    if (!low)
      for (const [f0, f1] of [
        [0.06, 0.52],
        [0.44, 0.95],
      ]) {
        const cut = 1 - rr(0.04, 0.16),
          m = Math.round(n * cut);
        H.span(
          a.slice(0, m + 1).map((p, i) => p.clone().lerp(b[i], f0)),
          a.slice(0, m + 1).map((p, i) => p.clone().lerp(b[i], f1)),
          away,
          { kind: any([1, 2, 3]), tone: tone * rr(1.01, 1.06), dark, soft, lift: 1.1, arch: 0.38, cols: 3, flip: rnd() < 0.5 },
        );
      }
    if (!low && rnd() < 0.7) {
      const s = Math.floor(n * 0.45),
        e = rnd() < 0.5 ? a : b,
        w = e.slice(s).map((p, i, l) => {
          const t = i / (l.length - 1),
            o = away(p);
          return p
            .clone()
            .addScaledVector(o, 1.5 + 4 * t * t)
            .addScaledVector(V(p.x, 0, p.z - CZ).normalize(), 3 * t * t);
        });
      H.add(w, t => 3.2 - 1.2 * t, away, {
        kind: any(KIND.wisp), tone: tone * 1.05, dark: 0.96, soft, arch: 0, from: 0.3, cols: 1,
      });
    }
  };
  for (const s of [1, -1])
    for (const [, A, B, k0, k1, style, flare] of SIDE) {
      const j = s > 0 ? 0 : 1, // 她的右側錯開一點，兩邊才不會一模一樣
        push = P => P.map(([z, y]) => [z + j * 4 * sin(y * 0.05 + k0 * 40), y + j * 5 * sin(k0 * 90)]);
      edges(push(A), push(B), k0, k1, (z, y, k) => sideOn(z, y, k, s), {
        style,
        flare,
        tone: mix(0.82, 1.02, step(0.88, 0.99, k0)),
        dark: k0 > 0.96 ? 0.92 : 0.78,
      });
    }
  for (const [, A, B, k0, k1, style] of FRONT)
    edges(A, B, k0, k1, faceOn, { style, tone: k0 < 0.972 ? 0.96 : 1.03, dark: 0.93, soft: 0 });
  // 直接給 [x, y, z] 的幾撮，髮根貼回頭形的表面
  const onto = p =>
    p.map(([x, y, z], i) => {
      const q = V(x, y, z);
      if (y < 150) return q;
      const a = atan2(x, z - CZ),
        s = onHair(
          a,
          solve(130, HIGH, h => {
            const e = onHair(a, h);
            return atan2(hypot(e.x, e.z - CZ), e.y - MID) > atan2(hypot(x, z - CZ), y - MID);
          }),
          i ? 1.012 : 0.985,
        );
      return q.lerp(s, step(150, 185, y));
    });
  // 從半路長出來的幾撮，髮根往上延伸，藏到上面那幾撮底下
  const hide = p =>
    p[0].y > 150
      ? p
      : [V(p[0].x * 0.74, p[0].y + 62, CZ + (p[0].z - CZ) * 0.74), V(p[0].x * 0.9, p[0].y + 30, CZ + (p[0].z - CZ) * 0.9), ...p];
  for (const [, p, w, style] of OUTER)
    lock(hide(onto(p)), p[0][1] > 150 ? w : [w[0] * 0.7, w[0], ...w], { style, tone: 1.01, dark: 0.9, loose: 0.9 });
  for (const [, p, w] of LONG) {
    const line = through(hide(onto(p)), low ? 16 : 30),
      r = widths([w[0] * 0.5, w[0] * 0.8, ...w], 0.96);
    H.rope(line, r, { kind: 1, tone: 0.98 });
    // 外面再披兩片，看得到髮絲錯開。貼著髮束的表面走，不能鑽進去，不然會看到一道接縫
    for (const [k, dx, len] of [
      [0.62, 0.2, 0.97],
      [0.54, -0.24, 0.9],
    ]) {
      const m = Math.round((line.length - 1) * len),
        // 和髮束用同一組方向：y 是髮束自己的正面
        face = line.map((q, i) => {
          const d = line[min(line.length - 1, i + 1)]
              .clone()
              .sub(line[max(0, i - 1)])
              .normalize(),
            x = d
              .clone()
              .cross(V(0, 0, 1))
              .normalize();
          return { x, y: x.clone().cross(d).normalize(), r: r(i / (line.length - 1)) };
        });
      H.add(
        line.slice(0, m + 1).map((q, i) => {
          const f = face[i];
          return q
            .clone()
            .addScaledVector(f.y, f.r * 0.88)
            .addScaledVector(f.x, f.r * dx);
        }),
        t => r(t * len) * k,
        (q, t) => face[Math.round(t * m)].y,
        { kind: any([1, 2, 3]), tone: 1.0, dark: 0.86, arch: 0.55, flip: rnd() < 0.5 },
      );
    }
  }
  if (!low)
    for (const p of WISPS)
      // 從長束裡岔出來的，根部往上多藏一段
      H.add(
        through(
          p.map(([x, y, z]) => (z === undefined ? faceOn(x, y, 1.02) : V(x, y, z))),
          14,
        ),
        t => 3.4 - 1.2 * t,
        (q, t) =>
          away(q)
            .lerp(V(0, 0, 1), q.y < 0 ? 0.8 : 0)
            .normalize(),
        { kind: any([6, 7]), tone: 1.06, dark: 0.96, arch: 0, cols: 1, from: 0.12, soft: p[0][1] > 150 ? 0 : 1 },
      );
  // 頭頂散開的幾根短毛
  for (let i = 0; i < (low ? 8 : 26); i++) {
    const a = rr(-PI, PI),
      end = onHair(a, rr(60, 150), 1.01);
    H.add(flow(partAt(rnd(), rr(-14, 14), 1), end, 1, rr(1.01, 1.03), 9, rr(0, 0.07)), t => 4 - t, away, {
      kind: 7,
      tone: rr(0.98, 1.08),
      dark: 0.95, arch: 0, cols: 1,
      soft: abs(a) < 1 ? 0 : 1,
    });
  }
  return H;
}

/* ---------- 材質：順著髮絲的兩道反光、髮梢的霜、光環從背後透過來的邊光 ---------- */
function hairMaterial(map, env) {
  const m = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.42, alphaToCoverage: true, roughness: 0.62, metalness: 0, envMap: env, envMapIntensity: 0.5,
    side: THREE.DoubleSide,
    // 半透明的邊緣只拿來決定蓋住幾個取樣點，不寫進畫布的透明度，否則網頁底色會透出來，變成一點一點的白
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  const U = { uHair: { value: new THREE.Color('#e6bfc4') }, uDark: { value: new THREE.Color('#8a5f6e') }, uRim: { value: 1 } };
  m.userData.U = U;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aT, aC; varying vec3 vT, vC;')
      .replace(
        '#include <skinnormal_vertex>',
        '#include <skinnormal_vertex>\nvec3 hairT = aT;\n#ifdef USE_SKINNING\nhairT = vec4(skinMatrix * vec4(hairT, 0.)).xyz;\n#endif\nvT = normalize(normalMatrix * hairT); vC = aC;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vT, vC; uniform vec3 uHair, uDark; uniform float uRim;\nfloat lobe(vec3 t, vec3 h, float p){ float d = dot(t, h); return smoothstep(-1., 0., d) * pow(sqrt(max(0., 1. - d * d)), p); }',
      )
      .replace(
        '#include <map_fragment>',
        `vec4 strand = texture2D(map, vMapUv); float fine = dot(strand.rgb, vec3(.333)), lay = clamp(vC.x, 0., 1.1);
        diffuseColor.rgb = strand.rgb * mix(uDark, uHair, smoothstep(.46, 1., lay)) * mix(.74, 1.04, lay); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .88, .93), vC.y * .3 * smoothstep(.6, .95, fine));
        vec2 px = fwidth(vMapUv) * vec2(2048., 1024.); diffuseColor.a *= strand.a * (1. + .22 * max(0., log2(max(px.x, px.y))));`,
      )
      // 正反面都用同一個朝外的法線：髮片很薄，背面不該突然變暗
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace(
        '#include <opaque_fragment>',
        `{ vec3 view = normalize(vViewPosition), t = normalize(vT + normal * (fine - .72) * .22); vec3 key = normalize((viewMatrix * vec4(.25, 1., .62, 0.)).xyz), h = normalize(key + view);
          float shine = lobe(t, h, 90.) * .13 + lobe(normalize(t - normal * .16), h, 18.) * .09, edge = pow(1. - abs(dot(normal, view)), 2.6);
          vec3 light = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float lit = clamp(dot(light, vec3(.4)) * 1.6, .06, .9);
          // 光環就貼在頭後面，近光會把頭髮照成一片白：受光設上限，光越強越守住髮色，淡櫻色才留得住
          float bright = max(totalDiffuse.r, max(totalDiffuse.g, totalDiffuse.b)) / max(.02, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
          vec3 held = totalDiffuse * min(1., (.9 + .22 * (1. - exp(-max(0., bright - .9) / .6))) / max(bright, .001)); const vec3 W = vec3(.36, .4, .24);
          held = mix(held, diffuseColor.rgb * dot(held, W) / max(.03, dot(diffuseColor.rgb, W)), .82 * smoothstep(.75, 1.7, bright));
          outgoingLight = held + totalSpecular * .12 + totalEmissiveRadiance;
          outgoingLight += (vec3(1., .93, .94) * shine * mix(.4, 1., fine) + uHair * .05) * lit * lay + vec3(.16, .62, .56) * edge * uRim * .1 * fine; }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'captain-hair';
  return m;
}

// skeleton 裡要有 Head 與 HairTip。at、scale：頭部座標在模型裡的位置與大小
export function buildCaptainHair({ skeleton, bindMatrix, index, env, at, scale = 1, low = false }) {
  const H = groom(low),
    count = H.P.length / 3,
    g = new THREE.BufferGeometry(),
    P = new Float32Array(count * 3),
    S = new Uint16Array(count * 4),
    W = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const y = H.P[i * 3 + 1] / 1000,
      k = smooth((0.085 - y) / 0.15) * 0.8 * H.C[i * 3 + 2];
    P[i * 3] = at[0] + (H.P[i * 3] / 1000) * scale;
    P[i * 3 + 1] = at[1] + y * scale;
    P[i * 3 + 2] = at[2] + (H.P[i * 3 + 2] / 1000) * scale;
    S[i * 4] = index.Head;
    S[i * 4 + 1] = index.HairTip;
    W[i * 4] = 1 - k;
    W[i * 4 + 1] = k;
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(H.N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(H.U, 2));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(H.T, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(H.C, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  // 髮片是由裡往外鋪的，畫的時候反過來：外層先畫，被蓋住的內層在算顏色之前就被深度擋掉
  const I = [];
  for (let i = H.I.length - 3; i >= 0; i -= 3) I.push(H.I[i], H.I[i + 1], H.I[i + 2]);
  g.setIndex(I);
  const map = strandsTexture(low ? 0.5 : 1),
    m = new THREE.SkinnedMesh(g, hairMaterial(map, env));
  m.name = 'captain.hair';
  m.bind(skeleton, bindMatrix);
  m.frustumCulled = false;
  return {
    mesh: m,
    dispose() {
      g.dispose();
      m.material.dispose();
      map.dispose();
    },
  };
}
