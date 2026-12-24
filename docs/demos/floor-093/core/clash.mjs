// 彈反的那一瞬間：白熱的星芒、震波、火花、地面反光，畫面壓暗一拍，鏡頭頓一下。普通格擋不用這一套。
//
//   const clash = createClash({ root, camera, renderer, phone, flash });
//   clash.hit({ x, y, z, f, side, power, color, ember });。f：對手在哪個方向；side：劍被撥到哪一側（1 左、-1 右）
//   clash.update(raw);。每格，傳沒有放慢過的時間；要在鏡頭擺好之後呼叫
//
// 彈開的同時遊戲會放慢，特效如果跟著慢就沒有爆發力，所以這裡一律走真實時間（層主 2026-12-23：彈反沒有張力、沒有手感）。
import * as THREE from 'three';

const { sin, cos, exp, PI, max, min } = Math;
const POOL = 2,
  LIFE = { star: 0.2, ring: 0.36, floor: 0.26, sparks: 0.85 };
const DARK = { deep: 0.55, hold: 0.05, back: 0.14 }; // 壓暗多少、停幾秒、幾秒內回來
const glow = (uniforms, vertexShader, fragmentShader) =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    toneMapped: false, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Color() }, ...uniforms },
    vertexShader, fragmentShader,
  });
const FLAT =
  'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

// 星芒：中心白熱，一長一短兩道光順著刀刃的角度拉開
const starMaterial = () =>
  glow(
    { uAng: { value: 0 } },
    FLAT,
    `
    uniform float uT, uA, uAng; uniform vec3 uC; varying vec2 v;
    void main(){
      float k = clamp(uT / ${LIFE.star}, 0., 1.), c = cos(uAng), s = sin(uAng), open = 1. - pow(1. - min(1., k * 3.2), 3.), fade = 1. - smoothstep(.25, 1., k);
      vec2 q = vec2(v.x * c + v.y * s, v.y * c - v.x * s); float r = length(v);
      float beam = exp(-abs(q.y) * mix(70., 300., k) * (.35 + abs(q.x) * 1.6)) * smoothstep(open, open * .05, abs(q.x)), cross = exp(-abs(q.x) * mix(90., 340., k) * (.4 + abs(q.y) * 2.4)) * smoothstep(open * .42, 0., abs(q.y));
      float ray = pow(max(0., cos(atan(q.y, q.x) * 5. + 1.3)), 26.) * exp(-r * mix(7., 16., k)) * .7;
      float core = exp(-r * r * mix(190., 700., k)) * 2.4, halo = exp(-r * 8.) * .32;
      vec3 col = mix(uC, vec3(1.), clamp(core * .8 + beam * .55 + cross * .4, 0., 1.)); gl_FragColor = vec4(col * (core + beam * 1.5 + cross * 1.1 + ray + halo) * fade * uA, 1.);
    }`,
  );

// 震波：一圈很快撐開、越來越細，外緣帶一點冷光
const ringMaterial = () =>
  glow(
    {},
    FLAT,
    `
    uniform float uT, uA; uniform vec3 uC; varying vec2 v; float h(float x){ return fract(sin(x * 91.7) * 43758.5); }
    void main(){
      float k = clamp(uT / ${LIFE.ring}, 0., 1.), rad = .06 + .9 * (1. - pow(1. - k, 3.4)), r = length(v), a = atan(v.y, v.x), w = mix(.026, .0045, k);
      float d = r - rad, line = exp(-d * d / (w * w)), wake = smoothstep(rad, rad - .3, r) * step(r, rad) * exp(-(rad - r) * 9.) * .25, cut = .55 + .45 * h(floor(a * 9.) + 3.);
      gl_FragColor = vec4((mix(uC, vec3(1.), .55 * line * (1. - k)) * line * mix(1.35, .8, k) + vec3(.35, .9, .85) * exp(-pow((r - rad - .018) / .012, 2.)) * .4 + uC * wake) * mix(1., cut, k) * (1. - smoothstep(.45, 1., k)) * uA, 1.);
    }`,
  );

