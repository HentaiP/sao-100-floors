// 操作的角色一定要在畫面裡。她瞬間換位、從身邊衝過去、跳到空中時，原本的鏡頭還在轉過去，玩家會跑出框
// （層主 2026-12-23：團長放技能時鏡頭偶爾對準她，看不到自己）。放在所有鏡頭動作之後，每格檢查一次。
import * as THREE from 'three';

const { abs, atan, atan2, hypot, max, sign, tan, PI } = Math;
// 玩家的胸口最多能離畫面中心多遠（1 是邊緣）。直式的下半部是手指與按鍵，所以要留多一點
const ROOM = { tall: { side: 0.6, low: 0.52, high: 0.8 }, wide: { side: 0.74, low: 0.64, high: 0.8 } };
const CHEST = 1.05,
  NEAR = 2.6,
  UP = new THREE.Vector3(0, 1, 0);

// 手機右側有藥水、Switch 與攻擊鍵，角色不能躲到按鈕底下
const RIGHT = { tall: 0.4, wide: 0.5 };

export function createFrame({ camera, phone = false }) {
  const at = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  // 把視線往玩家轉「剛好夠」的角度：還在框內就是 0，所以不會突然跳一下
  return {
    keep(p) {
      const shape = camera.aspect < 1 ? 'tall' : 'wide',
        room = ROOM[shape],
        half = tan((camera.fov * PI) / 360);
      // 她從身邊衝過時，鏡頭會跟著掃過玩家身上：至少離 NEAR 公尺
      const dx = camera.position.x - p.x,
        dz = camera.position.z - p.z,
        d = hypot(dx, dz);
      if (d < NEAR) {
        at.set(0, 0, 1).applyQuaternion(camera.quaternion);
        const b = hypot(at.x, at.z) || 1,
          k = d > 0.3 ? 1 / d : 0,
          x = k ? dx * k : at.x / b,
          z = k ? dz * k : at.z / b;
        camera.position.x = p.x + x * NEAR;
        camera.position.z = p.z + z * NEAR;
      }
      // 轉了上下，左右也會跟著偏，所以算到兩邊都在框內為止
      let moved = 0;
      for (let i = 0; i < 4; i++) {
        camera.updateMatrixWorld();
        at.set(p.x, CHEST, p.z).applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
        const side = atan2(at.x, -at.z),
          most = atan((side > 0 && phone ? RIGHT[shape] : room.side) * half * camera.aspect),
          yaw = abs(side) > most ? side - sign(side) * most : 0;
        if (yaw) camera.quaternion.premultiply(turn.setFromAxisAngle(UP, -yaw));
        camera.updateMatrixWorld();
        at.set(p.x, CHEST, p.z).applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
        const rise = atan2(at.y, max(-at.z, 0.001)),
          low = -atan(room.low * half),
          high = atan(room.high * half),
          pitch = rise < low ? rise - low : rise > high ? rise - high : 0;
        if (pitch) camera.rotateX(pitch);
        moved += abs(yaw) + abs(pitch);
        if (abs(yaw) + abs(pitch) < 0.002) break;
      }
      camera.updateMatrixWorld();
      return moved;
    },
  };
}
