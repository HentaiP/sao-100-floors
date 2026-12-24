// 團長戰的第二批數值：極光斷，以及第四階段「歸誓」。都是試作值，出處 floors/floor-093/boss.md §6。
// 直接加進正式 Demo 的 CFG（同一份物件），手機、HUD 與這裡讀到的是同一套數字；正式檔案沒有改。
import { CFG } from '../../rules/config.mjs';
export * from '../../rules/config.mjs';
const B = CFG.boss,
  M = CFG.moves;

// 極光斷：大範圍、閃不過，只能站定格擋，或離開 reach。打完光環轉暗
M.aurora = {
  name: '極光斷', tele: 1.6, lock: 1.2, start: 6.5, reach: 11, half: 75, dmg: 52, guard: 0.35, knock: 3, recover: 0, dim: true,
  solid: true, how: '站定格擋，閃不過；或退到光的外面',
};
// 之後的對劍（第四階段）：前兆照規格 0.9／0.9／1.0 秒，中間空檔更短
M.chop = {
  name: '直劈', tele: 0.9, lock: 0.6, start: 3.6, reach: 4.6, width: 0.85, dmg: 25, guard: 0.4, knock: 1.4, recover: 0.8,
  parried: 1.8, how: '往旁邊移開，或彈反',
};
M.sweep = {
  name: '橫掃', tele: 0.9, lock: 0.7, start: 3.4, reach: 4.2, half: 105, dmg: 22, guard: 0.35, knock: 1.6, recover: 0.7,
  how: '往後退，或格擋',
};
M.thrust = {
  name: '直刺', tele: 1, lock: 0.7, start: 6.5, reach: 7.5, width: 0.8, dmg: 27, guard: 0.5, knock: 2, recover: 1.5,
  how: '往旁邊閃，收劍時有 1.5 秒破綻',
};
M.wild = { name: '失控的主根', tele: 1, reach: 1.7, dmg: 16, guard: 1, knock: 0, recover: 0, how: '離開隆起的石板' };
M.finale = {
  name: '花落之日', tele: 1.2, reach: 4.4, dmg: 26, guard: 0.35, knock: 0.5, recover: 0, parried: 1,
  how: '跟著亮圈一劍一劍格擋；空檔可以 Switch',
};
CFG.boss.power = [CFG.boss.power[0], CFG.boss.power[1], 1.28]; // 第三條血 1.35 → 1.28：彈反縮短、十三劍不停手之後，模擬裡新手的勝率掉了一半，多半敗在這一條。一般與熟練幾乎不受影響
M.finale4 = { ...M.finale, of: 'finale', dmg: 30, guard: 0.46, knock: 2.2 }; // 每組的第四劍：擋得住，但會被推開、扣得多；彈開才站得穩

// 最後一條血是十條中的一條，所以比前面短
B.hp.push(1100);
B.gap.push([0.45, 0.85]);
B.power.push(1.15);
B.combo.push(0.45);
B.pause.push(0);
B.pick[2].aurora = 3;
B.pick.push({ chop: 4, sweep: 3, thrust: 3 });
B.combos[2].push(['petal', 'aurora'], ['refuse', 'petal', 'aurora']); // 掠翼突刺會轉暗，只能放最後（boss.md §5）
B.combos.push([
  ['chop', 'sweep'],
  ['sweep', 'thrust'],
  ['chop', 'chop', 'thrust'],
  ['thrust', 'chop'],
]);
CFG.root.hp.push(1);

// 彈反時段縮短（層主 2026-12-23：快一拍、慢一拍都會成功）。原本命中前 .25 秒內按下都算，改成 .2；提示圈跟著晚一點縮到底，仍落在時段中間。每張地圖共用
// 手機另有一套（mobile/touch.js 的 HOLD.sure）：命中前 .28 秒內往上滑
Object.assign(CFG.guard, { parry: 0.2, cue: 0.11 });
M.salute.parry = 0.23;

