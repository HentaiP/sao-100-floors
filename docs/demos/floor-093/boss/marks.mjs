// 地上的記號：她要砍的扇形、要衝的直線、第四階段竄出來的樹根。什麼時候出現由規則決定，這裡每一格照著畫。
import * as THREE from 'three';
import { CFG } from './rules/config.mjs';
import { PI, sin, cos, max, min, smooth } from '../core/math.mjs';

const W = CFG.moves.wild;

export function createMarks({ add, glow, flash }) {
  /* ---------- 地面記號：扇形（極光斷、橫掃）、直線（直劈、直刺）、圓（失控的主根） ---------- */
  const sector = (k, color, bands) => {
    const m = CFG.moves[k],
      R = m.reach,
      o = add(
        new THREE.Mesh(
          new THREE.PlaneGeometry(R * 2.1, R * 2.1).rotateX(-PI / 2),
          glow(`void main(){ float r = length(vP), a = abs(atan(vP.x, vP.y)), H = ${((m.half * PI) / 180).toFixed(4)}; if (r > ${(R + 0.1).toFixed(2)} || a > H) discard;
    float line = smoothstep(.12, .03, abs(r - ${R.toFixed(2)})) + smoothstep(.1, .02, (H - a) * r) * .8, front = uP * ${R.toFixed(2)}, head = smoothstep(.7, 0., abs(r - front)), fill = step(r, front) * (.07 + ${bands ? '.1 * pow(.5 + .5 * sin(vP.x * 2.2 + sin(vP.y * .7 + uT) * 2.), 4.)' : '0.'}); gl_FragColor = vec4(uC * (line * (.35 + .65 * uP) + head * .3 + fill) * uA, 1.); }`),
        ),
      );
    o.material.uniforms.uC.value.set(color);
    o.name = 'mark-' + k;
    return o;
  };
  const lane = k => {
    const m = CFG.moves[k],
      L = m.reach,
      w = m.width,
      o = add(
        new THREE.Mesh(
          new THREE.PlaneGeometry(w * 2, L).rotateX(-PI / 2).translate(0, 0, L / 2),
          glow(
            `void main(){ float y = vP.y / ${L.toFixed(2)}, e = smoothstep(.12, .02, ${w.toFixed(2)} - abs(vP.x)); gl_FragColor = vec4(uC * (e * .8 + .1 + .25 * smoothstep(.1, 0., abs(y - uP))) * step(y, uP + .02) * smoothstep(1., .8, y) * uA, 1.); }`,
          ),
        ),
      );
    o.name = 'mark-' + k;
    return o;
  };
  const marks = {
    aurora: sector('aurora', '#6fe3d2', true),
    sweep: sector('sweep', '#dfe9f2'),
    chop: lane('chop'),
    thrust: lane('thrust'),
  };
  const bark = new THREE.MeshStandardMaterial({ color: '#4a3b31', roughness: 0.9, emissive: '#1d5a52', emissiveIntensity: 0.25 });
  const wild = Array.from({ length: 9 }, () => {
    const ring = add(
      new THREE.Mesh(
        new THREE.CircleGeometry(W.reach * 1.08, 40).rotateX(-PI / 2),
        glow(
          `void main(){ float r = length(vP) / ${W.reach.toFixed(2)}, a = atan(vP.x, vP.y), c = smoothstep(.05, .0, abs(fract(a * 1.114 + sin(r * 7.) * .16) - .5) * r) * step(1. - uP * 1.1, r); if (r > 1.04) discard; gl_FragColor = vec4(uC * (smoothstep(.05, .01, abs(r - 1.)) + c * .7 + .06 + uP * .14) * uA, 1.); }`,
        ),
      ),
    );
    ring.material.uniforms.uC.value.set('#ffb38a');
    const cone = new THREE.ConeGeometry(0.085, 1.5, 6, 7).translate(0, 0.75, 0),
      p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = p.getY(i) / 1.5;
      p.setX(i, p.getX(i) + sin(v * 7) * 0.1);
      p.setZ(i, p.getZ(i) - v * v * 0.55 + sin(v * 11) * 0.04);
    }
    cone.computeVertexNormals();
    const spikes = add(new THREE.InstancedMesh(cone, bark, 16)),
      o = new THREE.Object3D();
    for (let i = 0; i < 16; i++) {
      const f = i * 2.4,
        r = i ? 0.3 + (i % 4) * 0.36 : 0;
      o.position.set(sin(f) * r, 0, cos(f) * r);
      o.rotation.set(0, f, ((i % 3) - 1) * 0.2);
      o.scale.setScalar(0.55 + ((i * 37) % 10) * 0.07);
      o.updateMatrix();
      spikes.setMatrixAt(i, o.matrix);
    }
    const slab = add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(W.reach * 0.93, W.reach, 0.3, 9),
        new THREE.MeshStandardMaterial({ color: '#56657a', roughness: 0.85 }),
      ),
    );
    return { ring, spikes, slab };
  });
  // 她起手時記號慢慢亮起來，落劍後淡掉
  function drawMarks(dt, b) {
    for (const k in marks) {
      const m = marks[k],
        winding = b.state === 'tele';
      m.visible = b.move === k && (winding || b.state === 'strike');
      if (!m.visible) continue;
      const at = winding ? b : b.from,
        u = m.material.uniforms;
      m.position.set(at.x, 0.035, at.z);
      m.rotation.y = b.f;
      u.uP.value = smooth((winding ? b.t / b.dur : 1) / 0.8);
      u.uT.value += dt * 3;
      u.uA.value = winding ? min(1, b.t / 0.15) * (flash.calm ? 0.8 : 1) : (1 - b.t / b.dur) * (flash.calm ? 1 : 2);
    }
  }

  // 失控的主根：圈先收緊、石板拱起來，然後樹根竄出來，再縮回去
  function drawWild(list) {
    wild.forEach((o, i) => {
      const w = list[i];
      o.ring.visible = o.slab.visible = !!w;
      o.spikes.visible = !!w?.done;
      if (!w) return;
      const k = min(1, w.t / W.tele),
        after = max(0, w.t - W.tele);
      o.ring.position.set(w.x, 0.2 * k + 0.04, w.z);
      o.ring.material.uniforms.uP.value = k;
      o.ring.material.uniforms.uA.value = w.done ? max(0, 1 - after / 0.5) : min(1, w.t / 0.12);
      o.slab.position.set(w.x, -0.14 + 0.2 * k - after * 0.4, w.z);
      o.slab.rotation.y = i;
      o.spikes.position.set(w.x, 0, w.z);
      o.spikes.scale.y = max(0.001, min(1, after / 0.08) * (1 - smooth((after - 0.35) / 0.35)));
    });
  }

  const draw = (dt, g) => {
    drawMarks(dt, g.boss);
    drawWild(g.wild);
  };
  return { wild, bark, draw };
}
