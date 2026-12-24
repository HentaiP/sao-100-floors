// 接上外殼的那一支（seed-link.js），配假的外殼與假的頁面。執行：node docs/demos/floor-028/seed-link.test.mjs
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

// 只要 import 得進來：談話鏡頭在這裡不會真的用到
registerHooks({ resolve: (name, context, next) => (name === 'three' ? { url: 'data:text/javascript,export class Vector3{} export class PointLight{}', shortCircuit: true } : next(name, context)) });

const classes = () => { const s = new Set(); return { add: (...c) => c.forEach((x) => s.add(x)), remove: (...c) => c.forEach((x) => s.delete(x)), contains: (c) => s.has(c), toggle: (c, on = !s.has(c)) => { if (on) s.add(c); else s.delete(c); return on; } }; };
const el = (tag = 'div') => ({ tag, hidden: false, textContent: '', style: {}, dataset: {}, classList: classes(), kids: [], append(...k) { this.kids.push(...k); }, addEventListener() {}, setAttribute() {}, blur() {}, getBoundingClientRect: () => ({ top: 700 }) });
const NPCS = ['rin', 'helga', 'solvi', 'torg', 'gray', 'otto', 'vera'];
const pass = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 1)); };
let turn = 0;

/** 開一頁。framed：在外殼的框裡。boss：Boss 頁。 */
async function page({ framed = true, boss = false, search = '?shell=https%3A%2F%2Fplay.example', touch = true } = {}) {
  const on = {}, ids = new Map(), body = el('body'), sent = [], did = [];
  const get = (id) => { if (!ids.has(id)) ids.set(id, Object.assign(el(), { id, hidden: true })); return ids.get(id); };
  const window = { addEventListener: (t, f) => (on[t] ??= []).push(f) }; window.parent = framed ? { postMessage: (m) => sent.push(m) } : window;
  Object.assign(globalThis, { window, location: { search }, innerWidth: 390, innerHeight: 800, matchMedia: () => ({ matches: touch }), addEventListener: window.addEventListener,
    document: { body, head: { appendChild: (l) => did.push(l.href) }, getElementById: get, createElement: el, addEventListener() {} } });
  const link = await import(`./seed-link.js?${turn += 1}`), port = link.connect({ game: !boss });
  const s = { on, ids, get, body, sent, did, link, port, heard: [], lines: [] };
  if (!port) return s;
  const { port1, port2 } = new MessageChannel(); s.close = () => { port1.close(); port2.close(); };
  port1.onmessage = ({ data }) => s.heard.push(data);
  s.say = async (...list) => { for (const m of list) port1.postMessage(m); await pass(); };
  on.message.forEach((f) => f({ source: window.parent, origin: 'https://play.example', data: { seed: 'shell', type: 'hello', version: 1 }, ports: [port2] }));
  const list = NPCS.map((key, i) => ({ key, info: { name: key }, turnable: true, mv: { hidden: false, goal: { mode: 'stand' } }, n: { group: { position: { x: i * 10, y: 0, z: 0 }, rotation: { y: 0 }, scale: { y: 1 } } } })), by = (k) => list.find((n) => n.key === k);
  const player = { x: 0, z: 0, heading: 0, group: { visible: true, position: { y: 0 } } }, view = { mode: 'walk' };
  const camera = { position: { x: 0, y: 5, z: 5, clone: () => ({}) }, quaternion: { clone: () => ({}) } }, hours = { ms: 12 * 3600000, get time() { return { hours: this.ms / 3600000 % 24 }; }, setHours(h) { this.ms = h * 3600000; }, setMs(v) { this.ms = v; } };
  s.hours = () => hours.time.hours;
  s.shop = { near: null, opened: [] };
  s.start = () => { s.seed = link.start({ npcs: { list, murmur: () => '嗨', hold() {}, arrange() {}, nav: { path: () => [] } }, camera, voice: { stop() {} }, block: (yes) => { s.blocked = yes; }, clock: hours, leadS: 90,
    game: boss ? null : { adopt() {}, scene: { add() {} }, canvas: el(), player, cam: { yaw: 0 }, boxes: [], groundAt: () => 0, view, setView: (m) => { view.mode = m; }, menu: { show() {} }, town: { z0: 100, gate: [0, 103] }, inInn: () => false,
      quests: { step: () => 0, active: () => false, serialize: () => ({ flags: {} }), count: () => 0 }, world: () => ({}), questText: () => '', cave: { inside: false }, tower: null, houses: [],
      craft: { near: () => s.shop.near === 'torg', open: () => s.shop.opened.push('torg') }, counter: { near: (k) => s.shop.near === k, open: (k) => s.shop.opened.push(k) },
      dark: () => 0, moving: () => false, idle: () => true, free: () => !s.blocked, begin() {}, sound() {}, map() {}, fighting: () => false } }); };
  /** 站在誰旁邊；回傳這個人的提示與對話是不是歸外殼。talking：正在說原本的台詞。 */
  s.at = async (key, talking = false) => { const best = key && by(key), out = s.seed.onNpc(best || null, talking ? best : null); await pass(); return out; };
  return s;
}
const PRESENT = (...npcs) => ({ type: 'present', npcs }), TIME = (phase, weather) => ({ type: 'time', phase, weather }), PAUSE = (on) => ({ type: 'pause', on });

