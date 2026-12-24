// 單挑的畫面：一圈光幕把兩個人圍起來，以及樁亮著時披在她背後的極光。兩者都用 core/aurora.mjs 的 MIST，沒有直紋與亮線（層主 2026-12-24）。
// 她的翼維持一對（boss.md：只減不增），背後的光是樁送來的極光，不是翼。規則在 crew.mjs，這裡只讀。
import * as THREE from 'three';
import { MIST, sheet } from '../../core/aurora.mjs';
import { sin, cos, PI, min, max, smooth, ease, clamp } from '../../core/math.mjs';

const RADIUS = 11.5,
  HEIGHT = 7.5;
const glow = (uniforms, vertexShader, fragmentShader) =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms, vertexShader,
    fragmentShader,
  });

// 四周的光幕：靠近鏡頭的部分淡掉，不會擋住畫面
const wallOf = (phone, uT) =>
  new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, phone ? 48 : 80, 1, true).translate(0, 0.5, 0),
    glow(
      { uT, uA: { value: 0 } },
      'varying vec3 vP, vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      // 兩份錯開半圈的光幕互相接起來，才不會在背後露出接縫
      `uniform float uT, uA; varying vec3 vP, vW; ${MIST}
   void main(){ float a = atan(vP.x, vP.z), b = atan(-vP.x, -vP.z); vec4 p = mist(a * 6.5, vP.y, 1.3, uT * 1.2), q = mist(b * 6.5 + 50., vP.y, 4.1, uT * 1.2);
     gl_FragColor = vec4(mix(q.rgb * q.a, p.rgb * p.a, smoothstep(2.7, 1.7, abs(a))) * uA * .85 * smoothstep(1.5, 7., distance(vW, cameraPosition)), 1.); }`,
    ),
  );

