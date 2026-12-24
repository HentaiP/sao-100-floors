// 畫面上那一句「現在要做什麼」（seed-goal.js）：用真的 quests.js，看挑的是哪一條、字與座標對不對。
// 執行：node docs/demos/floor-028/seed-goal.test.mjs
import assert from 'node:assert/strict';
import { QUESTS, createQuests } from './quests.js';
import { createGoal } from './seed-goal.js';

const AT = { helga: [1, 2], solvi: [3, 4], torg: [5, 6], mira: [7, 8], gray: [9, 10] };
const W = { px: 0, pz: 0, npc: (k) => AT[k] ?? null, inn: { bed: { x: 11, z: 12 }, board: { x: 13, z: 14 } }, hq: { board: { x: 15, z: 16 } },
  landmarks: { waystone: { pos: [100, 0] }, hunters: { pos: [200, 0] }, den: { pos: [300, 0] } }, trailhead: [17, 18], poi: null, caveMouth: [19, 20], caveNote: [21, 22], matsReady: false, matText: '狼牙 0/3' };
const quests = createQuests(), goal = createGoal(quests);
const now = (more) => goal.now({ ...W, ...more });

// 一開始：第一條的第一步，指向那個人；人不在（回家了）就只有字
assert.deepEqual(now(), { text: QUESTS[0].steps[0].text, to: [1, 2] });
assert.equal(goal.now({ ...W, npc: () => null }).to, null);
// 做到一步就換下一步；整條做完換下一條
quests.emit('talk:helga'); assert.deepEqual(now(), { text: QUESTS[0].steps[1].text, to: [11, 12] });
quests.emit('rest'); assert.equal(now().text, QUESTS[1].steps[0].text);
// 玩家自己去做別條：跟著剛有進展的那一條
quests.emit('talk:torg'); const collect = now(); assert.deepEqual(collect, { text: '收集素材：狼牙 0/3', to: null }, '收集沒有固定地點：不指方向');
// 計數的步驟寫出數字
quests.emit('hqboard'); quests.emit('talk:mira'); quests.emit('kill');
assert.deepEqual(now(), { text: '擊倒血狼（1/3）', to: null });
// 多個地點：最近的一個，走過的不算
quests.emit('kill'); quests.emit('kill'); quests.emit('talk:mira'); quests.emit('board'); quests.emit('talk:solvi');
quests.update({ ...W, px: 100 }); assert.deepEqual(now({ px: 100 }), { text: '走到三個地標（1/3）', to: [200, 0] });
// 手機沒有 E、F：「逆鬃」說的是畫面上那顆鈕
const said = [];
for (const q of QUESTS) for (let n = 0; n < q.steps.length; n++) { const one = createQuests({ saved: { s: Object.fromEntries(QUESTS.map((x) => [x.id, x.id === q.id ? n : x.steps.length])) } }); said.push(createGoal(one, { touch: true }).now({ ...W, matsReady: true }).text); }
assert.equal(said.length, QUESTS.reduce((k, q) => k + q.steps.length, 0));
assert.ok(said.includes('回鍛冶場，點「訂製」請托爾格打造逆鬃'));
for (const t of said) { assert.doesNotMatch(t, /按 [A-Z]|（E）|<|undefined/, t); assert.ok([...t].length <= 40, t); }
// 全部做完
const all = createQuests({ saved: { s: Object.fromEntries(QUESTS.map((q) => [q.id, q.steps.length])) } });
assert.deepEqual(createGoal(all).now(W), { text: '已完成', to: null });
// 湊齊過，後來又不夠了：說缺什麼，沒有箭頭；補齊就恢復，打好了也不再說缺
const torg = createQuests({ saved: { s: { ...Object.fromEntries(QUESTS.map((q) => [q.id, q.steps.length])), blade: 2 } } }), at = (more) => createGoal(torg).now({ ...W, ...more });
assert.deepEqual(at({ matText: '皮 5/6' }), { text: '收集素材：皮 5/6', to: null });
for (const more of [{ matsReady: true }, { crafted: true }]) assert.deepEqual(at(more), { text: QUESTS.find((q) => q.id === 'blade').steps[2].text, to: [5, 6] });
// 引導收著的時候也記得（track）
const away = createQuests(), back = createGoal(away); away.emit('talk:torg'); back.track(); away.emit('talk:helga'); back.track(); assert.equal(back.now(W).text, QUESTS[0].steps[1].text);
console.log('seed-goal：全部通過');
