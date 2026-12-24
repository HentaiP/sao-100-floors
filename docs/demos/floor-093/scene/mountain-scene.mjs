// 櫻花山：渣堆、開滿櫻花的黑色山坡、礦口平台與主礦道。平面與高度在 mountain-map.mjs。
import * as THREE from 'three';
import { V, at, merge, limb, kit, canvas, instances, materials, cherries, auroraRiver, NOISE } from '../core/build.mjs';
import { sin, cos, PI, min, max, abs, hypot, atan2, clamp, mix, smooth, lehmer, hash } from '../core/math.mjs';
import {
  PEAK,
  trail,
  outdoor,
  mine,
  ground,
  hill,
  rough,
  mouthS,
  slagS,
  PAD,
  MOUTH,
  W,
  U,
  world as place,
  LINE,
  CART,
  POUR,
  WIND,
  ORE,
  local,
  wall,
  tall,
  ceiling,
} from './mountain-map.mjs';
import { GOLEM } from '../field/golem.mjs';

export function buildMountain({ env, dawn = false }) {
  const scene = new THREE.Group();
  scene.name = 'mountain';
  const mats = materials({ env }),
    { std, uT, uDim, uFocus } = mats,
    rnd = lehmer(93380),
    rr = (a, b) => a + rnd() * (b - a),
    put = (o, n) => {
      if (n) o.name = n;
      scene.add(o);
      return o;
    },
    black = mats.seeThrough(mats.black());
  const face = atan2(W.x, W.z); // face：從平台看向坑口的角度

  /* ---------- 山體 ---------- */
  // 岩面霜黑；朝上的面積霜瓣；隕鐵礦脈裡有晶體的冷光
  const rock = (o = {}) => {
    const { inside, ...rest } = o,
      m = std('#1d2129', { roughness: 0.92, metalness: 0.15, envMap: env, envMapIntensity: 0.5, ...rest });
    return mats.emit(
      m,
      `{ vec3 wn = inverseTransformDirection(normal, viewMatrix), v = normalize(cameraPosition - vW); float up = smoothstep(.62, .93, wn.y), a = n2(vW.xz * .9 + vW.y * .7) * .5 + n2(vW.xz * 3.7 + vW.y * 2.9) * .3 + n2(vW.xz * 11. - vW.y * 9.) * .2, st = n2(vec2(vW.y * 1.7 + n2(vW.xz * .2) * 5., (vW.x + vW.z) * .12)), inside = ${inside ? '1.' : '0.'};
      diffuseColor.rgb *= .55 + a * .9 + (st - .5) * .5 * (1. - up); if (up > 0. && inside < .5) { vec3 petal = mix(vec3(.3, .17, .22), vec3(.3, .32, .38), smoothstep(.45, .75, n2(vW.xz * .16))); float lay = smoothstep(.36, .66, a * .55 + n2(vW.xz * .11 + 9.) * .45); diffuseColor.rgb = mix(diffuseColor.rgb, petal * (.4 + a * .8), up * lay * .8); } totalEmissiveRadiance += diffuseColor.rgb * inside * .16;
      vec2 vp = vec2(vW.x * .5 + vW.y * .9, vW.z * .5 - vW.y * .6); float area = smoothstep(.52, .72, n2(vp * .4 + 3.)); if (area > 0.) { float q = abs(n2(vp + n2(vp * 3.) * .5) - .5), vein = smoothstep(.03, .0, q) * area * (1. - up * .8); if (vein > .001) vein *= smoothstep(.45, .8, n2(vp * 7.)); totalEmissiveRadiance += mix(vec3(.05, .5, .46), vec3(.2, .3, .7), n2(vW.xz * .1)) * vein * (.35 + .35 * inside) * (.7 + .3 * sin(uT * .7 + vW.x)); } if (inside < .5) totalEmissiveRadiance += mix(vec3(.05, .4, .32), vec3(.22, .16, .5), n2(vW.xz * .05 + uT * .04)) * (pow(1. - abs(dot(wn, v)), 3.) * .22 + up * .05) * uDim * (1. - inside); }`,
      'w-rock' + (inside ? 'i' : ''),
    );
  };
  const stone = rock(),
    x0 = -660,
    x1 = -140,
    z0 = -470,
    z1 = 384,
    step = 3.2,
    nx = Math.round((x1 - x0) / step),
    nz = Math.round((z1 - z0) / step);
  {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        edge = smooth(min(x - x0, x1 - x, z - z0, z1 - z) / 40),
        n = outdoor.near(x, z);
      p.setY(i, mix(-0.3, ground(x, z), edge) - 0.3 * (1 - smooth((n.out + 1) / 3)));
    }
    // 坑口那一塊挖掉，坑道才露得出來
    const idx = g.index.array,
      keep = [];
    for (let i = 0; i < idx.length; i += 3) {
      const x = (p.getX(idx[i]) + p.getX(idx[i + 1]) + p.getX(idx[i + 2])) / 3,
        z = (p.getZ(idx[i]) + p.getZ(idx[i + 1]) + p.getZ(idx[i + 2])) / 3,
        l = local({ x, z }),
        d = hypot(MOUTH.x - PAD.x, MOUTH.z - PAD.z);
      if (abs(l.u) < 5.4 && l.w > d - 6 && l.w < d + 9) continue;
      keep.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    g.setIndex(keep);
    g.computeVertexNormals();
    put(new THREE.Mesh(g, stone), 'hill');
  }
  // 遠景：往外緩升，擋住地平線下方（同櫻並木道）
  {
    const g = new THREE.PlaneGeometry(4600, 4600, 46, 46).rotateX(-PI / 2).translate(-400, 0, -40),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, -0.6 + max(0, hypot(p.getX(i) + 400, p.getZ(i) + 40) - 520) * 0.035);
    g.computeVertexNormals();
    put(new THREE.Mesh(g, std('#1a2230', { roughness: 1 })), 'far-ground');
  }

  /* ---------- 路面：踩實的礦渣與碎石，中間鋪著運礦的軌道 ---------- */
  const gravel = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#23262c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const v = rr(22, 78) | 0,
        t = rnd();
      g.fillStyle = t < 0.12 ? `rgba(196,150,166,${rr(0.2, 0.6)})` : `rgba(${v},${v + 3},${v + 8},${rr(0.3, 0.9)})`;
      g.beginPath();
      g.ellipse(rr(0, w), rr(0, h), rr(1.2, 6), rr(1, 4), rr(0, 3), 0, 7);
      g.fill();
    }
  });
  const ribbon = (T, half, lift, m, name, n = 8, off = 0) => {
    const P = [],
      Q = [],
      I = [],
      N = Math.round(T.length / 1.6);
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * T.length,
        a = T.at(max(0, s - 0.8)),
        b = T.at(min(T.length, s + 0.8)),
        c = T.at(s),
        l = hypot(b.x - a.x, b.z - a.z) || 1,
        rx = -(b.z - a.z) / l,
        rz = (b.x - a.x) / l,
        h = typeof half === 'function' ? half(c) : half;
      for (let j = 0; j <= n; j++) {
        const q = off + ((j / n) * 2 - 1) * h,
          x = c.x + rx * q,
          z = c.z + rz * q;
        P.push(x, T.stand(x, z) + lift, z);
        Q.push(x / 5, z / 5);
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < n; j++) {
        const a = i * (n + 1) + j,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        I.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    const o = put(new THREE.Mesh(g, m), name);
    return o;
  };
  const roadM = mats.ice(gravel, { side: THREE.DoubleSide }),
    pathM = mats.ice(gravel, { side: THREE.DoubleSide, vertexColors: true, transparent: true, depthWrite: false }),
    floorM = std('#8c93a0', { map: gravel, side: THREE.DoubleSide, roughness: 0.95 });
  {
    const o = ribbon(outdoor, c => min(c.half, 5.5) + 1.1, 0.07, pathM, 'path', 14),
      p = o.geometry.attributes.position,
      a = new Float32Array(p.count * 4).fill(1);
    for (let i = 0; i < p.count; i++) {
      const e = abs((i % 15) / 7 - 1);
      a[i * 4 + 3] = 1 - smooth((e - 0.62 + (rough(p.getX(i) * 9, p.getZ(i) * 9) - 0.5) * 0.5) / 0.32);
    }
    o.geometry.setAttribute('color', new THREE.BufferAttribute(a, 4));
  }
  {
    const g = new THREE.CircleGeometry(PAD.r + 0.8, 48).rotateX(-PI / 2).translate(PAD.x, PAD.y + 0.07, PAD.z),
      u = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 5, p.getZ(i) / 5);
    put(new THREE.Mesh(g, roadM), 'pithead');
  }
  const rust = std('#59606b', { metalness: 0.85, roughness: 0.45, envMap: env });
  for (const T of [outdoor, mine]) for (const s of [-1, 1]) ribbon(T, 0.045, 0.2, rust, 'rail', 1, -1.7 + s * 0.5);
  {
    const L = [];
    for (let s = 1; s < trail.length - 12; s += 1.5) {
      const c = trail.at(s),
        rx = -c.dz,
        rz = c.dx,
        x = c.x + rx * -1.7,
        z = c.z + rz * -1.7;
      L.push(at(x, trail.stand(x, z) + 0.1, z, 0, atan2(c.dx, c.dz), 0));
    }
    put(instances(new THREE.BoxGeometry(1.5, 0.1, 0.2), std('#2c2927'), L, 'sleepers'));
  }

  /* ---------- 渣堆：西城牆外，餘燼還亮著 ---------- */
  const uEmber = { value: 1 },
    slag = mats.emit(
      std('#24211f', { roughness: 1 }),
      `{ float c = abs(n2(vW.xz * 1.3 + vW.y) - .5) + abs(n2(vW.xz * 3.1 - vW.y * 2.) - .5) * .5, low = smoothstep(3.2, .2, vW.y), k = smoothstep(.13, .0, c) * smoothstep(.42, .7, n2(vW.xz * .28 + 5.)) * low; totalEmissiveRadiance += mix(vec3(.6, .06, .01), vec3(2., .62, .12), k) * k * (.75 + .35 * sin(uT * 1.6 + vW.x * 2. + vW.z)); diffuseColor.rgb *= .6 + n2(vW.xz * 4. + vW.y * 3.) * .9; }`,
      'w-slag',
    );
  {
    const L = [],
      hot = [];
    for (let i = 0; i < 400 && L.length < 46; i++) {
      const s = rr(38, slagS - 6),
        c = trail.at(s),
        side = rnd() < 0.5 ? -1 : 1,
        r = rr(2.2, 6.5),
        q = side * (c.half + r * 0.86 + rr(0, 13)),
        x = c.x - c.dz * q,
        z = c.z + c.dx * q;
      if (trail.near(x, z).out < r * 0.8 || L.some(([a, b, R]) => hypot(a - x, b - z) < (R + r) * 0.62)) continue;
      L.push([x, z, r]);
      if (r > 4) hot.push([x, z]);
    }
    const g = new THREE.ConeGeometry(1, 0.62, 22, 6, true),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        n = (hash(Math.round(x * 9), Math.round(z * 9) + Math.round(y * 7)) - 0.5) * 0.13;
      p.setXYZ(i, x * (1 + n), y + n * 0.5, z * (1 + n));
    }
    g.computeVertexNormals();
    put(
      instances(
        g,
        slag,
        L.map(([x, z, r], i) => at(x, ground(x, z) + 0.27 * r, z, 0, i, 0, V(r, r * rr(0.75, 1.1), r))),
        'slag-heaps',
      ),
    );
    scene.userData.hot = hot;
  }

  /* ---------- 樹：沿路一棵棵種，遠處的山坡只放花團 ---------- */
  const trees = cherries({ mats, rnd, kinds: 4 }),
    roots = [];
  for (let s = slagS + 6; s < mouthS - 24; s += 5.2)
    for (const side of [-1, 1]) {
      const c = trail.at(s),
        q = side * (c.half + rr(1.8, 5.5)),
        x = c.x - c.dz * q,
        z = c.z + c.dx * q;
      if (trail.near(x, z).out < 1.4 || hypot(x - PAD.x, z - PAD.z) < PAD.r + 3 || rnd() < 0.22) continue;
      trees.grow(x, z, rr(0.85, 1.35), 4, ground(x, z) - 0.35);
      roots.push([x, z]);
    }
  for (let i = 0; i < 90; i++) {
    const a = rnd() * PI * 2,
      r = 60 + Math.sqrt(rnd()) * 235,
      x = PEAK.x + cos(a) * r,
      z = PEAK.z + sin(a) * r,
      n = outdoor.near(x, z);
    if (n.out < 9 || n.out > 60 || hypot(x - PAD.x, z - PAD.z) < 26) continue;
    trees.grow(x, z, rr(1.1, 1.7), 1.6, ground(x, z) - 0.4);
  }
  for (let i = 0; i < 3400; i++) {
    const a = rnd() * PI * 2,
      r = 10 + Math.pow(rnd(), 0.62) * 290,
      x = PEAK.x + cos(a) * r,
      z = PEAK.z + sin(a) * r;
    if (outdoor.near(x, z).out < 26) continue;
    const y = ground(x, z),
      s = rr(3, 5.6);
    for (let k = 0; k < 2; k++) trees.puff(x + rr(-1.6, 1.6), y + s * 0.55 + rr(-0.3, 1), z + rr(-1.6, 1.6), s);
  }
  trees.build(scene);

  /* ---------- 黑鋼構件：西側門、燈架、坑口、渣車 ---------- */
  const k = kit(),
    lamps = [],
    beam = (ax, ay, az, bx, by, bz, w) => {
      const d = V(bx - ax, by - ay, bz - az),
        l = d.length(),
        g = new THREE.BoxGeometry(w, l, w).translate(0, l / 2, 0);
      k.list.push({
        g,
        m: new THREE.Matrix4().compose(
          V(ax, ay, az),
          new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
          V(1, 1, 1),
        ),
      });
    };
  {
    for (const e of [-1, 1]) {
      k.box(4, 15, 46, -198, 0, 320 + e * 27.6);
      k.box(5, 0.8, 46, -198, 15, 320 + e * 27.6);
      for (let j = 0; j < 9; j++) k.box(0.6, 1.1, 1.8, -199.9, 15.8, 320 + e * (7 + j * 5));
      k.box(6, 18, 3.4, -198, 0, 320 + e * 5.2);
      k.spire(2.8, 7, -198, 18, 320 + e * 5.2);
    }
    k.box(4, 8, 8, -198, 7.6, 320);
    k.arch(7.4, 8.4, 0.8, 4.6, -198, 0, 320, PI / 2);
    k.arch(6.2, 7.6, 0.3, 5.2, -198, 0, 320, PI / 2);
  }
  for (let s = 16, i = 0; s < trail.length - 6; s += s > mouthS ? 12 : 19, i++) {
    const c = trail.at(s),
      in1 = s > mouthS + 1,
      side = i % 2 ? 1 : -1,
      q = side * (c.half + (in1 ? -0.1 : 0.55)),
      x = c.x - c.dz * q,
      z = c.z + c.dx * q,
      y = in1 ? c.y : ground(x, z);
    if (!in1 && hypot(x - PAD.x, z - PAD.z) < PAD.r) continue;
    if (in1) {
      lamps.push([x, y + 2.6, z]);
      k.box(0.12, 0.12, 0.5, x, y + 2.9, z, atan2(-c.dz * side, c.dx * side));
    } else {
      k.box(0.42, 0.3, 0.42, x, y - 0.1, z);
      k.box(0.14, 3.3, 0.14, x, y, z);
      k.arch(0.66, 1, 0.07, 0.1, x, y + 3.2, z, atan2(c.dx, c.dz));
      lamps.push([x, y + 3.6, z]);
    }
  }
  for (const a of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const q = face + PI + a * (1.05 + i * 0.24),
        x = PAD.x + sin(q) * (PAD.r + 0.7),
        z = PAD.z + cos(q) * (PAD.r + 0.7);
      if (trail.near(x, z).out < 0.3) continue;
      k.box(0.2, 1.4, 0.2, x, PAD.y - 0.1, z);
      k.spire(0.2, 0.4, x, PAD.y + 1.3, z);
    }
  // 坑口：尖拱門框，比人偶高；兩旁的岩壁
  const M = MOUTH,
    my = PAD.y;
  for (const [w, h, t, d, o] of [
    [11, 10.4, 1.3, 2.2, -1.6],
    [8.8, 8.8, 0.5, 3, -1.4],
  ])
    k.arch(w, h, t, d, M.x + W.x * o, my - 0.1, M.z + W.z * o, face);
  for (const e of [-1, 1]) {
    const p = [M.x - W.x * 1.6 + U.x * e * 6.3, M.z - W.z * 1.6 + U.z * e * 6.3];
    k.box(2, 9, 2.6, p[0], my - 0.2, p[1], face);
    k.spire(1.5, 3.2, p[0], my + 8.8, p[1]);
  }
  {
    const g = [],
      add = (u, w, y, r, i) => {
        const p = place(u, w),
          q = new THREE.SphereGeometry(r, 30, 22),
          a = q.attributes.position;
        for (let j = 0; j < a.count; j++) {
          const X = a.getX(j),
            Y = a.getY(j),
            Z = a.getZ(j),
            n =
              0.92 +
              (rough(X * 9 + i * 31 + Y * 5, Z * 9 - Y * 7) - 0.5) * 1.1 -
              abs(rough(X * 26 + i * 9, Z * 26 + Y * 30) - 0.5) * 0.5;
          a.setXYZ(j, X * n * 1.15, Y * n * 1.5, Z * n * 1.05);
        }
        q.computeVertexNormals();
        g.push({ g: q, m: at(p.x, y, p.z, 0, i * 1.7, 0) });
      },
      w0 = hypot(M.x - PAD.x, M.z - PAD.z);
    for (const e of [-1, 1])
      for (let i = 0; i < 9; i++)
        add(
          e * (7.6 + (i % 3) * 3.1),
          w0 - 2 - (i % 3) * 2.2 + ((i / 3) | 0) * 1.2,
          my + 1 + ((i / 3) | 0) * 4.4,
          3.4 + ((i * 7) % 3) * 0.5,
          i + e * 20,
        );
    for (let i = 0; i < 6; i++) add(-8 + i * 3.2, w0 + 1.2, my + 13.4 + (i % 2) * 1.4, 3.3, i + 60);
    put(new THREE.Mesh(merge(g), stone), 'crag');
  }
  // 坑道裡的支架
  for (let s = 5; s < mine.length - 5; s += 7.5) {
    const c = mine.at(s);
    if (c.half > 6) continue;
    const w = c.half * 2 + 0.7;
    k.arch(w, tall(c.half) - 0.15, 0.34, 0.4, c.x, c.y - 0.05, c.z, atan2(c.dx, c.dz));
  }
  // 渣車：停在平台左邊的短軌上，砍一下就會翻倒；旗桿上的布條看得出風
  const cartAt = V(CART.x, my, CART.z),
    bin = new THREE.Group();
  bin.position.copy(cartAt);
  bin.rotation.y = face;
  {
    const q = kit();
    q.box(1.7, 0.12, 1.3, 0, 0.5, 0);
    for (const e of [-1, 1]) {
      q.box(0.1, 0.85, 1.3, e * 0.85, 0.5, 0, 0, -e * 0.18);
      q.box(1.7, 0.8, 0.1, 0, 0.5, e * 0.65);
      for (const f of [-1, 1])
        q.list.push({ g: new THREE.CylinderGeometry(0.27, 0.27, 0.1, 14).rotateX(PI / 2), m: at(e * 0.55, 0.27, f * 0.62) });
    }
    bin.add(q.mesh(black, 'slag-cart'));
  }
  const load = new THREE.Mesh(
    new THREE.SphereGeometry(0.82, 14, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.45, 0.74).translate(0, 1.08, 0),
    new THREE.MeshBasicMaterial({ color: '#ff7a2c' }),
  );
  bin.add(load);
  put(bin);
  {
    const a = place(-9.5, 4.6),
      b = place(-9.5, 0.8);
    beam(a.x, my + 0.1, a.z, b.x, my + 0.1, b.z, 0.12);
  }
  const flags = [];
  for (const u of [WIND.from + 0.4, WIND.to - 0.4]) {
    const p = place(u, LINE + 3.4),
      q = place(u, -8);
    for (const o of [p, q]) {
      if (trail.near(o.x, o.z).out > 2) continue;
      k.box(0.14, 4.6, 0.14, o.x, my, o.z);
      flags.push([o.x, my + 4.4, o.z]);
    }
  }
  const streamer = put(
      new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.34, 2.6, 1, 10).translate(0, -1.3, 0),
        new THREE.MeshStandardMaterial({
          color: '#d99ab0', side: THREE.DoubleSide, roughness: 1, emissive: '#5a2c3a', emissiveIntensity: 0.6,
        }),
        max(1, flags.length),
      ),
      'streamers',
    ),
    uWind = { value: 0 };
  flags.forEach(([x, y, z], i) => streamer.setMatrixAt(i, at(x, y, z, 0, face, 0)));
  streamer.material.onBeforeCompile = q => {
    q.uniforms.uT = uT;
    q.uniforms.uWind = uWind;
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT, uWind;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n{ float d = -position.y / 2.6, a = mix(.15, 1.35, uWind) + sin(uT * mix(1.6, 13., uWind) - d * 5.) * mix(.12, .2, uWind) * d; transformed.y = -sin(1.5708 - a) * d * 2.6; transformed.z -= sin(a) * d * 2.6; }',
      );
  };
  // 山上的碎石：落石時用
  const boulders = Array.from({ length: 7 }, (_, i) => {
    const g = new THREE.IcosahedronGeometry(0.3 + (i % 3) * 0.16, 1),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const n = 1 + (hash(Math.round(p.getX(j) * 50), Math.round(p.getY(j) * 50 + p.getZ(j) * 90)) - 0.5) * 0.4;
      p.setXYZ(j, p.getX(j) * n, p.getY(j) * n, p.getZ(j) * n);
    }
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, stone);
    o.visible = false;
    put(o);
    return o;
  });
  const steel = put(k.mesh(black, 'steel'));
  steel.frustumCulled = false;
  const crystal = new THREE.OctahedronGeometry(0.16).scale(1, 1.75, 1),
    cyan = new THREE.MeshBasicMaterial({ color: dawn ? '#3c4a50' : '#9af3e6' });
  put(
    instances(
      crystal,
      cyan,
      lamps.map(([x, y, z]) => at(x, y, z)),
      'lamps',
    ),
  );

  /* ---------- 坑道：沿路掃出一條拱形的岩洞 ---------- */
  {
    const G = 0.6,
      xs = mine.points.map(p => p[0]),
      zs = mine.points.map(p => p[1]),
      ax = min(...xs) - 13,
      bx = max(...xs) + 13,
      az = min(...zs) - 13,
      bz = max(...zs) + 6,
      nx = Math.ceil((bx - ax) / G),
      nz = Math.ceil((bz - az) / G),
      id = new Int32Array((nx + 1) * (nz + 1)).fill(-1),
      P = [],
      F = [],
      Q = [],
      out = [],
      I = [],
      w0 = hypot(MOUTH.x - PAD.x, MOUTH.z - PAD.z) - 0.6;
    for (let i = 0; i <= nz; i++)
      for (let j = 0; j <= nx; j++) {
        let x = ax + j * G,
          z = az + i * G;
        const n = mine.near(x, z),
          o = n.out - wall;
        if (o > 1.3 || local({ x, z }).w < w0) continue;
        if (o > 0) {
          const k = (n.half + wall) / (n.d || 1);
          x = n.x + (x - n.x) * k;
          z = n.z + (z - n.z) * k;
        }
        id[i * (nx + 1) + j] = out.length;
        out.push(o);
        const y = mine.stand(x, z);
        P.push(x, y + ceiling(x, z), z);
        F.push(x, y + 0.02, z);
        Q.push(x / 5, z / 5);
      }
    for (let i = 0; i < nz; i++)
      for (let j = 0; j < nx; j++) {
        const a = id[i * (nx + 1) + j],
          b = id[i * (nx + 1) + j + 1],
          c = id[(i + 1) * (nx + 1) + j],
          d = id[(i + 1) * (nx + 1) + j + 1];
        for (const t of [
          [a, b, c],
          [b, d, c],
        ])
          if (!t.includes(-1) && t.some(q => out[q] <= 0)) I.push(...t);
      }
    const make = (p, idx, uv) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    put(new THREE.Mesh(make(P, I), rock({ inside: true, side: THREE.DoubleSide, color: '#2a303b' })), 'gallery');
    put(
      new THREE.Mesh(
        make(
          F,
          I.flatMap((v, k) => (k % 3 === 0 ? [I[k], I[k + 2], I[k + 1]] : [])),
          Q,
        ),
        floorM,
      ),
      'mine-floor',
    );
  }
  // 共振晶體：一叢一叢，越往裡越多
  {
    const L = [];
    for (let i = 0; i < 70; i++) {
      const s = 8 + Math.pow(rnd(), 0.75) * (mine.length - 6),
        c = mine.at(min(s, mine.length)),
        side = rnd() < 0.5 ? -1 : 1,
        q = side * (c.half + 0.35),
        x = c.x - c.dz * q,
        z = c.z + c.dx * q,
        y = c.y + (rnd() < 0.5 ? -0.1 : rr(0.5, 2.4)),
        n = 3 + ((rnd() * 4) | 0);
      for (let j = 0; j < n; j++)
        L.push(
          at(
            x + rr(-0.35, 0.35),
            y,
            z + rr(-0.35, 0.35),
            rr(-0.6, 0.6),
            rr(0, 6),
            side * rr(0.1, 0.7) * (c.dx > 0 ? -1 : 1),
            V(rr(0.5, 1), rr(0.8, 2.6), rr(0.5, 1)),
          ),
        );
    }
    for (let j = 0; j < 26; j++) {
      const a = rr(0, 6.3),
        r = rr(0.3, 1.5);
      L.push(
        at(
          ORE.x + cos(a) * r,
          45.4 + rr(-0.2, 0.5),
          ORE.z + sin(a) * r,
          rr(-0.7, 0.7),
          a,
          rr(-0.7, 0.7),
          V(rr(0.7, 1.4), rr(1.4, 4), rr(0.7, 1.4)),
        ),
      );
    }
    put(
      instances(
        new THREE.CylinderGeometry(0.05, 0.16, 0.55, 6).translate(0, 0.25, 0),
        new THREE.MeshStandardMaterial({
          color: '#3f9fa6', emissive: '#1fa79e',
          emissiveIntensity: dawn ? 0.12 : 0.5,
          roughness: 0.15, metalness: 0.1, envMap: env, transparent: true, opacity: 0.9,
        }),
        L,
        'crystals',
      ),
    );
  }
  {
    const g = new THREE.SphereGeometry(1.5, 34, 26),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const n = 1 + (rough(p.getX(i) * 22 + p.getY(i) * 9, p.getZ(i) * 22 - p.getY(i) * 17) - 0.5) * 1.5;
      p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * 1.35, p.getZ(i) * n);
    }
    g.computeVertexNormals();
    put(
      new THREE.Mesh(
        g.translate(ORE.x, 46.1, ORE.z),
        std('#3a414d', { metalness: 0.9, roughness: 0.38, envMap: env, envMapIntensity: 1.5 }),
      ),
      'ore',
    );
  }

  /* ---------- 光：最近的三盞燈、渣堆與倒出來的熱渣 ---------- */
  const pool = [0, 1, 2].map(() => {
      const l = new THREE.PointLight('#8ff2e2', 0, 16, 1.7);
      put(l);
      return l;
    }),
    ember = new THREE.PointLight('#ff8238', 0, 24, 1.6);
  put(ember);
  const warm = new THREE.Color('#ff8238'),
    cold = new THREE.Color('#5fd2d6'); // ember 這盞燈會搬家：外面是餘燼，坑道裡是礦室與礦脈的冷光。燈越少，每個像素越便宜
  const uPour = { value: 0 },
    spill = put(
      new THREE.Mesh(
        new THREE.CircleGeometry(POUR.r, 40).rotateX(-PI / 2).translate(POUR.x, my + 0.12, POUR.z),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { uT, uK: uPour },
          vertexShader:
            'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader:
            NOISE.replace('varying vec3 vW;', '') +
            'uniform float uK; varying vec2 vUv; void main(){ vec2 p = vUv * 2. - 1.; float n = n2(p * 4. + uT * .2) * .6 + n2(p * 9. - uT * .3) * .4, r = length(p) + (n - .5) * .35, a = smoothstep(.95, .8, r); vec3 c = mix(vec3(.05, .04, .04), mix(vec3(.9, .1, .02), vec3(2.2, 1., .25), n * n * 1.4), uK * smoothstep(.25, .6, n + uK * .3)); gl_FragColor = vec4(c, a * smoothstep(0., .06, uK)); }',
        }),
      ),
      'hot-slag',
    );
  spill.visible = false;
  // 倒渣的位置與寒風的範圍，地上各有記號
  {
    const ring = new THREE.RingGeometry(POUR.r - 0.1, POUR.r, 48).rotateX(-PI / 2).translate(POUR.x, my + 0.1, POUR.z);
    put(new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#8a4a2c', transparent: true, opacity: 0.55 })), 'pour-ring');
  }
  const gale = put(
      new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.018, 1.5),
        new THREE.MeshBasicMaterial({
          color: '#cfe6f2', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
        }),
        90,
      ),
      'gale',
    ),
    galeS = Array.from({ length: 90 }, () => [rr(WIND.from, WIND.to), rr(-14, 15), rr(0.3, 4.6), rr(16, 26)]),
    M4 = new THREE.Matrix4(),
    Q4 = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, face, 0, 'YXZ')),
    one = V(1, 1, 1),
    P4 = V(0, 0, 0);
  gale.frustumCulled = false;
  const mark = put(
    new THREE.Mesh(
      new THREE.CircleGeometry(GOLEM.rocks.r, 36).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthWrite: false }),
    ),
    'rock-shadow',
  );
  if (!dawn)
    put(
      auroraRiver({
        mats,
        from: 420, to: -640, squeeze: 0.5,
        bands: [
          [-560, 150, 90, 0.8],
          [-450, 172, 84, 0.95],
          [-330, 168, 88, 0.85],
          [-210, 146, 84, 0.9],
        ],
      }),
    );

  let air = 0;
  const eyeV = V(0, 0, 0);
  void eyeV;
  void limb;
  void hill;
  return {
    scene,
    trees: roots.length,
    limit: p => {
      trail.limit(p);
      return p;
    },
    stand: (x, z) => trail.stand(x, z),
    ground: (x, z) => trail.stand(x, z),
    setBloom: q => trees.setBloom(dawn ? 'bare' : q),
    along: p => trail.near(p.x, p.z).s / trail.length,
    dark: p => smooth((trail.near(p.x, p.z).s - mouthS + 1) / 9),
    props: [
      ...roots.map(([x, z]) => ({ x, z, r: 0.45, kind: 'tree' })),
      ...lamps.filter((_, i) => i % 1 === 0).map(([x, , z]) => ({ x, z, r: 0.15, kind: 'steel' })),
    ],
    fog: p => mix(0.0042, 0.024, smooth((trail.near(p.x, p.z).s - mouthS) / 14)),
    petals: p => {
      const s = trail.near(p.x, p.z).s;
      return (dawn ? 0.05 : 1) * mix(700, 7500, smooth((s - slagS + 10) / 60)) * (1 - smooth((s - mouthS + 1) / 5));
    },
    eye(E, p, T, y) {
      const deep = trail.near(p.x, p.z).s > mouthS - 3,
        t = trail.reach(p.x, p.z, E.x, E.z, deep ? -0.75 : 5, deep ? 0.05 : 0.3);
      if (t < 1) {
        E.x = p.x + (E.x - p.x) * t;
        E.z = p.z + (E.z - p.z) * t;
        E.y = y + (E.y - y) * mix(0.82, 1, t) + (1 - t) * (deep ? 1.1 : 0.7);
      }
      const q = trail.near(E.x, E.z),
        floor = deep || q.s > mouthS ? trail.stand(E.x, E.z) : ground(E.x, E.z);
      if (E.y < floor + 0.7) E.y = floor + 0.7;
      if (deep && q.s > mouthS) E.y = max(floor + 0.5, min(E.y, floor + ceiling(E.x, E.z) - 0.45));
    },
    // o.golem：人偶的規則狀態，沒有就只畫場景
    update({ clock, dt, p, dim, focus, golem = null }) {
      uT.value = clock;
      uDim.value = dawn ? dim * 0.05 : dim;
      uFocus.value.copy(focus);
      const near = lamps.map(l => [hypot(l[0] - p.x, l[2] - p.z), l]).sort((a, b) => a[0] - b[0]);
      pool.forEach((l, i) => {
        const [d, [x, y, z]] = near[i];
        l.position.set(x + (p.x - x) * 0.15, y - 0.1, z + (p.z - z) * 0.15);
        l.intensity = dawn ? 0 : (trail.near(p.x, p.z).s > mouthS ? 42 : 19) * smooth((26 - d) / 12);
      });
      const h = scene.userData.hot.map(q => [hypot(q[0] - p.x, q[1] - p.z), q]).sort((a, b) => a[0] - b[0])[0],
        poured = golem && !golem.cart.full && golem.cart.t < 9 ? golem.cart.t : 99;
      uPour.value = poured < 9 ? smooth(poured / 0.7) * (1 - smooth((poured - 5) / 4)) : 0;
      spill.visible = uPour.value > 0.001;
      const deepAt = trail.near(p.x, p.z).s - mouthS;
      if (deepAt > 12) {
        const end = smooth((hypot(p.x + 390, p.z + 186) - 15) / 8);
        ember.color.copy(cold);
        ember.distance = 30;
        ember.position.set(mix(-390, ORE.x + 1.6, end), mix(53.2, 49, end), mix(-186, ORE.z + 2.6, end));
        ember.intensity = (dawn ? 12 : mix(110, 60, end)) * smooth((deepAt - 12) / 14);
      } else if (spill.visible) {
        ember.color.copy(warm);
        ember.distance = 24;
        ember.position.set(POUR.x, my + 1.4, POUR.z);
        ember.intensity = 90 * uPour.value;
      } else if (h && h[0] < 40) {
        ember.color.copy(warm);
        ember.distance = 24;
        ember.position.set(h[1][0] + (p.x - h[1][0]) * 0.3, trail.stand(p.x, p.z) + 1.6, h[1][1] + (p.z - h[1][1]) * 0.3);
        ember.intensity = (52 + sin(clock * 7) * 6) * smooth((40 - h[0]) / 20);
      } else ember.intensity = 0;
      void uEmber;
      if (golem) {
        const c = golem.cart,
          tip = c.full ? 0 : smooth(c.t / 0.5) * (1 - smooth((c.t - 6) / 1.5));
        bin.rotation.set(0, face, 0);
        bin.rotateZ(tip * 1.25);
        bin.position.y = my + tip * 0.4;
        load.visible = c.full || c.t < 0.3 || c.t > GOLEM.refill - 0.6;
        const b = golem.gust;
        air += ((b.on ? 1 : b.warn ? 0.35 : 0.06) - air) * (1 - Math.exp(-dt * 5));
        uWind.value = air;
        gale.material.opacity = 0.42 * smooth((air - 0.3) / 0.5);
        gale.visible = gale.material.opacity > 0.01;
        if (gale.visible) {
          galeS.forEach((q, i) => {
            q[1] -= q[3] * dt;
            if (q[1] < -15) q[1] += 30;
            P4.set(PAD.x + U.x * q[0] + W.x * q[1], my + q[2], PAD.z + U.z * q[0] + W.z * q[1]);
            gale.setMatrixAt(i, M4.compose(P4, Q4, one));
          });
          gale.instanceMatrix.needsUpdate = true;
        }
        const r = golem.rock;
        mark.visible = !!r;
        if (r) {
          mark.position.set(r.x, my + 0.14, r.z);
          mark.material.opacity = 0.62 * smooth(r.t / 1.2);
          mark.scale.setScalar(0.5 + 0.5 * smooth(r.t / GOLEM.rocks.warn));
        }
        const fall = golem.falling;
        boulders.forEach((o, i) => {
          let on = false;
          if (r && r.t > GOLEM.rocks.warn - 0.75) {
            const q = (r.t - GOLEM.rocks.warn + 0.75) / 0.75,
              a = i * 2.4;
            o.position.set(
              r.x + cos(a) * (0.4 + i * 0.28),
              my + 26 * (1 - q * q) + 0.3 + (golem.over ? 5.6 : 0),
              r.z + sin(a) * (0.4 + i * 0.28),
            );
            on = true;
          } else if (fall && fall.t < 1.4) {
            const a = i * 2.4 + 0.5,
              q = fall.t;
            o.position.set(
              fall.x + cos(a) * (0.5 + q * (3 + (i % 3))),
              my + max(0.2, (fall.safe ? 5.6 : 0.4) + q * (3.4 - (i % 3)) - q * q * 9),
              fall.z + sin(a) * (0.5 + q * (3 + (i % 3))),
            );
            on = true;
          }
          o.visible = on;
          if (on) {
            o.rotation.x += dt * (4 + i);
            o.rotation.z += dt * 3;
          }
        });
      }
    },
    dispose() {},
  };
}
