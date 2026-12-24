// 地面攻擊預警的範圍計算，不需要 three.js。畫面和傷害判定用同一份範圍，看到的就是會打到的。
// 範圍 area：{ x, z, radius, facing, halfAngle }，長度為公尺，角度為弧度。
//   facing     攻擊方向，0 朝 +z、π/2 朝 +x，等於 Math.atan2(dx, dz)
//   halfAngle  扇形中線到一側的角度；省略或 ≥ π 為圓形
export const LAND_TIME = .15, CANCEL_TIME = .12;
// 浮點誤差的容差（公尺與弧度），讓邊線上的點左右兩側結果相同。
const EDGE = 1e-9;

const number = (value, name) => {
  if (!Number.isFinite(value)) throw new TypeError(`ground-warn: ${name} must be a finite number`);
  return value;
};

export function resolveArea({ x, y = 0, z, radius, facing = 0, halfAngle = Math.PI }) {
  const area = { x: number(x, 'x'), y: number(y, 'y'), z: number(z, 'z'), radius: number(radius, 'radius'), facing: number(facing, 'facing'), halfAngle: Math.min(Math.PI, number(halfAngle, 'halfAngle')) };
  if (area.radius <= 0 || area.halfAngle <= 0) throw new RangeError('ground-warn: radius and halfAngle must be above 0');
  return area;
}

// 點 (x, z) 是否在範圍內，邊界算在內。樓層的傷害判定可以直接用它。
export function covers(area, x, z) {
  const { radius, facing = 0, halfAngle = Math.PI } = area, dx = x - area.x, dz = z - area.z;
  if (Math.hypot(dx, dz) > radius + EDGE) return false;
  if (halfAngle >= Math.PI || (dx === 0 && dz === 0)) return true;
  const turn = Math.atan2(dx, dz) - facing;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= halfAngle + EDGE;
}
