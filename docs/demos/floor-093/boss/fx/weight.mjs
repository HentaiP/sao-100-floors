// 招式的份量：每一劍落下時，石板、霜、花瓣、鏡頭與聲音怎麼反應（層主 2026-12-23：除了十三劍，其他招看起來都不沉重）。
// 她的沉重有設定可循：背後拖著主根、未央的「不退」會把人推開（boss.md §5）、腳下是結霜的石板。所以份量都落在她碰得到的東西上，
// 刀光只到劍摸得到的地方，不會飛出去變成投射物。判定與時間在 combat.mjs，這裡只讀。十三劍另有一套（thirteen-fx.mjs），不經過這裡。
import { CFG } from '../rules/config.mjs';
import { sin, cos, atan2, hypot, min, max, abs, exp, PI, clamp } from '../../core/math.mjs';

const TEAL = '#7df0e0',
  PALE = '#ffe9ee',
  WARM = '#ffb8a8',
  PINK = '#ffc4d4';
const DOWN = { tilt: 1.12, dir: -1, half: 1.35, reach: 2.7, inner: 0.24 }; // 直劈：從上往下，弧的大小就是手臂加劍長。稍微傾斜，從玩家背後才看得到弧面

// 一招一列，沒寫的就是沒有。長度是公尺。連斬的每一劍各自一列
//   cut 弧光：tilt 傾斜、dir 1 從她的右邊揮到左邊（-1 反過來）、half 一半的角度、reach 多遠（沒寫就用招式的 reach）
//   thrust 突刺的光：run 是走位的招，從出發點畫到終點
//   crack 地裂：[多大, 往前拉長幾倍, 離她多遠]；dust 霜塵、stone 石屑、frost 碎霜：[散多遠, 離她多遠]
//   veil 極光：[[多遠, 多高, 晚幾秒, 多亮], …]，沿著劍掃過的弧立起來。第三階段的重招沒寫也會有一片
//   wind 劍壓：[推開花瓣幾公尺, 往兩側多寬]；sag 鏡頭往下沉幾公尺；stop 頓住幾秒；step 落劍前幾秒踏下重步；launch 出劍前幾秒蹬地衝出去
//   sound：[名稱, 音量, 速度]
export const WEIGHT = {
  // 第一階段
  refuse: {
    cut: { tilt: 0.05, dir: -1, half: 1.75 }, frost: [4, 0, 1.7], dust: [2.6, 1.6], wind: [1.2, 1.75], sag: 0.05, step: 0.3,
    sound: [
      ['heavy', 0.85, 1],
      ['frost', 0.4, 1],
    ],
  },
  wing: { lane: true, wind: [2.6, 0.5], sag: 0.07, sound: [['heavy', 0.9, 0.72]] },
  salute: {
    cut: DOWN, crack: [1.5, 1.7, 1.5], dust: [3.2, 2.1], stone: [2.6, 1.9, 1.1], wind: [1.5, 0.9], sag: 0.14, stop: 0.07,
    step: 0.36,
    sound: [
      ['slab', 1, 1],
      ['heavy', 0.7, 0.85],
    ],
  },
  triple: {
    cut: { tilt: 0.08, dir: 1, half: 1.4 }, frost: [3, 0, 1.4], wind: [0.7, 1.4], sag: 0.03, step: 0.24,
    sound: [['heavy', 0.55, 1.25]],
  },
  triple2: {
    cut: { tilt: -0.08, dir: -1, half: 1.4 }, frost: [3, 0, 1.4], wind: [0.7, 1.4], sag: 0.03, sound: [['heavy', 0.55, 1.32]],
  },
  triple3: {
    cut: DOWN, crack: [1.4, 1.7, 1.5], dust: [3, 2.1], stone: [2.4, 1.9, 1], wind: [1.4, 0.8], sag: 0.12, stop: 0.06, step: 0.34,
    sound: [
      ['slab', 0.95, 1.05],
      ['heavy', 0.6, 0.9],
    ],
  },
  spin: {
    cut: { tilt: 0.03, dir: -1, half: PI, inner: 0.42 }, dust: [3.7, 0], frost: [3.6, 0, PI], wind: [1.5, PI], sag: 0.06,
    step: 0.2,
    sound: [
      ['heavy', 0.9, 0.95],
      ['frost', 0.4, 0.9],
    ],
  },
  rush: {
    thrust: { width: 0.6, run: true }, crack: [1, 1.7, 1.2], dust: [2.2, 1.3], wind: [1.5, 0.55], sag: 0.08, stop: 0.03,
    launch: 0.1, sound: [['slab', 0.5, 1.25]],
  },
  riposte: {
    cut: { tilt: -0.3, dir: 1, half: 1.65, reach: 3.5 }, crack: [1.5, 1, 1.6], dust: [3, 1.8], stone: [2.4, 1.7, 1.3],
    frost: [4, 0, 1.6], wind: [1.8, 1.6], sag: 0.15, stop: 0.08, step: 0.3, color: WARM,
    sound: [
      ['slab', 0.95, 0.95],
      ['heavy', 0.9, 0.85],
    ],
  },
  // 第二階段
  petal: {
    cut: { half: 1.5, reach: 3.8 }, frost: [3.6, 0, 1.2], dust: [2.4, 1.5], wind: [1.3, 1.2], sag: 0.07, stop: 0.04, color: PINK,
    sound: [['heavy', 0.8, 1.05]],
  },
  dash: {
    thrust: { width: 0.85, run: true }, dust: [2.6, 0.6], frost: [2.6, 0, 1], wind: [2, 0.5], sag: 0.1, launch: 0.12,
    sound: [['slab', 0.55, 1.2]],
  },
  roots: {
    crack: [3.2, 1, 0.7], dust: [4.6, 0], stone: [4.2, 0, PI], wind: [1.8, PI], sag: 0.16, stop: 0.06, sound: [['slab', 1, 0.82]],
  },
  echo: {
    cut: { tilt: -0.75, dir: 1, half: 1.3, reach: 3.2 }, crack: [1.2, 1.2, 1.7], dust: [2.4, 1.7], wind: [1.2, 1.2], sag: 0.08,
    stop: 0.04,
    sound: [
      ['heavy', 0.9, 0.95],
      ['slab', 0.45, 1.2],
    ],
  },
  flurry: {
    cut: { tilt: 0.1, dir: 1, half: 1.25 }, frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.025, step: 0.24,
    sound: [['heavy', 0.5, 1.35]],
  },
  flurry2: {
    cut: { tilt: -0.12, dir: -1, half: 1.25 }, frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.025, sound: [['heavy', 0.5, 1.42]],
  },
  flurry3: {
    cut: { tilt: 0.62, dir: 1, half: 1.25 }, frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.02, sound: [['heavy', 0.5, 1.5]],
  },
  flurry4: {
    cut: { tilt: 0.62, dir: -1, half: 1.25 }, frost: [2.8, 0, 1.2], wind: [0.6, 1.3], sag: 0.03, sound: [['heavy', 0.5, 1.36]],
  },
  flurry5: {
    thrust: { width: 0.8 }, crack: [1.3, 1.9, 1.9], dust: [2.8, 2.2], stone: [2.4, 2, 0.8], wind: [2, 0.5], sag: 0.15, stop: 0.08,
    step: 0.34, color: WARM,
    sound: [
      ['slab', 1, 1],
      ['heavy', 0.8, 0.8],
    ],
  },
  fall: {
    cut: DOWN, crack: [3.4, 1, 1.25], dust: [4.8, 1.25], stone: [3.8, 1.25, PI], frost: [4.6, 1.25, PI], wind: [2.6, PI],
    sag: 0.22, stop: 0.1,
    sound: [
      ['slab', 1, 0.74],
      ['heavy', 0.7, 0.7],
    ],
  },
  cross: {
    cut: { tilt: 0.1, dir: 1, half: 1.1, reach: 3 }, thrust: { width: 0.7, run: true }, frost: [3, 0, 1], wind: [1.3, 0.5],
    sag: 0.06, launch: 0.1,
    sound: [
      ['heavy', 0.8, 1.15],
      ['slab', 0.35, 1.4],
    ],
  },
  cross2: {
    cut: { tilt: -0.1, dir: -1, half: 1.1, reach: 3 }, thrust: { width: 0.7, run: true }, frost: [3, 0, 1], wind: [1.3, 0.5],
    sag: 0.08, launch: 0.1,
    sound: [
      ['heavy', 0.9, 1.05],
      ['slab', 0.4, 1.3],
    ],
  },
  // 第三階段
  shadow: {
    cut: { tilt: -0.62, dir: 1, half: 1.4, reach: 3.4 }, crack: [1.5, 1.3, 1.8], dust: [2.8, 1.8], stone: [2.2, 1.8, 1],
    wind: [1.7, 1.4], sag: 0.13, stop: 0.07,
    sound: [
      ['slab', 0.8, 1],
      ['heavy', 1, 0.85],
    ],
  },
  embrace: { ring: true, sag: 0.05 },
  aurora: {
    cut: { tilt: -0.1, dir: 1, half: 1.31, reach: 5 },
    veil: [
      [2.3, 2.6, 0, 0.75],
      [5, 1.7, 0.07, 0.5],
      [8.4, 4.6, 0.16, 0.6],
    ],
    crack: [2.4, 2, 2.4], dust: [5.4, 3], stone: [4.4, 2, 1.2], frost: [7, 0, 1.3], wind: [3.2, 1.35], sag: 0.26, stop: 0.12,
    step: 0.5,
    sound: [
      ['slab', 1, 0.66],
      ['heavy', 1, 0.6],
    ],
  },
  // 第四階段（十三劍之後）
  chop: {
    cut: DOWN, crack: [1.3, 1.7, 1.5], dust: [2.6, 2], stone: [2.2, 1.8, 1], wind: [1.2, 0.8], sag: 0.11, stop: 0.05, step: 0.22,
    sound: [['slab', 0.85, 1.1]],
  },
  sweep: {
    cut: { tilt: 0.02, dir: 1, half: 1.83 }, frost: [3.8, 0, 1.8], dust: [2.4, 1.5], wind: [1.2, 1.8], sag: 0.06, step: 0.22,
    sound: [['heavy', 0.85, 1]],
  },
  thrust: {
    thrust: { width: 0.55 }, crack: [1.1, 2.6, 2.6], dust: [2.2, 2.4], wind: [1.6, 0.45], sag: 0.1, stop: 0.04, step: 0.26,
    sound: [
      ['slab', 0.6, 1.2],
      ['heavy', 0.6, 1],
    ],
  },
};

