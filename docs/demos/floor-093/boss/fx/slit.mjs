// 花瓣讀劍的那條縫：落櫻斬的前兆，花瓣會先讓開她要砍的路。劍技和隊友的刀光一多就看不出來，手機上尤其淡
// （層主 2026-12-23）。這裡在同一條縫上疊一層：縫裡壓暗，兩側是一排吸過極光的花瓣在發亮，畫在所有刀光上面。
// 位置、角度、張開的程度都讀正式 Demo 花瓣著色器的數值，所以兩邊一定對得上。
import * as THREE from 'three';

const LONG = 2.75,
  WIDE = 0.95; // 半長、半寬（公尺）。縫本身沿著長度往兩端收尖，和花瓣的公式相同

export function createSlit({ root, camera, petals, flash }) {
  const P = petals.material.uniforms,
    axis = new THREE.Vector3(),
    side = new THREE.Vector3(),
    face = new THREE.Vector3();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uT: { value: 0 }, uOpen: { value: 0 }, uA: { value: 0 }, uW: { value: 0.35 } },
      vertexShader: `varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        uniform float uT, uOpen, uA, uW; varying vec2 v;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          float a = v.x * ${(LONG / 2.5).toFixed(3)}, s = v.y * ${WIDE.toFixed(2)}, w = uW * (1. - .8 * a * a), d = abs(s) - w;
          float go = smoothstep(0., .32, uOpen * 1.32 - (a * .5 + .5)) * (1. - smoothstep(.86, 1.06, abs(a)));
          // 一瓣一瓣：沿著邊慢慢流，間隔、大小、離邊多遠、亮度都不一樣，才像花瓣而不是一串燈
          float flow = v.x * 30. - uT * 1.7 * sign(s), cell = floor(flow), g = step(0., s), k = h(vec2(cell, g)), j = h(vec2(cell + 7., g + 3.)), q = h(vec2(cell + 19., g + 5.));
          float along = (fract(flow) - .5 + (j - .5) * .55) / mix(.2, .46, q), across = (d - (j - .35) * .07) / mix(.016, .04, q), lean = across + along * (k - .5) * 1.6;
          float leaf = smoothstep(1., .35, along * along + lean * lean) * mix(.3, 1.15, k) * step(.12, k), line = exp(-d * d / .0009) * .16, halo = exp(-max(d, 0.) * 8.) * step(0., d) * .13;
          float dark = smoothstep(.02, -.06, d) * .32 + exp(-d * d / .02) * .22;
          vec3 c = mix(vec3(1., .66, .8), vec3(.88, 1., .97), step(.62, q) * .8); gl_FragColor = vec4((c * (leaf + line) * 1.15 + vec3(.95, .6, .75) * halo) * go * uA, dark * go * min(1., uA));
        }`,
    }),
  );
  Object.assign(m, { name: 'petal-slit', visible: false, frustumCulled: false, renderOrder: 7 });
  root.add(m);
  return {
    // busy（0～1）：現在有多少別的光在搶畫面，越多就畫得越亮
    update(dt, busy) {
      const fade = P.uFade.value;
      m.visible = fade > 0.01;
      if (!m.visible) return;
      const u = m.material.uniforms;
      u.uT.value += dt;
      u.uOpen.value = P.uOpen.value;
      u.uW.value = P.uWidth.value;
      u.uA.value = fade * (0.8 + 0.6 * busy) * (flash?.calm ? 0.7 : 1);
      // 長邊沿著斬線，正面朝鏡頭
      m.position.copy(P.uP.value);
      axis.copy(P.uD.value).normalize();
      face.copy(camera.position).sub(m.position).normalize();
      side.crossVectors(face, axis).normalize();
      face.crossVectors(axis, side);
      m.matrix.makeBasis(axis.multiplyScalar(LONG), side.multiplyScalar(WIDE), face).setPosition(m.position);
      m.matrixAutoUpdate = false;
      m.matrixWorldNeedsUpdate = true;
    },
    get on() {
      return m.visible;
    },
    dispose() {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    },
  };
}