/* ---------- 批次 3：第一、二階段的新劍技（層主 2026-12-23：第一階段太單調、招式之間空太久、整體偏簡單）。名稱與數值都是試作，還沒寫回規格 ---------- */
// shape：arc 扇形、line 直線、ring 圓。then：這一劍之後直接接哪一劍；of：這一劍屬於哪一招（統計與名稱都算在那一招）。step：這一劍最多往前踏幾公尺
// 連斬的整段劍路在第一劍的前兆就全部畫在地上，所以每一劍都至少提前 0.8 秒看得到。parried 有寫的才彈得開；連斬途中彈開不會打斷她，最後一劍彈開才有大破綻
Object.assign(M, {
  triple: {
    name: '霜華三疊', shape: 'arc', tele: 0.95, lock: 0.7, start: 3.5, reach: 4.3, half: 80, step: 1.4, dmg: 15, guard: 0.3,
    knock: 0.5, recover: 0, parried: 1, then: 'triple2', how: '前兩劍照亮圈彈開或擋住；第三劍停頓較久，彈開它有大破綻',
  },
  spin: {
    name: '回雪', shape: 'ring', tele: 0.9, lock: 0, start: 3.6, reach: 3.7, dmg: 22, guard: 0.35, knock: 2.6, recover: 0.8,
    parried: 1.5, step: 0, how: '繞到側面或貼太久就會用。退出圓圈，或格擋',
  },
  rush: {
    name: '踏雪', shape: 'line', tele: 0.9, lock: 0.62, start: 7.4, reach: 7.6, width: 0.85, step: 6.2, dmg: 26, guard: 0.5,
    knock: 2, recover: 0.8, parried: 2.2, how: '拉遠時的突進。往旁邊閃，或彈反',
  },
  stance: {
    name: '靜心', tele: 1.75, lock: 1.75, start: 4.4, ready: 0.35, reach: 0, dmg: 0, guard: 1, knock: 0, recover: 1.5, step: 0,
    how: '劍立在身前時別砍，砍了會被彈開反斬；等她收劍，破綻很大',
  },
  riposte: {
    of: 'stance', shape: 'arc', tele: 0.85, lock: 0.55, start: 9, reach: 4.6, half: 95, step: 1.6, dmg: 32, guard: 0.35,
    knock: 2.4, recover: 0.9, parried: 3,
  },
  flurry: {
    name: '散華', shape: 'arc', tele: 0.95, lock: 0.75, start: 3.7, reach: 4.2, half: 70, step: 1.2, dmg: 11, guard: 0.35,
    knock: 0.3, recover: 0, parried: 1, then: 'flurry2',
    how: '前四劍很快，擋住就好；第五劍停頓後才落下，擋不太住，要彈反或往旁邊閃',
  },
  fall: {
    name: '墜櫻', shape: 'ring', tele: 1.5, lock: 1.02, start: 8.5, reach: 3.2, chase: 5.2, up: 0.42, down: 0.2, high: 4.2,
    step: 0, dmg: 34, guard: 0.5, knock: 3, recover: 1.7, parried: 2, how: '地上的圓跟著你，停住的那一刻離開。她落地後拔劍很慢',
  },
  cross: {
    name: '十字霜', shape: 'line', tele: 1.15, lock: 0, start: 8.5, reach: 12, width: 0.95, from: 6.4, past: 5, angle: 35,
    step: 0, dmg: 24, guard: 0.5, knock: 1.6, recover: 0, then: 'cross2', how: '地上先畫出兩條交叉的線，站到線與線之間',
  },
});
for (const [k, o] of Object.entries({
  triple2: { of: 'triple', tele: 0.5, lock: 0.34, then: 'triple3' },
  triple3: {
    of: 'triple', shape: 'line', tele: 0.8, lock: 0.5, reach: 5.2, width: 0.95, step: 2, dmg: 27, guard: 0.45, knock: 2.2,
    recover: 1, parried: 2.6, then: null,
  },
  flurry2: { of: 'flurry', tele: 0.42, lock: 0.26, step: 0.9, then: 'flurry3' },
  flurry3: { of: 'flurry', tele: 0.42, lock: 0.26, step: 0.9, then: 'flurry4' },
  flurry4: { of: 'flurry', tele: 0.36, lock: 0.22, step: 0.9, then: 'flurry5' },
  flurry5: {
    of: 'flurry', shape: 'line', tele: 0.92, lock: 0.6, reach: 6.2, width: 1, step: 2.4, dmg: 32, guard: 0.8, knock: 3,
    recover: 1.3, parried: 3, then: null,
  },
  cross2: { of: 'cross', tele: 0.62, then: null, dim: true },
}))
  M[k] = { ...M[o.of], ...o };
M.riposte = { name: M.stance.name, how: M.stance.how, ...M.riposte };
// 一招從頭到尾有哪幾劍
export const chainOf = k => {
  const l = [k];
  while (CFG.moves[l.at(-1)].then) l.push(CFG.moves[l.at(-1)].then);
  return l;
};

