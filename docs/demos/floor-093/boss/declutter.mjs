// 收掉正式 Demo 原本平塗的落劍效果與光輪（已經換成 weight.mjs 與 core/clash.mjs）。正式檔案不動，只在畫面上藏起來或調暗。
import { CFG } from './rules/config.mjs';
import { softTrail } from '../core/fx.mjs';

export function createDeclutter({ root, wild, bark, game }) {
  // 正式 Demo 原本的落劍效果是平塗的亮片，已經換成 weight.mjs 的弧光與地裂。這裡找出舊的那幾個收掉或調暗，檔案不動
  const old = { hide: [], dim: [], flash: [], sparks: [] },
    near_ = (a, b) => Math.abs(a - b) < 0.01;
  root.traverse(o => {
    const q = o.geometry?.parameters,
      m = o.material?.uniforms,
      type = o.geometry?.type;
    if (!q) return;
    if (type === 'RingGeometry' && [2.1, 1.9, 2, 1.5, 1.4].includes(q.outerRadius)) old.hide.push(o); // 團長、分身、玩家與隊友的弧
    if (
      type === 'PlaneGeometry' &&
      m?.uC &&
      ((near_(q.width, 5.4) && near_(q.height, 0.2)) ||
        (near_(q.width, 1) && near_(q.height, 0.9) && m.uC.value.getHexString() === '7df0e0'))
    )
      old.hide.push(o); // 落櫻斬的橫槓、掠翼突刺的拖影
    // 音速衝擊的拖影：換成細的風痕
    else if (type === 'PlaneGeometry' && near_(q.width, 1) && near_(q.height, 0.9) && m?.uC?.value.getHexString() === '60c8ff')
      softTrail(o);
    if (
      type === 'PlaneGeometry' &&
      m?.uP &&
      m.uA &&
      !m.uS &&
      [CFG.moves.refuse.reach * 2.2, CFG.moves.wing.width * 2, CFG.moves.dash.width * 2].some(w => near_(q.width, w))
    )
      old.dim.push(o); // 拒步、翼壓、掠翼突刺的地面記號
    if (type === 'PlaneGeometry' && q.width === 1 && q.height === 1 && m?.uT && m.uA && m.uC && Object.keys(m).length === 3)
      old.sparks.push(o); // 格擋、彈反、打中時的光輪
    if (m?.uF && !m.uP && !m.uS && near_(q.width ?? 0, CFG.moves.roots.reach * 2.04)) old.flash.push(o); // 根潮的石板
    // 竄出來的圓錐換成彎的樹根
    if (type === 'ConeGeometry' && o.isInstancedMesh && near_(q.radius, 0.17) && near_(q.height, 1.7)) {
      o.geometry = wild[0].spikes.geometry.clone().scale(1.5, 1.15, 1.5);
      o.material = bark;
    }
  });
  const hush = () => {
    const hit = game().boss.state === 'strike';
    for (const o of old.hide) o.visible = false;
    for (const o of old.flash) o.material.uniforms.uF.value *= 0.25;
    if (hit)
      for (const o of old.dim) {
        o.material.uniforms.uA.value *= 0.42;
        if (o.material.uniforms.uF) o.material.uniforms.uF.value *= 0.12;
      }
  };
  return { old, hush };
}
