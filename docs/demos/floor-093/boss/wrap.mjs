// 正式 Demo 的庭院照原樣用，只把交給它的 ctx 包一層：文字依情況換一句、新招借用音色、台詞排隊。
// 這樣正式檔案一個字都不用改。
import { CFG } from './rules/config.mjs';
import { nameOf } from './rules/arts.mjs';
import { keeps } from '../core/oath.mjs';

// 結果與提示依「怎麼輸的」（g.why）換一句：這些鍵改讀 b4.<原因>.<say｜sub｜res>
const BY_CAUSE = {
  'say.meGone': 'say', 'say.lose': 'say', 'say.meGoneSub': 'sub', 'say.loseSub': 'sub', 'result.gone': 'res',
  'result.lose': 'res',
};

// 新招還沒有自己的錄音：前兆借用音色相近的，改音高。[借誰的, 音高, 音量]
const VOICE = {
  triple: ['refuse', 1.16], triple2: ['beat', 1.3], triple3: ['link', 0.82, 1.1], spin: ['gust', 0.78, 0.55],
  stance: ['salute', 0.72, 0.8], riposte: ['link', 1.25], flurry: ['refuse', 1.34], flurry2: ['beat', 1.45],
  flurry3: ['beat', 1.6], flurry4: ['beat', 1.75], flurry5: ['link', 0.74, 1.15], fall: ['wing', 0.82], cross: ['echo', 1.12],
  cross2: ['link', 1.05],
};

export function wrapContext(ctx, game) {
  // quiet：登場時不說話；hold：重要訊息還要留幾秒；later：排在後面的那一句
  const queue = { quiet: false, hold: 0, later: null };

  const t = (k, v) => {
    const g = game();
    if (k === 'say.intro' && keeps(ctx.world, 'resolve')) k = 'oath.salute';
    if (g?.duel && k.startsWith('say.sleepAlly')) k = k.endsWith('Sub') ? 'duel.startSub' : 'duel.start';
    if (g?.why && BY_CAUSE[k]) k = `b4.${g.why}.${BY_CAUSE[k]}`;
    if (g?.over === 'win' && g.last && k === 'result.win') k = g.heir ? 'b4.heir' : 'b4.ring';
    // 連斬的每一劍都用那一招的名字
    const [head, id] = k.split('.');
    if (['move', 'how', 'tell'].includes(head) && CFG.moves[id]?.of) k = head + '.' + nameOf(id);
    return ctx.t(k, v);
  };

  // 庭院的寫法是 sfx(招式名)，所以在這裡換
  const sfx = (name, o) => {
    const b = game()?.boss,
      v = name === 'rush' && b?.move === 'rush' && b.state === 'tele' ? ['dash', 1.22, 0.85] : VOICE[name];
    ctx.sound.sfx(v ? v[0] : name, v ? { rate: v[1], gain: v[2] ?? 1, ...o } : o);
  };

  // 登場時，台詞等她轉過身才出現。有人睡著的那幾秒，教學句排到後面，不蓋過「她變強了」
  const say = (...a) => {
    if (queue.quiet) return;
    if (queue.hold > 0 && !a[3] && !game()?.over) queue.later = a;
    else ctx.hud.say(...a);
  };

  const sound = ctx.sound && Object.create(ctx.sound, { sfx: { value: sfx } }),
    hud = Object.create(ctx.hud, { say: { value: say } });
  const inner = new Proxy(ctx, {
    get: (o, k) => (k === 't' ? t : k === 'hud' ? hud : k === 'sound' ? sound : Reflect.get(o, k)),
    set: (o, k, v) => Reflect.set(o, k, v),
  });

  // 每一格（真實時間）：重要訊息留夠久了，就把排在後面的那句放出來
  const tick = raw => {
    if (!(queue.hold > 0) || (queue.hold -= raw) > 0 || !queue.later) return;
    if (!game()?.over) ctx.hud.say(...queue.later);
    queue.later = null;
  };
  return { inner, t, queue, tick };
}
