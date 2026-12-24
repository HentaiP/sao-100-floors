// 團長的臉（層主 2026-12-24：臉太尖、太粗糙）。形狀照團長三面圖的正面與左側量，單位公釐，y 從下巴量起，z 往前。
// 以前每一圈都是水平的，下巴那幾圈一路伸到後腦，鏡頭稍微往下看就會被拉成尖的。現在下顎有自己的線：從下巴往耳朵一路往上走，線以下是脖子前面的平面。
// 五官的畫面是 textures/captain/face-low.webp（眼瞼半垂）與 face-open.webp（睜開），五官的左右、高低都對到下面這些數字。
import * as THREE from 'three';
import { mix, smooth, clamp } from '../core/math.mjs';
import { PAINT, picture, drop } from './captain-paint.mjs';

const { sin, cos, PI, pow, abs, exp, max, min, hypot } = Math,
  step = (a, b, x) => smooth((x - a) / (b - a)),
  bell = (x, at, w) => exp(-(((x - at) / w) ** 2));

/* ---------- 量到的線 ---------- */
// 一串 [y, 值]，中間平滑相接
const curve = list => {
  const n = list.length - 1,
    // 斜率取兩邊的調和平均，不會衝過頭
    d = list.slice(1).map(([x, v], i) => (v - list[i][1]) / (x - list[i][0])),
    m = list.map((_, i) =>
      i === 0 ? d[0] : i === n ? d[n - 1] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  return y => {
    if (y <= list[0][0]) return list[0][1];
    if (y >= list[n][0]) return list[n][1];
    let i = 0;
    while (y > list[i + 1][0]) i++;
    const h = list[i + 1][0] - list[i][0],
      t = (y - list[i][0]) / h,
      u = t * t,
      w = u * t;
    return (
      (2 * w - 3 * u + 1) * list[i][1] + (w - 2 * u + t) * h * m[i] + (-2 * w + 3 * u) * list[i + 1][1] + (w - u) * h * m[i + 1]
    );
  };
};
// 正面的輪廓：半寬
const WIDE = curve([
    [0, 4],
    [1.2, 11],
    [2.5, 13.8],
    [5, 18],
    [10, 24.7],
    [15, 31.4],
    [20, 37.5],
    [25, 42.8],
    [30, 47.2],
    [40, 53.9],
    [50, 58.1],
    [60, 60.9],
    [70, 62.8],
    [85, 64.2],
    [105, 64.6],
    [125, 63.5],
    [150, 62.5],
    [170, 60.5],
    [192, 53],
    [212, 38],
    [224, 20],
    [229, 2],
  ]),
  // 最寬的那一點在多前面。70 以下就是下顎線：從下巴往後上方走到耳垂
  SIDE = curve([
    [0, 60],
    [2.5, 57.5],
    [5, 54],
    [10, 47],
    [15, 38],
    [20, 28.5],
    [25, 18.5],
    [30, 9],
    [40, -5],
    [50, -14],
    [60, -19],
    [75, -22],
    [100, -22],
    [150, -18],
    [232, -14],
  ]),
  // 側面的輪廓，不含鼻子與嘴唇
  FRONT = curve([
    [0, 60.5],
    [1.2, 64.5],
    [3, 66.8],
    [6, 68.4],
    [10, 69.4],
    [20, 71.4],
    [30, 75.4],
    [40, 79.6],
    [50, 81.6],
    [60, 81.8],
    [70, 80.8],
    [80, 79.3],
    [90, 77.6],
    [100, 76.6],
    [110, 77.8],
    [120, 79.4],
    [132, 79.6],
    [145, 77.6],
    [160, 72],
    [180, 61],
    [200, 45],
    [214, 27],
    [224, 8],
    [229, -8],
  ]),
  // 後腦（65 以下是下顎線底下的平面，不再往後）
  BACK = curve([
    [0, 58],
    [10, 46],
    [20, 27.5],
    [30, 8],
    [40, -6],
    [50, -16],
    [58, -24],
    [70, -62],
    [90, -86],
    [120, -97],
    [150, -100],
    [175, -94],
    [200, -74],
    [216, -46],
    [226, -24],
    [229, -14],
  ]),
  // 橫切面有多方。眼睛那一帶是平的，嘴那一帶往前收
  SQUARE = curve([
    [0, 2.1],
    [15, 2.05],
    [35, 2.12],
    [50, 2.32],
    [66, 2.62],
    [85, 2.85],
    [102, 3],
    [120, 2.6],
    [140, 2.15],
    [190, 2],
    [232, 2],
  ]),
  // 側面的高度照圖，一公釐一公釐量的；不尖靠的是鼻頭做寬做圓（relief 的 w），不是削低（層主 2026-12-24：鼻子太尖；側面輪廓不像）
  NOSE = curve([
    [45, 0],
    [48, 2.2],
    [51, 5.6],
    [54, 9.8],
    [57, 13.6],
    [60, 15.8],
    [62, 16.1],
    [64.5, 15.4],
    [68, 13.1],
    [72, 10.8],
    [76, 8.8],
    [80, 7],
    [84, 5.4],
    [88, 4.3],
    [95, 3.1],
    [104, 2.6],
    [112, 2],
    [126, 0],
  ]);

// 三面圖的臉放進 3D 會顯長（層主 2026-12-24：太長、太消瘦）：眼睛以下縮短，整顆頭往下坐，下巴的位置不變。
// 上面的數字都是縮短以前的，貼圖也照縮短以前的高度對。DROP：眼睛以上往下坐了多少，頭髮要跟著（captain-armour.mjs）
const EYES = 104,
  SHORT = 0.93;
export const DROP = EYES * (1 - SHORT);
const sit = y => (y < EYES ? y * SHORT : y - DROP);

// 五官的起伏（公釐，往前為正）
function relief(x, y) {
  const q = abs(x);
  let z = 0;
  // 鼻子：鼻樑窄、鼻頭小、鼻翼貼著
  const w = mix(5.2, 7.6, bell(y, 59.5, 8.5)) + 3 * step(74, 104, y);
  z +=
    NOSE(y) * exp(-pow(q / w, mix(2, 2.5, bell(y, 60, 7)))) +
    2.8 * bell(q, 8.8, 3.2) * bell(y, 58, 4.4) -
    1.6 * bell(q, 5.4, 1.7) * bell(y, 57.4, 1.6);
  z -= 0.8 * bell(x, 0, 2.6) * bell(y, 48, 4); // 人中
  // 嘴唇：上唇兩座小峰、唇縫、下唇
  const lip = max(0, 1 - pow(q / 17.6, 2.2));
  z +=
    5 * lip * bell(y, 40.2 + 1.1 * bell(q, 4.4, 3.4) - q * 0.12, 2.7) +
    3.7 * max(0, 1 - pow(q / 13.5, 2.2)) * bell(y, 31.2, 3.1) -
    2.4 * lip * bell(y, 36.4 - q * 0.05, 1.05);
  z +=
    -1.5 * bell(x, 0, 13) * bell(y, 23.5, 3.4) +
    1.2 * bell(x, 0, 12) * bell(y, 10, 6) -
    0.4 * bell(q, 19.5, 3.4) * bell(y, 35, 4.4); // 唇下的凹、下巴、嘴角
  // 眼窩、眼球、上眼瞼壓下來的那一道、眉骨、飽滿的臉頰
  z += -3.4 * bell(q, 34, 17) * bell(y, 106, 9.5) - 1.3 * bell(q, 17.5, 5) * bell(y, 101, 9);
  z +=
    3.6 * bell(q, 39.5, 15) * bell(y, 101.6, 8.4) +
    0.9 * bell(q, 39.5, 17) * bell(y, 109.6, 1.7) -
    0.8 * bell(q, 40, 17) * bell(y, 113.6, 1.6);
  z += 1.5 * bell(q, 33, 19) * bell(y, 122, 6.5) + 1.3 * bell(q, 37, 18) * bell(y, 57, 18);
  return z;
}

/* ---------- 頭 ---------- */
function headShape(low) {
  const FR = low ? 34 : 52, // 正面的格數（左右各一半）
    BK = low ? 12 : 18,
    // 每一列的高度：五官的地方密
    rows = (() => {
      const want = y => 1 + 2.2 * bell(y, 36, 9) + 2.4 * bell(y, 60, 9) + 1.5 * bell(y, 104, 14) + 1.6 * bell(y, 3, 6),
        N = 700,
        sum = [0];
      for (let i = 1; i <= N; i++) sum.push(sum[i - 1] + want((i / N) * 229));
      const n = low ? 62 : 104,
        out = [];
      let j = 0;
      for (let k = 0; k <= n; k++) {
        while (j < N && sum[j + 1] < (k / n) * sum[N]) j++;
        out.push(((j + ((k / n) * sum[N] - sum[j]) / (sum[min(N, j + 1)] - sum[j] || 1)) / N) * 229);
      }
      return out;
    })(),
    P = [],
    U = [],
    C = [],
    I = [],
    W = FR + BK + 1;
  for (const y of rows) {
    const X = WIDE(y),
      zs = SIDE(y),
      zf = FRONT(y),
      zb = BACK(y),
      n = SQUARE(y),
      // 正面這一段弧：先細分，再依「中間密、兩側照弧長」取點
      M = 160,
      arc = [];
    let len = 0,
      px = -X,
      pz = zs;
    for (let i = 0; i <= M; i++) {
      const t = (i / M) * 2 - 1,
        x = X * sin((t * PI) / 2),
        e = min(1, abs(x) / X),
        // 臉頰是飽滿的弧；只有靠近下顎線的那一段斜進去，下顎才不會鼓出一道邊
        z = zs + (zf - zs) * mix(pow(1 - pow(e, n), 1 / n), 1 - pow(e, 2.6), 0.42 * step(56, 10, y));
      len += hypot(x - px, z - pz) * (1 + 2.6 * bell(x, 0, 11) + 0.9 * bell(abs(x), 39, 14));
      arc.push([len, x, z]);
      px = x;
      pz = z;
    }
    let j = 0;
    const face = step(116, 150, y);
    for (let i = 0; i <= FR; i++) {
      const at = (i / FR) * len;
      while (j < M - 1 && arc[j + 1][0] < at) j++;
      const t = clamp((at - arc[j][0]) / (arc[j + 1][0] - arc[j][0] || 1)),
        x = mix(arc[j][1], arc[j + 1][1], t),
        z = mix(arc[j][2], arc[j + 1][2], t),
        edge = abs(x) / X;
      P.push(x, y, z + relief(x, y) * (1 - step(0.86, 1, edge)));
      U.push(clamp(x / 160 + 0.5, 0.01, 0.99), clamp((y + 5) / 160, 0.02, 0.98));
      // 頂點顏色只管大塊的明暗：髮際與耳前被頭髮蓋住的地方暗
      const s = 1 - 0.3 * face - 0.24 * step(0.8, 1, edge) * step(70, 96, y);
      C.push(s, s * mix(0.955, 1, step(0.62, 0.92, s)), s * mix(0.96, 1, step(0.62, 0.92, s)));
    }
    // 後面這一段弧：耳朵以上是後腦；下顎線以下是下巴底下的平面，中間往下垂一點
    for (let i = 1; i <= BK; i++) {
      const a = (i / (BK + 1)) * PI,
        x = X * cos(a),
        dip = 9 * step(60, 12, y) * step(0, 9, y) * sin(a),
        under = step(66, 56, y);
      P.push(x, y - dip, mix(zs - (zs - zb) * pow(sin(a), 0.85), mix(zs, zb, sin(a)), under));
      U.push(0.5, 0.985);
      const s = mix(0.7, mix(0.66, 0.42, sin(a) * step(2, 16, y)), under);
      C.push(s, s * 0.95, s * 0.965);
    }
  }
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < W; i++) {
      const a = j * W + i,
        b = j * W + ((i + 1) % W);
      I.push(a, b, b + W, a, b + W, a + W);
    }
  // 下顎那一道邊磨圓：只動下顎線附近與下巴底下，五官不動
  const N = P.length / 3,
    near = Array.from({ length: N }, () => new Set());
  for (let i = 0; i < I.length; i += 3)
    for (let k = 0; k < 3; k++) {
      near[I[i + k]].add(I[i + ((k + 1) % 3)]);
      near[I[i + ((k + 1) % 3)]].add(I[i + k]);
    }
  const soft = Array.from({ length: N }, (_, k) => {
    const y = P[k * 3 + 1],
      i = k % W;
    // 臉頰整片都磨，鼻子與嘴不動
    return y > 92 ? 0 : step(92, 72, y) * (i > FR ? 1 : step(19, 32, abs(P[k * 3])));
  });
  // 一次往平均靠、一次往回推，只磨掉折角，整體不會縮小
  for (let r = 0; r < 44; r++) {
    const Q = P.slice();
    for (let k = 0; k < N; k++) {
      if (!soft[k]) continue;
      for (let c = 0; c < 3; c++) {
        let s = 0;
        for (const j of near[k]) s += Q[j * 3 + c];
        P[k * 3 + c] = mix(Q[k * 3 + c], s / near[k].size, (r % 2 ? -0.53 : 0.5) * soft[k]);
      }
    }
  }
  return { P, U, C, I, near, soft };
}

