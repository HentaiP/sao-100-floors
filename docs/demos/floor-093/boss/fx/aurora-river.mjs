// 反天使發動時，樁與她之間的極光（層主 2026-12-24：以前是一條筆直的光帶，太線條感）。
// 每一條是兩三片寬的光幕疊在一起：從樁頂垂下來，左右彎曲、慢慢擺動，越靠近她越低、越窄，最後流進她背後。
// 折到側面、只剩一條邊的地方淡掉，所以看不到亮線。只管畫面，亮度與進度由 anti-angel.mjs 給。
import * as THREE from 'three';
import { MIST, sheet } from '../../core/aurora.mjs';

// flows：最多幾條。kind 0：樁頂 → 她；kind 1：睡著的人 → 樁頂
export function createRiver({ root, flows, phone = false }) {
  const layers = phone ? 2 : 3,
    total = flows * layers,
    flat = sheet(1, phone ? 22 : 34, phone ? 4 : 6),
    geo = new THREE.InstancedBufferGeometry();
  geo.index = flat.index;
  geo.setAttribute('position', flat.attributes.position);
  const attr = (n, name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(total * n), n).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    },
    aA = attr(3, 'aA'),
    aB = attr(3, 'aB'),
    aS = attr(4, 'aS'), // 亮度、走到哪裡（0～1）、散掉多少、偏紫
    aL = attr(3, 'aL'); // 第幾層、種子、哪一種
  geo.instanceCount = total;
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 } },
      vertexShader: `
        attribute vec3 aA, aB; attribute vec4 aS; attribute vec3 aL; uniform float uT; varying float vU, vY, vM, vF; varying vec4 vS; varying float vI;
        vec3 at(float u, float y){
          vec2 d = aB.xz - aA.xz; float len = max(length(d), .01), k = aL.x, s = aL.y, mid = sin(3.14159 * clamp(u, 0., 1.)), g = smoothstep(0., 1., u), turn = sin(s * 12.9) > 0. ? 1. : -1.; vec2 n = vec2(-d.y, d.x) / len;
          float low = aL.z < .5 ? mix(aA.y - 3.6, aB.y - 1.2, g) : mix(aA.y - .7, aB.y - 3.4, g), tall = aL.z < .5 ? mix(5.4, 2.6, g) : mix(1.7, 5., g);
          float off = pow(max(mid, 0.), .8) * (turn * 2.6 + 1.9 * sin(u * 5.6 + uT * .4 + s + k * 2.1) + .8 * sin(u * 11. - uT * .29 + s * 1.7 + k) + (k - 1.) * 1.3 + y * 1.3 * sin(u * 6.1 + uT * .52 + s + k * 1.4));
          return vec3(mix(aA.xz, aB.xz, u) + n * off, low + y * tall + mid * (.9 + .4 * sin(u * 4. + uT * .6 + s + k))).xzy;
        }
        void main(){
          vU = position.y; vY = position.z * .5 + .5; vS = aS; vI = aL.y + aL.x * 3.7; vM = vU * distance(aA.xz, aB.xz);
          if (aS.x < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec3 p = at(vU, vY), along = at(vU + .015, vY) - at(vU - .015, vY), up = at(vU, vY + .05) - at(vU, vY - .05), to = cameraPosition - p; float far = length(to);
          vF = smoothstep(.05, .5, abs(dot(normalize(cross(along, up)), to / far))) * smoothstep(2.5, 8., far) * smoothstep(0., .9, p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform float uT; varying float vU, vY, vM, vF; varying vec4 vS; varying float vI; ${MIST}
        void main(){
          vec4 c = mist(vM, vY, vI, uT); float n = mn(vec2(vM * .6 + vI, uT * .3)), front = vS.y > .995 ? 1. : smoothstep(vS.y * 1.3, vS.y * 1.3 - .3, vU);
          float a = c.a * vF * vS.x * front * smoothstep(0., .12, vU) * smoothstep(1., .82, vU) * (1. - smoothstep(n * .5, n * .5 + .5, vS.z * 1.02));
          gl_FragColor = vec4(mix(c.rgb, vec3(.46, .25, .95), vS.w * .55) * a * ${phone ? '.9' : '.72'}, 1.);
        }`,
    }),
  );
  Object.assign(mesh, { name: 'anti-river', frustumCulled: false, renderOrder: 2 });
  root.add(mesh);
  for (let i = 0; i < flows; i++)
    for (let k = 0; k < layers; k++) aL.setXYZ(i * layers + k, phone ? k * 2 : k, i * 2.39 + 0.7, 0);
  return {
    mesh,
    // thin：只畫一片（開戰時十二根樁依序亮，不必每條都疊滿）
    set(i, from, to, { live = 0, reach = 1, cut = 0, violet = 0, kind = 0, thin = false }) {
      for (let k = 0; k < layers; k++) {
        const j = i * layers + k;
        aA.setXYZ(j, from.x, from.y, from.z);
        aB.setXYZ(j, to.x, to.y, to.z);
        aS.setXYZW(j, thin && k ? 0 : live, reach, cut, violet);
        aL.setZ(j, kind);
      }
    },
    flush(clock) {
      mesh.material.uniforms.uT.value = clock;
      for (const a of [aA, aB, aS, aL]) a.needsUpdate = true;
      mesh.visible = false;
      for (let j = 0; j < total && !mesh.visible; j++) mesh.visible = aS.getX(j) > 0.01;
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      flat.dispose();
      mesh.material.dispose();
    },
  };
}
