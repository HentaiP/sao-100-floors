// 花落之日（十三劍）的畫面。她已經沒有翼也沒有光環：前十二劍只有劍壓（淡淡的鋼白）和石板上的劍痕，主角是花（flower-fall.mjs）。
// 劍壓：三片共用著色器的光弧，照每一劍的方向（橫斬、直劈、突刺、推擋）。劍痕：十二道留在地上，舉起第十三劍時依序微微亮起。
// 規則在 finale.mjs，這裡只讀。所有東西開場就建好，打的時候不配置新物件。
import * as THREE from 'three';
import { CFG } from '../rules/config.mjs';
import { petalWake } from '../../core/skill-fx.mjs';
import { createFlowerFall } from './flower-fall.mjs';
import { sin, cos, PI, min, max, smooth, ease } from '../../core/math.mjs';

const R = CFG.moves.finale.reach;
// k：0 光弧、1 突刺、2 推出去的牆。roll：弧面繞正前方轉幾弧度（0 是水平，正的是左高右低）。a：從哪個角度掃到哪個角度（正前方是 0，她的左手邊是正）。scar：地上的痕 0 直線、1 弧、2 放射裂紋
const LOOK = [
  { k: 1, y: 0.85, r: 4.6, w: 0.62, scar: 0 },
  { k: 0, y: 1.1, r: R, roll: 0.3, a: [-2.1, 2.1], scar: 1 },
  { k: 1, y: 1.12, r: 5.4, w: 0.7, scar: 0 },
  { k: 2, y: 0, r: R + 0.5, h: 2, big: 1, scar: 1 },
  { k: 0, y: 1, r: 3.5, roll: PI / 2 - 0.12, a: [-0.4, 1.9], scar: 0 },
  { k: 0, y: 1.05, r: R, roll: 0.62, a: [2.3, -1.9], scar: 1 },
  { k: 0, y: 1.2, r: 3.7, roll: -PI / 2, a: [-1.7, 0.5], scar: 0 },
  { k: 0, y: 0.34, r: R + 0.5, roll: 0, a: [-2.9, 3], big: 1, scar: 1 },
  { k: 0, y: 1.1, r: R, roll: -0.34, a: [2.1, -2.1], scar: 1 },
  { k: 0, y: 1.1, r: 4.4, roll: -PI / 2 + 0.06, a: [-1.5, 0.4], scar: 0 },
  { k: 0, y: 1, r: 4.2, roll: -PI / 2, a: [-2, 0.5], scar: 2, slam: 1 },
  { k: 2, y: 0, r: R + 1, h: 2.5, big: 1, scar: 1 },
  { k: 0, y: 1.1, r: 6, roll: -PI / 2, a: [-1.9, 0.45], big: 1, scar: 0 },
];
export const lookOf = n => LOOK[n - 1];

const ARC_V = `uniform int uK; uniform float uDish, uR, uRoll, uY, uA0, uA1, uP, uW, uTall; varying vec2 vU; varying float vG, vN;
  void main(){ vU = uv; vG = 1.; float u = uv.x, v = uv.y; vec4 q;
    if (uK == 0) { float w = pow(max(0., sin(3.1416 * u)), .62), a = mix(uA0, uA1, u), r = uR * (mix(1. - .6 * w, 1., v) + .07 * uP); vec3 p = vec3(sin(a) * cos(uRoll), sin(a) * sin(uRoll), cos(a)) * r; p += vec3(-sin(uRoll), cos(uRoll), 0.) * (1. - v) * w * uR * uDish; p.y += uY; q = modelViewMatrix * vec4(p, 1.); vG = w; }
    else if (uK == 1) { vec4 c = modelViewMatrix * vec4(0., uY, .3 + u * uR, 1.); vec3 ax = normalize((modelViewMatrix * vec4(0., 0., 1., 0.)).xyz), s = normalize(cross(ax, normalize(c.xyz))); c.xyz += s * (v - .5) * 2. * uW * (.25 + .75 * pow(1. - u, .7)) * (1. + uP * .5); q = c; }
    else { float a = mix(-1.25, 1.25, u), r = uR * (.3 + .7 * (1. - pow(1. - uP, 3.))) + v * .35; q = modelViewMatrix * vec4(sin(a) * r, v * uTall * (.35 + .65 * min(1., uP * 5.)) * cos(a * .9), cos(a) * r, 1.); }
    vN = smoothstep(1.8, 4.6, -q.z); gl_Position = projectionMatrix * q; }`; // vN：太靠近鏡頭就淡掉，不然會變成一大片白。掃到一半的前緣也要淡入（片段著色器的 age），不然會看到一條筆直的切邊