// 腳邊的地面被照亮
const floorMaterial = () =>
  glow(
    {},
    FLAT,
    `uniform float uT, uA; uniform vec3 uC; varying vec2 v; void main(){ float r = length(v); gl_FragColor = vec4(uC * exp(-r * 3.2) * smoothstep(1., .55, r) * (1. - smoothstep(.1, 1., uT / ${LIFE.floor})) * .55 * uA, 1.); }`,
  );

// 火花：往劍被撥開的方向噴，被空氣拖慢、再掉下來，永遠順著飛的方向拉長
const sparkMaterial = () =>
  glow(
    {
      uDir: { value: new THREE.Vector3(0, 1, 0) }, uPow: { value: 1 }, uFloor: { value: -1.3 },
      uHot: { value: new THREE.Color('#ff8a3c') },
    },
    `
    attribute vec4 aR; uniform float uT, uPow, uFloor; uniform vec3 uDir; varying float vAge, vAcross, vAlong;
    void main(){
      vec3 n = normalize(uDir), t1 = normalize(cross(n, vec3(.013, 1., .021))), t2 = cross(n, t1); float a = aR.x * 6.2832, wide = mix(.08, 1.7, aR.z * aR.z), t = uT, life = mix(.26, ${LIFE.sparks}, aR.y * aR.y);
      vec3 d = normalize(n + (t1 * cos(a) + t2 * sin(a)) * wide); float sp = mix(4., 15., aR.w) * uPow, drag = 4.6, e = exp(-drag * t); vec3 p = d * sp * (1. - e) / drag + vec3(0., -3.6 * t * t, 0.), vel = d * sp * e + vec3(0., -7.2 * t, 0.);
      if (p.y < uFloor) { p.y = uFloor + (uFloor - p.y) * .35; vel.y *= -.4; }
      vec4 c = modelViewMatrix * vec4(p, 1.), h = modelViewMatrix * vec4(p + vel * .012, 1.); vec2 dir = normalize(h.xy - c.xy + vec2(1e-5)); float len = .035 + length(vel) * .026;
      c.xy += dir * position.x * len + vec2(-dir.y, dir.x) * position.y * mix(.012, .024, aR.w); vAge = t / life; vAcross = position.y * 2.; vAlong = position.x + .5; gl_Position = vAge > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * c;
    }`,
    `
    uniform float uA; uniform vec3 uC, uHot; varying float vAge, vAcross, vAlong;
    void main(){ float body = (1. - vAcross * vAcross) * smoothstep(0., .8, vAlong); vec3 col = mix(vec3(1., .98, .9), mix(uC, uHot, smoothstep(.3, 1., vAge)), smoothstep(0., .4, vAge)); gl_FragColor = vec4(col * body * (1. - vAge * vAge) * 1.9 * uA, 1.); }`,
  );

function sparkGeometry(count) {
  const quad = new THREE.PlaneGeometry(1, 1),
    g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      Float32Array.from({ length: count * 4 }, () => Math.random()),
      4,
    ),
  );
  g.instanceCount = count;
  return g;
}

