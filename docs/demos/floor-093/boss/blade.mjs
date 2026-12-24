// 她的劍：沿著劍尖走過的路畫劍光，劍尖碰到石板時拖出火星與刮痕。
import * as THREE from 'three';
import { createSwordTrail } from '../../../shared/sword-trail/sword-trail.js';
import { max, min } from '../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createBlade({ root, camera, phone, cap, arts, sfx, game }) {
  /* ---------- 沿著劍身走的劍光：團長每一次揮劍都有。光還在時是極光青，歸誓之後只剩鋼的白 ---------- */
  const trail = createSwordTrail({
      THREE,
      scene: root,
      camera,
      colors: {
        lit: { color: '#7df0e0', inner: 0.3 }, heavy: { color: '#c9fff6', inner: 0.06 }, bare: { color: '#dfe6ee', inner: 0.35 },
        vow: { color: '#ffe9ee', inner: 0.1 },
      },
      level: phone ? 'phone' : 'full',
    }),
    hilt = V(),
    tip = V(),
    last = V();
  let cutting = false;
  function swing(dt, b) {
    const f = b.fin,
      still = ['wing', 'embrace', 'roots', 'stance'].includes(b.move),
      live =
        (b.state === 'strike' && !still) ||
        (b.state === 'tele' && b.dur - b.t < 0.15 && !still && b.move !== 'petal') ||
        (b.state === 'finale' &&
          ((f.phase === 'swords' && (f.dur - f.t < 0.16 || (f.n % 4 && f.t < 0.12))) ||
            (f.phase === 'gap' && f.t < 0.14) ||
            (f.phase === 'raise' && f.dur - f.t < 0.15) ||
            (['caught', 'sheathe'].includes(f.phase) && f.t < 0.14))) ||
        (b.state === 'oath' && b.t > 1.45 && b.t < 1.8);
    if (live) {
      const s = cap.sword.group;
      s.updateWorldMatrix(true, false);
      hilt.set(0, 0.16, 0).applyMatrix4(s.matrixWorld);
      tip.set(0, cap.sword.tip, 0).applyMatrix4(s.matrixWorld);
      if (!cutting || tip.distanceTo(last) > 0.01)
        trail.sample(hilt, tip, b.bar === 3 ? (b.fin?.phase !== 'done' ? 'vow' : 'bare') : arts.heavy(b.move) ? 'heavy' : 'lit', {
          hand: 0,
        });
      if (b.bar < 3) arts.wake(tip, arts.heavy(b.move));
      last.copy(tip);
      cutting = true;
    } else {
      if (cutting) trail.end(0);
      cutting = false;
      arts.rest();
    }
    trail.update(dt);
    scrape(dt, b);
  }
  // 劍尖碰到石板：刮出霜屑與聲音（拒步的前兆、重劈之後把劍拖回來）
  const point = V(),
    was = V(),
    moved = V();
  let scraped = 0;
  function scrape(dt, b) {
    scraped = max(0, scraped - dt);
    if (!cap.root.visible || b.air || !['tele', 'strike', 'recover', 'dim', 'claim'].includes(b.state)) {
      was.y = 9;
      return;
    }
    const s = cap.sword.group;
    s.updateWorldMatrix(true, false);
    point.set(0, cap.sword.tip, 0).applyMatrix4(s.matrixWorld);
    const v = moved.copy(point).sub(was).length() / max(dt, 0.001),
      touching = point.y < 0.13 && was.y < 0.3;
    was.copy(point);
    if (!touching || v < 1.6 || v > 60) return;
    point.y = 0.04;
    if (Math.random() < dt * 45) arts.frost.throw(point, moved.normalize().multiplyScalar(0.5).setY(0.5), 1);
    if (!scraped) {
      scraped = 0.7;
      sfx('drag', { gain: min(0.5, 0.14 + v * 0.03), rate: 0.85 + Math.random() * 0.25 });
    }
  }
  // 重甲的腳步：每一步踏下都有低音
  cap.onStep = (foot, v) => {
    const b = game()?.boss;
    if (!b || !cap.root.visible || b.air || ['intro', 'freed'].includes(b.state)) return;
    sfx('thud', { gain: min(0.3, 0.07 + v * 0.022), rate: 1.18 + Math.random() * 0.12 });
    if (v > 3) arts.frost.throw(point.set(foot.x, 0.05, foot.z), moved.set(0, 0.5, 0), 1);
  };
  return { swing, trail };
}