{ // 外殼只接手一部分的人：其他人照原本的提示與台詞，手機點得到
  const s = await page(); s.start(); await s.say(PRESENT(), PAUSE(true)); await s.say(PRESENT('rin'), PAUSE(false));
  assert.deepEqual([await s.at('rin'), s.seed.takeE()], [true, true], '凜歸外殼');
  assert.deepEqual([await s.at('helga'), s.seed.beside, s.seed.takeE()], [false, false, false], '赫爾嘉不歸外殼：提示不收、E 是原本的台詞');
  assert.equal(await s.at('helga', true), false, '原本的台詞照常顯示');
  assert.deepEqual(s.heard.filter((m) => m.type === 'near').at(-1), { type: 'near', npc: null }, '外殼也不放「跟她說話」');
  assert.equal(await s.at('otto'), false);
  // 面板開著時外殼說誰都不能談：不是真的沒有人，收起來之後照舊
  s.blocked = true; await s.at('rin'); assert.equal(s.heard.filter((m) => m.type === 'busy').at(-1).on, true); await s.say(PRESENT());
  assert.equal(await s.at('rin'), true, '面板開著時，凜的提示不會冒出來'); s.blocked = false; await s.at('rin'); await s.say(PRESENT('rin'));
  assert.deepEqual([await s.at('rin'), s.seed.beside], [true, true]);
  await s.say(PRESENT()); assert.equal(await s.at('rin'), false, '真的一個都沒有：全部照原本的');
  s.close();
}
{ // 奧托與薇拉：手機旁邊有鈕
  const s = await page(); s.start(); await s.say(PRESENT('rin', 'torg'), PAUSE(false)); const key = s.body.kids.find((k) => k.id === 'seedCraft');
  for (const [who, label] of [['otto', '點餐'], ['vera', '換防具'], ['torg', '訂製']]) { s.shop.near = who; await s.at(who); s.seed.frame(0.016); assert.deepEqual([key.hidden, key.kids.at(-1).textContent], [false, label]); key.onclick(); assert.equal(s.shop.opened.at(-1), who); }
  s.close();
}
{ // 暴風雨前的 90 秒預警：不管外殼的通知誰先到。從門口進來、從 Boss 頁回來（沒有進門畫面）；只送人與天氣的外殼（seed-port 的 example.html）也是
  const CLEAR = TIME('noon', 'clear_cold_wind'), STORM = TIME('noon', 'sudden_storm'), RIN = PRESENT('rin');
  const DOOR = [PRESENT(), PAUSE(true)], orders = { 只送人與天氣: (t) => [RIN, t], 先放開暫停: (t) => [PAUSE(false), RIN, t], 先說人: (t) => [RIN, t, PAUSE(false)], 天氣最後: (t) => [RIN, PAUSE(false), t], 從門口: (t) => [...DOOR, t, RIN, PAUSE(false)] };
  /** 像 main.js：沒有暫停才走，把上一格的樣子交回去。 */
  const sim = (s) => { let shown = null; return (n = 3) => { let w = null; for (let i = 0; i < n && !s.blocked; i++) { w = s.seed.weather(0.016, shown); shown = w ? w.phase : shown ?? 'clear'; } return w; }; };
  for (const [name, order] of Object.entries(orders)) {
    const s = await page(), run = sim(s); s.start(); if (name === '從門口') s.seed.begin(() => {}); for (const m of order(CLEAR)) { await s.say(m); run(); } assert.equal(run().phase, 'clear', name);
    await s.say(STORM); const w = run(1); assert.equal(w.phase, 'warning', name); assert.ok(w.until > 89.9, name); s.close();
    // 進場前就在下的：進來時已經在下（場景蓋好之前外殼都說完了；在門口等的時候才開始下也一樣）
    const t = await page(), go = sim(t); if (name === '從門口') { t.start(); t.seed.begin(() => {}); await t.say(...DOOR, CLEAR); go(); await t.say(STORM); go(); await t.say(RIN, PAUSE(false)); } else { await t.say(...order(STORM)); t.start(); } assert.equal(go(1).phase, 'storm', `${name}：進來之前就在下`); t.close();
  }
}
{ // 打到一半才知道時段（例如剛登入）：Boss 頁與主場景都用 30 秒慢慢暗下來。還沒開始就知道的，直接到位
  for (const boss of [true, false]) {
    const s = await page({ boss }), run = (n) => { for (let i = 0; i < n; i++) { s.seed.tick(0.1); if (!boss) s.seed.weather(0.1, 'clear'); } }; s.start();
    await s.say(PRESENT(...(boss ? [] : ['rin'])), TIME(null, null), PAUSE(false)); run(5); assert.equal(s.hours(), 12); await s.say(TIME('night', null)); run(1); assert.ok(s.hours() < 12.2, `${boss ? 'Boss 頁' : '主場景'}：一下子變成 ${s.hours()} 點`);
    run(149); assert.ok(Math.abs(s.hours() - 17.5) < 0.2, `15 秒走一半：${s.hours()}`); run(151); assert.ok(Math.abs(s.hours() - 23) < 0.01); s.close();
    const t = await page({ boss }); await t.say(PRESENT(), TIME('night', null), PAUSE(false)); t.start(); assert.equal(t.hours(), 23, '開始之前就知道'); t.close();
  }
}
{ // 場景清單的動作代號寫什麼都不會讓畫面停住：不認得的當作沒有。真的有的照做，做壞了也只是不做
  const { createActs } = await import('./seed-acts.js'), vec = () => ({ set() {}, clone: vec, lerpVectors() {} });
  const man = () => ({ mv: { arrived: true, goal: { mode: 'stand' } }, n: { arms: [0, 1].map(() => ({ target: vec(), pole: vec() })), look: { wantYaw: 0, wantPitch: 0 }, group: { rotation: { y: 0 } } } });
  for (const odd of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'dance', '', 7, {}, null]) { const acts = createActs(), npc = man(); acts.set(npc, odd); assert.deepEqual([acts.busy(npc), npc.think ?? null], [false, null], String(odd)); acts.set(npc, 'think'); npc.think(1); acts.set(npc, odd); assert.equal(acts.busy(npc), false); for (let t = 1; t < 3; t += 0.1) npc.think?.(t); assert.equal(npc.think ?? null, null, `${String(odd)}：收回來`); }
  const warn = console.warn; console.warn = () => {}; const acts = createActs(), bad = man(); bad.n.arms = null; acts.set(bad, 'think'); bad.think(1); assert.equal(bad.think, null); console.warn = warn;
  const s = await page(); s.start(); await s.say(PRESENT('rin'), PAUSE(false)); await s.say({ type: 'thinking', npc: 'rin', on: true, act: '__proto__' }, { type: 'open', what: '__proto__' }, { type: 'open', what: 'constructor' }, TIME('__proto__', '__proto__')); s.seed.tick(0.1); s.seed.weather(0.1, 'clear'); s.seed.frame(0.1); assert.equal(s.body.dataset.block, undefined); s.close();
}
{ // 直接打開帶著 ?shell= 的網址、不是網址的 shell：都不算在外殼裡
  for (const [framed, search] of [[false, undefined], [true, '?shell=nonsense'], [true, '?shell=null'], [true, '']]) {
    const s = await page({ framed, search }); assert.deepEqual([s.port, s.sent], [null, []], search);
    const boot = readFileSync(new URL('seed-boot.js', import.meta.url), 'utf8'); (0, eval)(boot);
    assert.deepEqual([s.body.classList.contains('in-shell'), s.body.classList.contains('pocket'), s.did], [false, false, []], `${search}：介面照平常`);
    const main = readFileSync(new URL('main.js', import.meta.url), 'utf8'), i = main.indexOf('let SHELL = null;'), part = main.slice(i, main.indexOf('\nconst inShell', i));
    assert.equal(new Function('QS', 'window', `${part}\nreturn SHELL;`)(new URLSearchParams(location.search), window), null, `${search}：main.js 也一樣`);
  }
  const s = await page(); (0, eval)(readFileSync(new URL('seed-boot.js', import.meta.url), 'utf8')); assert.ok(s.body.classList.contains('in-shell') && s.did.length > 10); s.close();
}
console.log('seed-link：全部通過');
process.exit(0);
