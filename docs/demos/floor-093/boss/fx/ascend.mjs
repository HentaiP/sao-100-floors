// 反天使讓她「看得出變強了」的部分：遠遠看輪廓就知道。強度 k 由兩件事決定：打到第幾條血、亮著幾根樁。
//   背後的枝冠：十二根枝刺從年輪往外長，血條越後面長得越長；亮一根樁，就有一根長成大刺、頂端結晶發亮（從正上方開始，左右輪流）。
//   年輪本身：一圈柔光，十二片刻痕一片對一根枝刺。
//   腳下的年輪：同樣十二格，亮幾格就是幾根。鎧甲上浮出細根的紋路，整個人有一圈輪廓光；雙翼維持一對，只變亮、微張（boss.md：不增加）。
//   身邊的黑羽與光屑往她身後飄，走得快就拖成一道尾。
// 她要隱身的招（無光之影、花影齊斬）期間全部收起；斬斷主根之後全部熄滅。規則在 combat.mjs，這裡只讀。
import * as THREE from 'three';
import { MIST } from '../../core/aurora.mjs';
import { CFG } from '../rules/config.mjs';
import { sin, cos, PI, min, max, smooth, clamp, ease } from '../../core/math.mjs';
const N = CFG.arena.pillars;
export const might = (bar, lit) => (bar > 2 ? 0 : min(1.25, [0.06, 0.26, 0.46][bar] + (lit ? 0.34 + 0.2 * lit : 0))); // 第一根樁就跳很大一步：兩個人打，常常只會看到一根

