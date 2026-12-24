// 店主旁邊的「訂製」「點餐」「換防具」（seed-craft.js）：看得到才按得到，兩邊問的是同一件事。執行：node docs/demos/floor-028/seed-craft.test.mjs
import assert from 'node:assert/strict';
import { createShopKey } from './seed-craft.js';

const el = (tag) => ({ tag, hidden: false, style: {}, kids: [], on: new Set(), append(...k) { this.kids.push(...k); }, blur() {}, classList: { toggle() {} } });
function shop({ touch = true, beside = false } = {}) {
  let key = null;
  const boxes = { npcTalk: { hidden: true }, npcPrompt: { hidden: true }, actPrompt: { hidden: true } };
  globalThis.innerHeight = 800; globalThis.matchMedia = () => ({ matches: touch });
  globalThis.document = { createElement: el, getElementById: (id) => boxes[id], body: { append(e) { key = e; }, classList: { contains: (c) => c === 'seed-near' && s.beside } } };
  const man = () => ({ mv: { hidden: false }, n: { group: { position: { x: 0, y: 0, z: 0 } } } }), who = { torg: man(), otto: man(), vera: man() };
  const s = { beside, free: true, ground: 0, indoors: () => false, at: 'torg', opened: [], boxes, who };
  const frame = createShopKey({ player: { x: 1, z: 0 }, groundAt: () => s.ground, inInn: (x) => s.indoors(x) },
    [['torg', '訂製'], ['otto', '點餐'], ['vera', '換防具']].map(([k, label]) => ({ npc: who[k], label, near: () => s.at === k, open: () => s.opened.push(k) })), () => s.free);
  /** 看得到；直接觸發點擊開不開得了。 */
  s.can = () => { frame(); const n = s.opened.length; key.onclick(); return [!key.hidden, s.opened.length > n]; };
  s.frame = frame; s.key = () => key; s.label = () => key.kids.at(-1).textContent;
  return s;
}
{
  const s = shop();
  for (const [who, label] of [['torg', '訂製'], ['otto', '點餐'], ['vera', '換防具']]) { s.at = who; assert.deepEqual(s.can(), [true, true]); assert.deepEqual([s.label(), s.opened.at(-1)], [label, who]); }
  s.at = 'torg';
  for (const [why, change, back] of [['離太遠', () => { s.at = null; }, () => { s.at = 'torg'; }], ['在說話、有面板、在打', () => { s.free = false; }, () => { s.free = true; }],
    ['他回家了', () => { s.who.torg.mv.hidden = true; }, () => { s.who.torg.mv.hidden = false; }], ['樓上樓下', () => { s.ground = 4.1; }, () => { s.ground = 0; }],
    ['隔著旅店的牆', () => { s.indoors = (x) => x === 0; }, () => { s.indoors = () => false; }]]) { change(); assert.deepEqual(s.can(), [false, false], why); back(); assert.deepEqual(s.can(), [true, true], why); }
  s.frame(); s.free = false; const n = s.opened.length; s.key().onclick(); assert.equal(s.opened.length, n, '鈕還沒來得及收：點了也不開');
}
{ // 位置：旁邊是原本的提示或台詞時，疊在最上面那一個的上面；外殼的鈕在時照樣式表
  const s = shop(), at = (top) => ({ hidden: false, getBoundingClientRect: () => ({ top }) }); s.at = 'otto';
  s.boxes.npcPrompt = at(700); s.frame(); assert.equal(s.key().style.bottom, '110px');
  s.boxes.npcTalk = at(610); s.frame(); assert.equal(s.key().style.bottom, '200px');
  s.beside = true; s.frame(); assert.equal(s.key().style.bottom, '');
}
{ // 有鍵盤：原本的提示就寫著 F，只有提示歸外殼時才放鈕
  const s = shop({ touch: false }); assert.deepEqual(s.can(), [false, false]); s.beside = true; assert.deepEqual(s.can(), [true, true]);
}
console.log('seed-craft：全部通過');