// 空檔：招式之間縮短、連招更常接、破綻集中在轉暗、彈反與大招之後
B.gap[0] = [0.2, 0.5];
B.gap[1] = [0.15, 0.45];
B.gap[2] = [0.2, 0.55];
B.link = 0.14;
B.after = 1.4;
B.combo[0] = 0.4;
B.combo[1] = 0.5;
B.combo[2] = 0.55;
B.pace = 1.9; // pace：等下一招時繞著目標橫移的速度
for (const [k, v] of Object.entries({ refuse: 0.75, salute: 0.8, petal: 0.8, roots: 0.85, echo: 0.9 })) M[k].recover = v;
Object.assign(B.pick[0], { refuse: 2.4, wing: 1.8, salute: 2.4, triple: 3, spin: 0.8, rush: 2, stance: 2.4 });
Object.assign(B.pick[1], {
  refuse: 1.2, wing: 1.2, salute: 1.4, petal: 4, dash: 2.4, roots: 2.4, echo: 2.8, flurry: 3.2, fall: 2.6, cross: 2.6, spin: 0.5,
  rush: 0.8, triple: 1,
});
Object.assign(B.pick[2], { flurry: 2, fall: 2, cross: 2 });
B.combos[0] = [
  ['refuse', 'salute'],
  ['refuse', 'wing'],
  ['salute', 'refuse'],
  ['rush', 'spin'],
  ['spin', 'rush'],
  ['refuse', 'rush'],
  ['rush', 'refuse', 'wing'],
  ['triple', 'wing'],
];
B.combos[1].push(
  ['rush', 'petal'],
  ['spin', 'petal'],
  ['fall', 'spin'],
  ['petal', 'cross'],
  ['flurry', 'wing'],
  ['rush', 'spin', 'dash'],
);
B.combos[2].push(['petal', 'cross'], ['fall', 'spin', 'petal'], ['flurry', 'dash']);
// 看玩家怎麼打來選招：sec 秒內的習慣。拉遠就突進，貼身太久或繞到側面就迴斬，一直舉劍就用翼壓推開，正面亂砍就等著反斬
B.read = {
  far: 5, close: 2.6, long: 2.2, flank: 65, sec: 3, held: 1.1, mash: 3,
  add: {
    far: { rush: 6, fall: 2 }, close: { spin: 5 }, flank: { spin: 6 }, guard: { wing: 4, flurry: 1.5 },
    mash: { stance: 5, salute: 1.5 },
  },
};
// 她的步調（0～1，從 start 起）：接得穩就往上，她壓得更緊、下手稍重；被打中就往下，她放慢。每一列是［最低、最高］時的倍率，start 時剛好是 1
// 只動招式之間的空檔、收招與傷害。前兆、彈反與轉暗的破綻都不變（前兆照 boss.md §6）
B.heat = {
  start: 0.5, parry: 0.12, guard: 0.04, dodge: 0.08, avoid: 0.05, hit: -0.3, chain: 0.5, gap: [1.4, 0.35], recover: [1.15, 0.7],
  dmg: [0.84, 1.2], keen: 0.85,
};
CFG.path.by.push(
  'triple',
  'triple2',
  'triple3',
  'rush',
  'riposte',
  'flurry',
  'flurry2',
  'flurry3',
  'flurry4',
  'flurry5',
  'fall',
  'spin',
  'cross',
  'cross2',
);
Object.assign(CFG.ally.plan, {
  triple: { parry: 0.2, guard: 0.6 }, triple2: { parry: 0.2, guard: 0.65 }, triple3: { parry: 0.3, guard: 0.45 },
  spin: { guard: 0.5, dodge: 0.3 }, rush: { dodge: 0.5, guard: 0.3 }, riposte: { guard: 0.7 }, flurry: { guard: 0.85 },
  flurry2: { guard: 0.85 }, flurry3: { guard: 0.85 }, flurry4: { guard: 0.85 }, flurry5: { parry: 0.3, dodge: 0.4 },
  fall: { dodge: 0.8 }, cross: { dodge: 0.8 }, cross2: { dodge: 0.8 },
});

