// 批次 3 新劍技的畫面：地上的劍路、墜櫻的追蹤圈與落地的衝擊、靜心的圓、劍帶起的霜瓣。規則在 arts.mjs，這裡只讀。
// 地上的記號有一套固定的看法：青色是現在這一劍，光走到邊緣就是劍落下的時候；珊瑚色是重的一劍，擋不太住；只有框線的是接下來的劍。
import * as THREE from 'three';
import { CFG, chainOf } from '../rules/config.mjs';
import { petalWake } from '../../core/skill-fx.mjs';
import { sin, cos, PI, min, max, hypot, atan2, smooth, clamp } from '../../core/math.mjs';

const M = CFG.moves,
  TEAL = '#6fe3d2',
  HEAVY = '#ff8f9f',
  CALM = '#ffd9a0',
  SHAPE = { arc: 0, line: 1, ring: 2, chase: 3, still: 4, wave: 5 };
const heavy = k => ['triple3', 'flurry5', 'riposte', 'fall'].includes(k);
export const ART = k => !!M[k]?.shape || k === 'stance';

const VERT = `uniform int uS; uniform float uR, uW; varying vec2 vP; void main(){ vec2 q = uS == 1 ? vec2(position.x * uW, (position.z * .5 + .5) * uR) : position.xz * (uR + .35); vP = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(q.x, 0., q.y, 1.); }`;
const FRAG = `uniform int uS; uniform float uA, uP, uF, uT, uR, uH, uW, uNow, uL; uniform vec3 uC; varying vec2 vP;
  void main(){ float r = length(vP), a = atan(vP.x, vP.y), front = uP * uR, edge = 0., body = 0., k = 0.;
    if (uS == 1) { float x = abs(vP.x), y = vP.y; edge = smoothstep(.12, .02, uW - x) + smoothstep(.22, .04, uR - y) * .7;
      body = step(y, front) * (.09 + .2 * smoothstep(.3, .08, abs(fract(y * .7 - uT * 1.4 + x * .55) - .5))) + smoothstep(.55, 0., abs(y - front)) * .45; k = smoothstep(0., .5, y); }                                          // 直線：箭紋往前流
    else if (uS == 0) { float s = abs(a); if (r > uR + .05 || s > uH) discard; edge = smoothstep(.13, .03, abs(r - uR)) + smoothstep(.11, .02, (uH - s) * r) * .75;
      body = step(r, front) * (.08 + .16 * pow(.5 + .5 * sin(a * 24. + sin(r * 3.) * .8), 6.) * smoothstep(.2, 1., r / uR)) + smoothstep(.55, 0., abs(r - front)) * .45; k = smoothstep(.1, .8, r); }                              // 扇形：光往外走
    else if (uS == 2) { if (r > uR + .05) discard; float c = fract((a + uT * 5.) / 6.2832); edge = smoothstep(.13, .03, abs(r - uR)); body = step(r, front) * (.07 + .3 * pow(c, 5.) * smoothstep(.3, 1., r / uR)) + smoothstep(.55, 0., abs(r - front)) * .4; k = smoothstep(.2, .9, r); }      // 圓：一道光繞著轉
    else if (uS == 3) { if (r > uR + .3) discard; float in_ = uR * (1. - uP), n = abs(fract(a * 1.27324 + uT * .25 * (1. - uL)) - .5); edge = smoothstep(.14, .03, abs(r - uR)) * (1. + uL) + smoothstep(.1, .0, abs(r - in_)) * 1.1 + step(uR, r) * smoothstep(.1, .06, n * r * .785) * uL;
      body = .06 + step(in_, r) * step(r, uR) * (.1 + .1 * uL) + smoothstep(.2, .02, r) * .5; k = 1.; }                                                                                                                                  // 追蹤圈：往內收，收到底就落地
    else if (uS == 4) { if (r > uR + .05) discard; float n = abs(fract((a + uT * .22) * 1.90986) - .5), m = abs(fract((a - uT * .16) * 1.27324) - .5); edge = smoothstep(.05, .01, abs(r - uR)) + smoothstep(.04, .01, abs(r - uR * .82)) * step(.09, m) + step(uR * .84, r) * smoothstep(.035, .015, n * r * .5236) * .9;
      body = .05 + .16 * smoothstep(.1, 0., abs(fract(r * .55 - uT * .35) - .5)) * smoothstep(uR, 0., r); k = 1.; }                                                                                                                          // 靜心：不動的水面
    else { if (r > uR + .3) discard; float n = .6 + .4 * sin(a * 17. + sin(a * 5.) * 3.); edge = smoothstep(.55, .0, abs(r - front)) * n; body = step(r, front) * .12 * n; k = 1.; }                                                                 // 落地的衝擊
    gl_FragColor = vec4(uC * (edge * mix(.34, .55 + .45 * uP, uNow) + body * uNow + uF * (.35 + edge)) * k * uA, 1.); }`;

