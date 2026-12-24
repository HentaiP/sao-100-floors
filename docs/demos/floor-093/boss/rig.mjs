// 打鬥時的鏡頭站在哪裡、看著哪裡（不含過場）。方向由 steady.mjs 慢慢轉，這裡決定遠近、高低與俯仰。
// 她要衝過來、飛到旁邊之前先退後抬高：兩個人都在畫面裡，她落到背後也不必急著轉。
import { sin, cos, min, max, abs, atan, atan2, hypot, tan, mix, smooth, ease, wrap, PI } from '../core/math.mjs';
import { pivot } from './rules/base.mjs';
import { back } from './wall.mjs';

// 會從身邊衝過去、飛到旁邊、或左右散開的招，要退多開：[橫式與電腦, 直式]。直式左右很窄，要退更多
const PASS = { dash: [1, 1], rush: [1, 1], cross: [1, 1.7], cross2: [1, 1.7], echo: [0.6, 2] };
const OPEN = ['cross', 'cross2', 'fall']; // 她明著換位。花影齊斬、無光之影要猜她在哪，鏡頭不能洩漏
export const WIDE = { far: 2.3, high: 1.15 }; // 退後、抬高幾公尺

export function createRig({ camera, S, steady }) {
  let far = 0,
    aim = 0;
  return {
    rest() {
      steady.rest();
      far = 0;
      S.wide = 0;
    },
    follow(g, dt) {
      const p = g.player,
        b = g.boss,
        tall = camera.aspect < 1,
        at = steady.follow(p, pivot(b), dt),
        r = hypot(p.x - at.x, p.z - at.z),
        lag = abs(steady.lag),
        busy = ['tele', 'strike'].includes(b.state) && b.target === 'player' ? (PASS[b.move]?.[+tall] ?? 0) : 0;
      S.wide = (S.wide ?? 0) + (max(busy, smooth((lag - 0.5) / 0.7)) - (S.wide ?? 0)) * ease(busy ? 3.4 : 1.8, dt);
      // 她跳到空中：再退一點，看得到她
      const up = S.up ?? 0,
        air = b.air || 0,
        want = max(8 - r, 4.9) + WIDE.far * S.wide + 3 * up;
      far = far ? far + (want - far) * ease(6, dt) : want;
      const reach = r + far * (1 - 0.3 * (S.zoomed ?? 0));
      // 近身時繞到側後方（S.side，見 lens.mjs）：以她為圓心轉過去，玩家的背影才不會把她整個擋住
      const h = atan2(p.x - at.x, p.z - at.z) + (S.side ?? 0),
        cx = at.x + sin(h) * reach,
        cz = at.z + cos(h) * reach,
        a = atan2(cx - p.x, cz - p.z),
        tallest = 3.65 + max(0, r - 3.1) * 0.1 + WIDE.high * S.wide,
        k = back(p, a, hypot(cx - p.x, cz - p.z), tallest, r),
        x = p.x + sin(a) * k.d,
        z = p.z + cos(a) * k.d;
      camera.position.set(x, k.y, z);
      const fov = (tall ? 66 : 50) * (1 - 0.16 * (S.zoomed ?? 0)) * (1 + (tall ? 0.18 : 0.34) * smooth(air / 1.5) * k.w);
      if (abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      const half = (camera.fov * PI) / 360,
        d = hypot(at.x - x, at.z - z) || 1,
        // 上下：看著她的胸口；她在空中時往她和玩家的中間看。她的頭頂離上緣留一點，玩家留在下半部
        her = atan((1.3 + air * smooth(up * 2) - k.y) / d),
        me = atan((1.05 - k.y) / (hypot(p.x - x, p.z - z) || 1)),
        mid = mix(her, (her + me) / 2, smooth(air / 1.5)),
        pitch = min(max(mid, her - atan(0.72 * tan(half))), me + atan((tall ? 0.6 : 0.8) * tan(half)));
      // 十字霜、墜櫻：她明著飛到旁邊，往她那邊轉一點
      const yaw = atan2(at.x - x, at.z - z),
        lean = OPEN.includes(b.move) && ['tele', 'strike'].includes(b.state) ? wrap(atan2(b.x - x, b.z - z) - yaw) : 0;
      aim += (max(-0.3, min(0.3, lean * 0.5)) - aim) * ease(5, dt);
      camera.lookAt(x + sin(yaw + aim) * d, k.y + tan(pitch) * d, z + cos(yaw + aim) * d);
      camera.updateMatrixWorld();
      return at;
    },
  };
}