/* ---------- 耳朵：側面圖量的外形，耳輪、耳窩、耳垂 ---------- */
const EAR = [
  [-37, 114],
  [-46, 107],
  [-50.5, 96],
  [-49, 85],
  [-43, 73],
  [-36, 63],
  [-29, 57.5],
  [-22.5, 57.5],
  [-19.5, 64],
  [-20.5, 74],
  [-21, 86],
  [-22, 97],
  [-27, 108],
];
function ear(s, low) {
  const na = low ? 16 : 26,
    R = low ? [0, 0.3, 0.55, 0.75, 0.9, 1, 0.94] : [0, 0.18, 0.34, 0.48, 0.6, 0.7, 0.79, 0.87, 0.94, 1, 1.02, 0.96],
    P = [],
    U = [],
    C = [],
    I = [],
    n = EAR.length,
    cz = -31,
    cy = 87;
  for (let j = 0; j < R.length; j++)
    for (let i = 0; i < na; i++) {
      const f = (i / na) * n,
        k = Math.floor(f),
        t = f - k,
        g = (m, c) => EAR[(m + n) % n][c],
        cr = c =>
          0.5 *
          (2 * g(k, c) +
            (g(k + 1, c) - g(k - 1, c)) * t +
            (2 * g(k - 1, c) - 5 * g(k, c) + 4 * g(k + 1, c) - g(k + 2, c)) * t * t +
            (3 * g(k, c) - g(k - 1, c) - 3 * g(k + 1, c) + g(k + 2, c)) * t * t * t),
        r = R[j],
        last = j === R.length - 1,
        ez = cr(0) - cz,
        ey = cr(1) - cy,
        lobe = step(74, 62, cy + ey * r),
        // 往外的高度：耳輪一圈捲起來、裡面一道溝、對耳輪、耳窩
        rim = 3.6 * bell(r, 0.92, 0.11) - 1.8 * bell(r, 0.74, 0.08) + 1.9 * bell(r, 0.56, 0.1) - 4.6 * bell(r, 0.14, 0.24),
        h = mix(rim, 2.2 * bell(r, 0.6, 0.4), lobe) - (last ? 5 : 0),
        z = cz + ez * r,
        y = cy + ey * r,
        flare = max(0, -20 - z) * 0.36; // 後緣離開頭側
      P.push(s * (62.6 + flare + h - 2.4 * step(75, 60, y)), y, z);
      U.push(0.5, 0.985);
      const d = clamp(
          0.92 + 0.028 * h - 0.3 * bell(r, 0.12, 0.26) * (1 - lobe) - 0.15 * bell(r, 0.74, 0.07) * (1 - lobe) - (last ? 0.25 : 0),
          0.4,
          1,
        ),
        red = 0.05 + 0.06 * step(0.7, 1, r);
      C.push(d, d * (1 - red), d * (1 - red * 0.85));
    }
  for (let j = 0; j < R.length - 1; j++)
    for (let i = 0; i < na; i++) {
      const a = j * na + i,
        b = j * na + ((i + 1) % na);
      if (s > 0) I.push(a, b, b + na, a, b + na, a + na);
      else I.push(a, b + na, b, a, a + na, b + na);
    }
  return { P, U, C, I };
}

