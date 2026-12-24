// 劍技的劍光（層內共用）。用上游的共用劍光（docs/shared/sword-trail，S33）沿著劍身實際走過的路畫，
// 取代固定形狀的弧光，劍光因此一定貼著劍。這裡只決定什麼時候畫、什麼顏色、命中時的斬痕。
// 動作與軌跡依 systems/skills/sword-skills/ 的規格；不使用官方素材。
import * as THREE from 'three';
import { createSwordTrail } from '../../../shared/sword-trail/sword-trail.js';
import { createStrikeFx, arcOf } from './strike-fx.mjs';
import { sin, cos, PI } from './math.mjs';

const COLORS = {
  plain: { color: '#c4d6ee', inner: 0.45 }, slant: { color: '#c3dcff', inner: 0.25 },
  sonic_leap: { color: '#a8e6ff', inner: 0.2 }, vertical_arc: { color: '#6fb4ff', inner: 0.2 },
  horizontal_square: { color: '#4fa8ff', inner: 0.12 },
};
// 每一下命中時地面的反應：0 沒有，數字越大塵越多、裂得越大。第三式直劈、落地、最後的迴旋才有
const GROUND = { plain: [0, 0, 0.7], slant: [0], sonic_leap: [1.5], vertical_arc: [1, 0], horizontal_square: [0, 0, 0, 1.2] };
export const LIGHT = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, v.color]));

// 被劍帶起來的花瓣：沿著劍尖走的方向飛出去再飄落。一次繪製。tint：花瓣根部與尖端的顏色
export function petalWake(scene, n, tint = ['.95, .62, .72', '1., .86, .9']) {
  const g = new THREE.InstancedBufferGeometry(),
    base = new THREE.PlaneGeometry(0.07, 0.1, 1, 2),
    A = (k, name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('uv', base.attributes.uv);
  const P = A(4, 'aP'),
    D = A(4, 'aV');
  for (let i = 0; i < n; i++) P.array[i * 4 + 3] = -99;
  g.instanceCount = n; // aP：起點與出生時間；aV：速度與亂數
  const u = { uT: { value: 0 } },
    m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
      vertexShader: `attribute vec4 aP, aV; uniform float uT; varying float vA; varying vec2 vU; void main(){ float t = uT - aP.w, l = .75 + aV.w * .6; vA = t < 0. || t > l ? 0. : smoothstep(l, l * .45, t); vU = uv; if (vA <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec3 c = aP.xyz + aV.xyz * (1. - exp(-t * 4.2)) / 4.2 + vec3(sin(t * 5. + aV.w * 40.) * .07, -.55 * t * t, 0.); float a = aV.w * 40. + t * (5. + aV.w * 9.), b = a * .7; vec3 q = position; q = vec3(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a), 0.); q = vec3(q.x, q.y * cos(b), q.y * sin(b)); gl_Position = projectionMatrix * viewMatrix * vec4(c + q, 1.); }`,
      fragmentShader: `varying float vA; varying vec2 vU; void main(){ vec2 p = vU * 2. - 1.; float e = 1. - smoothstep(.75, 1., length(vec2(p.x * (1.25 - p.y * .35), p.y))); if (e * vA < .02) discard; gl_FragColor = vec4(mix(vec3(${tint[0]}), vec3(${tint[1]}), vU.y), e * vA * .95); }`,
    });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.name = 'skill.petals';
  scene.add(o);
  let i = 0,
    dirty = false;
  return {
    throw(at, way, k) {
      for (let j = 0; j < k; j++, i = (i + 1) % n) {
        const r = () => Math.random() * 2 - 1;
        P.array.set([at.x + r() * 0.12, at.y + r() * 0.12, at.z + r() * 0.12, u.uT.value], i * 4);
        D.array.set([way.x * 3.4 + r() * 0.7, way.y * 2.4 + 0.5 + r() * 0.5, way.z * 3.4 + r() * 0.7, Math.random()], i * 4);
      }
      dirty = true;
    },
    update(dt) {
      u.uT.value += dt;
      if (dirty) {
        P.needsUpdate = D.needsUpdate = true;
        dirty = false;
      }
    },
    dispose() {
      o.removeFromParent();
      g.dispose();
      base.dispose();
      m.dispose();
    },
  };
}