const SPRING = 13; // 鏡頭沉下去再浮回來的快慢
// petals()：揮劍帶起的花瓣畫幾成，照選單的花瓣密度
export function createWeight({ strikes, gust, sfx, flash, slow, petals = () => 1 }) {
  const cam = { y: 0, v: 0 },
    S = { flare: 0, stepId: -1, launchId: -1, rings: new WeakSet() };
  const nearby = (g, q) => clamp(1.35 - hypot(g.player.x - q.x, g.player.z - q.z) / 13); // 打在遠處的隊友身上時，鏡頭不用跟著沉
  const sink = (metres, g, at) => {
    if (!flash.calm) cam.v -= metres * SPRING * Math.E * nearby(g, at);
  };
  const play = (list, k = 1) => {
    for (const [name, gain, rate] of list ?? []) sfx(name, { gain: gain * k, rate });
  };
  const foot = (x, z, f, power) => {
    strikes.dust({ x: x + sin(f) * 0.3, z: z + cos(f) * 0.3, size: 1.1 + 0.5 * power, power: 0.7 });
    sfx('thud', { gain: 0.35 + 0.35 * power, rate: 1.12 - 0.16 * power });
  };

  // 落櫻斬照花瓣讓開的縫揮。直劈的弧稍微歪一點，不然從玩家背後看只剩一條線
  const alongSlit = angle => {
    const t = atan2(sin(angle), cos(angle)),
      back = cos(t) < 0,
      tilt = back ? t - Math.sign(t) * PI : t;
    return { tilt: Math.sign(tilt) * min(1.12, abs(tilt)), dir: back ? -1 : 1 };
  };
  // 一劍落下
  function land(g, k, echoes) {
    const w = WEIGHT[k],
      b = g.boss,
      m = CFG.moves[k];
    if (!w) return;
    const run = w.thrust?.run,
      from = run ? b.from : b.goal,
      far = hypot(b.goal.x - b.from.x, b.goal.z - b.from.z),
      f = run && far > 0.5 ? atan2(b.goal.x - b.from.x, b.goal.z - b.from.z) : b.f,
      spot = k === 'fall' ? b.mark : null;
    const at = (d = 0) => (spot ? { x: spot.x, z: spot.z, f } : { x: b.goal.x + sin(f) * d, z: b.goal.z + cos(f) * d, f }),
      color = w.color ?? (b.bar > 2 ? PALE : TEAL),
      ground = !b.parried,
      k1 = b.parried ? 0.6 : 1,
      me = g[b.target] ?? g.player,
      // 被擋住的一劍，弧光也只畫到碰到的地方
      cut = b.parried ? 0.56 : b.met ? 0.6 : 2,
      stop = b.parried ? clamp(hypot(me.x - from.x, me.z - from.z) / (run ? far + 1.4 : m.reach || 4)) : 2,
      calm = flash.calm ? 0.55 : 1;
    const lean = k === 'petal' ? alongSlit(b.petal?.ang ?? 0) : { tilt: w.cut?.tilt, dir: w.cut?.dir ?? 1 };
    if (w.cut)
      strikes.slash({
        ...at(),
        f,
        y: 1.05,
        reach: w.cut.reach ?? m.reach,
        half: w.cut.half,
        ...lean,
        inner: w.cut.inner ?? 0.34,
        color,
        ink: 0.8, power: k1 * calm,
        cut,
      });
    for (const c of echoes ?? [])
      if (!c.dead)
        strikes.slash({
          x: c.x, z: c.z, f: c.f, y: 1.05, reach: 3.6, half: 1.2, tilt: w.cut.tilt, color: PINK, ink: 0.6, power: 0.75 * calm,
        });
    if (w.thrust)
      strikes.lance({
        x: from.x, z: from.z,
        f,
        y: 1.12,
        reach: run ? far + 1.4 : m.reach,
        width: w.thrust.width,
        color,
        ink: 0.85, power: k1 * calm, cut: stop,
      });
    if (w.lane) for (const [i, d] of [1.6, 3.6, 5.6].entries()) strikes.dust({ ...at(d), size: 2.1 + i * 0.3, delay: i * 0.06 });
    if (ground) {
      // 被彈開的劍碰不到地
      if (w.crack) strikes.crack({ ...at(w.crack[2]), size: w.crack[0], long: w.crack[1], color, power: calm });
      if (w.dust) strikes.dust({ ...at(w.dust[1]), size: w.dust[0] });
      if (w.stone) strikes.chips({ ...at(w.stone[1]), kind: 'stone', size: w.stone[0], spread: w.stone[2] });
      if (w.stop && nearby(g, b.goal) > 0.4) slow(w.stop);
    }
    // 第二階段多花瓣，第三階段多極光：她把天上的光織進了雙翼（boss.md §6）
    if (b.bar === 1 && (w.cut || w.thrust))
      strikes.chips({
        ...at(0.6),
        y: 0.8, kind: 'petal', size: 3.4,
        spread: w.cut?.half ?? 0.7,
        up: 0.8, color: '#f6cfda', power: k1, some: petals(),
      });
    for (const [far_, tall, delay, bright] of w.veil ??
      (b.bar === 2 && w.sag >= 0.08 && w.cut ? [[(w.cut.reach ?? m.reach) * 0.9, 2.2, 0, 0.8]] : []))
      if (ground) strikes.curtain({ ...at(), reach: far_, half: w.cut.half, tall, delay, color, power: bright * k1 * calm });
    if (w.frost && ground)
      strikes.chips({
        ...at(w.frost[1]),
        y: 0.5, kind: 'frost', size: w.frost[0], spread: w.frost[2], up: 0.55,
        color: b.bar > 2 ? PALE : '#dff6ff',
        power: k1,
      });
    if (w.wind && ground)
      gust.blow({ ...at(), half: w.wind[1], reach: (m.reach || 5) * (run ? 0.4 : 1) + 1.5, power: w.wind[0] * 1.5 });
    if (ground) sink(w.sag, g, b.goal);
    S.flare = max(S.flare, clamp(w.sag * 7) * k1);
    play(ground ? w.sound : w.sound?.filter(q => q[0] === 'heavy'), ground ? 1 : 0.4);
  }
  return {
    WEIGHT,
    land,
    foot,
    sink,
    get dip() {
      return cam.y;
    },
    get flare() {
      return flash.calm ? 0 : S.flare;
    },
    update(dt, g) {
      const e = exp(-SPRING * dt),
        j = cam.v + SPRING * cam.y;
      cam.y = (cam.y + j * dt) * e;
      cam.v = (cam.v - SPRING * j * dt) * e;
      S.flare = max(0, S.flare - dt * 5);
      gust.update(dt);
      const b = g.boss,
        w = WEIGHT[b.move];
      if (b.state === 'tele' && w) {
        // 落劍前：踏下重步，或蹬地衝出去
        const left = b.dur - b.t;
        if (w.step && left <= w.step && S.stepId !== b.teleId) {
          S.stepId = b.teleId;
          foot(b.x, b.z, b.f, clamp(w.sag * 6));
          sink(w.sag * 0.25, g, b);
        }
        if (w.launch && left <= w.launch && S.launchId !== b.teleId) {
          S.launchId = b.teleId;
          strikes.crack({ x: b.x, z: b.z, f: b.f, size: 1.2 });
          strikes.dust({ x: b.x, z: b.z, size: 2.4 });
          strikes.chips({ x: b.x, z: b.z, f: b.f + PI, kind: 'stone', size: 2.2, spread: 0.9 });
          sfx('thud', { gain: 0.8, rate: 0.85 });
        }
        if (b.move === 'fall' && b.t > CFG.moves.fall.up && S.launchId !== b.teleId) {
          S.launchId = b.teleId;
          strikes.crack({ ...b.veil, f: b.f, size: 1.5 });
          strikes.dust({ ...b.veil, size: 3 });
          sfx('thud', { gain: 0.9, rate: 0.8 });
          sink(0.06, g, b);
        }
      }
      for (const r of b.rings ?? [])
        // 花眠之擁：樹根竄出
        if (r.done && !S.rings.has(r)) {
          S.rings.add(r);
          strikes.crack({ x: r.x, z: r.z, size: 2.3, color: TEAL });
          strikes.dust({ x: r.x, z: r.z, size: 3 });
          sink(WEIGHT.embrace.sag, g, r);
          sfx('slab', { gain: 0.5, rate: 1.15 });
        }
    },
    clear() {
      cam.y = cam.v = S.flare = 0;
      S.stepId = S.launchId = -1;
      gust.clear();
    },
  };
}
