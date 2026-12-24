// 她的替身：和她同一副骨架的人形，有兩種外皮，不會同時用到，所以只做一具。
//   petal：櫻花分身的樣子（和花影齊斬的分身相同），用在她化成花瓣、在庭院中央重新聚起來。
//   shadow：黑色剪影加紫色邊光，用在反天使的殘影。
// gone：0 是完整，1 是散盡；hot：剪影的邊光多亮。
import * as THREE from 'three';
import { buildCaptain } from '../../core/env.mjs';

const silhouette = uniforms =>
  new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vN, vV, vR;
    void main(){
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 e = modelViewMatrix * vec4(transformed, 1.); vN = normalMatrix * objectNormal; vV = -e.xyz; vR = position; gl_Position = projectionMatrix * e; }`,
    // 散掉時從羽毛狀的縫隙開始燒
    fragmentShader: `
    uniform float uGone, uHot; varying vec3 vN, vV, vR;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1., 0., 0.)), f.x), mix(hash(i + vec3(0., 1., 0.)), hash(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(hash(i + vec3(0., 0., 1.)), hash(i + vec3(1., 0., 1.)), f.x), mix(hash(i + vec3(0., 1., 1.)), hash(i + 1.), f.x), f.y), f.z); }
    void main(){ float n = noise(vR * vec3(22., 6., 22.) + vR.y * 3.), left = n - uGone * 1.08; if (left < 0.) discard;
      float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2), burn = smoothstep(.13, 0., left) * step(.002, uGone); vec3 c = mix(vec3(.42, .24, 1.), vec3(.55, 1., .94), rim * rim);
      gl_FragColor = vec4(vec3(.012, .01, .03) + c * (rim * 1.35 + burn * 1.5) * (.75 + uHot), .9); }`,
  });

export function createDouble({ root, env }) {
  const body = buildCaptain({ env, echo: true, seed: 977 }),
    gone = { value: 1 },
    hot = { value: 0 },
    parts = [];
  const dark = [silhouette({ uGone: gone, uHot: hot }), silhouette({ uGone: gone, uHot: hot })]; // 有骨架與沒骨架的網格各用一份，才不會每格重新編譯
  for (const part of [body.root, body.world])
    part.traverse(o => {
      if (o.isMesh) parts.push({ mesh: o, petal: o.material, shadow: dark[o.isSkinnedMesh ? 0 : 1] });
    });
  body.root.name = 'double';
  root.add(body.root, body.world);
  const show = on => {
    body.root.visible = body.world.visible = on;
  };
  show(false);
  return {
    body,
    show,
    get visible() {
      return body.root.visible;
    },
    wear(skin) {
      for (const p of parts) p.mesh.material = p[skin];
    },
    set(goneTo, hotTo = 0) {
      gone.value = body.gone.value = goneTo;
      hot.value = hotTo;
    },
    place(x, z, f) {
      body.root.position.set(x, 0, z);
      body.root.rotation.y = f;
    },
    dispose() {
      for (const p of parts) p.mesh.material = p.petal;
      for (const m of dark) m.dispose();
      body.dispose();
    },
  };
}
