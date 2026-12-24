// 她身邊的花瓣和別的地方一樣密（層主 2026-12-24：團長周圍的櫻花密度比設定高許多）。
// 正式 Demo 把 58% 的花瓣放在她身邊 7 公尺的範圍裡，算下來是庭院其他地方的 19 倍。這裡在花瓣的著色器多一個係數，平常把那一群收掉；
// 落櫻斬的前兆要靠花瓣讀劍，才聚過來一些，劍落下就散。
// 地上的花瓣軌跡（櫻之路）原本不看設定，也照少、中、多減少；底下的光帶不變，所以走位照樣看得清楚。正式 Demo 的檔案不動。
import { ease } from '../../core/math.mjs';

// near：平常留幾成在她身邊；read：讀劍時留幾成；trail：每道軌跡留幾成
export const EVEN = { near: 0, read: 0.3, trail: { low: 0.22, mid: 0.42, high: 0.6 } };

const patch = (material, from, to, uniforms, what) => {
  if (!material.vertexShader.includes(from)) throw new Error(`${what}的著色器改過了，boss/fx/even-petals.mjs 找不到插入點`);
  material.vertexShader = material.vertexShader.replace(from, to);
  Object.assign(material.uniforms, uniforms);
  material.needsUpdate = true;
};

export function createEvenPetals({ air, path }) {
  const uNear = { value: EVEN.near },
    uKeep = { value: EVEN.trail.mid };
  if (air) {
    const rim = 'float rim = smoothstep(1., .86, max(abs(cell.x) / box.x, abs(cell.y) / box.z) * 2.);';
    patch(air.material, 'attribute vec4 aA, aB;', 'attribute vec4 aA, aB; uniform float uNear;', { uNear }, '花瓣');
    patch(
      air.material,
      rim,
      rim + ' if (near) rim *= smoothstep(0., .1, uNear - fract(aA.x * 7.3 + aB.y * 3.1) * .9);',
      {},
      '花瓣',
    );
  }
  if (path) {
    patch(path.material, 'uniform float uTime, uDim, uWin;', 'uniform float uTime, uDim, uWin, uKeep;', { uKeep }, '花瓣軌跡');
    patch(path.material, 'if (born <= 0. || age < 0.)', 'if (born <= 0. || age < 0. || fract(r * 5.7) > uKeep)', {}, '花瓣軌跡');
  }
  return {
    update(dt, g, density) {
      const b = g.boss,
        reading = b.move === 'petal' && b.state === 'tele',
        want = reading ? EVEN.read : EVEN.near;
      uNear.value += (want - uNear.value) * ease(reading ? 7 : 3, dt);
      uKeep.value = EVEN.trail[density] ?? EVEN.trail.mid;
    },
    clear() {
      uNear.value = EVEN.near;
    },
  };
}