export function createSkillFx({ scene, camera, CFG, phone = false, calm = () => false }) {
  const strikes = createStrikeFx({ root: scene, phone, name: 'skill' });
  let last = { state: '', t: 0 };
  const trail = createSwordTrail({ THREE, scene, camera, colors: COLORS, level: phone ? 'phone' : 'full' });
  const petals = petalWake(scene, phone ? 60 : 140),
    dir = new THREE.Vector3();
  const hilt = new THREE.Vector3(),
    tip = new THREE.Vector3(),
    prev = new THREE.Vector3(),
    way = new THREE.Vector3(),
    out = new THREE.Vector3(),
    at = new THREE.Vector3();
  let on = false,
    key = '',
    fresh = true;
  const foot = { x: 0, z: 0, d: 0, ok: false };
  // 劍正在揮的時間：命中前 .13 秒到命中後 .1 秒。中間收劍的動作不留劍光
  const swinging = p => {
    const hits =
      p.state === 'skill'
        ? CFG.skills[p.skill].hits.map(h => h[0])
        : p.state === 'attack'
          ? [CFG.attack.combo[p.combo].hit]
          : null;
    if (!hits) return null;
    const lead = p.state === 'skill' ? 0.13 : 0.16,
      i = hits.findIndex(t => p.t > t - lead && p.t < t + 0.1);
    return i < 0 ? null : (p.state === 'skill' ? p.skill : 'plain') + i;
  };
  // 命中的那一格放弧光，形狀由劍尖當下的方向決定；音速衝擊蹬地與落地各揚一次塵
  function arcs(p, body) {
    const skill = p.state === 'skill',
      key = skill ? p.skill : p.state === 'attack' ? 'plain' : null,
      was = last.state === p.state && p.t >= last.t ? last.t : 0;
    last = { state: p.state, t: p.t };
    if (!key) return;
    const y = body.root.position.y,
      color = COLORS[key].color,
      soft = calm() ? 0.6 : 1,
      hits = skill ? CFG.skills[key].hits.map(h => h[0]) : [CFG.attack.combo[p.combo].hit];
    if (skill && CFG.skills[key].leap && was < CFG.skills[key].from && p.t >= CFG.skills[key].from) {
      strikes.dust({ x: p.x, y, z: p.z, size: 1.5, power: 0.8 });
      strikes.crack({ x: p.x, z: p.z, y: y + 0.03, size: 0.8, color, power: 0.5 });
    }
    hits.forEach((t, i) => {
      if (was >= t || p.t < t) return;
      const whirl = key === 'horizontal_square' && i === 3;
      if (way.lengthSq() > 1e-6)
        strikes.slash({
          ...arcOf(p, tip, way),
          half: whirl ? PI * 0.9 : 1.3,
          inner: 0.5,
          color,
          ink: skill ? 0.45 : 0.15,
          power: (skill ? 0.75 : 0.3) * soft,
        });
      const g = GROUND[key][skill ? i : p.combo];
      if (!g) return;
      const q = whirl ? { x: p.x, z: p.z } : { x: tip.x, z: tip.z };
      strikes.dust({ ...q, y, size: 1.1 + g * 0.7, power: skill ? 0.8 : 0.5 });
      if (skill && !whirl) strikes.crack({ ...q, y: y + 0.03, f: p.f, size: 0.55 + g * 0.4, color, power: 0.6 });
    });
  }
  return {
    strikes,
    // 每格在 body.update() 之後呼叫；body 是玩家的人形
    update(dt, p, body) {
      const now = swinging(p);
      if (now) {
        if (now !== key && on) trail.end(0);
        body.root.updateWorldMatrix(true, true);
        const g = body.sword.group;
        hilt.set(0, 0.12, 0).applyMatrix4(g.matrixWorld);
        tip.set(0, body.sword.tip, 0).applyMatrix4(g.matrixWorld);
        // 劍停在對手身上的那一格幾乎不動，揮的方向沿用上一格的，弧光才不會歪掉
        const went = fresh ? 0 : tip.distanceTo(prev);
        if (went > 0.1) way.copy(tip).sub(prev);
        if (went > 0.05 && p.state === 'skill')
          petals.throw(tip, dir.copy(tip).sub(prev).normalize(), Math.min(phone ? 2 : 4, 1 + Math.floor(went * 7)));
        prev.copy(tip);
        fresh = false;
        trail.sample(hilt, tip, p.state === 'skill' ? p.skill : 'plain', { hand: 0 });
        on = true;
      } else {
        if (on) trail.end(0);
        on = false;
        fresh = true;
      }
      arcs(p, body);
      strikes.update(dt);
      // 跑步與閃避踢起地上的花瓣。走路不會
      const r = body.root.position,
        dx = r.x - foot.x,
        dz = r.z - foot.z,
        d = Math.hypot(dx, dz),
        v = dt > 0 ? d / dt : 0;
      if (foot.ok && d < 1 && (v > 5.6 || p.state === 'dodge')) {
        foot.d += d;
        if (foot.d > (p.state === 'dodge' ? 0.3 : 0.85)) {
          foot.d = 0;
          petals.throw(
            at.set(r.x, r.y + 0.08, r.z),
            dir.set((-dx / d) * 0.12, 0.5, (-dz / d) * 0.12),
            phone ? 1 : p.state === 'dodge' ? 3 : 2,
          );
        }
      }
      foot.x = r.x;
      foot.z = r.z;
      foot.ok = true;
      key = now;
      trail.update(dt);
      petals.update(dt);
    },
    // 打中：在兩人之間留下順著劍勢的斬痕。heavy 多一圈光環
    // 劍尖最後走的方向（野獸挨打時，頭往這邊甩）
    way,
    hit(e, p, y, look, heavy) {
      const f = Math.atan2(p.x - e.x, p.z - e.z);
      out.set(sin(f), 0.25, cos(f));
      at.set(e.x + sin(f) * 0.35, y + 1.15, e.z + cos(f) * 0.35);
      if (way.lengthSq() < 1e-6) way.set(cos(f), -0.4, -sin(f));
      trail.mark(at, way, heavy, look, out);
    },
    // 從樹冠落下來
    shower(x, y, z, n) {
      for (let i = 0; i < (phone ? n / 2 : n); i++)
        petals.throw(
          at.set(x + (Math.random() - 0.5) * 2.6, y - Math.random() * 1.3, z + (Math.random() - 0.5) * 2.6),
          dir.set(0, -0.3, 0),
          1,
        );
    },
    clear() {
      strikes.clear();
      trail.clear();
      on = false;
      foot.ok = false;
      fresh = true;
      key = '';
    },
    dispose() {
      strikes.dispose();
      trail.dispose();
      petals.dispose();
    },
    calls: trail.drawCalls,
  };
}
