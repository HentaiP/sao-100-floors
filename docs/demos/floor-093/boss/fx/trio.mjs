// 三人小隊的畫面：第二名隊友（Corin）的身體、纏住她的樹根，以及單挑時封住兩名隊友的光。
// 正式 Demo 的庭院只畫一名隊友，所以這裡另外畫一個。規則在 crew.mjs，這裡只讀。
import * as THREE from 'three';
import { CFG } from '../rules/config.mjs';
import { createFighter } from '../../core/fighter.mjs';
import { fighterPose } from '../../core/poses.mjs';
import { MIST } from '../../core/aurora.mjs';
import { arcOf } from '../../core/strike-fx.mjs';
import { sin, cos, PI, min, max, hypot, smooth, ease, atan2 } from '../../core/math.mjs';

// 隊友揮劍的光：都是暖色，和她的青綠、殘影的紫、玩家的藍分得開。形狀由劍尖當下的方向決定
const COLOR = { ally: '#ffe3c2', ally2: '#ffc08a' };

export function createTrio({ root, env, mate, strikes, phone = false, flash }) {
  const blades = {},
    tip = new THREE.Vector3();
  // 每格記住劍尖；命中的那一格（a.cuts 加一），直直往前送的是刺，其餘是砍
  function swing(a, body) {
    const q = (blades[a.who] ??= { tip: new THREE.Vector3(), way: new THREE.Vector3(), cuts: 0 }),
      g = body.sword.group;
    g.updateWorldMatrix(true, false);
    tip.set(0, body.sword.tip, 0).applyMatrix4(g.matrixWorld);
    q.way.subVectors(tip, q.tip);
    q.tip.copy(tip);
    const n = a.cuts ?? 0,
      hit = n > q.cuts;
    q.cuts = n;
    if (!hit || q.way.lengthSq() < 1e-6 || q.way.lengthSq() > 4) return;
    const forward = (q.way.x * sin(a.f) + q.way.z * cos(a.f)) / q.way.length(),
      color = COLOR[a.who],
      power = flash.calm ? 0.4 : 0.6;
    if (forward > 0.75)
      strikes.lance({
        x: a.x, z: a.z, f: a.f, y: tip.y,
        reach: hypot(tip.x - a.x, tip.z - a.z) + 0.5,
        width: 0.3,
        color,
        ink: 0.35,
        power,
      });
    else strikes.slash({ ...arcOf(a, tip, q.way), half: 1.25, inner: 0.5, color, ink: 0.3, power });
  }
  const kin = createFighter({ role: 'ally2', env });
  root.add(kin.root, kin.world);
  const blob = mate?.root.children.find(o => o.isMesh && o.renderOrder === -1);
  if (blob) {
    const s = blob.clone();
    kin.root.add(s);
  }
  const bark = new THREE.MeshStandardMaterial({
      color: '#3b312b', roughness: 0.85, emissive: '#1d5a52', emissiveIntensity: 0.35,
    }),
    own = [];
  const mesh = (g, m, parent) => {
    const o = new THREE.Mesh(g, m);
    parent.add(o);
    own.push(o);
    return o;
  };
  // 被纏住：細根從地面繞上胸口
  const coil = new THREE.Group();
  coil.visible = false;
  root.add(coil);
  for (let i = 0; i < 6; i++) {
    const h = 0.72 + ((i * 37) % 10) * 0.045,
      turn = (i % 2 ? 1 : -1) * (1.5 + (i % 3) * 0.35),
      pts = Array.from({ length: 26 }, (_, j) => {
        const v = j / 25,
          r = 0.95 * (1 - smooth(v * 4)) + 0.29 - 0.05 * sin(v * PI) + 0.02 * sin(j * 1.7 + i),
          a = (i / 6) * PI * 2 + 2 + turn * PI * 2 * v;
        return new THREE.Vector3(sin(a) * r, 0.03 + h * 1.15 * smooth(v * 1.05) * v ** 0.4, cos(a) * r);
      });
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.024 - (i % 3) * 0.005, 5), bark, coil);
  }
  // 單挑時的封：一圈光幕罩住睡著與被纏住的人，看得出現在砍不斷
  const tube = new THREE.CylinderGeometry(1, 1, 1, phone ? 20 : 32, 1, true).translate(0, 0.5, 0),
    seal = () => {
      const m = new THREE.Mesh(
        tube,
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
          uniforms: { uT: { value: 0 }, uA: { value: 0 } },
          vertexShader:
            'varying vec3 vP; varying float vF; void main(){ vP = position; vec4 e = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * vec3(position.x, 0., position.z)), normalize(e.xyz))); gl_Position = projectionMatrix * e; }',
          fragmentShader: `uniform float uT, uA; varying vec3 vP; varying float vF; ${MIST} void main(){ float a = atan(vP.x, vP.z), b = atan(-vP.x, -vP.z); vec4 p = mist(a * 1.7, vP.y * .92, 2.7, uT * 1.6), q = mist(b * 1.7 + 30., vP.y * .92, 6.1, uT * 1.6); float glow = exp(-vP.y * vP.y * 5.) * .22; gl_FragColor = vec4((mix(q.rgb * q.a, p.rgb * p.a, smoothstep(2.7, 1.7, abs(a))) * 1.05 + vec3(.22, .3, .72) * glow) * uA * smoothstep(1., .5, vP.y) * smoothstep(.08, .8, vF), 1.); }`,
        }),
      );
      m.scale.set(1.6, 2.9, 1.6);
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 3;
      m.name = 'duel-seal';
      root.add(m);
      return m;
    },
    seals = [seal(), seal()];
  let clock = 0;
  return {
    kin,
    update(dt, g) {
      clock += dt;
      const a = g.ally2,
        b = g.boss;
      kin.root.position.set(a.x, a.state === 'gone' && !a.dead ? -min(3, a.t - CFG.sleep.time) : 0, a.z);
      kin.root.rotation.y += atan2(sin(a.f - kin.root.rotation.y), cos(a.f - kin.root.rotation.y)) * ease(20, dt);
      const [o, rate] = fighterPose(a, b, CFG);
      kin.pose(o, rate, dt);
      kin.update(dt);
      kin.hero?.sleep(a.state === 'sleep' ? 1 : 0);
      kin.root.visible = !a.dead;
      if (mate) swing(g.ally, mate);
      swing(a, kin);
      coil.visible = a.state === 'bound';
      if (coil.visible) {
        coil.position.set(a.x, 0, a.z);
        coil.rotation.y = a.f;
        const left = a.sealed ? 1 : 0.35 + (0.65 * a.rootHp) / a.rootMax;
        coil.children.forEach((m, i) => {
          m.visible = i < left * 6;
          m.geometry.setDrawRange(0, Math.floor(60 * smooth((a.t - i * 0.03) / 0.4)) * 30);
        });
      }
      [g.ally, g.ally2].forEach((q, i) => {
        const m = seals[i],
          u = m.material.uniforms;
        u.uA.value += ((q.sealed ? 1 : 0) - u.uA.value) * ease(q.sealed ? 3 : 6, dt);
        m.visible = u.uA.value > 0.01;
        if (m.visible) {
          m.position.set(q.x, 0, q.z);
          u.uT.value = clock;
          m.scale.y = 2.7 * (0.4 + 0.6 * u.uA.value);
        }
      });
    },
    reset() {
      for (const k in blades) blades[k].cuts = 0;
      kin.reset();
      coil.visible = false;
      for (const m of seals) {
        m.visible = false;
        m.material.uniforms.uA.value = 0;
      }
    },
    dispose() {
      kin.dispose();
      for (const o of own) o.geometry.dispose();
      bark.dispose();
      tube.dispose();
      for (const m of seals) m.material.dispose();
      void flash;
      void max;
      void cos;
    },
  };
}