const ARC_F = `uniform int uK; uniform float uP, uA, uHead, uT; uniform vec3 uC, uE; varying vec2 vU; varying float vG, vN;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.7, 311.3))) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  void main(){ float u = vU.x, v = vU.y, b = 0., core = 0., out_ = 1. - uP;
    if (uK == 0) { if (u > uHead) discard; float age = (uHead - u), streak = .35 + .9 * n(vec2(u * 5. - uT * .6, v * 17.)); core = smoothstep(.86, .985, v) * smoothstep(1.001, .99, v); b = pow(v, 1.9) * streak * exp(-age * .9) * smoothstep(0., .13, age) + smoothstep(.16, .05, age) * smoothstep(0., .06, age) * pow(v, 7.) * 1.3; b *= smoothstep(1., .94, v); b *= smoothstep(0., .25, vG); core *= smoothstep(0., .3, vG) * exp(-age * .5); }
    else if (uK == 1) { if (u > uHead) discard; float y = v * 15., i = floor(y), f = abs(fract(y) - .5), r1 = h(vec2(i, 3.)), r2 = h(vec2(i, 9.)), x = abs(v - .5) * 2., seg_ = fract(u * (.7 + r1 * .6) - uT * (2.4 + r2 * 2.) + r2); b = smoothstep(.2 + .16 * r1, .02, f) * smoothstep(0., .25, seg_) * smoothstep(.75, .4, seg_) * (.35 + .75 * r1) * smoothstep(1., .55, x) * smoothstep(0., .14, u) * smoothstep(1., .7, u) * 1.5; core = smoothstep(.06, .01, x) * smoothstep(.2, .0, uHead - u) * .9;
      for (int j = 0; j < 2; j++) { float c = (.3 + .34 * float(j)) + uP * .12, w = .32 + uP * .7, e = (u - c) / .03 - sqrt(max(0., 1. - x * x / (w * w))) * 1.2; b += smoothstep(.55, .0, abs(e)) * step(x, w) * .5 * step(c, uHead); } }
    else { float s = n(vec2(u * 26., v * 2.2 - uT * 3.)), e = smoothstep(0., .16, u) * smoothstep(1., .84, u); core = smoothstep(.09, .0, v) * e; b = pow(1. - v, 1.15) * (.12 + 1.5 * s * s * s) * e * 1.25; }
    vec3 c = mix(uE, uC, clamp(b * .75 + core, 0., 1.)); gl_FragColor = vec4(c * (b * .85 + core * 1.5) * uA * vN * out_ * out_, 1.); }`;

// 劍痕：一次畫十二片。底是石板裂開的暗色，裡面透出細根的光
const SCAR_V = `attribute vec4 aO, aS; uniform float uT, uFlow, uFade; varying vec2 vP; varying float vT, vL, vS, vR; void main(){ vec2 q0 = position.xz; vP = aO.w < .5 ? vec2(q0.x * 1.3, q0.y * 5. + 1.9) : aO.w < 1.5 ? vec2(q0.x * 7.1, q0.y * 3.9 + 1.75) : q0 * 6.5;      // 每種形狀只畫自己需要的大小
   vT = uT - aS.x; vS = aO.w; vR = aS.z; vL = smoothstep(aS.w / 13., aS.w / 13. + .1, uFlow); float c = cos(aO.z), s = sin(aO.z); vec2 q = vec2(vP.x * c + vP.y * s, -vP.x * s + vP.y * c);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aO.x + q.x, .034 + aS.w * .0011, aO.y + q.y, 1.); }`;
