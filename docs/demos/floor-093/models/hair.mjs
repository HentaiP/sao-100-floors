// 頭髮：一束一束的扁錐形，由頭頂的分線出發，貼著頭骨往下走，過了耳朵就垂下來。
// 用法：const { lock, crown } = strands({ hair: '#e3bcc0', shade: '#a1747f' }); crown(A); A.add(lock({ … }), sway)。
import * as THREE from 'three';
import { SOFT, V, grid, blend, dim, lin, step, mix, clamp, rnd } from './armour-kit.mjs';

const { sin, cos, PI, pow, abs, exp, max, min, sqrt } = Math,
  FROST = lin('#eef1f6'),
  bell = (x, at, w) => exp(-(((x - at) / w) ** 2));
// 方向 a：0 是正前方、正的往這個人的左邊；高度 y 是世界座標（站直時）
export const SKULL = V(0, 1.598, -0.01),
  RX_ = 0.0835,
  RY_ = 0.1165,
  RZ_ = 0.1045,
  PART = 0.16;
// 某個方向、某個高度的頭髮應該在哪裡。lift 是離頭骨多遠
export function onHead(a, y, lift, puff = 0.0115) {
  lift += puff * exp(-(((y - 1.578) / 0.078) ** 2)) * step(0.7, 1.35, abs(a)); // 兩側與後面在耳朵的高度最蓬，往脖子收
  const h = (y - SKULL.y) / RY_,
    r = h > 0 ? sqrt(max(0, 1 - h * h)) : 1 - 0.16 * min(1, h * h * 0.8);
  return V(sin(a) * (RX_ + lift) * r, y, SKULL.z + cos(a) * (RZ_ + lift) * r);
}
// 頭骨表面朝外的方向：頭頂要朝上，不然髮束會立起來互相打架
const outward = p => {
  const y = max(0, p.y - SKULL.y) / (RY_ * RY_);
  return V(p.x / (RX_ * RX_), y, (p.z - SKULL.z) / (RZ_ * RZ_)).normalize();
};
export const sway = (x, y) => {
  const k = step(1.55, 1.38, y) * 0.85;
  return [
    ['Head', 1 - k],
    ['HairTip', k],
  ];
};
// 一組髮色的工具。frost：髮梢的霜有多白
export function strands({ hair, shade, glow = '#f6dfe2', frost = 0.4 }) {
  const HAIR = lin(hair),
    SHADE = lin(shade),
    GLOW = lin(glow);
  // 一束：from、to 是起點與尾端的方向；end 是尾端的高度；flick 是尾端往外翹多少；path 可以直接給一串點
  function lock({
    from,
    to = from,
    start = 1.7142,
    end,
    w,
    lift = 0.006,
    flick = 0,
    thick = 0.32,
    tone = 0,
    nu = 6,
    nv = 13,
    puff,
    path = null,
  }) {
    const pts = path || [onHead(PART + (from - PART) * 0.25, start, lift * 0.5, puff)];
    if (!path)
      for (let i = 1; i <= 6; i++) {
        const t = i / 6,
          e = t * t * (3 - 2 * t),
          y = mix(start, end, pow(t, 1.15)),
          p = onHead(mix(from, to, e), y, lift + flick * pow(t, 4), puff);
        pts.push(p);
      }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
      ph = rnd() * 9,
      row = [];
    return grid(
      nu,
      nv,
      (u, v) => {
        const f = (row[Math.round(v * 200)] ??= (() => {
          const p = curve.getPointAt(min(1, v)),
            d = curve.getTangentAt(min(1, v)),
            out = outward(p),
            x = d.clone().cross(out).normalize();
          return { p, x, n: x.clone().cross(d).normalize() };
        })());
        const k =
            w * (v === 0 ? 0 : v < 0.34 ? mix(0.42, 1, step(0, 0.3, v)) : pow(max(0, 1 - pow((v - 0.34) / 0.66, 1.7)), 0.85)) +
            0.0003,
          a = u * PI * 2;
        return f.p
          .clone()
          .addScaledVector(f.x, cos(a) * k)
          .addScaledVector(f.n, sin(a) * k * thick * mix(0.25, 1, step(0.02, 0.2, v)) * (sin(a) < 0 ? 0.4 : 1))
          .toArray(); // 根部壓扁，才藏得進頭頂那一片底下
      },
      {
        wrap: true, k: SOFT, out: [0, null, SKULL.z],
        tint: (u, v) => {
          // 根部與束的兩側暗、頭頂一圈亮、髮梢一點霜
          const side = abs(cos(u * PI * 2)),
            c = blend(
              blend(HAIR, SHADE, clamp(0.16 + 0.42 * step(0.22, 0, v) + 0.4 * pow(side, 3) + tone + 0.1 * sin(ph))),
              GLOW,
              0.5 * bell(v, 0.3, 0.09) * (1 - side * 0.8),
            );
          return blend(c, FROST, frost * step(0.86, 1, v));
        },
      },
    );
  }
  // 頭皮與頭頂：一定要先加，髮束之間才不會看穿
  function crown(A) {
    // 頭皮：墊在最底下，髮束之間看到的是暗色。正面只到髮際，兩側到耳朵上緣
    A.add(
      grid(
        30,
        10,
        (u, v) => {
          const a = (u - 0.5) * PI * 2,
            y = mix(1.69, 1.655 - 0.125 * step(1.15, 2.1, abs(a)), v);
          return onHead(a, y, 0.0012).toArray();
        },
        { wrap: true, k: SOFT, tint: dim(SHADE, 0.55), out: [0, null, SKULL.z] },
      ),
      'Head',
    );
    // 髮旋底下墊一片，髮束之間的縫才不會看穿
    A.add(
      grid(
        24,
        4,
        (u, v) => {
          const q = u * PI * 2,
            th = v * 0.7;
          return [
            sin(q) * (RX_ + 0.0015) * sin(th),
            SKULL.y + (RY_ - 0.0012) * cos(th),
            SKULL.z + cos(q) * (RZ_ + 0.0015) * sin(th),
          ];
        },
        { wrap: true, k: SOFT, tint: blend(HAIR, SHADE, 0.55), out: [0, 1.6, SKULL.z] },
      ),
      'Head',
    );
  }
  // 往後梳的一整片：由髮際（左鬢、額頭、右鬢）沿著頭骨走到 end(s)，s 由 -1 到 1。表面是一道一道的細溝
  function slick(A, end, { lift = 0.0085, top = 1.664, temple = 1.548 } = {}) {
    const n = 72,
      tone = Array.from({ length: n + 1 }, () => rnd()),
      RL = 0.175,
      dir = (a, y) => {
        const p = onHead(a, y, 0, 0);
        return p.sub(SKULL).normalize();
      };
    const at = (u, v, out = 0) => {
      const s = u * 2 - 1,
        q = abs(s),
        i = Math.round(u * n),
        a = s * 1.72,
        y = top + 0.006 * bell(q, 0.22, 0.12) - 0.012 * bell(q, 0, 0.1) - (top - temple) * pow(q, 2.6) + (tone[i] - 0.5) * 0.006,
        d0 = dir(a, y),
        d1 = end(s).sub(SKULL).normalize();
      const up = V(sin(a) * q, mix(1.3, 0.04, pow(q, 1.3)), mix(-0.1, -0.75, q)).normalize(),
        d = d0
          .multiplyScalar((1 - v) ** 2)
          .addScaledVector(up, 2 * v * (1 - v))
          .addScaledVector(d1, v * v)
          .normalize(), // 中間經過頭頂，兩側貼著耳朵上緣往後
        o = lift * step(0, 0.16, v) * (1 + 0.5 * sin(v * PI)) + (i % 2 ? 0.0011 : -0.0006) * step(0, 0.1, v) + out,
        ry = d.y > 0 ? RY_ + o : RL;
      const k = 1 / sqrt((d.x / (RX_ + o)) ** 2 + (d.y / ry) ** 2 + (d.z / (RZ_ + o)) ** 2);
      return [SKULL.x + d.x * k, SKULL.y + d.y * k, SKULL.z + d.z * k];
    };
    A.add(
      grid(n, 15, (u, v) => at(u, v), {
        exact: true, k: SOFT, out: [0, 1.58, SKULL.z],
        tint: (u, v) => {
          const i = Math.round(u * n),
            c = blend(HAIR, SHADE, clamp(0.12 + 0.5 * step(0.12, 0, v) + (i % 2 ? 0 : 0.3) + (tone[i] - 0.5) * 0.34 + 0.22 * v));
          return blend(c, GLOW, 0.42 * bell(v, 0.34 + 0.05 * (tone[i] - 0.5), 0.09) * (i % 2));
        },
      }),
      'Head',
    );
  }
  return { lock, crown, slick, HAIR, SHADE, GLOW };
}
