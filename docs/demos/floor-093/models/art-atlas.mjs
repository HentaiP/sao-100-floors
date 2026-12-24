// 空甲的雕花圖集：全部由程式畫，六具共用一張。紅＝銀線、綠＝花窗（根的冷光）、藍＝鑲嵌的粉花。
import * as THREE from 'three';
const { sin, cos, PI, min, max, sqrt, hypot } = Math,
  W = 2048,
  H = 1024;
export const CELL = {
  vine: [0, 0, 512, 512], scale: [512, 0, 256, 256], plume: [768, 0, 256, 256], sakura: [512, 256, 256, 256],
  vein: [768, 256, 256, 256], border: [0, 512, 1024, 128], rings: [0, 640, 384, 384], hem: [384, 640, 384, 384],
  feather: [768, 640, 256, 384], bough: [1024, 0, 256, 640], thorn: [1280, 0, 256, 640], star: [1024, 640, 256, 384],
  frost: [1280, 640, 256, 384], curtain: [1536, 0, 256, 512], petals: [1792, 0, 256, 512], round: [1536, 512, 512, 512],
};
// 把甲片的 (u, v) 對到圖集的一格；可以只取一部分，或左右、上下翻
export const art = (name, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => {
  const [x, y, w, h] = CELL[name],
    e = 2;
  return (u, v) => [(x + e + (w - e * 2) * (u0 + (u1 - u0) * u)) / W, (y + e + (h - e * 2) * (v0 + (v1 - v0) * v)) / H];
};
let made = null;
export function atlas() {
  if (made) return made;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.lineCap = g.lineJoin = 'round';
  let seed = 93;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    rr = (a, b) => a + rnd() * (b - a),
    RED = '#f00',
    cell = (n, f) => {
      const [x, y, w, h] = CELL[n];
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.translate(x, y);
      f(w, h);
      g.restore();
    };
  const line = (w, pts, col = RED) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
    g.stroke();
  };
  // 捲草：一條主莖，兩側交替捲出去，捲尾帶葉
  const curl = (x, y, a, r, dir, w) => {
    const p = [];
    for (let t = 0; t < 1; t += 0.05) {
      const q = a + dir * t * 5.2,
        R = r * (1 - t * 0.78);
      x += cos(q) * R * 0.22;
      y += sin(q) * R * 0.22;
      p.push([x, y]);
    }
    line(w, p);
    for (const i of [5, 9, 13]) {
      const [X, Y] = p[i],
        q = a + dir * ((i / 20) * 5.2) - dir * 1.1;
      g.fillStyle = RED;
      g.beginPath();
      g.ellipse(X + cos(q) * w * 2.6, Y + sin(q) * w * 2.6, w * 2.8, w * 1.1, q, 0, 7);
      g.fill();
    }
  };
  const scroll = (x0, y0, x1, y1, amp, n, r, w) => {
    const d = hypot(x1 - x0, y1 - y0),
      ux = (x1 - x0) / d,
      uy = (y1 - y0) / d,
      p = [];
    for (let i = 0; i <= n * 10; i++) {
      const t = i / n / 10,
        s = sin(t * n * PI) * amp;
      p.push([x0 + ux * d * t - uy * s, y0 + uy * d * t + ux * s]);
    }
    line(w, p);
    for (let i = 0; i < n; i++) {
      const q = p[i * 10 + 5],
        a = Math.atan2(uy, ux);
      curl(q[0], q[1], a + (i % 2 ? 0.5 : -0.5), r, i % 2 ? 1 : -1, w * 0.8);
    }
  };
  const bloom = (x, y, r) => {
    const t = rr(0, 6);
    for (let i = 0; i < 5; i++) {
      const a = t + (i / 5) * PI * 2;
      g.fillStyle = '#00f';
      g.beginPath();
      g.ellipse(x + cos(a) * r * 0.58, y + sin(a) * r * 0.58, r * 0.52, r * 0.4, a, 0, 7);
      g.fill();
      g.strokeStyle = '#a00';
      g.lineWidth = 1.2;
      g.stroke();
    }
    g.fillStyle = RED;
    g.beginPath();
    g.arc(x, y, r * 0.2, 0, 7);
    g.fill();
  };
  const branch = (x, y, a, len, w, depth, leaf) => {
    const p = [[x, y]];
    for (let i = 0; i < 6; i++) {
      a += rr(-0.26, 0.26);
      x += (cos(a) * len) / 6;
      y += (sin(a) * len) / 6;
      p.push([x, y]);
      if (depth && i > 1 && rnd() < 0.75)
        branch(x, y, a + (rnd() < 0.5 ? -1 : 1) * rr(0.45, 0.95), len * 0.58, w * 0.62, depth - 1, leaf);
    }
    line(w, p);
    if (!depth && leaf) leaf(x, y);
  };

  cell('vine', (w, h) => {
    for (let i = 0; i < 8; i++) scroll(32 + i * 64, -10, 32 + i * 64 + rr(-10, 10), h + 10, 11, 9, 50, 2.6);
  });
  cell('sakura', (w, h) => {
    const spots = [];
    for (const [a, l] of [
      [-1.95, 96],
      [-1.15, 100],
      [-2.6, 84],
      [-0.5, 84],
      [-1.57, 120],
    ])
      branch(w / 2 + rr(-6, 6), h * 0.62, a, l, 7, 2, (x, y) => spots.push([x, y]));
    line(17, [
      [w * 0.46, h],
      [w * 0.54, h * 0.86],
      [w * 0.47, h * 0.74],
      [w * 0.51, h * 0.6],
    ]);
    for (const s of [-1, 1])
      line(7, [
        [w / 2, h * 0.9],
        [w / 2 + s * 34, h],
      ]);
    spots.forEach(([x, y], i) => {
      if (i % 3 !== 2) bloom(x, y, rr(9, 15));
    });
  });
  cell('vein', (w, h) => {
    line(5, [
      [w / 2, 0],
      [w / 2, h],
    ]);
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1])
        line(1.8, [
          [w / 2, 14 + i * 27],
          [w / 2 + s * 46, 34 + i * 27],
          [w / 2 + s * 120, 74 + i * 27],
        ]);
  });
  cell('border', (w, h) => {
    for (const y of [7, h - 7])
      line(7, [
        [0, y],
        [w, y],
      ]);
    scroll(-20, h / 2, w + 20, h / 2, 20, 26, 74, 3.4);
    scroll(-20, h / 2 + 8, w + 20, h / 2 - 8, -24, 26, 52, 2.4);
  });
  cell('rings', (w, h) => {
    for (const r of [0.94, 0.86, 0.56, 0.5]) {
      g.strokeStyle = RED;
      g.lineWidth = 6;
      g.beginPath();
      g.arc(w / 2, h / 2, (w / 2) * r, 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2;
      line(4, [
        [w / 2 + cos(a) * w * 0.29, h / 2 + sin(a) * w * 0.29],
        [w / 2 + cos(a + 0.1) * w * 0.42, h / 2 + sin(a + 0.1) * w * 0.42],
      ]);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 - PI / 2;
      g.beginPath();
      g.ellipse(w / 2 + cos(a) * w * 0.12, h / 2 + sin(a) * w * 0.12, w * 0.12, w * 0.075, a, 0, 7);
      g.stroke();
    }
  });
  cell('hem', (w, h) => {
    for (const y of [h - 8, h - 24])
      line(6, [
        [0, y],
        [w, y],
      ]);
    for (const x of [8, w - 8])
      line(6, [
        [x, 0],
        [x, h],
      ]);
    for (let i = 0; i < 4; i++) branch(48 + i * 96, h - 24, -PI / 2 + rr(-0.2, 0.2), rr(150, 250), 8, 2);
  });
  cell('feather', (w, h) => {
    for (const x of [0.18, 0.5, 0.82]) {
      line(6, [
        [w * x, 0],
        [w * x, h],
      ]);
      for (let i = -2; i < 26; i++)
        for (const s of [-1, 1])
          line(2.6, [
            [w * x, i * 16],
            [w * x + s * w * 0.15, i * 16 + 30],
          ]);
    }
  });
  cell('curtain', (w, h) => {
    for (let i = 0; i < 13; i++) {
      const p = [];
      for (let y = 0; y <= h; y += 16) p.push([10 + i * 20 + sin(y * 0.014 + i * 0.55) * 15, y]);
      line(i % 3 ? 1.6 : 3.4, p);
    }
  });
  cell('petals', (w, h) => {
    for (let y = 0; y < 5; y++)
      for (let x = -1; x < 3; x++) {
        const X = x * 128 + (y % 2) * 64 + 64,
          Y = y * 110;
        g.strokeStyle = RED;
        g.lineWidth = 5;
        g.stroke(new Path2D(`M${X - 62} ${Y}Q${X - 60} ${Y + 78} ${X} ${Y + 118}Q${X + 60} ${Y + 78} ${X + 62} ${Y}`));
        line(3, [
          [X, Y + 6],
          [X, Y + 108],
        ]);
        for (const s of [-1, 1])
          line(2, [
            [X, Y + 30],
            [X + s * 34, Y + 58],
          ]);
      }
  });
  // 重繪用：outline 是只有輪廓的五瓣花（刻在鋼上），bloom 是鑲嵌或繡上去的粉花
  const outline = (x, y, r, lw = 3) => {
    const t = rr(0, 6);
    g.strokeStyle = RED;
    g.lineWidth = lw;
    for (let i = 0; i < 5; i++) {
      const a = t + (i / 5) * PI * 2;
      g.beginPath();
      g.ellipse(x + cos(a) * r * 0.6, y + sin(a) * r * 0.6, r * 0.5, r * 0.36, a, 0, 7);
      g.stroke();
    }
    g.fillStyle = RED;
    g.beginPath();
    g.arc(x, y, r * 0.22, 0, 7);
    g.fill();
  };
  // 一枝沿著長邊往上長的櫻：主枝左右擺，兩側分枝，枝頭開花
  const spray = (w, h, { lw = 8, every = 58, len = 78, flowerAt, sway = 0.17 }) => {
    const p = [];
    for (let y = h + 6; y > h * 0.05; y -= 8) p.push([w / 2 + sin(y * 0.0125 + 1) * w * sway + sin(y * 0.041) * 6, y]);
    for (let i = 1; i < p.length; i++) line(lw * (0.35 + (0.65 * p[i][1]) / h), [p[i - 1], p[i]]);
    for (let i = 4, n = 0; i < p.length - 2; i += Math.round(every / 8), n++) {
      const s = n % 2 ? 1 : -1;
      branch(p[i][0], p[i][1], -PI / 2 + s * rr(0.6, 1), len * rr(0.8, 1.15), lw * 0.5, 1, (x, y) => flowerAt(x, y));
    }
    flowerAt(...p.at(-1));
  };
  cell('bough', (w, h) => {
    const spots = [];
    spray(w, h, { lw: 11, flowerAt: (x, y) => spots.push([x, y]) });
    for (const [x, y] of spots) if (rnd() < 0.82) bloom(x, y, rr(12, 19));
    for (let i = 0; i < 16; i++) bloom(rr(20, w - 20), rr(20, h - 20), rr(4, 7));
  });
  cell('thorn', (w, h) => {
    for (const x of [0.075, 0.925])
      line(4, [
        [w * x, 0],
        [w * x, h],
      ]);
    line(5, [
      [w / 2, 0],
      [w / 2, h],
    ]);
    const spots = [];
    for (const x of [0.3, 0.7]) {
      g.save();
      g.translate(w * (x - 0.5), 0);
      spray(w, h, { lw: 6, every: 74, len: 62, sway: 0.06, flowerAt: (X, Y) => spots.push([X + w * (x - 0.5), Y]) });
      g.restore();
    }
    spots.forEach(([x, y], i) => {
      if (i % 3 === 0) outline(x, y, rr(11, 17), 3);
    });
  });
  cell('scale', (w, h) => {
    const arc = (k, l) => {
      g.lineWidth = l;
      g.strokeStyle = RED;
      g.stroke(
        new Path2D(
          `M${(w * (1 - k)) / 2} 0V${h * (0.52 * k + 0.1)}Q${w / 2 - w * k * 0.4} ${h * (0.86 * k + 0.06)} ${w / 2} ${h * (0.94 * k + 0.04)}Q${w / 2 + w * k * 0.4} ${h * (0.86 * k + 0.06)} ${(w * (1 + k)) / 2} ${h * (0.52 * k + 0.1)}V0`,
        ),
      );
    };
    arc(0.86, 6);
    arc(0.76, 2.5);
    line(5, [
      [w / 2, 0],
      [w / 2, h * 0.92],
    ]);
    for (const s of [-1, 1]) branch(w / 2, h * 0.74, -PI / 2 + s * 0.62, 118, 4.5, 2);
  });
  cell('plume', (w, h) => {
    line(8, [
      [w / 2, 0],
      [w / 2, h],
    ]);
    for (let i = -6; i < 26; i++)
      for (const s of [-1, 1]) {
        const y = i * 11,
          p = [];
        for (let t = 0; t <= 1; t += 0.2) p.push([w / 2 + s * t * w * 0.47, y + t * 66 - t * t * 18]);
        line(i % 4 ? 1.5 : 3, p);
      }
  });
  // 星圖：四芒星、小星，與幾條連線
  cell('star', (w, h) => {
    const S = [];
    for (let i = 0; i < 26; i++) {
      const x = rr(14, w - 14),
        y = rr(14, h - 14),
        r = i < 7 ? rr(13, 20) : rr(3, 7);
      S.push([x, y]);
      g.fillStyle = RED;
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * PI * 2,
          q = k % 2 ? r * 0.17 : k % 4 ? r * 0.62 : r;
        g[k ? 'lineTo' : 'moveTo'](x + cos(a + PI / 2) * q, y + sin(a + PI / 2) * q);
      }
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 5; i++) line(1.4, [S[i], S[i + 1]], '#900');
  });
  // 冰紋：往下長的細枝晶
  cell('frost', (w, h) => {
    for (let i = 0; i < 7; i++) branch(18 + i * 37, -4, PI / 2 + rr(-0.12, 0.12), rr(150, 300), 3.4, 2);
  });
  // 圓盾正面：外圈的弧窗、同心環、中央五瓣花
  cell('round', (w, h) => {
    const c0 = w / 2,
      ring = (r, l) => {
        g.strokeStyle = RED;
        g.lineWidth = l;
        g.beginPath();
        g.arc(c0, c0, r, 0, 7);
        g.stroke();
      };
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      g.strokeStyle = '#0f0';
      g.lineWidth = 30;
      g.beginPath();
      g.arc(c0, c0, 196, a + 0.1, a + 0.53);
      g.stroke();
    }
    for (const [r, l] of [
      [248, 10],
      [220, 6],
      [172, 6],
      [158, 3],
      [96, 6],
    ])
      ring(r, l);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + 0.0;
      curl(c0 + cos(a) * 128, c0 + sin(a) * 128, a + 1.2, 66, i % 2 ? 1 : -1, 4);
      line(6, [
        [c0 + cos(a) * 174, c0 + sin(a) * 174],
        [c0 + cos(a) * 218, c0 + sin(a) * 218],
      ]);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 - PI / 2;
      g.fillStyle = '#400';
      g.strokeStyle = RED;
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(c0 + cos(a) * 50, c0 + sin(a) * 50, 42, 29, a, 0, 7);
      g.fill();
      g.stroke();
      line(3, [
        [c0, c0],
        [c0 + cos(a) * 80, c0 + sin(a) * 80],
      ]);
    }
  });
  void min;
  void max;
  void sqrt;
  made = new THREE.CanvasTexture(c);
  made.flipY = false;
  made.anisotropy = 6;
  made.colorSpace = THREE.NoColorSpace;
  made.userData.shared = true;
  return made;
}