const SCAR_F = `uniform float uFade, uT, uCalm; varying vec2 vP; varying float vT, vL, vS, vR;
  float h(float x){ return fract(sin(x * 91.7) * 4375.5); } float n(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f); }      // 直線內插：轉折是尖的，像石頭裂開
  void main(){ if (vT < 0.) discard; float d = 9., k = 0., grow = min(1., vT / .09), r = length(vP), a = atan(vP.x, vP.y), side = 9.;
    if (vS < .5) { float y = (vP.y + .4) / 4.6, w = .05 * pow(max(0., sin(3.1416 * clamp(y, 0., 1.))), .5); float x = vP.x + (n(vP.y * 2.1 + vR) - .5) * .13 + (n(vP.y * 7. + vR) - .5) * .05; d = abs(x) - w; k = step(0., y) * step(y, grow); float q = fract(vP.y * .9 + vR), g = (h(floor(vP.y * .9 + vR)) - .5) * 2.; side = abs(x - g * q * .55) - .018 * (1. - q); }
    else if (vS < 1.5) { float t = a / 1.5, w = .055 * pow(max(0., cos(1.5708 * clamp(t, -1., 1.))), .55), y = r - 3.05 + (n(a * 5. + vR) - .5) * .16 + (n(a * 19. + vR) - .5) * .06; d = abs(y) - w; k = step(abs(t), 1.) * step(t * .5 + .5, grow); float q = fract(a * 2.7 + vR), g = (h(floor(a * 2.7 + vR)) - .5) * 2.; side = abs(y - g * q * .6) - .018 * (1. - q); }
    else { float m = a * 1.4324 + (n(r * 2.4 + vR) - .5) * .5, c = abs(fract(m) - .5) * r * .698, w = .055 * smoothstep(3.1, .2, r); d = min(c - w, abs(r - 1.3 + (n(a * 5.) - .5) * .2) - .02); k = step(r, 3.1 * grow); }
    float hot = exp(-vT * 3.6) * mix(1., .45, uCalm), dark = smoothstep(.02, -.012, min(d, side)) * k, thread = smoothstep(.022, .0, abs(d + .03)) * k, rim = smoothstep(.09, 0., abs(d)) * k, g = hot * 1.2 + .22 + vL * (.42 + .12 * sin(uT * 7. + r * 3.)), al = max(dark * .8, hot * rim * .3) * uFade; if (al + rim * g < .01) discard;
    vec3 c = mix(vec3(.9, .62, .72), vec3(1., .93, .95), clamp(hot + vL * .3, 0., 1.)); gl_FragColor = vec4(c * (thread * g * .9 + rim * (hot * .5 + vL * .16)) * uFade, al); }`;

// 第十三劍：她與目標之間的花瓣往兩旁讓開，露出筆直的一線
const LANE_F = `uniform float uP, uA, uT, uHit; varying vec2 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  void main(){ float x = abs(vP.x), y = vP.y, open = .52 * uP, s = sign(vP.x), src = x < open ? -1. : x - open * exp(-(x - open) * 2.4); float a = 0.; vec3 c = vec3(0.);
    if (src >= 0.) { vec2 q = vec2(s * src, y) * 5.2, i = floor(q), f = fract(q) - .5; float r = h(i), t = r * 6.283; f += vec2(h(i + 3.) - .5, h(i + 7.) - .5) * .5; f = vec2(f.x * cos(t) - f.y * sin(t), f.x * sin(t) + f.y * cos(t)); float near = exp(-(x - open) * 1.7), e = smoothstep(1., .8, length(vec2(f.x * 4.6, f.y * 3.))); a = e * step(1. - .25 - .75 * near * uP, r); c = mix(vec3(.93, .62, .71), vec3(1., .88, .91), h(i + 11.)); }
    float jag = mix(h(vec2(floor(y * 3.4), s)), h(vec2(floor(y * 3.4) + 1., s)), fract(y * 3.4)), line = smoothstep(.045 + uHit * (.06 + .42 * jag * jag), .0, x) * step(y / 9.5, uP * 1.05) * uP * (1. + uHit * .5);      // 落下的瞬間：參差地往兩旁裂開
     float ends = smoothstep(0., .5, y) * smoothstep(9.5, 7., y); gl_FragColor = vec4((c * a * .9 + vec3(1., .93, .92) * line * (.8 + .2 * sin(uT * 9. - y * 3.))) * uA * ends, max(a, line * .4) * uA * ends); }`;

