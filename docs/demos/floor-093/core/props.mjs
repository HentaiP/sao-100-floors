// 揮劍打到東西的反應（層內共用）：櫻樹落花、黑鋼迸火星、石碑只有悶響。沒有東西會被打壞。
// list：[{ x, z, r, kind: 'tree' | 'steel' | 'stone', top }]。r 是東西的半徑，top 是落花的高度
import { sin, cos, hypot, atan2, abs, wrap } from './math.mjs';
const REACH = 1.75,
  SIDE = 1.25; // 劍搆得到的距離（從東西的表面算起）、左右各幾弧度
export function struck(p, from, CFG) {
  // 這一格有沒有劃過命中的時間點
  const hits =
    p.state === 'skill' ? CFG.skills[p.skill].hits.map(h => h[0]) : p.state === 'attack' ? [CFG.attack.combo[p.combo].hit] : [];
  return hits.some(t => from < t && p.t >= t);
}
export function nearest(list, p) {
  let best = null,
    d0 = 99;
  for (const o of list) {
    const d = hypot(o.x - p.x, o.z - p.z) - o.r;
    if (d < REACH && d < d0 && abs(wrap(atan2(o.x - p.x, o.z - p.z) - p.f)) < SIDE) {
      best = o;
      d0 = d;
    }
  }
  return best;
}
export function createProps({ list, CFG, fx, arc, sfx, height, calm }) {
  let key = '',
    from = 0;
  return {
    list,
    last: null,
    update(p, locked) {
      const k = p.state + (p.skill ?? '') + (p.combo ?? '');
      if (k !== key || p.t < from) {
        key = k;
        from = 0;
      }
      const hit = struck(p, from, CFG);
      from = p.t;
      if (!hit || locked) return;
      const o = nearest(list, p);
      if (!o) return;
      this.last = o.kind;
      o.hit?.(p);
      const a = atan2(p.x - o.x, p.z - o.z),
        x = o.x + sin(a) * o.r,
        z = o.z + cos(a) * o.r,
        y = height(p.x, p.z),
        heavy = p.state === 'skill';
      if (o.kind === 'tree') {
        sfx('petal', { gain: 0.55 });
        sfx('chop', { gain: 0.3, rate: 0.7 });
        arc.shower(x, y + (o.top ?? 2.7), z, heavy ? 34 : 18);
      } else if (o.kind === 'steel') {
        sfx('guard', { gain: 0.55, rate: heavy ? 0.85 : 1.1 });
        fx.spark(x, y + 1.2, z, '#ffd9a0', (heavy ? 1.3 : 0.8) * (calm() ? 0.6 : 1));
      } else {
        sfx('block', { gain: 0.5, rate: 0.8 });
        fx.spark(x, y + 1.1, z, '#7d8ba0', 0.5);
      }
    },
  };
}