export function createClash({ root, camera, renderer, phone = false, flash }) {
  const plane = new THREE.PlaneGeometry(1, 1),
    bits = sparkGeometry(phone ? 40 : 72);
  const layer = (geometry, make, name, order) =>
    Array.from({ length: POOL }, () => {
      const m = new THREE.Mesh(geometry, make());
      Object.assign(m, { name: 'clash-' + name, visible: false, frustumCulled: false, renderOrder: order });
      root.add(m);
      return m;
    });
  const stars = layer(plane, starMaterial, 'star', 9),
    rings = layer(plane, ringMaterial, 'ring', 8);
  const floors = layer(plane, floorMaterial, 'floor', 1),
    sparks = layer(bits, sparkMaterial, 'sparks', 9);
  const S = { t: 9, power: 0, i: 0, exposure: null },
    back = new THREE.Vector3();
  const strength = () => (flash?.calm ? 0.45 : 1);

  // 手機震一下。iPhone 的瀏覽器不支援，就只有畫面和聲音
  const buzz = pattern => {
    if (phone)
      try {
        navigator.vibrate?.(pattern);
      } catch {
        /* 不支援就算了 */
      }
  };
  const restore = () => {
    if (S.exposure !== null) {
      renderer.toneMappingExposure = S.exposure;
      S.exposure = null;
    }
  };

  return {
    hit({ x, y = 1.3, z, f = 0, side = 1, power = 1, color = '#ffc970', ember = '#ff8a3c', ground = 0 }) {
      const i = S.i++ % POOL,
        a = strength();
      S.t = 0;
      S.power = power;
      for (const [list, size, k] of [
        [stars, 5.4, 1],
        [rings, 4.6, 1],
        [floors, 6.4, 0.8],
        [sparks, 1, 1.2],
      ]) {
        const m = list[i],
          u = m.material.uniforms;
        m.visible = true;
        m.position.set(x, list === floors ? ground + 0.04 : y, z);
        m.scale.setScalar(list === sparks ? 1 : size * (0.75 + 0.25 * power));
        u.uT.value = 0;
        u.uA.value = a * k * min(1.3, power);
        u.uC.value.set(color).convertLinearToSRGB();
      }
      stars[i].material.uniforms.uAng.value = side * (0.5 + Math.random() * 0.35);
      const u = sparks[i].material.uniforms;
      u.uDir.value.set(cos(f) * side * 0.95 - sin(f) * 0.1, 0.62, -sin(f) * side * 0.95 - cos(f) * 0.1);
      u.uPow.value = 0.8 + 0.2 * power;
      u.uFloor.value = ground - y + 0.03;
      u.uHot.value.set(ember).convertLinearToSRGB();
      buzz(power >= 1 ? [18, 26, 38] : 14);
    },
    update(raw) {
      for (const [list, life] of [
        [stars, LIFE.star],
        [rings, LIFE.ring],
        [floors, LIFE.floor],
        [sparks, LIFE.sparks],
      ])
        for (const m of list) {
          if (!m.visible) continue;
          const u = m.material.uniforms;
          u.uT.value += raw;
          m.visible = u.uT.value < life;
          if (list === stars || list === rings) m.quaternion.copy(camera.quaternion);
          else if (list === floors) m.rotation.set(-PI / 2, 0, 0);
        }
      if (S.t > 1) return restore();
      S.t += raw;
      if (flash?.calm) return;
      // 畫面壓暗一拍：場景變暗，火花是自己發光的，對比就出來了
      const dark = S.t < DARK.hold ? 1 : max(0, 1 - (S.t - DARK.hold) / DARK.back);
      if (dark > 0) {
        S.exposure ??= renderer.toneMappingExposure;
        renderer.toneMappingExposure = S.exposure * (1 - DARK.deep * dark * min(1, S.power));
      } else restore();
      // 鏡頭往前頓一下、歪一下，很快回正
      const k = S.power,
        t = S.t,
        push = 0.3 * k * exp(-t * 13) * cos(t * 26);
      back.set(0, 0, -1).applyQuaternion(camera.quaternion);
      camera.position.addScaledVector(back, push);
      camera.position.x += 0.05 * k * exp(-t * 11) * sin(t * 97);
      camera.position.y += 0.05 * k * exp(-t * 11) * sin(t * 83 + 1);
      camera.rotateZ(0.03 * k * exp(-t * 10) * sin(t * 44 + 0.8));
      camera.updateMatrixWorld();
    },
    get live() {
      return S.t < 0.5;
    },
    clear() {
      S.t = 9;
      restore();
      for (const m of [...stars, ...rings, ...floors, ...sparks]) m.visible = false;
    },
    dispose() {
      restore();
      for (const m of [...stars, ...rings, ...floors, ...sparks]) {
        m.removeFromParent();
        m.material.dispose();
      }
      plane.dispose();
      bits.dispose();
    },
  };
}

// 兩把劍相碰的位置：在被攻擊的人前面一點，往對手的方向
export function between(me, foe, { reach = 0.72, y = 1.32 } = {}) {
  const dx = foe.x - me.x,
    dz = foe.z - me.z,
    d = Math.hypot(dx, dz) || 1,
    k = min(reach, d * 0.45) / d;
  return { x: me.x + dx * k, y, z: me.z + dz * k, f: Math.atan2(dx, dz) };
}