export function createThirteenFx({
  root,
  cap,
  phone = false,
  flash,
  arts,
  halo = null,
  camera,
  petal,
  fog,
  sky = null,
  crown = null,
  prefs = null,
  drain = null,
}) {
  const all = [],
    add = (o, name, order = 0) => {
      o.name = name;
      o.visible = false;
      o.frustumCulled = false;
      o.renderOrder = order;
      root.add(o);
      all.push(o);
      return o;
    },
    u = v => ({ value: v });
  const premul = {
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  };
  const arcGeo = new THREE.PlaneGeometry(1, 1, phone ? 40 : 64, 5),
    arcs = Array.from({ length: 3 }, (_, i) => {
      const m = add(
        new THREE.Mesh(
          arcGeo,
          new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: ARC_V,
            fragmentShader: ARC_F,
            uniforms: {
              uK: u(0), uDish: u(0.2), uR: u(1), uRoll: u(0), uY: u(1), uA0: u(0), uA1: u(1), uP: u(0), uW: u(0.5), uTall: u(2),
              uA: u(1), uHead: u(0), uT: u(0),
              uC: u(new THREE.Color('#fff3f6')),
              uE: u(new THREE.Color('#ff8fb0')),
            },
          }),
        ),
        'xiii-arc' + i,
        4,
      );
      m.userData.t = 9;
      m.userData.life = 1;
      return m;
    });
  let turn = 0;
  // 劍痕
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    sg = new THREE.InstancedBufferGeometry();
  sg.index = flat.index;
  sg.setAttribute('position', flat.attributes.position);
  const aO = new THREE.InstancedBufferAttribute(new Float32Array(48), 4),
    aS = new THREE.InstancedBufferAttribute(new Float32Array(48), 4);
  for (const a of [aO, aS]) a.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('aO', aO);
  sg.setAttribute('aS', aS);
  sg.instanceCount = 0;
  const scars = add(
    new THREE.Mesh(
      sg,
      new THREE.ShaderMaterial({
        ...premul,
        vertexShader: SCAR_V, fragmentShader: SCAR_F, uniforms: { uT: u(0), uFlow: u(0), uFade: u(1), uCalm: u(0) },
      }),
    ),
    'xiii-scars',
    1,
  );
  const lane = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 9.5).rotateX(-PI / 2).translate(0, 0, 4.75),
      new THREE.ShaderMaterial({
        ...premul,
        vertexShader:
          'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: LANE_F, uniforms: { uP: u(0), uA: u(1), uT: u(0), uHit: u(0) },
      }),
    ),
    'xiii-lane',
    2,
  );
  const fall = createFlowerFall({ root, cap, phone, flash, camera, petal, fog, sky, crown, prefs, drain }),
    petals = petalWake(root, phone ? 60 : 140),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    PALE = new THREE.Color('#ffd3dd'),
    WAS = halo?.color.clone(),
    AURA = cap.sword.aura?.uniforms.uC.value.clone(),
    dusk = document.querySelector('#dusk');
  let clock = 0,
    dark = 0,
    shown = -1,
    glow = 0;
  const light = v => {
    if (!dusk) return;
    const q = Math.round(v * 40) / 40;
    if (q === shown) return;
    shown = q;
    dusk.style.opacity = q;
    dusk.hidden = q <= 0;
  };

  function arc(n, x, z, f, strong = 1) {
    const L = LOOK[n - 1],
      m = arcs[(turn = (turn + 1) % 3)],
      q = m.material.uniforms;
    m.position.set(x, 0, z);
    m.rotation.y = f;
    m.userData.t = 0;
    m.userData.life = n === 13 ? 0.85 : L.big ? 0.62 : 0.42;
    m.userData.head = L.k === 1 ? 0.1 : n === 13 ? 0.16 : L.k === 2 ? 0 : 0.11;
    q.uK.value = L.k;
    q.uR.value = L.r;
    q.uRoll.value = L.roll ?? 0;
    q.uY.value = L.y;
    [q.uA0.value, q.uA1.value] = L.a ?? [0, 1];
    q.uW.value = L.w ?? 0.5;
    q.uTall.value = L.h ?? 2;
    q.uDish.value = n === 13 ? 0.34 : 0.2;
    q.uA.value = strong * (flash.calm ? 0.4 : n === 13 ? 1.1 : L.big ? 0.8 : 0.62);
    m.visible = true;
  }
  return {
    lookOf,
    get air() {
      return fall.air;
    },
    get pull() {
      return fall.pull;
    },
    begin() {
      sg.instanceCount = 0;
      scars.material.uniforms.uFlow.value = 0;
      scars.material.uniforms.uFade.value = 1;
      fall.begin();
    },
    // 第 n 劍落下。x z f：她的位置與方向；hit：接下第十三劍的人站在哪裡
    sword(n, x, z, f, hit = null) {
      const L = LOOK[n - 1],
        i = n - 1;
      arc(n, x, z, f);
      if (n > 12) {
        lane.material.uniforms.uHit.value = flash.calm ? 0.3 : 1;
        arts.slam(x + sin(f) * 1.6, z + cos(f) * 1.6, 4.6, '#ffe1e8', false);
        return fall.release(x, z, f, hit);
      }
      fall.sword(n, L, x, z, f);
      const o = L.scar === 2 ? 1.5 : 0,
        X = x + sin(f) * o,
        Z = z + cos(f) * o;
      aO.array.set([X, Z, f, L.scar], i * 4);
      aS.array.set([clock, 0, n * 7.31, i], i * 4);
      aO.needsUpdate = aS.needsUpdate = true;
      sg.instanceCount = max(sg.instanceCount, n);
      scars.visible = true;
      if (L.slam) arts.slam(X, Z, 3.4, '#ffe1e8', false);
      else if (L.big) arts.slam(x, z, 3.8, '#ffc9d4', false);
    },
    clash(x, z, big) {
      const k = phone ? 10 : 24;
      for (let i = 0; i < k * (big ? 2 : 1); i++) {
        const a = Math.random() * PI * 2;
        at.set(x, 1.2, z);
        way.set(sin(a) * (big ? 1.8 : 1.1), Math.random() * 0.9, cos(a) * (big ? 1.8 : 1.1));
        petals.throw(at, way, 1);
      }
    },
    update(dt, g) {
      clock += dt;
      const b = g.boss,
        f = b.fin,
        on = b.state === 'finale' && !!f,
        raise = on && f.phase === 'raise',
        after = on && ['caught', 'sheathe'].includes(f.phase),
        su = scars.material.uniforms,
        lu = lane.material.uniforms;
      for (const m of arcs)
        if (m.visible) {
          const d = m.userData,
            q = m.material.uniforms;
          d.t += dt;
          q.uP.value = min(1, d.t / d.life);
          q.uHead.value = d.head ? smooth(d.t / d.head) * 1.12 : 1.2;
          q.uT.value = clock;
          if (d.t >= d.life) m.visible = false;
        }
      su.uT.value = clock;
      su.uCalm.value = flash.calm ? 1 : 0;
      if (!on) su.uFade.value = max(0, su.uFade.value - dt * 0.45);
      scars.visible = sg.instanceCount > 0 && su.uFade.value > 0;
      su.uFlow.value = raise ? smooth(f.t / (f.dur - 0.25)) * 1.25 : max(0, su.uFlow.value - dt * 1.2);
      lane.visible = raise || (after && lu.uA.value > 0.02);
      if (raise) {
        lane.position.set(b.x, 0.05, b.z);
        lane.rotation.y = b.f;
        lu.uP.value = smooth((f.t - 0.15) / 0.7);
        lu.uA.value = min(1, f.t / 0.25);
      } else lu.uA.value = max(0, lu.uA.value - dt * 1.7);
      lu.uHit.value = max(0, lu.uHit.value - dt * 2.6);
      lu.uT.value = clock;
      fall.update(dt, g);
      petals.update(dt);
      // 她的劍：每落下一劍亮一點；舉起第十三劍時最亮
      if (b.bar === 3 && b.fin) {
        const n = on ? f.n : 0,
          k = raise ? 0.5 + 0.8 * smooth(f.t / f.dur) : on && f.phase !== 'caught' ? (n / 12) * 0.5 : 0;
        glow += (k - glow) * ease(8, dt);
        cap.sword.blade.emissiveIntensity = 0.12 + glow * 1.3 * (flash.calm ? 0.5 : 1);
        if (cap.sword.aura) {
          cap.sword.aura.uniforms.uA.value = glow * 0.8 * (flash.calm ? 0.4 : 1);
          cap.sword.aura.uniforms.uC.value.copy(PALE);
        }
        if (halo) {
          halo.color.lerp(PALE, ease(2, dt));
          halo.intensity = max(halo.intensity, 3.4 + glow * 5 + (fall.charge * 9 + fall.burst * 22) * (flash.calm ? 0.35 : 1));
        }
      }
      const want = raise
        ? 0.85 * smooth(f.t / 0.5)
        : on && f.phase === 'gap' && f.n >= 12
          ? 0.45 * smooth(f.t / 1)
          : on && f.phase === 'swords'
            ? 0.22
            : 0;
      dark += (want - dark) * ease(want > dark ? 5 : 7, dt);
      light(g.over ? 0 : dark);
    },
    clear() {
      for (const m of all) m.visible = false;
      for (const m of arcs) m.userData.t = 9;
      this.begin();
      fall.clear();
      glow = 0;
      dark = 0;
      light(0);
      if (halo && WAS) halo.color.copy(WAS);
      if (cap.sword.aura) cap.sword.aura.uniforms.uC.value.copy(AURA);
    },
    dispose() {
      light(0);
      for (const m of all) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
      flat.dispose();
      petals.dispose();
      fall.dispose();
    },
  };
}
