// 戰鬥特效（層內共用）：彈反提示圈、弧形劍光、水平四方斬的方形、突進殘影、火花。
// 外觀和 docs/demos/floor-093/zones/court.mjs 相同，走路的地圖都用這一份。
// parent：掛在哪個群組；camera：火花與提示圈面向它；calm()：是否減少閃爍
import * as THREE from 'three';
import { sin, cos, PI, max, min, atan2, hypot, smooth, clamp } from './math.mjs';

// 躍進時留在身後的殘影：幾道細長、越往後越淡的風痕。原本是一整條又寬又亮的光，看起來像光束，而這個世界沒有光束
export function softTrail(mesh) {
  mesh.material.fragmentShader = `uniform float uA; uniform vec3 uC; varying vec2 vUv;
    void main(){
      float x = vUv.x, y = vUv.y, a = pow(1. - abs(y * 2. - 1.), 4.) * .16;
      for (int i = 0; i < 5; i++) { float k = float(i), r = .5 + (fract(k * .618) - .5) * .72, from = fract(k * .37 + .1) * .5; a += smoothstep(.022, 0., abs(y - r)) * smoothstep(from, from + .4, x) * (.75 - .1 * k); }
      gl_FragColor = vec4(mix(uC, vec3(1.), .25) * a * pow(x, 1.5) * smoothstep(1., .9, x) * uA * .6, 1.);
    }`;
  mesh.material.needsUpdate = true;
  return mesh;
}

export function createFx({ parent, camera, calm = () => false }) {
  const VUV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const glow = (color, frag, uniforms = {}) =>
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color(color) }, ...uniforms }, vertexShader: VUV,
      fragmentShader: 'uniform float uA; uniform vec3 uC; varying vec2 vUv; ' + frag,
    });
  const mesh = (g, m, order = 0) => {
    const x = new THREE.Mesh(g, m);
    x.visible = false;
    x.renderOrder = order;
    parent.add(x);
    return x;
  };

  // 彈反提示圈：uR 是半徑、uHit 是「現在按」。手機手勢版也讀這兩個值，改名要一起改 mobile/touch.js
  const cue = mesh(
    new THREE.PlaneGeometry(4, 4),
    glow(
      '#ffdf9e',
      'uniform float uR, uHit; void main(){ float r = length((vUv - .5) * 4.), w = mix(.03, .06, uHit); gl_FragColor = vec4(uC * (smoothstep(w, w * .35, abs(r - uR)) * (1. + uHit * 1.5) + smoothstep(.02, .006, abs(r - .26)) * .45 + uHit * exp(-r * 4.) * .6) * uA, 1.); }',
      { uR: { value: 1 }, uHit: { value: 0 } },
    ),
    4,
  );
  cue.material.depthTest = false;
  cue.name = 'parry-cue';

  const EDGE =
    'void main(){ float e = pow(1. - abs(vUv.y * 2. - 1.), 2.) * smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x); gl_FragColor = vec4(uC * e * uA, 1.); }';
  const square = Array.from({ length: 4 }, () => {
    const m = mesh(new THREE.PlaneGeometry(3.4, 0.34), glow('#60c8ff', EDGE), 2);
    m.rotation.order = 'YXZ';
    m.userData = { t: 9, end: 0 };
    return m;
  });
  const dash = softTrail(mesh(new THREE.PlaneGeometry(1, 0.9), glow('#60c8ff', EDGE), 2));
  dash.rotation.order = 'YXZ';
  const sparks = Array.from({ length: 8 }, () =>
    mesh(
      new THREE.PlaneGeometry(1, 1),
      glow(
        '#ffffff',
        'uniform float uT; void main(){ vec2 p = (vUv - .5) * 2.; float r = length(p), a = atan(p.y, p.x), ray = pow(.5 + .5 * sin(a * 9. + uT), 6.) * smoothstep(1., .1, r); gl_FragColor = vec4(uC * (smoothstep(.1, 0., abs(r - .75)) * .7 + ray) * uA, 1.); }',
        { uT: { value: 0 } },
      ),
      3,
    ),
  );
  let si = 0;
  const all = [cue, dash, ...square, ...sparks];

  return {
    cue,
    side(n, b, f, y = 0) {
      const m = square[n - 1],
        a = f + PI / 4 + ((n - 1) * PI) / 2;
      m.visible = true;
      m.position.set(b.x + sin(a) * 1.25, y + 1.12, b.z + cos(a) * 1.25);
      m.rotation.set(-0.7, a, 0);
      m.userData = { t: 0, end: 0.5 + (4 - n) * 0.2 };
    },
    streak(from, to, life, y = 0) {
      const d = hypot(from.x - to.x, from.z - to.z);
      if (d < 0.5) return;
      dash.visible = true;
      dash.scale.set(d * 1.25, 1, 1);
      dash.position.set((from.x + to.x) / 2, y + 1.05, (from.z + to.z) / 2);
      dash.rotation.set(-0.6, atan2(to.x - from.x, to.z - from.z) - PI / 2, 0);
      dash.userData = { t: 0, life };
    },
    spark(x, y, z, c, size = 1) {
      const m = sparks[si++ % sparks.length];
      m.visible = true;
      m.position.set(x, y, z);
      m.material.uniforms.uC.value.set(c);
      m.material.uniforms.uT.value = si * 2.4;
      m.userData = { t: 0, size };
    },
    // left：離「該按格擋的時機」還有幾秒；show 為 false 時收起來
    cueAt(show, left, at) {
      cue.visible = show;
      if (!show) return;
      at(cue.position);
      cue.quaternion.copy(camera.quaternion);
      const u = cue.material.uniforms;
      u.uR.value = 0.26 + max(0, left) * 1.8;
      u.uHit.value = left <= 0 ? 1 : 0;
      u.uA.value = smooth((0.9 - left) / 0.15);
    },
    update(dt) {
      const fade = (m, f) => {
        if (!m.visible) return;
        const q = m.userData;
        q.t += dt;
        m.visible = q.t < q.life;
        m.material.uniforms.uA.value = f(max(0, 1 - q.t / q.life), q);
      };
      fade(dash, k => k * 1.5);
      for (const m of square) {
        if (!m.visible) continue;
        const q = m.userData;
        q.t += dt;
        const left = q.end - q.t;
        m.material.uniforms.uA.value = left > 0.25 ? 1.3 : max(0, left / 0.25) * (calm() ? 1.3 : 2.2);
        m.scale.setScalar(left < 0.25 ? 1 + (0.25 - left) * 1.2 : 1);
        m.visible = left > 0;
      }
      for (const m of sparks) {
        if (!m.visible) continue;
        const q = m.userData;
        q.t += dt;
        m.quaternion.copy(camera.quaternion);
        m.scale.setScalar(q.size * (0.4 + 3 * min(q.t, 0.28)));
        m.material.uniforms.uA.value = max(0, 1 - q.t / 0.3);
        m.visible = q.t < 0.3;
      }
    },
    reset() {
      for (const m of all) m.visible = false;
    },
  };
}