export function createAscend({ root, cap, phone = false, flash }) {
  const u = v => ({ value: v }),
    lights = Array.from({ length: N }, () => 0),
    S = { k: 0, burst: 0, wing: 0, vx: 0, vz: 0, px: 0, pz: 0, on: 0 };
  let clock = 0;
  const glow = (geo, name, vs, fs, uni) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uT: u(0), uA: u(0), uK: u(0), uOn: u(lights), ...uni }, vertexShader: vs, fragmentShader: fs,
      }),
    );
    m.name = name;
    m.visible = false;
    m.frustumCulled = false;
    return m;
  };
  const FLAT =
      'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    HEAD = `uniform float uT, uA, uK, uOn[${N}]; varying vec2 v; const vec3 TEAL = vec3(.44, .95, .84), PALE = vec3(.86, 1., .97), DUSK = vec3(.66, .55, 1.);\n`;
  // 背後的大年輪：一圈柔光、十二片菱形刻痕，亮的那幾片往外暈開
  const wheel = glow(
    new THREE.PlaneGeometry(2.6, 2.6),
    'anti-wheel',
    FLAT,
    HEAD +
      `void main(){ float r = length(v), a = atan(v.x, v.y); if (r > 1.28) discard; float n = fract(a / 6.28318 + .5 / ${N}.) * ${N}., i = floor(n), f = fract(n) - .5, on = uOn[int(mod(i, ${N}.))], lit = min(1., on), w = f * 6.28318 / ${N}. * r;
      float q = (r - .84) / .07, line = exp(-q * q) * (.1 + .2 * pow(.5 + .5 * sin(a * 2. - uT * 1.1), 2.)), L = mix(.1, .17, lit), kite = abs(w) / mix(.032, .05, lit) + abs(r - .9) / L, body = smoothstep(1., .72, kite), rim = smoothstep(.45, .0, abs(kite - .85)) * .6;
      float ray = lit * exp(-w * w / .006) * smoothstep(1.26, .95, r) * smoothstep(.84, .98, r) * .45, halo = lit * exp(-kite * 1.2) * .7; vec3 c = mix(TEAL, DUSK, step(1.5, on)); gl_FragColor = vec4((TEAL * line * (.35 + uK) + c * (rim * (.25 + .4 * uK) + halo + ray) + mix(c, PALE, .6) * body * lit * 1.5) * uA, 1.); }`,
  );
  cap.root.add(wheel);
  wheel.renderOrder = -1;
  // 枝冠：樹皮做的刺身＋頂端的長結晶，各一次繪製。長度各自慢慢長
  const SIDES = 7,
    RINGS = 9,
    sp = [],
    si = [];
  for (let j = 0; j <= RINGS; j++)
    for (let i = 0; i <= SIDES; i++) {
      const y = j / RINGS,
        a = (i / SIDES) * PI * 2 + y * 2.2,
        r = (0.052 * (1 - y) ** 0.8 + 0.007) * (1 + 0.22 * cos(a * 3)) * (1 + 0.5 * Math.exp(-(((y - 0.02) / 0.05) ** 2)));
      sp.push(cos(a) * r + 0.05 * sin(y * 3.1), y, sin(a) * r * 0.8 - 0.09 * y * y);
    }
  for (let j = 0; j < RINGS; j++)
    for (let i = 0; i < SIDES; i++) {
      const q = j * (SIDES + 1) + i;
      si.push(q, q + SIDES + 1, q + 1, q + 1, q + SIDES + 1, q + SIDES + 2);
    }
  const thornGeo = new THREE.BufferGeometry();
  thornGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  thornGeo.setIndex(si);
  thornGeo.computeVertexNormals();
  const thorns = new THREE.InstancedMesh(
      thornGeo,
      new THREE.MeshStandardMaterial({
        color: '#241f27', roughness: 0.8, emissive: '#2fd2bb', emissiveIntensity: 0, envMap: cap.armorMat.envMap,
        envMapIntensity: 0.6,
      }),
      N,
    ),
    tips = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1, 0).scale(0.036, 0.19, 0.03),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      N,
    ),
    grown = Array.from({ length: N }, () => 0),
    o3 = new THREE.Object3D(),
    col = new THREE.Color(),
    OFF = new THREE.Color('#1c3f42'),
    LIT = new THREE.Color('#b8fff1'),
    GONE = new THREE.Color('#b59cff');
  // 樹皮本色，只有邊緣與尖端透光
  thorns.material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat te = pow(1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 2.); totalEmissiveRadiance *= .05 + te * .9 + smoothstep(.45, 1., vUp) * .8;',
      );
  };
  for (const [m, n] of [
    [thorns, 'anti-thorns'],
    [tips, 'anti-tips'],
  ]) {
    m.name = n;
    m.frustumCulled = false;
    m.visible = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cap.root.add(m);
  }
  for (let i = 0; i < N; i++) tips.setColorAt(i, OFF);
  const RANK = Array.from({ length: N }, (_, i) => (i === 0 ? 0 : i % 2 ? N - (i + 1) / 2 : i / 2)); // 第幾個亮的樁，用哪一根枝刺：正上方、左、右、再左……
  // 腳下的年輪
  const seal = glow(
    new THREE.PlaneGeometry(5.2, 5.2).rotateX(-PI / 2),
    'anti-seal',
    'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    HEAD +
      MIST +
      `void main(){ float r = length(v), a = atan(v.x, v.y); if (r > 2.5) discard; float fog = mn(v * .9 + vec2(uT * .11, -uT * .07)) * .65 + mn(v * 2.1 - uT * .09) * .35; float n = fract(a / 6.28318) * ${N}., i = floor(n), f = abs(fract(n) - .5), on = uOn[int(mod(i, ${N}.))], lit = min(1., on), w = f * 6.28318 / ${N}. * r, wob = .03 * sin(a * 5. + 1.) + .02 * sin(a * 11.);
      float q1 = (r - 1.5 + wob * 2.) / .17, q2 = (r - 2.05 - wob * 2.) / .2, rings = (exp(-q1 * q1) * .5 + exp(-q2 * q2) * .34 + exp(-r * r * .7) * .3) * smoothstep(.2, .8, fog) * smoothstep(2.5, 2.1, r), cell = smoothstep(.5, .28, f) * smoothstep(1.45, 1.72, r) * smoothstep(2.15, 1.88, r), pulse = .75 + .25 * sin(uT * 4. - r * 5.);
      float root = (w - .035 * sin(r * 5. + i)) / .13, roots = exp(-root * root) * lit * smoothstep(.2, .9, r) * smoothstep(1.7, 1.1, r) * .5; vec3 c = mix(TEAL, DUSK, step(1.5, on)); gl_FragColor = vec4((TEAL * rings * (.3 + .7 * uK) + c * cell * (lit * .85 * pulse + .035 + .05 * uK) + c * roots * .9) * uA, 1.); }`,
  );
  root.add(seal);
  seal.renderOrder = 0;
  // 黑羽與光屑：位置全由著色器算，只給她的位置與速度
  const M = phone ? 34 : 80,
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  g.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      new Float32Array(M * 4).map(() => Math.random()),
      4,
    ),
  );
  g.instanceCount = M;
  const motes = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uT: u(0), uK: u(0), uB: u(0), uO: u(new THREE.Vector3()), uV: u(new THREE.Vector2()) },
      vertexShader: `attribute vec4 aR; uniform float uT, uK, uB; uniform vec3 uO; uniform vec2 uV; varying vec2 v; varying float vA, vF; void main(){ v = uv * 2. - 1.; vF = step(aR.w, .42); float t = fract(uT * mix(.38, .62, aR.x) + aR.y), age = t / mix(.38, .62, aR.x), a = aR.z * 6.28318 + uT * .3, r = .28 + .42 * aR.x + t * (.25 + uB * 2.6);
      vec3 c = uO + vec3(sin(a) * r, .25 + aR.w * 1.7 + t * mix(1.1, -.35, vF) + uB * .5 * t, cos(a) * r); c.xz -= uV * age * .34; c.y = max(.04, c.y); vA = smoothstep(0., .12, t) * smoothstep(1., .55, t) * smoothstep(aR.y * .9, aR.y * .9 + .12, uK + uB); float s = mix(.026, .085, vF) * (.7 + .6 * aR.x), w = aR.z * 30. + uT * mix(1., 3.5, vF); vec2 p = vec2(position.x * mix(1., .42, vF), position.y * mix(1., 1.9, vF)) * s; p = vec2(p.x * cos(w) - p.y * sin(w), p.x * sin(w) + p.y * cos(w)); vec4 e = viewMatrix * vec4(c, 1.); e.xy += p; gl_Position = projectionMatrix * e; if (vA < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader:
        'varying vec2 v; varying float vA, vF; void main(){ float d = length(v); if (vF > .5) { float x = abs(v.x) / max(.05, sqrt(1. - v.y * v.y)); if (x > 1.) discard; gl_FragColor = vec4((vec3(.03, .035, .055) + vec3(.22, .75, .66) * smoothstep(.7, 1., x) * .6) * vA, vA); } else { float e = exp(-d * d * 4.) * (1. - smoothstep(.8, 1., d)); gl_FragColor = vec4(mix(vec3(.4, .95, .84), vec3(1.), exp(-d * 6.)) * e * vA * 1.3, 0.); } }',
    }),
  );
  motes.name = 'anti-motes';
  motes.visible = false;
  motes.frustumCulled = false;
  motes.renderOrder = 3;
  root.add(motes);
  // 鎧甲上的細根紋路：接在原本的材質後面，不改正式 Demo 的檔案
  const vein = { value: 0 },
    veinT = { value: 0 },
    dusk = { value: 0 };
  {
    const m = cap.armorMat,
      before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      if (!/vRaw/.test(s.fragmentShader)) return;
      Object.assign(s.uniforms, { uVein: vein, uVeinT: veinT, uDusk: dusk });
      s.fragmentShader = s.fragmentShader
        .replace(
          'varying vec3 vRaw;',
          'varying vec3 vRaw; uniform float uVein, uVeinT, uDusk;\n#ifndef VEIN_ON\n#define VEIN_ON 1.\n#endif\n',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
      if (uVein > .01) { vec3 vp = vRaw * vec3(13., 7., 13.); float n1 = ns(vp + ns(vp * 1.7) * 1.3), crack = smoothstep(.055, .0, abs(n1 - .5)), run = .45 + .55 * pow(.5 + .5 * sin(vRaw.y * 9. - uVeinT * 3.2 + n1 * 5.), 3.), up = smoothstep(.1, .75, vRaw.y + uVein * .5); totalEmissiveRadiance += mix(vec3(.3, .95, .82), vec3(.62, .5, 1.), uDusk) * crack * run * up * uVein * 1.7 * VEIN_ON; float edge = pow(1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 3.); totalEmissiveRadiance += mix(vec3(.2, .85, .74), vec3(.5, .42, .95), uDusk) * edge * uVein * 1.15; }`,
        );
    };
    m.customProgramCacheKey = () => 'anti-vein';
    m.needsUpdate = true;
  }

  return {
    S,
    wheel,
    might,
    gain() {
      S.burst = 1;
    },
    get wing() {
      return S.wing;
    },
    // slots：十二根樁的狀態；show：0～1，要隱身時是 0；wink(i)：開場時第 i 根樁亮不亮
    update(dt, g, { slots, lit, show, dead, wink, at }) {
      clock += dt;
      const b = g.boss,
        want = dead || b.released ? 0 : might(b.bar, lit),
        h = max(dt, 0.001),
        calm = flash.calm ? 0.6 : 1;
      S.k += (want - S.k) * ease(want > S.k ? 3.2 : 4.5, dt);
      S.burst = max(0, S.burst - dt * 1.1);
      S.on += ((dead ? 0 : show) - S.on) * ease(show > S.on ? 5 : 20, dt);
      const k = S.k,
        A = S.on;
      let some = 0,
        rank = 0;
      lights.fill(0);
      for (let i = 0; i < N; i++) {
        const s = slots[i];
        if (!dead && s && !s.off && s.t > at) {
          lights[RANK[rank++]] = s.gone ? 2 : 1;
          some = 1;
        }
      }
      if (!dead && !rank) for (let i = 0; i < N; i++) lights[i] = max(0, wink(i));
      const K = cap.root.visible ? A : 0,
        open = smooth(clamp(k / 0.8)),
        size = (0.5 + 0.62 * open) * (1 + 0.22 * S.burst * (1 - S.burst) * 4);
      wheel.visible = K > 0.02;
      if (wheel.visible) {
        const q = wheel.material.uniforms;
        wheel.position.copy(cap.halo.position);
        wheel.position.z -= 0.06 + 0.1 * open;
        wheel.position.y -= 0.16 * open;
        wheel.rotation.set(cap.halo.rotation.x, 0, clock * 0.06);
        wheel.scale.setScalar(size);
        q.uT.value = clock;
        q.uK.value = min(1, k);
        q.uA.value = K * (0.22 + 0.95 * min(1, k) + S.burst * 0.8 + some * 0.25) * calm;
      }
      // 枝刺：全部跟著強度長，亮著的那根再長一大截。朝下的短一點，不會插進地裡
      thorns.visible = tips.visible = K > 0.02 && open > 0.02;
      thorns.material.emissiveIntensity = (0.12 + 0.75 * k + S.burst * 1.6) * calm;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * PI * 2,
          on = min(1, lights[i]),
          big = rank ? on : 0,
          down = 0.5 + 0.5 * smooth((cos(a) + 1) / 1.3),
          to = (0.62 * open * (i % 2 ? 0.74 : 1) + (rank ? 0.16 : 0) + 0.3 * big + 0.12 * S.burst) * down;
        grown[i] += (to - grown[i]) * ease(to > grown[i] ? 7 : 4, dt);
        if (!thorns.visible) continue;
        const L = max(0.001, grown[i] * A),
          r0 = 0.3 + 0.1 * open,
          sway = 0.03 * sin(clock * 1.3 + i * 1.7),
          x = sin(a + sway),
          y = cos(a + sway),
          fat = 0.8 + 0.6 * open + 0.45 * big;
        o3.position.set(wheel.position.x + x * r0, wheel.position.y + y * r0, wheel.position.z - 0.03);
        o3.rotation.set(0, 0, -(a + sway));
        o3.scale.set(fat, L, fat);
        o3.updateMatrix();
        thorns.setMatrixAt(i, o3.matrix);
        const tipL = 0.5 + 0.4 * open + (rank ? 0.15 : 0) + 0.6 * big + 0.5 * S.burst;
        o3.position.set(
          wheel.position.x + x * (r0 + L + 0.05 * tipL),
          wheel.position.y + y * (r0 + L + 0.05 * tipL),
          wheel.position.z - 0.03 - 0.09,
        );
        o3.scale.setScalar(L < 0.03 ? 0.001 : tipL);
        o3.updateMatrix();
        tips.setMatrixAt(i, o3.matrix);
        tips.setColorAt(i, col.copy(OFF).lerp(lights[i] > 1 ? GONE : LIT, max(on, 0.22 * open + (rank ? 0.2 : 0), S.burst)));
      }
      if (thorns.visible)
        thorns.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = tips.instanceColor.needsUpdate = true;
      seal.visible = K > 0.02;
      if (seal.visible) {
        const q = seal.material.uniforms;
        seal.position.set(b.x, 0.042, b.z);
        seal.rotation.y = clock * 0.1;
        seal.scale.setScalar(0.72 + 0.3 * open + 0.5 * S.burst * S.burst);
        q.uT.value = clock;
        q.uK.value = min(1, k);
        q.uA.value = K * (0.2 + 0.55 * min(1, k) + S.burst * 0.25) * (1 - 0.6 * smooth((b.air || 0) / 2)) * calm;
      }
      S.vx += (clamp((b.x - S.px) / h, -9, 9) - S.vx) * ease(7, dt);
      S.vz += (clamp((b.z - S.pz) / h, -9, 9) - S.vz) * ease(7, dt);
      S.px = b.x;
      S.pz = b.z;
      motes.visible = K > 0.05 && (k > 0.12 || S.burst > 0);
      if (motes.visible) {
        const q = motes.material.uniforms;
        q.uT.value = clock;
        q.uK.value = min(1, k * 1.15) * K;
        q.uB.value = S.burst;
        q.uO.value.set(b.x, b.air || 0, b.z);
        q.uV.value.set(S.vx, S.vz);
      }
      vein.value = K * (max(0, k - 0.12) * 1.25 + S.burst) * calm;
      veinT.value = clock;
      dusk.value = slots.some(s => s?.gone) ? 1 : 0;
      // 雙翼：同一對，羽緣變亮；光環變大。微張的量交給姿勢（court.mjs 讀 wing）
      if (b.bar < 3 && !dead) {
        cap.wings.glow.value += (max(0, k - 0.1) * 1.5 + S.burst * 1.4) * K * calm;
        cap.wings.twigs.material.emissiveIntensity += (k * 0.7 + S.burst * 0.6) * K;
        cap.halo.scale.setScalar(1 + 0.32 * k * K);
      }
      S.wing = b.bar > 2 || dead ? 0 : lit ? min(0.55, 0.3 + 0.12 * lit) : 0;
    },
    clear() {
      Object.assign(S, { k: 0, burst: 0, wing: 0, vx: 0, vz: 0, on: 0 });
      lights.fill(0);
      wheel.visible = seal.visible = motes.visible = thorns.visible = tips.visible = false;
      grown.fill(0);
      vein.value = 0;
      cap.halo.scale.setScalar(1);
    },
    dispose() {
      for (const m of [wheel, seal, motes, thorns, tips]) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
      q.dispose();
    },
  };
}
