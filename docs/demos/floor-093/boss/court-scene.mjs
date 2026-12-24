// 眠櫻庭的場景：沿用正式 Demo。只改一件事：第四階段開始後，收走的極光要還給天空
import { buildCourtyard as build } from '../scene/court-scene.mjs';
export * from '../scene/court-scene.mjs';
export function buildCourtyard(o) {
  const c = build(o),
    up = c.update;
  c.update = (dt, s) => up.call(c, dt, { ...s, gather: s.gather && !s.boss?.released });
  return c;
}