function build(low) {
  const P = [],
    U = [],
    C = [],
    I = [];
  const head = headShape(low);
  for (const g of [head, ear(1, low), ear(-1, low)]) {
    const b = P.length / 3;
    g.P.forEach((v, i) => P.push((i % 3 === 1 ? sit(v) : v) / 1000));
    U.push(...g.U);
    C.push(...g.C);
    for (const i of g.I) I.push(b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  // 臉頰到下顎的明暗要慢慢轉：形狀不動，只把法線抹順，側面才不會看到一道摺痕
  const n = g.attributes.normal.array;
  for (let r = 0; r < 60; r++) {
    const Q = n.slice();
    head.soft.forEach((w, k) => {
      if (!w) return;
      const s = [0, 0, 0];
      for (const j of head.near[k]) for (let c = 0; c < 3; c++) s[c] += Q[j * 3 + c];
      const v = s.map((q, c) => mix(Q[k * 3 + c], q / head.near[k].size, 0.6 * w)),
        l = hypot(...v) || 1;
      for (let c = 0; c < 3; c++) n[k * 3 + c] = v[c] / l;
    });
  }
  return g;
}

/* ---------- 畫面 ---------- */
const SKIN = '#e9dedb'; // 圖還沒到時先用純膚色
function skin(map, env) {
  const m = new THREE.MeshStandardMaterial({
    map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.07, vertexColors: true, roughness: 0.58, metalness: 0,
    envMap: env, envMapIntensity: 0.4,
  });
  // 皮膚：明暗交界帶一點暖色，暗的一側才不會像石膏
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{ float d = dot(totalDiffuse, vec3(.333)) / max(dot(diffuseColor.rgb, vec3(.333)), .02); outgoingLight += diffuseColor.rgb * vec3(.11, .022, .03) * smoothstep(.04, .3, d) * (1. - smoothstep(.3, .85, d)); }
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'captain-skin';
  return m;
}
// 換掉正式 Demo 的頭。open(v)：0 眼瞼半垂、1 睜開
export function buildCaptainFace(cap, env, { low = false } = {}) {
  const g = build(low),
    looks = [PAINT.low, PAINT.open].map(url => picture(url, { half: low, fill: SKIN })),
    m = skin(looks[0], env),
    old = cap.head,
    mesh = new THREE.Mesh(g, m);
  mesh.name = 'captain.face';
  mesh.position.copy(old.position);
  old.parent.add(mesh);
  old.visible = false;
  let now = 0;
  return {
    mesh,
    open(v) {
      const k = v > 0.5 ? 1 : 0;
      if (k === now) return;
      now = k;
      m.map = m.emissiveMap = looks[k];
    },
    dispose() {
      g.dispose();
      m.dispose();
      looks.forEach(drop);
    },
  };
}
