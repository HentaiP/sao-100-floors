// 她化成花瓣，在庭院中央重新聚起來（第四階段開始前，斬斷主根之後）。層主 2026-12-23 的點子：以前她得跑回中央，看起來像橫著奔跑。
//   花瓣聚到她身上，變成櫻花分身的樣子 → 分身散開 → 空中的櫻花與天上的極光往中央收 → 先聚成分身，花瓣剝落，底下是她。
// 這裡管她的身體與落花；往中央捲的櫻花和垂下來的極光在 flower-fall.mjs。時間在 config.mjs 的 FINALE.reform，換位置的規則在 finale.mjs。
import { FINALE } from '../rules/config.mjs';
import { captainPose } from '../poses/poses.mjs';
import { PI, smooth } from '../../core/math.mjs';

const R = FINALE.reform,
  PINK = '#f2c3d0';
const part = (t, from, to) => smooth((t - from) / (to - from));

export function createReform({ double, strikes, flash, sfx }) {
  let on = false;
  const petals = (x, z, size, up) => {
    for (const [k, delay] of [
      [1, 0],
      [0.7, 0.12],
    ])
      strikes.chips({ x, z, y: 0.5, kind: 'petal', size: size * k, up: up * k, spread: PI, color: PINK, delay });
  };
  return {
    get on() {
      return on;
    },
    away(x, z) {
      petals(x, z, 3.4, 1.5);
      sfx('scatter', { gain: 0.8, rate: 0.7 });
      sfx('petal', { gain: 0.7, rate: 0.7 });
    },
    back(x, z) {
      petals(x, z, 4.2, 1.1);
      strikes.dust({ x, z, size: 2.8, color: '#c9b4c6', power: 0.4 });
      sfx('wing', { gain: 0.5, rate: 0.8 });
      sfx('glint', { gain: 0.5, rate: 0.8 });
      if (!flash.calm) sfx('salute', { gain: 0.35, rate: 0.8 });
    },
    update(dt, g) {
      const b = g.boss,
        t = b.t,
        now = b.state === 'oath' && t > R.cover && t < R.clear;
      if (now !== on) {
        on = now;
        double.show(now);
        if (now) {
          double.wear('petal');
          double.body.reset();
        }
      }
      if (!now) return;
      const left =
        t < R.gone
          ? 1 - part(t, R.cover, R.gone)
          : t < R.form
            ? part(t, R.gone, R.move)
            : t < R.back
              ? 1 - part(t, R.form, R.back)
              : part(t, R.back, R.clear); // 0 完整，1 散盡
      double.set(left);
      double.show(left < 0.985);
      double.place(b.x, b.z, b.f);
      double.body.pose(...captainPose(b), dt);
      double.body.update(dt, { phase: 1 });
    },
    clear() {
      on = false;
      double.show(false);
    },
  };
}
