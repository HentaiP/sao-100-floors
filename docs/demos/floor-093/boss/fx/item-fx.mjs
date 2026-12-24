// 藥水與回復結晶的畫面：手上的瓶子或結晶，以及生效時沿著身體往上繞的綠色光屑（兩股螺旋）。規則在 crew.mjs。
import * as THREE from 'three';
import { PI } from '../../core/math.mjs';

const LIFE = 2,
  GREEN = '#3fd07f';
const bottleShape = [
  [0, 0],
  [0.024, 0],
  [0.03, 0.02],
  [0.03, 0.055],
  [0.012, 0.075],
  [0.011, 0.1],
  [0.014, 0.104],
  [0, 0.104],
].map(p => new THREE.Vector2(...p));

// uK：0 是藥水（慢慢冒上來），1 是結晶（一口氣往上繞）
function spiral(phone) {
  const count = phone ? 26 : 48,
    g = new THREE.InstancedBufferGeometry(),
    quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      new Float32Array(count * 4).map(() => Math.random()),
      4,
    ),
  );
  g.instanceCount = count;
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: LIFE }, uK: { value: 0 } },
      vertexShader: `
      attribute vec4 aR; uniform float uT, uK; varying vec2 v; varying float vA;
      void main(){ v = uv * 2. - 1.; float strand = step(.5, aR.x) * ${PI.toFixed(4)}, t = uT * mix(.7, 1.5, uK) - aR.y * mix(1.2, .45, uK), y = clamp(t, 0., 1.), a = strand + y * 7. + aR.z * mix(6.28, .5, uK), r = mix(.42 + aR.w * .2, .62 - .25 * y, uK);
        vA = smoothstep(0., .1, t) * smoothstep(1.05, .6, t); vec4 e = modelViewMatrix * vec4(sin(a) * r, .1 + y * 1.9, cos(a) * r, 1.); e.xy += position.xy * mix(.05, .1, aR.w) * vec2(1., 1.7); gl_Position = projectionMatrix * e; if (vA < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader:
        'varying vec2 v; varying float vA; void main(){ float k = max(0., 1. - abs(v.x) - abs(v.y)); gl_FragColor = vec4(mix(vec3(.15, .85, .4), vec3(.85, 1., .9), k) * k * vA * 1.5, 1.); }',
    }),
  );
}

export function createItemFx({ root, me, phone = false }) {
  const glass = new THREE.MeshStandardMaterial({
    color: GREEN, roughness: 0.15, metalness: 0.1, emissive: '#1f9f55', emissiveIntensity: 0.7, transparent: true, opacity: 0.85,
  });
  const bottle = new THREE.Mesh(new THREE.LatheGeometry(bottleShape, 12), glass),
    gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036).scale(0.75, 1.5, 0.75), glass),
    held = new THREE.Group(),
    heal = spiral(phone);
  held.name = 'item-held';
  held.add(bottle, gem);
  held.position.y = -0.07;
  (me.hero?.hold('L') ?? me.bones.LeftHand).add(held);
  bottle.visible = gem.visible = false;
  Object.assign(heal, { name: 'item-heal', visible: false, frustumCulled: false, renderOrder: 3 });
  root.add(heal);
  const { uT, uK } = heal.material.uniforms;
  return {
    used(k) {
      heal.visible = true;
      uT.value = 0;
      uK.value = k === 'crystal' ? 1 : 0;
    },
    update(dt, g) {
      const p = g.player,
        inHand = p.state === 'use' && !p.used ? p.item : null;
      bottle.visible = inHand === 'potion';
      gem.visible = inHand === 'crystal';
      if (heal.visible) {
        uT.value += dt;
        heal.position.set(p.x, 0, p.z);
        heal.visible = uT.value < LIFE;
      }
    },
    clear() {
      bottle.visible = gem.visible = heal.visible = false;
    },
    dispose() {
      held.removeFromParent();
      heal.removeFromParent();
      for (const m of [bottle, gem, heal]) m.geometry.dispose();
      glass.dispose();
      heal.material.dispose();
    },
  };
}