export function createArtsFx({ root, phone = false, flash }) {
  const geo = new THREE.PlaneGeometry(2, 2, 1, 1).rotateX(-PI / 2),
    all = [];
  const plane = (name, order = 0) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uS: { value: 0 }, uA: { value: 1 }, uP: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uR: { value: 1 },
          uH: { value: 1 }, uW: { value: 1 }, uNow: { value: 1 }, uL: { value: 0 }, uC: { value: new THREE.Color(TEAL) },
        },
      }),
    );
    m.name = name;
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = order;
    root.add(m);
    all.push(m);
    return m;
  };
  const now = plane('art-now'),
    next = plane('art-next'),
    wave = plane('art-wave');
  let clock = 0,
    waveT = 9;
  const frost = petalWake(root, phone ? 70 : 160, ['.62, .86, .95', '.95, 1., 1.']),
    dir = new THREE.Vector3(),
    prev = new THREE.Vector3(),
    way = new THREE.Vector3();
  let fresh = true;
  const put = (m, k, o) => {
    // o：x z f（位置與方向）、p 進度、now 現在這一劍或之後的、a 亮度、s 形狀
    const c = M[k],
      u = m.material.uniforms,
      s = o.s ?? c.shape;
    m.visible = true;
    m.position.set(o.x, o.now ? 0.036 : 0.031, o.z);
    m.rotation.y = o.f;
    u.uS.value = SHAPE[s];
    u.uR.value = o.r ?? c.reach;
    u.uH.value = ((c.half ?? 80) * PI) / 180;
    u.uW.value = c.width ?? 1;
    u.uP.value = clamp(o.p);
    u.uNow.value = o.now ? 1 : 0;
    u.uT.value = clock;
    u.uL.value = o.l ?? 0;
    u.uF.value = o.flash ?? 0;
    u.uA.value = o.a ?? 1;
    u.uC.value.set(o.color ?? (heavy(k) ? HEAVY : TEAL));
  };
  const line = (l, o) => ({
    ...o,
    s: 'line', x: l.a.x, z: l.a.z,
    f: atan2(l.b.x - l.a.x, l.b.z - l.a.z),
    r: hypot(l.b.x - l.a.x, l.b.z - l.a.z),
  });
  return {
    frost,
    ART,
    // 每格在庭院更新完之後呼叫
    update(dt, g) {
      clock += dt;
      const b = g.boss,
        k = b.move,
        m = M[k],
        tele = b.state === 'tele',
        hit = b.state === 'strike',
        on = ART(k) && (tele || hit);
      for (const q of [now, next]) q.visible = false;
      if (on) {
        const p = tele ? b.t / b.dur : 1,
          o = tele ? b : b.from,
          a = tele ? min(1, b.t / 0.12 + 0.25) : max(0, 1 - b.t / b.dur),
          fl = hit && !flash.calm ? max(0, 1 - b.t / 0.14) * 0.3 : 0,
          base = { x: o.x, z: o.z, f: b.f, p, now: true, a, flash: fl };
        if (k === 'stance')
          put(now, k, {
            ...base,
            s: 'still', r: 2.7, color: CALM,
            a: tele ? smooth((b.t - 0.15) / 0.3) * smooth(b.dur - b.t) : 0,
          });
        else if (k === 'fall')
          put(now, k, {
            ...base,
            x: b.mark.x, z: b.mark.z, f: 0, s: 'chase',
            l: b.t > m.lock || hit ? 1 : 0,
            color: b.t > m.lock || hit ? HEAVY : TEAL,
          });
        else if (k === 'cross') {
          put(now, k, line(b.lines[0], base));
          put(next, 'cross2', line(b.lines[1], { p: 0, now: false, a: tele ? a : 1 }));
        } else if (k === 'cross2') put(now, k, line(b.lines[1], base));
        else {
          put(now, k, base);
          const rest = chainOf(k).slice(1),
            last = rest.find(n => M[n].shape !== m.shape); // 後面形狀不同的那一劍（連斬最後的重劍）先畫出框線
          if (last) {
            const t = g[b.target],
              d = hypot(t.x - o.x, t.z - o.z),
              s = max(0, min(m.step ?? 0, d - CFG.boss.near));
            put(next, last, { x: o.x + sin(b.f) * s, z: o.z + cos(b.f) * s, f: b.f, p: 0, now: false, a: tele ? a * 0.9 : 0.9 });
          }
        }
      }
      waveT += dt;
      wave.visible = waveT < 0.55;
      if (wave.visible) {
        const u = wave.material.uniforms;
        u.uP.value = 1 - (1 - waveT / 0.55) ** 2.4;
        u.uA.value = (1 - waveT / 0.55) * (flash.calm ? 0.5 : 0.95);
      }
      frost.update(dt);
    },
    // 她揮劍時從劍尖帶起霜瓣。tip：劍尖的世界座標；big：重的一劍多一些
    wake(tip, big) {
      if (!fresh) {
        way.copy(tip).sub(prev);
        const l = way.length();
        if (l > 0.06)
          frost.throw(
            tip,
            dir.copy(way).normalize().multiplyScalar(0.7),
            min(phone ? 2 : big ? 6 : 3, 1 + Math.floor(l * (big ? 9 : 5))),
          );
      }
      prev.copy(tip);
      fresh = false;
    },
    rest() {
      fresh = true;
    },
    slam(x, z, r, color = '#bff5ec', ice = true) {
      put(wave, 'fall', { x, z, f: 0, p: 0, s: 'wave', r: r * 1.5, now: true, color });
      waveT = 0;
      const n = !ice ? 0 : phone ? 12 : 30;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2;
        frost.throw(prev.set(x + sin(a) * 0.5, 0.12, z + cos(a) * 0.5), dir.set(sin(a) * 1.1, 0.55, cos(a) * 1.1), 1);
      }
      fresh = true;
    },
    heavy,
    clear() {
      waveT = 9;
      for (const m of all) m.visible = false;
      fresh = true;
    },
    dispose() {
      for (const m of all) {
        m.removeFromParent();
        m.material.dispose();
      }
      geo.dispose();
      frost.dispose();
    },
  };
}