// 三人小隊（層主 2026-12-23）：反天使要每場遇得到，所以隊友比較會倒，第二、三條血各有一段單挑。規則在 crew.mjs
Object.assign(CFG.ally, { regen: 2, slip: 0.08, rescue: 9, dive: 1 }); // slip：不是目標卻站在招式裡時，沒擋住的機率；rescue：隊友睡了幾秒才去救
for (const k in CFG.ally.plan) for (const r in CFG.ally.plan[k]) CFG.ally.plan[k][r] *= 0.92; // 她盯著隊友時，隊友多挨幾劍
// 第二名隊友：lunge 隔幾秒衝進去一次、risk 被反手一劍的機率
CFG.mate = {
  ...CFG.ally, hp: 85, dmg: 4, every: 0.9, regen: 1, hover: 6.4, side: 1.5, slip: 0.34, lunge: [3.5, 6.5], dive: 1.8, risk: 0.3,
  hurt: 28,
};
// 救人（層主 2026-12-24：專用一顆鍵，跑過去砍到醒）。near、leap：隊友在幾公尺內，一劍（或音速衝擊）就踏得到，再遠先跑過去；
// stop：停在他面前幾公尺；step：最後那一步最快每秒幾公尺；wait：早按幾秒也算；most：最多救幾秒。跑多快在 core/seek.mjs
CFG.aid = { near: 2.4, leap: 6.5, stop: 1.3, step: 14, wait: 1, most: 12 };
CFG.duel = { bars: [1, 2], at: 0.62, call: 2.1, take: 1.15, time: 20, need: 3 }; // 第二、三條血掉到 62% 時開始；打出 need 次破綻或撐過 time 秒，樹根的封才解開
CFG.boss.power[1] = 1.1;
CFG.boss.power[2] = 1.16; // 多了單挑與殘影，單下的力道降回來（原本 1.2、1.28）。模擬勝率維持在新手 25%、一般 60%、熟練 80% 上下
// 殘影：慢半拍、力道約四分之一、不會打死人
CFG.ghost = {
  delay: 0.52, half: 1.35, dmg: 0.26,
  by: ['refuse', 'salute', 'petal', 'dash', 'echo', 'shadow', 'triple3', 'rush', 'spin', 'riposte', 'flurry5', 'cross2'],
};
CFG.items = { potion: { n: 5, t: 1.05, at: 0.7, heal: 0.3, over: 8 }, crystal: { n: 1, t: 0.7, at: 0.45, heal: 0.5 } }; // 回復藥水慢慢回三成，回復結晶馬上回五成。數值由我們自訂，上游沒有統一

export const FINALE = {
  cough: 6.4,
  oath: 8, // 第三階段末的停頓、她斬斷主根並行禮
  // 斬斷主根之後回中央：花瓣聚到身上變成櫻花分身（cover）、散開消失（gone）、換位置（move）、在中央聚起來（form）、花瓣底下是她（back）、花瓣落盡（clear）。都是 oath 開始後第幾秒；room：離玩家至少多遠
  reform: { cover: 2.3, gone: 2.75, move: 3.3, form: 3.45, back: 4.55, clear: 5.3, room: 3.2 }, still: 2, near: 2.5,
  every: [1.2, 0.9],
  full: 24, // 花瓣靜止 2 秒；櫻之路從 0 道到 full 道，間隔由 1.2 縮到 0.9 秒
  gap: [1.3, 1.3, 2], raise: 1.5, sheathe: 1.3, caught: 5, reach: 5.2,
  floor: 0.55, // floor：十三劍之間最多只能把血打到這個比例
  // 十三劍（層主 2026-12-23：閃遠了她就停手追人、擋幾劍她就僵住，沒有魄力）。每組四劍有快有慢，乘在 every 上，最短 least 秒；第四劍是重劍
  // near：每一劍落下時離目標多遠；chase：落下前幾秒為止都跟著目標走；step：最後踏出的一步最快每秒幾公尺；round：換位時繞目標轉多少（弧度）、退到多遠
  beat: [1.05, 0.88, 0.88, 1.16], least: 0.8, nears: [2.9, 2.5, 3.1, 2.2, 2.3, 2.5, 2.2, 2.4, 2.8, 2.5, 2.3, 2.2, 2.5],
  chase: 0.22, step: 14, round: [1.2, 4], wild: { every: [4.5, 7], n: 3, spread: 4.5 }, shield: 1.6, pull: 1.7, crack: 10,
  trunk: { x: 0, z: -35.6 },
  lane: 1.3, // 最後一擊：主根從樹幹（trunk）伸過來，路線左右 lane 公尺內的人往旁邊讓
};
export const SWORDS = [
  '低劍探步', '轉腰橫斬', '長步送劍', '沉肩封線', '踏步上挑', '回身斜切', '提燈垂劍', '伏膝剪枝', '退步回割', '定腕刻線',
  '舉肘落鎚', '橫劍守門', '舉劍待接',
];