// 地上的圈
const lineOf = (phone, uT) =>
  new THREE.Mesh(
    new THREE.RingGeometry(0.84, 1.12, phone ? 64 : 110).rotateX(-PI / 2),
    glow(
      { uT, uA: { value: 0 } },
      'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      `uniform float uT, uA; varying vec2 v;
   void main(){ float r = length(v), a = atan(v.x, v.y), q = (r - .99) / .045, k = exp(-q * q) * (.26 + .16 * sin(a * 3. + uT * .5)) * smoothstep(1.12, 1.06, r) * smoothstep(.84, .9, r); gl_FragColor = vec4(mix(vec3(.2, .95, .75), vec3(.5, .3, 1.), .5 + .5 * sin(a * 3. - uT * .7)) * k * uA, 1.); }`,
    ),
  );

// 披在背後的極光：兩三片寬的弧形光幕繞在她身後，往上往外張開，慢慢起伏；移動時往反方向拖
function mantleOf(phone, uT) {
  const layers = phone ? 2 : 3;
  return new THREE.Mesh(
    sheet(layers, phone ? 18 : 30, phone ? 5 : 8),
    glow(
      { uT, uA: { value: 0 }, uK: { value: 0 }, uV: { value: new THREE.Vector2() } },
      `uniform float uT, uK; uniform vec2 uV; varying float vU, vY, vM, vF, vI;
     vec3 at(float i, float u, float y){ float a = (u - .5) * (2.7 - .3 * i), r = .4 + .24 * i + y * (.62 + .3 * i) + .15 * sin(a * 3.1 + uT * .7 + i * 2.1) + y * .24 * sin(a * 5.2 - uT * .85 + i);
       vec3 p = vec3(sin(a) * r, .5 + y * (2. + .6 * i) * (.6 + .55 * uK) + .14 * sin(a * 3.6 + uT * .8 + i * 1.3), -cos(a) * r); p.xz -= uV * y * y * .17; return p; }
     void main(){ float i = position.x; vU = position.y; vY = position.z * .5 + .5; vI = i * 3.3 + 2.; vM = (vU - .5) * 4.2 + uT * .2;
       vec3 p = (modelViewMatrix * vec4(at(i, vU, vY), 1.)).xyz, e = (modelViewMatrix * vec4(at(i, vU + .02, vY), 1.)).xyz, f = (modelViewMatrix * vec4(at(i, vU, vY + .05), 1.)).xyz;
       vF = smoothstep(.04, .45, abs(dot(normalize(cross(e - p, f - p)), normalize(p)))); gl_Position = projectionMatrix * vec4(p, 1.); }`,
      `uniform float uT, uA; varying float vU, vY, vM, vF, vI; ${MIST}
     void main(){ vec4 c = mist(vM, vY, vI, uT * 1.5); gl_FragColor = vec4(c.rgb * c.a * vF * uA * smoothstep(0., .2, vU) * smoothstep(1., .8, vU) * ${phone ? '1.05' : '.85'}, 1.); }`,
    ),
  );
}

export function createDuelFx({ root, cap, phone = false, flash }) {
  const time = { value: 0 },
    wall = wallOf(phone, time),
    line = lineOf(phone, time),
    mantle = mantleOf(phone, time),
    parts = [
      [wall, 'duel-wall', 3, root],
      [line, 'duel-line', 1, root],
      [mantle, 'anti-mantle', -1, cap.root],
    ];
  for (const [mesh, name, renderOrder, parent] of parts) {
    Object.assign(mesh, { name, renderOrder, visible: false, frustumCulled: false });
    parent.add(mesh);
  }
  const ring = { k: 0, out: 0, x: 0, z: 0 },
    back = { k: 0, vx: 0, vz: 0, x: 0, z: 0 };

  // 圈跟著兩個人的中點慢慢移，結束時往外散開
  function circle(dt, g, calm) {
    const b = g.boss,
      p = g.player,
      on = !!g.duel && (b.state !== 'claim' || b.t > 0.5),
      x = (b.x + p.x) / 2,
      z = (b.z + p.z) / 2;
    if (on && ring.k < 0.02) Object.assign(ring, { x, z });
    ring.x += (x - ring.x) * ease(1.1, dt);
    ring.z += (z - ring.z) * ease(1.1, dt);
    ring.k += ((on ? 1 : 0) - ring.k) * ease(on ? 1.7 : 2.6, dt);
    if (ring.out > 0) {
      ring.out += dt;
      if (ring.out > 1.6 || on) ring.out = 0;
    }
    wall.visible = line.visible = ring.k > 0.015;
    if (!wall.visible) return;
    const r = RADIUS * (1 + 0.9 * smooth(ring.out / 1.4)) * (1.35 - 0.35 * smooth(ring.k * 1.2));
    wall.position.set(ring.x, 0, ring.z);
    wall.scale.set(r, HEIGHT, r);
    line.position.set(ring.x, 0.04, ring.z);
    line.scale.set(r, 1, r);
    wall.material.uniforms.uA.value = ring.k * calm;
    line.material.uniforms.uA.value = ring.k * 1.2 * calm;
  }
  // 要隱身的招（無光之影、花影齊斬）期間收起來
  function shoulders(dt, g, lit, calm) {
    const b = g.boss,
      want = lit && b.bar < 3 && !g.over ? min(1, 0.62 + 0.2 * lit + (g.duel ? 0.3 : 0)) : 0,
      h = max(dt, 0.001),
      vx = (b.x - back.x) / h,
      vz = (b.z - back.z) / h,
      hidden = ['shadow', 'echo'].includes(b.move) && ['tele', 'strike'].includes(b.state);
    back.k += (want - back.k) * ease(2.4, dt);
    back.x = b.x;
    back.z = b.z;
    back.vx += (clamp(vx * cos(b.f) - vz * sin(b.f), -9, 9) - back.vx) * ease(6, dt);
    back.vz += (clamp(vx * sin(b.f) + vz * cos(b.f), -9, 9) - back.vz) * ease(6, dt);
    mantle.visible = back.k > 0.02 && !hidden;
    if (!mantle.visible) return;
    const q = mantle.material.uniforms;
    q.uK.value = back.k;
    q.uA.value = back.k * calm;
    q.uV.value.set(back.vx, back.vz);
  }
  return {
    end() {
      ring.out = 0.001;
    },
    update(dt, g, lit) {
      const calm = flash.calm ? 0.6 : 1;
      time.value += dt;
      circle(dt, g, calm);
      shoulders(dt, g, lit, calm);
    },
    clear() {
      ring.k = ring.out = back.k = 0;
      for (const [mesh] of parts) mesh.visible = false;
    },
    dispose() {
      for (const [mesh] of parts) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
