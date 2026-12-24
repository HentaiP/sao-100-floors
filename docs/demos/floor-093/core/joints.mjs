// 關節（層內共用）。正式 Demo 的骨架算完之後，這裡把手臂重算一次，並補上腳掌的滾動（層主 2026-12-23：揮劍、走路時關節不順）。
//   手肘：朝向跟著胸口轉，並記得上一格在哪一側。原本朝向固定，身體一轉手肘就翻面。
//   打直：快伸到底時慢慢趨近，不會卡一下。
//   手腕：劍和前臂成一直線時，沿用上一格的握法，不會突然轉半圈。左手慢半拍，跟著前臂甩。
//   腳掌：落地前腳尖翹起，腳跟先著地。
import * as THREE from 'three';
import { exp, sqrt, max, clamp, smooth, ease, sin } from './math.mjs';

const UP = 0.265,
  LOW = 0.25, // 上臂與前臂的長度，和骨架相同
  SOFT = 0.055; // 離打直還有多遠就開始放慢（公尺）
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = () => new THREE.Quaternion();

// 手想伸到 d 公尺遠，實際伸多遠：一路順順地趨近全長，永遠不會真的打直
export const softReach = (d, all = UP + LOW, soft = SOFT) => (d <= all - soft ? d : all - soft * exp(-(d - (all - soft)) / soft));

export function createJoints(f) {
  const { bones: B, now: P, S } = f,
    qC = Q(),
    qS = Q(),
    qU = Q(),
    qL = Q(),
    qH = Q(),
    q = Q(),
    pC = V(),
    n = V(),
    pole = V(),
    side = V(),
    mid = V(),
    end = V(),
    hinge = V(),
    u = V(),
    l = V(),
    x = V(),
    y = V(),
    z = V(),
    w = V(),
    m = new THREE.Matrix4();
  const arm = s => ({ s, name: s > 0 ? 'Left' : 'Right', was: V(), grip: V(), hand: Q(), fresh: true }),
    arms = [arm(1), arm(-1)];
  // 骨頭的 -y 指向 d，x 是彎折的軸
  const basis = (out, d, axis) => {
    y.copy(d).negate();
    x.copy(axis).addScaledVector(y, -axis.dot(y)).normalize();
    z.crossVectors(x, y);
    return out.setFromRotationMatrix(m.makeBasis(x, y, z));
  };
  const local = (bone, parent, world) => bone.quaternion.copy(q.copy(parent).invert().multiply(world));

  function reach(a, dt) {
    const R = a.s < 0,
      br = sin(S.t * 1.4) * 0.004,
      from = w
        .set(a.s * (f.shoulder ?? 0.178), 0.185, -0.005)
        .applyQuaternion(qC)
        .add(pC);
    n.set(R ? P.rx : P.lx, (R ? P.ry : P.ly) + br, R ? P.rz : P.lz).sub(from);
    const D = clamp(softReach(n.length()), 0.14, UP + LOW - 0.002);
    n.normalize();
    pole
      .set(a.s * (0.75 + (R ? P.re : P.le)), -0.55, -0.6)
      .normalize()
      .applyQuaternion(qC);
    side.copy(pole).addScaledVector(n, -pole.dot(n));
    // 手的方向和手肘朝向快重疊時，算出來的那一側不可靠：越不可靠，越相信上一格
    const sure = smooth(side.length() / 0.55);
    if (side.lengthSq() < 1e-6) side.set(0, 0, -1);
    side.normalize();
    if (!a.fresh) {
      const old = mid.copy(a.was).applyQuaternion(qC);
      old.addScaledVector(n, -old.dot(n));
      if (old.lengthSq() > 1e-6) {
        side.lerp(old.normalize(), 1 - ease(5 + 27 * sure, dt));
        side.addScaledVector(n, -side.dot(n));
        if (side.lengthSq() < 1e-6) side.copy(old);
        side.normalize();
      }
    }
    a.was.copy(side).applyQuaternion(q.copy(qC).invert());
    const c = (UP * UP + D * D - LOW * LOW) / (2 * UP * D);
    mid
      .copy(from)
      .addScaledVector(n, UP * c)
      .addScaledVector(side, UP * sqrt(max(0, 1 - c * c)));
    end.copy(from).addScaledVector(n, D);
    hinge.crossVectors(n, side);
    u.subVectors(mid, from).normalize();
    l.subVectors(end, mid).normalize();
    basis(qU, u, hinge);
    basis(qL, l, hinge);
    local(B[a.name + 'Arm'], qC, qU);
    local(B[a.name + 'ForeArm'], qU, qL);
    if (R) {
      z.set(P.dx, P.dy, P.dz).normalize();
      y.copy(l).addScaledVector(z, -l.dot(z)).negate();
      const firm = smooth(y.length() / 0.5);
      if (a.fresh) a.grip.copy(y.lengthSq() > 1e-5 ? y : hinge);
      // 上一格的握法，轉到垂直於現在的劍
      a.grip.addScaledVector(z, -a.grip.dot(z));
      if (a.grip.lengthSq() < 1e-5) a.grip.crossVectors(hinge, z);
      a.grip.normalize();
      if (y.lengthSq() > 1e-6) a.grip.lerp(y.normalize(), ease(4 + 34 * firm, dt));
      a.grip.addScaledVector(z, -a.grip.dot(z)).normalize();
      y.copy(a.grip);
      x.crossVectors(y, z);
      qH.setFromRotationMatrix(m.makeBasis(x, y, z));
      local(B.RightHand, qL, qH);
    } else {
      // 放鬆的手：慢半拍跟上前臂，最多落後約 35 度
      qH.copy(qL);
      if (a.fresh) a.hand.copy(qH);
      a.hand.slerp(qH, ease(17, dt));
      const lag = a.hand.angleTo(qH);
      if (lag > 0.6) a.hand.slerp(qH, 1 - 0.6 / lag);
      local(B.LeftHand, qL, a.hand);
      B.LeftHand.rotateX(-0.12);
    }
    a.fresh = false;
  }

  return {
    reset() {
      for (const a of arms) a.fresh = true;
    },
    // toe：兩腳腳尖翹起的角度（弧度），由 motion.mjs 依步態給
    update(dt, toe) {
      if (!B.RightHand) return;
      const H = B.Hips;
      qS.copy(H.quaternion).multiply(B.Spine.quaternion);
      qC.copy(qS).multiply(B.Chest.quaternion);
      pC.set(0, 0.09, 0).applyQuaternion(H.quaternion).add(H.position);
      pC.add(w.set(0, 0.18, 0).applyQuaternion(qS));
      for (const a of arms) reach(a, dt);
      B.LeftFoot.rotateX(-toe[0]);
      B.RightFoot.rotateX(-toe[1]);
    },
  };
}
