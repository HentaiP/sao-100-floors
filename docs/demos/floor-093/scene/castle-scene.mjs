// 守誓騎士城的場景：黑鋼的尖拱城。青色晶燈、窗台上的粉色花燈；窗內沒有火光，全城只有鍛造區有爐火。
import * as THREE from 'three';
import {
  V, at, merge, limb, kit, canvas, instances, materials, slabMap, cherries, auroraRiver, walkable, NOISE,
} from '../core/build.mjs';
import { sin, cos, PI, min, max, abs, hypot, atan2, floor, clamp, mix, smooth, lehmer, hash } from '../core/math.mjs';
import { createFarHill } from './far-hill.mjs';
import { CITY, SHAPES, BLOCKS, TOMBS, VOWS, PORTAL, ANVIL, FURNACE, LAMPS, TREES, STREET, LANE, LOOK } from './castle-map.mjs';

// dawn：打贏團長之後的城（environment.yaml 的 flag_f093_boss_cleared）：晶燈與花燈熄滅，櫻花落盡，窗裡有火光
export function buildCastle({ env, dawn = false }) {
  const scene = new THREE.Group();
  scene.name = 'castle';
  const mats = materials({ env }),
    { std, uT, uDim, uFocus } = mats,
    rnd = lehmer(93320),
    rr = (a, b) => a + rnd() * (b - a),
    put = o => (scene.add(o), o),
    area = walkable(SHAPES, BLOCKS);
  const black = mats.seeThrough(mats.black()),
    plain = mats.black({ vertexColors: true });

  /* ---------- 地面 ---------- */
  const slabs = slabMap(rnd),
    road = mats.ice(slabs),
    strips = [],
    quad = (x0, x1, z0, z1, along) => {
      const w = x1 - x0,
        d = z1 - z0,
        g = new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate((x0 + x1) / 2, 0.03, (z0 + z1) / 2),
        u = g.attributes.uv,
        p = g.attributes.position;
      for (let i = 0; i < u.count; i++)
        along === 'x' ? u.setXY(i, p.getZ(i) / 11, p.getX(i) / 14) : u.setXY(i, p.getX(i) / 11, p.getZ(i) / 14);
      strips.push({ g });
    };
  quad(-STREET - 0.6, STREET + 0.6, 346, 526);
  quad(-STREET - 0.6, STREET + 0.6, 114, 294);
  for (const e of [-1, 1]) quad(e < 0 ? -9.2 : STREET + 0.6, e < 0 ? -STREET - 0.6 : 9.2, 125.4, 134.4);
  quad(-112, -26, 320 - LANE - 0.6, 320 + LANE + 0.6, 'x');
  quad(26, 101, 320 - LANE - 0.6, 320 + LANE + 0.6, 'x');
  quad(89.4, 100.6, 214, 314.4);
  quad(-204, -148, 316, 324, 'x');
  for (const [x, z, r] of [
    [0, 320, 31],
    [-128, 320, 23],
    [95, 198, 23],
    [0, 536, 12.6],
  ]) {
    const g = new THREE.CircleGeometry(r, 48).rotateX(-PI / 2).translate(x, 0.025, z),
      u = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < u.count; i++) {
      const d = hypot(p.getX(i) - x, p.getZ(i) - z);
      u.setXY(i, p.getX(i) / 11, p.getZ(i) / 14);
      void d;
    }
    strips.push({ g });
  }
  {
    const g = new THREE.PlaneGeometry(31, 17.4).rotateX(-PI / 2).translate(48.5, LOOK + 0.03, 502.8),
      u = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 11, p.getZ(i) / 14);
    strips.push({ g });
  }
  {
    const o = put(new THREE.Mesh(merge(strips), road));
    o.name = 'streets';
  }
  {
    const g = new THREE.CircleGeometry(228, 72).rotateX(-PI / 2).translate(0, 0, 320),
      m = std('#161c26', { roughness: 1 });
    const o = put(new THREE.Mesh(g, m));
    o.name = 'ground';
  }
  // 城外的地：東、北、西三面往外緩升，擋住地平線下方，不然從城門會看到外緣真實時間的天空；西北方看得到櫻花山
  {
    const g = new THREE.RingGeometry(224, 1500, 72, 8, -PI * 0.12, PI * 1.24).rotateX(-PI / 2).translate(0, 0, 320),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, -0.35 + max(0, hypot(p.getX(i), p.getZ(i) - 320) - 250) * 0.035);
    g.computeVertexNormals();
    const o = put(new THREE.Mesh(g, std('#161c26', { roughness: 1 })));
    o.name = 'outland';
    put(createFarHill({ dawn }));
  }
  // 廣場的圖紋：兩圈銀線與十二道刻線（十二騎士）
  {
    const l = [
      { g: new THREE.RingGeometry(28.6, 28.9, 72) },
      { g: new THREE.RingGeometry(9.2, 9.5, 64) },
      { g: new THREE.RingGeometry(9.9, 10, 64) },
    ];
    for (let i = 0; i < 12; i++)
      l.push({ g: new THREE.PlaneGeometry(0.14, 17.5).translate(0, 19.4, 0).rotateZ((i / 12) * PI * 2) });
    const o = put(
      new THREE.Mesh(
        merge(l)
          .rotateX(-PI / 2)
          .translate(0, 0.045, 320),
        std('#7f93a8', { metalness: 0.8, roughness: 0.45, envMap: env, emissive: '#24504e', emissiveIntensity: 0.5 }),
      ),
    );
    o.name = 'plaza-inlay';
  }

  /* ---------- 房屋：四種黑鋼尖拱屋，實例化 ---------- */
  const facade = canvas(512, 512, (g, w, h) => {
    // 左半牆面、右上屋瓦、右下素面；窗框畫尖拱
    g.fillStyle = '#2b303a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const v = rr(28, 62) | 0;
      g.fillStyle = `rgba(${v},${v + 4},${v + 11},.35)`;
      g.fillRect(rr(0, w), rr(0, h), rr(8, 40), rr(3, 9));
    }
    for (let y = 256; y < 512; y += 16)
      for (let x = ((y / 16) % 2) * 10 + 256; x < 512; x += 20) {
        const v = rr(17, 34) | 0;
        g.fillStyle = `rgb(${v},${v + 3},${v + 9})`;
        g.fillRect(x, 512 - y - 0, 18, 14);
      }
    g.strokeStyle = '#12151b';
    g.lineWidth = 9;
    for (const y of [0, 128, 256]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y);
      g.stroke();
    }
    for (const x of [0, 128, 256]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
    pane(g, '#0d1a22', '#10262c');
  });
  function pane(g, a, b) {
    for (const [x, y] of [
      [36, 32],
      [164, 32],
      [36, 160],
      [164, 160],
    ]) {
      const p = new Path2D(
          `M${x} ${y + 80}V${y + 30}Q${x} ${y + 6} ${x + 28} ${y - 8}Q${x + 56} ${y + 6} ${x + 56} ${y + 30}V${y + 80}Z`,
        ),
        q = g.createLinearGradient(0, y - 8, 0, y + 80);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.fill(p);
      g.strokeStyle = '#59677a';
      g.lineWidth = 4;
      g.stroke(p);
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x + 28, y - 8);
      g.lineTo(x + 28, y + 80);
      g.moveTo(x, y + 34);
      g.lineTo(x + 56, y + 34);
      g.stroke();
    }
  }
  // 窗光：晶石的冷光，亮度各窗不同；沒有暖色
  const glowMap = canvas(256, 256, g => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    [
      [18, 16, 0.5],
      [82, 16, 0.12],
      [18, 80, 0.85],
      [82, 80, 0.4],
    ].forEach(([x, y, k]) => {
      const q = g.createLinearGradient(0, y - 4, 0, y + 40);
      q.addColorStop(0, `rgba(90,170,190,${k * 0.35})`);
      q.addColorStop(1, `rgba(130,226,224,${k})`);
      g.fillStyle = q;
      g.fill(
        new Path2D(
          `M${x} ${y + 40}V${y + 15}Q${x} ${y + 3} ${x + 14} ${y - 4}Q${x + 28} ${y + 3} ${x + 28} ${y + 15}V${y + 40}Z`,
        ),
      );
      g.fillStyle = '#000';
      g.fillRect(x + 13, y - 4, 2, 44);
      g.fillRect(x, y + 16, 28, 2);
    });
  });
  const houseMat = mats.seeThrough(
    mats.emit(
      std('#aab4c6', {
        map: facade, emissiveMap: glowMap,
        emissive: dawn ? '#ff7a34' : '#ffffff',
        emissiveIntensity: dawn ? 1.5 : 0.55,
        roughness: 0.82, metalness: 0.25, envMap: env, envMapIntensity: 0.5,
      }),
      '{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float up = smoothstep(.35, .9, wn.y), fr = n2(vW.xz * 1.6) * .6 + n2(vW.xz * 6.) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .5, .58), up * smoothstep(.35, .7, fr) * .5); totalEmissiveRadiance += mix(vec3(.05, .34, .28), vec3(.2, .14, .46), n2(vW.xz * .06 + uT * .05)) * (up * .1 + pow(1. - abs(dot(wn, normalize(cameraPosition - vW))), 3.) * .28); }',
      'w-house',
    ),
  );
  const uvBox = (w, h, d) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0),
      u = g.attributes.uv;
    const S = [[d, h], [d, h], null, null, [w, h], [w, h]];
    for (let f = 0; f < 6; f++)
      for (let i = f * 4; i < f * 4 + 4; i++) {
        const s = S[f];
        if (!s) {
          u.setXY(i, 0.8, 0.2);
          continue;
        }
        const nx = max(1, Math.round(s[0] / 3.2)) / 2,
          ny = max(1, Math.round(s[1] / 3.2)) / 2;
        u.setXY(i, u.getX(i) * nx * 0.5, 0.5 + u.getY(i) * ny * 0.5);
      }
    return g;
  };
  // 牆面貼圖只用左上四分之一，所以窗格數靠切成多個方塊來重複
  const wall = (l, w, h, d, y = 0, x = 0, z = 0) => {
    const nx = max(1, Math.round(w / 6.4)),
      ny = max(1, Math.round(h / 6.4)),
      nz = max(1, Math.round(d / 6.4)),
      face = (W, H, ry, X, Z) => {
        const g = new THREE.PlaneGeometry(W, H),
          u = g.attributes.uv;
        for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 0.5, 0.5 + u.getY(i) * 0.5);
        l.push({ g, m: at(X, 0, Z, 0, ry) });
        return g;
      };
    for (let j = 0; j < ny; j++) {
      const H = h / ny,
        Y = y + H * (j + 0.5);
      for (let i = 0; i < nx; i++) {
        const W = w / nx,
          X = x - w / 2 + W * (i + 0.5);
        for (const s of [1, -1]) face(W, H, s > 0 ? 0 : PI, X, z + (s * d) / 2).translate(0, Y, 0);
      }
      for (let i = 0; i < nz; i++) {
        const W = d / nz,
          Z = z - d / 2 + W * (i + 0.5);
        for (const s of [1, -1]) face(W, H, (s * PI) / 2, x + (s * w) / 2, Z).translate(0, Y, 0);
      }
    }
  };
  const flat = (g, u0 = 0.8, v0 = 0.08) => {
      const u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u0 + (u.getX(i) - 0.5) * 0.1, v0 + u.getY(i) * 0.05);
      return g;
    },
    tile = (g, kx, ky) => {
      const u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, 0.52 + ((u.getX(i) * kx) % 1) * 0.46, 0.52 + clamp(u.getY(i) * ky) * 0.46);
      return g;
    };
  const gable = (l, w, d, h, y, over = 0.5, x = 0, z = 0) => {
    const L = hypot(w / 2 + over, h * (1 + over / (w / 2))),
      a = atan2(h, w / 2);
    for (const s of [-1, 1])
      l.push({
        g: tile(new THREE.BoxGeometry(L, 0.22, d + over * 2), 1, 1),
        m: at(x + s * (w / 4 + over / 2), y + h / 2 - (over * h) / w, z, 0, 0, -s * a),
      });
    const t = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    for (const s of [-1, 1]) l.push({ g: flat(new THREE.ShapeGeometry(t)), m: at(x, y, z + (s * d) / 2, 0, s > 0 ? 0 : PI) });
    l.push({ g: flat(new THREE.BoxGeometry(0.24, 0.5, d + over * 2.2)), m: at(x, y + h + 0.1, z) });
  };
  const cube = (l, w, h, d, x, y, z) =>
      l.push({ g: flat(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)), m: at(x, y, z) }),
    cone = (l, r, h, x, y, z, n = 4) =>
      l.push({ g: tile(new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0), 1, 1), m: at(x, y, z, 0, n === 4 ? PI / 4 : 0) });
  const rib = (l, w, h, d) => {
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          cube(l, 0.55, h + 0.6, 0.55, (sx * w) / 2, 0, (sz * d) / 2);
          cone(l, 0.5, 1.7, (sx * w) / 2, h + 0.6, (sz * d) / 2);
        }
      for (let y = 3.2; y < h; y += 3.2) for (const sz of [-1, 1]) cube(l, w, 0.2, 0.18, 0, y - 0.1, (sz * d) / 2);
    },
    arch = kit();
  const door = (l, z) => {
    const k = kit();
    k.arch(2.3, 3.5, 0.34, 0.5, 0, 0, z);
    k.box(1.7, 2.5, 0.1, 0, 0, z);
    for (const e of k.list) l.push({ g: flat(e.g), m: e.m });
  };
  const KINDS = [
    l => {
      wall(l, 9, 10, 9);
      rib(l, 9, 10, 9);
      gable(l, 9, 9, 7.6, 10);
      door(l, 4.6);
      return [9, 9];
    },
    l => {
      wall(l, 13, 7, 9);
      rib(l, 13, 7, 9);
      gable(l, 9, 13, 5.6, 7);
      door(l, 4.6);
      for (const x of [-3.6, 3.6]) {
        wall(l, 2.4, 2.6, 2, 7.2, x, 3.7);
        cone(l, 1.9, 3.4, x, 9.8, 3.7);
      }
      return [13, 9];
    },
    l => {
      wall(l, 9, 9, 9);
      rib(l, 9, 9, 9);
      gable(l, 9, 9, 6, 9);
      door(l, 4.6);
      wall(l, 3.8, 16, 3.8, 0, -3.6, 3.2);
      cube(l, 4.6, 0.5, 4.6, -3.6, 16, 3.2);
      cone(l, 3.2, 8.5, -3.6, 16.5, 3.2);
      return [9, 9];
    },
    l => {
      wall(l, 10, 6.4, 8);
      rib(l, 10, 6.4, 8);
      gable(l, 10, 8, 7, 6.4);
      door(l, 4.1);
      return [10, 8];
    },
  ].map(f => {
    const l = [],
      size = f(l);
    return { size, l };
  });
  // 橫長的房子：屋脊沿著長邊
  {
    const k = KINDS[1];
    k.l.length = 0;
    wall(k.l, 13, 7, 9);
    rib(k.l, 13, 7, 9);
    const r = [];
    gable(r, 9, 13, 5.6, 7);
    for (const e of r) {
      e.m = new THREE.Matrix4().makeRotationY(PI / 2).multiply(e.m);
      k.l.push(e);
    }
    door(k.l, 4.6);
    for (const x of [-3.6, 3.6]) {
      wall(k.l, 2.4, 2.6, 2, 7.2, x, 3.7);
      cone(k.l, 1.9, 3.4, x, 9.8, 3.7);
    }
  }
  void arch;
  void uvBox;
  const homes = KINDS.map(() => []),
    taken = [],
    lanterns = [];
  let loose = false;
  const put1 = (k, x, z, ry, s = 1) => {
    const [w, d] = KINDS[k].size,
      r = (hypot(w, d) / 2) * s;
    if (hypot(x, z - 320) + r * 0.6 > CITY.r - 5) return false;
    for (const [a, b, q] of taken) if (hypot(x - a, z - b) < (q + r) * (loose ? 0.8 : 0.7)) return false;
    for (let i = 0; i < 9; i++) {
      const u = ((((i % 3) - 1) * w) / 2) * s,
        v = (((floor(i / 3) - 1) * d) / 2) * s,
        X = x + cos(ry) * u + sin(ry) * v,
        Z = z - sin(ry) * u + cos(ry) * v;
      if (area.inside(X, Z, -0.8)) return false;
    }
    taken.push([x, z, r]);
    homes[k].push(at(x, 0, z, 0, ry, 0, V(s, s * rr(0.92, 1.16), s)));
    if (hash(x, z) < 0.75)
      for (const e of [-1, 1])
        lanterns.push([
          x + sin(ry) * ((d / 2) * s + 0.3) + cos(ry) * e * 2.4 * s,
          1.5,
          z + cos(ry) * ((d / 2) * s + 0.3) - sin(ry) * e * 2.4 * s,
          ry,
        ]);
    return true;
  };
  // 沿街：門面朝街，前後兩排；其餘空地用較大的間距補上，從街上只看得到屋頂
  const row = (x0, z0, x1, z1, ry, off) => {
    const L = hypot(x1 - x0, z1 - z0),
      dx = (x1 - x0) / L,
      dz = (z1 - z0) / L;
    for (let t = 5; t < L - 3;) {
      const k = floor(rnd() * 4),
        w = KINDS[k].size[0];
      const x = x0 + dx * (t + w / 2) - sin(ry) * (off + KINDS[k].size[1] / 2),
        z = z0 + dz * (t + w / 2) - cos(ry) * (off + KINDS[k].size[1] / 2);
      t += put1(k, x, z, ry) ? w + rr(0.2, 1.4) : 2;
    }
  };
  for (const o of [1.3, 13.5]) {
    row(-STREET, 352, -STREET, 506, PI / 2, o);
    row(STREET, 352, STREET, 506, -PI / 2, o);
    row(-STREET, 134, -STREET, 288, PI / 2, o);
    row(STREET, 134, STREET, 288, -PI / 2, o);
    row(-104, 320 - LANE, -32, 320 - LANE, 0, o);
    row(-104, 320 + LANE, -32, 320 + LANE, PI, o);
    row(32, 320 - LANE, 86, 320 - LANE, 0, o);
    row(32, 320 + LANE, 118, 320 + LANE, PI, o);
    row(90, 222, 90, 308, PI / 2, o);
    row(100, 222, 100, 330, -PI / 2, o);
  }
  for (const [x, z, r] of [
    [0, 320, 31],
    [-128, 320, 24],
    [95, 198, 24],
  ])
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2;
      put1(floor(rnd() * 4), x + cos(a) * (r + 6.6), z + sin(a) * (r + 6.6), -a - PI / 2, 1);
    }
  loose = true;
  for (let i = 0; i < 6000 && taken.length < 420; i++) {
    const a = rnd() * PI * 2,
      r = Math.sqrt(rnd()) * 188;
    put1(floor(rnd() * 4), cos(a) * r, 320 + sin(a) * r, (floor(rnd() * 4) * PI) / 2, rr(1, 1.25));
  }
  KINDS.forEach((k, i) => put(instances(merge(k.l), houseMat, homes[i], 'houses')));
  // 花燈：黑鋼彎臂下掛一朵垂櫻，五片花瓣圍著花心。沒有火，是晶石的光透過花瓣
  {
    const l = [
      { g: new THREE.BoxGeometry(0.03, 0.03, 0.34).translate(0, 0.27, -0.15), c: '#141a22' },
      { g: new THREE.BoxGeometry(0.03, 0.24, 0.03).translate(0, 0.17, -0.31), c: '#141a22' },
      { g: new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4).translate(0, 0.21, 0), c: '#141a22' },
      { g: new THREE.SphereGeometry(0.05, 6, 4).translate(0, 0.04, 0), c: '#ffeef2' },
    ];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.CircleGeometry(0.1, 6)
        .scale(0.78, 1.15, 1)
        .translate(0, -0.1, 0)
        .rotateX(-0.55)
        .rotateY((i / 5) * PI * 2)
        .translate(0, 0.15, 0);
      l.push({ g, c: i % 2 ? '#e58fa9' : '#f0a9bd' });
    }
    put(
      instances(
        merge(l),
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: dawn ? '#4a4448' : '#ffffff' }),
        lanterns.map(([x, y, z, ry]) => at(x, y + 0.3, z, 0, ry)),
        'flower-lamps',
      ),
    );
  }

  /* ---------- 城牆、城門、望台 ---------- */
  const k = kit(),
    W = 44,
    ringW = (PI * 2 * CITY.r) / W + 0.6;
  for (let i = 0; i < W; i++) {
    const a = ((i + 0.5) / W) * PI * 2,
      x = cos(a) * CITY.r,
      z = 320 + sin(a) * CITY.r,
      s = sin(a),
      south = s > 0.955,
      north = s < -0.955;
    if (abs(x) < 16 || (x < -190 && abs(z - 320) < 16)) continue;
    const h = south ? LOOK + 0.1 : 15;
    void north;
    k.box(ringW, h, 4, x, 0, z, PI / 2 - a);
    k.box(ringW, 0.7, 5, x, h, z, PI / 2 - a);
    for (let j = 0; j < 5; j++) {
      const t = ((j - 2) * ringW) / 5.4;
      k.box(1.6, 1.1, 0.6, x - sin(a) * t + cos(a) * 1.9, h + 0.7, z + cos(a) * t + sin(a) * 1.9, PI / 2 - a);
    }
    if (i % 4 === 0 && !south) {
      k.tube(4.6, 4.2, 21, x, 0, z, 8);
      k.spire(5.2, 9, x, 21, z, 8);
    }
  }
  for (const [z, s] of [
    [518, 1],
    [122, -1],
  ]) {
    // 南門與北門：同一個樣子，北門與櫻並木道看到的那座同寬
    for (const e of [-1, 1]) {
      k.box(22, s > 0 ? LOOK + 0.1 : 15, 4, e * 18.6, 0, z);
      k.box(22, 0.7, 5, e * 18.6, s > 0 ? LOOK + 0.1 : 15, z);
      for (let j = 0; j < 5; j++) k.box(1.6, 1.1, 0.6, e * (11 + j * 4), (s > 0 ? LOOK : 14.9) + 0.8, z + s * 1.9);
      k.box(4.6, 21, 7, e * 6.6, 0, z);
      k.box(5.6, 1.1, 8, e * 6.6, 20.4, z);
      k.spire(3.6, 10, e * 6.6, 21.5, z);
      for (const f of [-1, 1]) k.box(0.6, 19, 0.6, e * 6.6 + f * 2.2, 0, z - s * 3.5);
      k.box(0.35, 8.6, 3.6, e * 4.1, 0, z + s * 3.4);
      for (const y of [1, 4.2, 7.4]) k.box(0.5, 0.3, 3.6, e * 4.05, y, z + s * 3.4);
    }
    k.box(9, 7, 4, 0, 11.6, z);
    k.spire(2.2, 6, 0, 18.6, z);
    k.arch(9.4, 12.6, 0.9, 5, 0, 0, z);
    k.arch(7.6, 11.4, 0.4, 5.6, 0, 0, z);
  }
  // 西側門：礦工出入的窄門，外面是渣堆
  for (const e of [-1, 1]) {
    k.box(4, 15, 24, -198, 0, 320 + e * 16.6);
    k.box(5, 0.7, 24, -198, 15, 320 + e * 16.6);
    k.box(6, 18, 3.4, -198, 0, 320 + e * 5.2);
    k.spire(2.8, 7, -198, 18, 320 + e * 5.2);
  }
  k.box(4, 8, 8, -198, 7.6, 320);
  k.arch(7.4, 8.4, 0.8, 4.6, -198, 0, 320, PI / 2);
  k.arch(6.2, 7.6, 0.3, 5.2, -198, 0, 320, PI / 2);
  // 望台：坡道一側有矮牆，平台外緣是城垛
  {
    const g = new THREE.BufferGeometry(),
      y = LOOK,
      p = [8, 0, 494, 33, y, 494, 33, y, 500, 8, 0, 500, 8, 0, 494, 33, 0, 494, 33, y, 494, 8, 0, 500, 33, y, 500, 33, 0, 500];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        p.flatMap((v, i) => (i % 3 === 0 ? [p[i] / 5, p[i + 2] / 5] : [])),
        2,
      ),
    );
    g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 7, 9, 8]);
    g.computeVertexNormals();
    k.list.push({ g });
    k.box(31, LOOK, 18, 48.5, 0, 503);
    for (let x = 9; x < 33; x += 3) for (const z of [493.8, 500.2]) k.box(0.16, 1.05, 0.16, x, (LOOK * (x - 8)) / 25, z);
    for (const z of [493.8, 500.2])
      k.list.push({
        g: new THREE.BoxGeometry(hypot(25, LOOK), 0.1, 0.12),
        m: at(20.5, LOOK / 2 + 1.05, z, 0, 0, atan2(LOOK, 25)),
      });
    for (let x = 33.5; x < 64; x += 2.5) {
      k.box(0.14, 1.05, 0.14, x, LOOK, 493.7);
      k.box(1.5, 1.15, 0.5, x + 0.5, LOOK, 511.6);
    }
    k.box(31, 0.1, 0.14, 48.5, LOOK + 1.05, 493.7);
    k.box(0.4, 1.1, 18, 64.2, LOOK, 503);
  }
  // 南門外的平台：階梯出口的亭子與外圍的護欄
  {
    for (const e of [-1, 1])
      for (const z of [541, 547]) {
        k.box(0.8, 5.4, 0.8, e * 3, 0, z);
        k.spire(0.7, 2, e * 3, 5.4, z);
      }
    k.arch(6.8, 7, 0.6, 0.7, 0, 0, 541);
    k.arch(6.8, 7, 0.6, 0.7, 0, 0, 547);
    k.box(5.2, 0.3, 7, 0, 0, 544.4);
    for (let i = 0; i < 90; i++) {
      const a = PI * 0.2 + (i / 89) * PI * 0.6,
        x = cos(a) * 236,
        z = 320 + sin(a) * 236;
      k.box(0.24, 1.5, 0.24, x, 0, z, -a);
      if (i < 89) {
        k.box(5.1, 0.14, 0.14, cos(a + 0.0106) * 236, 1.3, 320 + sin(a + 0.0106) * 236, PI / 2 - a - 0.0106);
        k.box(5.1, 0.1, 0.1, cos(a + 0.0106) * 236, 0.7, 320 + sin(a + 0.0106) * 236, PI / 2 - a - 0.0106);
      }
    }
  }
  {
    const g = new THREE.RingGeometry(200, 238, 72, 1, PI * 1.1, PI * 0.8).rotateX(-PI / 2).translate(0, 0.01, 320),
      o = put(new THREE.Mesh(g, std('#1b212c', { roughness: 1 })));
    o.name = 'rim';
  }

  /* ---------- 燈架 ---------- */
  for (const [x, z] of LAMPS) {
    k.box(0.46, 0.3, 0.46, x, 0, z);
    k.box(0.15, 3.4, 0.15, x, 0.3, z);
    k.arch(0.72, 1.05, 0.07, 0.1, x, 3.5, z);
    k.spire(0.16, 0.5, x, 4.5, z);
    k.box(0.5, 0.07, 0.5, x, 3.46, z);
  }
  const crystal = new THREE.OctahedronGeometry(0.17).scale(1, 1.75, 1),
    cyan = new THREE.MeshBasicMaterial({ color: dawn ? '#3c4a50' : '#9af3e6' });
  put(
    instances(
      crystal,
      cyan,
      [
        ...LAMPS.map(([x, z]) => at(x, 3.9, z)),
        ...[-1, 1].flatMap(e =>
          [
            [518, 1],
            [122, -1],
          ].map(([z, s]) => at(e * 6.6, 5.6, z - s * 3.9, 0, 0, 0, 2.2)),
        ),
      ],
      'street-lamps',
    ),
  );
  const pool = [0, 1, 2].map(() => {
    const l = new THREE.PointLight('#8ff2e2', 0, 15, 1.7);
    put(l);
    return l;
  });

  /* ---------- 轉移門：十二根柱齒的石環，門框積霜；第一次有人靠近才亮 ---------- */
  {
    k.tube(6.4, 6.1, 0.22, PORTAL.x, 0, PORTAL.z, 24);
    k.tube(5.3, 5, 0.22, PORTAL.x, 0.2, PORTAL.z, 24);
    for (const e of [-1, 1]) {
      k.box(1.5, 6.4, 1.6, e * 3.4, 0.4, PORTAL.z);
      k.box(1.9, 0.5, 2, e * 3.4, 0.4, PORTAL.z);
      k.spire(1.1, 2.6, e * 3.4, 6.8, PORTAL.z);
    }
    k.arch(8.2, 8.6, 0.8, 1.1, 0, 0.4, PORTAL.z);
    k.arch(6.4, 7.2, 0.2, 1.4, 0, 0.4, PORTAL.z);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      k.box(0.5, 0.34, 0.9, sin(a) * 5.7, 0.2, PORTAL.z + cos(a) * 5.7, a);
    }
  }
  const uGate = { value: 0 },
    veil = put(
      new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 7).translate(0, 3.9, PORTAL.z),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
          uniforms: { uT, uK: uGate },
          vertexShader:
            'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE.replace('varying vec3 vW;', '') +
            'uniform float uK; varying vec2 vUv; void main(){ vec2 p = (vUv - vec2(.5, .42)) * vec2(5.6, 7.); float r = length(p * vec2(1., .82)), a = atan(p.y, p.x), n = n2(vec2(a * 2. + r * 1.4 - uT * .5, r * 2. - uT * .8)) * .6 + n2(vec2(a * 5. - uT * .4, r * 4.)) * .4, edge = smoothstep(2.65, 2.3, r), k = smoothstep(3. - uK * 3.2, 2.6 - uK * 3.2, 2.7 - r); gl_FragColor = vec4(mix(vec3(.2, .7, .95), vec3(.75, .95, 1.), n * n) * (n * n * 1.1 + smoothstep(.5, 0., abs(r - 2.45)) * .5) * edge * k * uK, 1.); }',
        }),
      ),
    );
  veil.name = 'transfer-gate';
  const gateLight = new THREE.PointLight('#a5e4ff', 0, 26, 1.5);
  gateLight.position.set(0, 4, 322);
  put(gateLight);

  /* ---------- 鍛造區：全城唯一的火 ---------- */
  {
    const { x, z } = FURNACE;
    k.box(7, 7, 8, x - 1, 0, z);
    k.box(5, 5, 6, x - 1, 7, z);
    k.tube(1.9, 1.3, 15, x - 2, 9, z, 8);
    k.box(3, 1, 3, x - 2, 23.6, z);
    k.arch(5, 5.6, 0.7, 1.4, x + 2.6, 0, z, PI / 2);
    for (const e of [-1, 1]) {
      k.tube(0.5, 0.5, 6, x + 1, 0, z + e * 4.6, 8);
      k.tube(0.32, 0.32, 9, x - 1, 4, z + e * 4.6, 8);
    }
    k.box(1, 0.42, 0.78, ANVIL.x, 0, ANVIL.z);
    k.box(0.46, 0.2, 0.4, ANVIL.x, 0.42, ANVIL.z);
    k.box(1.4, 0.24, 0.46, ANVIL.x, 0.62, ANVIL.z);
    k.box(0.6, 0.16, 0.3, ANVIL.x + 0.95, 0.68, ANVIL.z);
    {
      const hot = put(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.12, 0.035, 8, 16)
            .scale(1, 1.35, 1)
            .rotateX(PI / 2)
            .translate(ANVIL.x, 0.9, ANVIL.z),
          new THREE.MeshStandardMaterial({
            color: '#3a3f48', metalness: 0.8, roughness: 0.5, envMap: env, emissive: '#ff5a1c',
            emissiveIntensity: dawn ? 0 : 2.2,
          }),
        ),
      );
      hot.name = 'hot-link';
    }
    k.box(3.6, 1, 2, -126, 0, 336);
    k.box(3.2, 0.1, 1.6, -126, 1, 336);
    for (const e of [-1, 1]) {
      k.box(0.5, 8, 0.5, -120 + e * 7, 0, 303.5);
    }
    k.box(15, 0.5, 0.5, -120, 7.6, 303.5);
    const link = new THREE.TorusGeometry(0.17, 0.055, 5, 8),
      L = [];
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 16; j++)
        L.push(at(-126.4 + i * 1.17, 7.4 - j * 0.27 * (0.8 + 0.2 * hash(i)), 303.5, 0, ((j % 2) * PI) / 2, 0, V(0.8, 1.15, 0.8)));
    put(instances(link, mats.std('#59636f', { metalness: 0.85, roughness: 0.45, envMap: env }), L, 'chains'));
  }
  const fire = put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 4.2).rotateY(PI / 2).translate(FURNACE.x + 2.6, 2.1, FURNACE.z),
      new THREE.ShaderMaterial({
        transparent: true, uniforms: { uT },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          NOISE.replace('varying vec3 vW;', '') +
          'varying vec2 vUv; void main(){ vec2 p = vUv; float n = n2(vec2(p.x * 5., p.y * 4. - uT * 1.7)) * .6 + n2(vec2(p.x * 11., p.y * 9. - uT * 3.)) * .4, top = 1. - p.y, w = smoothstep(.5, .28 * sqrt(top) + .12, abs(p.x - .5)), h = smoothstep(.12, .75, n * .7 + top * .8 - .25) * w; gl_FragColor = vec4(mix(vec3(.32, .03, .01), vec3(1.7, .75, .2), h * h) + vec3(1., .85, .5) * pow(h, 6.) * .7, w); }',
      }),
    ),
  );
  fire.name = 'forge-fire';
  const ember = new THREE.PointLight('#ff8a3c', 130, 34, 1.6);
  ember.position.set(FURNACE.x + 5, 3, FURNACE.z);
  put(ember);

  /* ---------- 墓園：十二座碑、碑後的鎖鏈、守墓人的石屋（沒有人） ---------- */
  const face = carved =>
    canvas(256, 512, (g, w, h) => {
      g.fillStyle = '#4d5562';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        const v = rr(60, 110) | 0;
        g.fillStyle = `rgba(${v},${v + 6},${v + 14},.3)`;
        g.fillRect(rr(0, w), rr(0, h), rr(2, 16), rr(1, 5));
      }
      g.strokeStyle = '#a9b7c6';
      g.lineWidth = 5;
      g.strokeRect(22, 22, w - 44, h - 44);
      if (carved) {
        g.fillStyle = '#d7e4ee';
        g.font = '600 44px "Songti TC", serif';
        g.textAlign = 'center';
        [...'花開一日'].forEach((c, i) => g.fillText(c, 168, 130 + i * 78));
        [...'便守一日'].forEach((c, i) => g.fillText(c, 88, 130 + i * 78));
      }
    });
  for (const carved of [true, false]) {
    const q = kit(),
      face0 = [];
    for (const t of TOMBS.filter(t => t.carved === carved)) {
      const ry = atan2(95 - t.x, 198 - t.z);
      k.box(1.9, 0.35, 1.1, t.x, 0, t.z, ry);
      k.box(1.3, 2.1, 0.34, t.x, 0.35, t.z, ry);
      k.spire(0.85, 0.7, t.x, 2.45, t.z, 4);
      face0.push({ g: new THREE.PlaneGeometry(1.1, 1.95).translate(0, 1.38, 0.18), m: at(t.x, 0, t.z, 0, ry) });
    }
    void q;
    const m = std('#ffffff', { map: face(carved), roughness: 0.7, emissive: '#3d6f74', emissiveIntensity: 0.12 }),
      o = put(new THREE.Mesh(merge(face0), m));
    o.name = carved ? 'tombs-carved' : 'tombs-blank';
  }
  {
    for (let i = 0; i < 12; i++) {
      const t = TOMBS[i],
        a = t.a,
        x = 95 + cos(a) * 20.5,
        z = 198 + sin(a) * 20.5;
      k.box(0.3, 1.2, 0.3, x, 0, z);
      k.spire(0.3, 0.5, x, 1.2, z);
    }
  }

  /* ---------- 北門的誓詞板：四條誓約刻在門塔正面，由右往左。立下的那一條會亮，違誓變暗紅 ---------- */
  for (const v of VOWS) {
    k.box(2.05, 2.5, 0.14, v.x, 0.42, 125.56);
    k.box(2.3, 0.16, 0.3, v.x, 0.3, 125.6);
    k.arch(2.4, 3.9, 0.16, 0.3, v.x, 0.3, 125.6);
  }
  const vows = (() => {
    const W = 512,
      H = 640,
      map = canvas(W, H, g => {
        g.clearRect(0, 0, W, H);
        g.fillStyle = g.strokeStyle = '#fff';
        g.font = '600 66px "Songti TC", "Noto Serif TC", serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        ['不背擊', '不以眾凌寡', '不追退者', '信念不可動搖'].forEach((s, i) => {
          const x = W - 64 - i * 128;
          [...s].forEach((c, j) => g.fillText(c, x, 104 + j * 86));
          g.beginPath();
          g.moveTo(x, 22);
          g.lineTo(x + 11, 40);
          g.lineTo(x, 58);
          g.lineTo(x - 11, 40);
          g.fill();
          if (i) {
            g.globalAlpha = 0.4;
            g.fillRect(x + 63, 26, 2, H - 60);
            g.globalAlpha = 1;
          }
        });
      });
    const l = [];
    for (const v of VOWS)
      for (let i = 0; i < 4; i++) {
        const g = new THREE.PlaneGeometry(0.46, 2.3),
          u = g.attributes.uv;
        for (let j = 0; j < 4; j++) u.setX(j, 1 - (i + 1 - u.getX(j)) / 4);
        l.push({ g, m: at(v.x + 0.69 - i * 0.46, 1.68, 125.64) });
      }
    const g = merge(l),
      n = g.attributes.position.count,
      color = new THREE.BufferAttribute(new Float32Array(n * 3), 3),
      base = [0.2, 0.245, 0.3],
      hot = [0.5, 1.7, 1.5],
      hurt = [0.75, 0.1, 0.09];
    g.setAttribute('color', color);
    const o = put(
      new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false })),
    );
    o.name = 'vows';
    return (id, k = 1, broken = false) => {
      for (let i = 0; i < n; i++) {
        const c = Math.floor(i / 4) % 4 === id ? base.map((b, j) => b + ((broken ? hurt : hot)[j] - b) * k) : base;
        color.setXYZ(i, ...c);
      }
      color.needsUpdate = true;
    };
  })();
  vows(-1);

  const steel = put(k.mesh(black, 'steel'));
  steel.frustumCulled = false;
  void plain;
  const trees = cherries({ mats, rnd, kinds: 3 });
  for (const [x, z, s] of TREES) trees.grow(x, z, s, 9);
  trees.build(scene);
  trees.setBloom('mid');

  /* ---------- 南門外平台的邊緣：黑鋼護欄、從邊緣垂下去的主根（在南城牆望台看得到） ---------- */
  {
    const k = kit(),
      R = 226,
      A = i => PI / 2 + (i / 46 - 0.5) * 2.3;
    for (let i = 0; i <= 46; i++) {
      const a = A(i),
        x = cos(a) * R,
        z = 320 + sin(a) * R,
        tall = i % 6 === 0;
      if (abs(x) < 7) continue;
      k.box(tall ? 0.7 : 0.28, tall ? 3.6 : 1.5, tall ? 0.7 : 0.28, x, 0, z, -a);
      if (tall) k.spire(0.55, 1.5, x, 3.6, z);
      if (i < 46) {
        const b = A(i + 1),
          X = cos(b) * R,
          Z = 320 + sin(b) * R;
        if (abs(X) >= 7)
          for (const y of [0.62, 1.28]) k.box(hypot(X - x, Z - z), 0.1, 0.12, (x + X) / 2, y, (z + Z) / 2, -atan2(Z - z, X - x));
      }
    }
    const rail = put(k.mesh(black, 'edge-rail'));
    rail.frustumCulled = false;
    const roots = [
      [24, 1.15, 1],
      [40, 1.6, 2],
      [57, 1.2, 3],
      [78, 1.4, 4],
      [-21, 1.2, 5],
      [-43, 1.6, 6],
      [-72, 1.3, 7],
    ].flatMap(([x, w, n]) =>
      Array.from({ length: 5 }, (_, i) => {
        const q = (i / 5) * PI * 2 + n,
          r = i ? w * 0.42 : w * 0.8,
          X = x + (i ? cos(q) * w * 1.5 : 0),
          zc = 320 + Math.sqrt(228 * 228 - X * X),
          tw = (k, a) => (i ? cos(q + k * 2.4) * w * a : 0),
          up = i ? max(0, sin(q)) * w * 0.9 : 0;
        return {
          g: limb(
            [
              V(X * 0.93 + tw(0, 2), -0.9, zc - 20 - i * 1.5),
              V(X * 0.965 + tw(1, 1.6), w * 0.8 + 1 + up, zc - 11),
              V(X + tw(2, 1.1), w * 1.1 + 2.2 + up, zc - 3),
              V(X + tw(3, 1), -w * 0.8, zc + 2.2 + up * 0.5),
              V(X + tw(4, 1.6), -15, zc + 3.5 + up),
              V(X + tw(5, 3), -30 - n * 3 - i * 4, zc + 6),
            ],
            r,
            r * 0.3,
            30,
            8,
            n * 3 + i,
          ),
        };
      }),
    );
    const bark = canvas(128, 256, (g, w, h) => {
      g.fillStyle = '#6e5a52';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        const v = rr(30, 120) | 0;
        g.strokeStyle = `rgba(${v + 14},${v},${v - 4},.5)`;
        g.lineWidth = rr(1, 4);
        const y = rr(0, h),
          x = rr(0, w);
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 30, y + rr(-9, 9), x + 60, y + rr(-9, 9), x + rr(50, 120), y + rr(-7, 7));
        g.stroke();
      }
    });
    bark.repeat.set(9, 2);
    const o = put(
      new THREE.Mesh(
        merge(roots),
        std('#d8c6be', {
          map: bark, bumpMap: bark, bumpScale: 5, roughness: 0.9, envMap: env, envMapIntensity: 0.9, emissive: '#2c3a40',
          emissiveMap: bark, emissiveIntensity: 0.8,
        }),
      ),
    );
    o.name = 'edge-roots';
    o.frustumCulled = false;
  }

  /* ---------- 雲海、遠處的北方巨櫻、光幕 ---------- */
  {
    const o = put(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 1500).rotateX(-PI / 2).translate(0, -46, 1290),
        new THREE.ShaderMaterial({
          uniforms: { uT, uDim },
          vertexShader:
            'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE.replace('varying vec3 vW;', '') +
            'varying vec3 vP; void main(){ vec2 p = vP.xz * .012; float n = n2(p + uT * .012) * .5 + n2(p * 2.3 - uT * .017) * .3 + n2(p * 5.) * .2, d = smoothstep(1100., 100., length(vP.xz - cameraPosition.xz)); vec3 c = mix(vec3(.07, .11, .16), vec3(.42, .52, .64), smoothstep(.3, .75, n)); c += vec3(.06, .3, .26) * smoothstep(.5, .8, n) * .5; gl_FragColor = vec4(mix(vec3(.06, .11, .17), c, d), 1.); }',
        }),
      ),
    );
    o.name = 'cloud-sea';
    o.frustumCulled = false;
  }
  if (!dawn)
    put(
      auroraRiver({
        mats,
        from: 560, to: -560, squeeze: 0.16,
        bands: [
          [-120, 52, 62, 0.7],
          [-52, 62, 56, 0.95],
          [8, 72, 60, 0.8],
          [66, 60, 58, 0.95],
          [128, 50, 62, 0.7],
        ],
      }),
    );

  return {
    scene,
    area,
    houses: taken.length,
    kindle: v => {
      uGate.value = v;
    },
    vows,
    get gate() {
      return uGate.value;
    },
    limit: area.limit, stand: area.stand, ground: area.stand,
    setBloom: k => trees.setBloom(dawn ? 'bare' : k),
    props: [
      ...TREES.map(([x, z, s]) => ({ x, z, r: 0.5 * s, kind: 'tree' })),
      ...LAMPS.map(([x, z]) => ({ x, z, r: 0.15, kind: 'steel' })),
      ...TOMBS.map(t => ({ x: t.x, z: t.z, r: 0.45, kind: 'stone' })),
      { ...ANVIL, r: 0.6, kind: 'steel' },
      { x: PORTAL.x - 3.4, z: PORTAL.z, r: 0.9, kind: 'steel' },
      { x: PORTAL.x + 3.4, z: PORTAL.z, r: 0.9, kind: 'steel' },
    ],
    fog: () => 0.0085,
    petals: p =>
      dawn
        ? 120
        : 900 + 2600 * smooth(1 - (hypot(p.x, p.z - 320) - 18) / 40) + 2400 * smooth(1 - (hypot(p.x - 95, p.z - 198) - 12) / 24),
    eye(E, p, T, y) {
      const k = area.reach(p.x, p.z, E.x, E.z);
      if (k < 1) {
        E.x = p.x + (E.x - p.x) * k;
        E.z = p.z + (E.z - p.z) * k;
        E.y = y + (E.y - y) * mix(0.8, 1, k) + (1 - k) * 0.9;
      }
      if (E.y < area.stand(E.x, E.z) + 0.6) E.y = area.stand(E.x, E.z) + 0.6;
    },
    update({ clock, p, dim, focus }) {
      uT.value = clock;
      uDim.value = dawn ? dim * 0.05 : dim;
      uFocus.value.copy(focus);
      gateLight.intensity = uGate.value * 40;
      ember.intensity = 118 + sin(clock * 9.1) * 9 + sin(clock * 14.7) * 7;
      const near = LAMPS.map(l => [hypot(l[0] - p.x, l[1] - p.z), l]).sort((a, b) => a[0] - b[0]);
      pool.forEach((l, i) => {
        const [d, [x, z]] = near[i];
        l.position.set(x + (p.x - x) * 0.12, 3.7, z + (p.z - z) * 0.12);
        l.intensity = dawn ? 0 : 17 * smooth((28 - d) / 12);
      });
    },
  };
}
