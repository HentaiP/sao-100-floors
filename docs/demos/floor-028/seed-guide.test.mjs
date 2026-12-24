// 上方那一行（seed-guide.js）：用真的 quests.js、storey.js，其他照 main.js 給的樣子做假的。重點是「不確定就不指」。
// 執行：node docs/demos/floor-028/seed-guide.test.mjs
import assert from 'node:assert/strict';
import { QUESTS, createQuests } from './quests.js';
import { createGoal } from './seed-goal.js';
import { makeStorey } from './storey.js';

let writes = 0;
/** 只記得寫了什麼的元素；每次寫入都算。 */
class El {
  constructor() { this.kids = []; this.at = {}; const count = (o) => new Proxy(o, { set(t, k, v) { writes += 1; t[k] = v; return true; } }); this.style = count({}); this.dataset = count({});
    return new Proxy(this, { set(t, k, v) { writes += 1; t[k] = v; return true; } }); }
  append(...k) { this.kids.push(...k); } setAttribute(k, v) { this.at[k] = v; }
}
let made = [];
globalThis.document = { createElement: (tag) => { const e = new El(); e.tag = tag; made.push(e); return e; }, body: { append() {} } };
const { createGuide } = await import('./seed-guide.js');

/** 兩層的旅店：x 0～20、z 200～220；樓梯在 x < 4、z < 204。門在南邊外面。 */
const inn = () => ({ storey: makeStorey({ Y: 0, FY1: 0, FY2: 4, OX: 10, OZ: 210, RY: 0, ix: 10, iz: 10, inStairs: (x, z) => x < -6 && z < -6, ramp: () => 2, upper: () => true }), FY1: 0, FY2: 4,
  points: { door: { p: { x: 10, z: 221 }, lv: 1 }, bed: { p: { x: 15, z: 210 }, lv: 2 }, board: { p: { x: 5, z: 215 }, lv: 1 } } });
const npc = (key, x, z, y = 0) => ({ key, info: { name: key }, mv: { hidden: false }, n: { group: { position: { x, y, z } } } });

function scene({ x = 10, z = 180, at = {}, people = [npc('helga', 8, 208), npc('solvi', 60, 190)] } = {}) {
  made = []; const h = inn(), real = createQuests(), g = { x, z, quests: null, h, people, paths: 0, asked: 0, free: true, covered: false, html: '' };
  // only()：只剩這一條，在第幾步（真的 quests.js 沒有跳步的方法，這裡只換它說的數字）
  const said = (id) => (g.only ? (id === g.only[0] ? g.only[1] : QUESTS.find((q) => q.id === id).steps.length) : real.step(id));
  const quests = g.quests = { ...real, serialize: () => { g.asked += 1; return real.serialize(); }, step: said, active: (id) => (g.only ? id === g.only[0] : real.active(id)) };
  const W = () => ({ px: player.x, pz: player.z, npc: (k) => { const n = people.find((m) => m.key === k); return n ? [n.n.group.position.x, n.n.group.position.z] : null; }, inn: { bed: h.points.bed.p, board: h.points.board.p }, hq: null,
    landmarks: { waystone: { pos: [30, 0] }, hunters: { pos: [-60, 20] }, den: { pos: [90, 30] } }, trailhead: [0, -90], poi: { statue: [5, 120], towerFoot: [-60, 60] }, caveMouth: [100, 60], caveNote: NOTE, matsReady: false, matText: '牙 0/3', ...at });
  const NOTE = [79, 899], player = g.player = { x, z }, cam = g.cam = { yaw: Math.PI };
  const cave = g.cave = { inside: false, exitAt: { x: 0, z: 866 }, walkable: (a, b) => b < 870 || a > 70 };          // 一條直的通道，和另一頭的石室
  const inInn = (a, b) => h.storey.inLocal(...h.storey.toLocal(a, b));
  g.guide = createGuide({ player, cam, boxes: g.boxes = [], town: { z0: 140, gate: [0, 143] }, inInn, idle: () => g.free, world: () => { g.asked += 1; return W(); }, questText: () => `${g.only}${real.html(W())}`, cave, tower: { x: -60, z: 64 }, houses: [h],
    npcs: { list: people, nav: { path: (ax, az, bx, bz) => { g.paths += 1; return [[bx, bz]]; } } } }, new Map(people.map((p) => [p.key, p])), createGoal(quests), () => g.covered);
  const [arrow, label, text, dist] = [made[0], made[1], made[2], made[3]], box = made[5];                  // （made[4] 是包字的段落）
  /** 過了幾格；看得到的樣子（null：收著）。 */
  g.see = (frames = 1) => { for (let i = 0; i < frames; i++) { h.storey.step(player.x, player.z); g.guide.update(1 / 60); }
    return box.hidden ? null : { text: text.textContent, dist: dist.textContent, arrow: arrow.hidden ? null : Number(box.dataset.turn), quest: !label.hidden }; };
  g.go = (a, b) => { player.x = a; player.z = b; return g.see(60); };
  return g;
}
const blind = (s, text) => { assert.equal(s.arrow, null, s.text); assert.equal(s.dist, '', s.text); if (text) assert.match(s.text, text); };
const only = (g, id, n = 0) => { g.only = [id, n]; };

{ // 還沒說過話：最近的人；說過之後：任務
  const g = scene(); assert.deepEqual([g.see().text, g.see().quest], ['旅店內・helga', false]);
  g.guide.met(); const s = g.see(); assert.deepEqual([s.text, s.quest, s.dist], [QUESTS[0].steps[0].text, true, '28 公尺']); assert.notEqual(s.arrow, null);
  assert.equal(scene({ people: [npc('gray', 9, 209, 4), npc('solvi', 90, 190)] }).see().text, 'solvi', '樓上的人最後才找');
}
{ // 1. 不同樓層
  const g = scene(); g.guide.met(); g.quests.emit('talk:helga');                     // 床在二樓
  let s = g.see(); assert.match(s.text, /^二樓・/); assert.equal(s.dist, '41 公尺', '人在外面：指那棟的門'); assert.notEqual(s.arrow, null);
  blind(g.go(15, 210), /^二樓・/);                                                     // 一樓，床的正下方
  g.go(1, 201); blind(g.see(60));                                                       // 樓梯上
  s = g.go(8, 208); assert.equal(s.text, QUESTS[0].steps[1].text, '到了二樓就不用再寫'); assert.equal(s.dist, '7 公尺');
  g.boxes.push({ x0: 14, x1: 16, z0: 209, z1: 211 }); assert.equal(g.go(14, 210.5).dist, '就在附近', '床本身不算擋路');
  g.boxes.push({ x0: 11, x1: 12, z0: 200, z1: 220 }); blind(g.go(6, 208));               // 中間隔著牆
  g.quests.emit('rest'); s = g.see(); blind(s, /^一樓・/);                               // 布告板在一樓
  g.quests.emit('board'); blind(g.see()); assert.doesNotMatch(g.see().text, /^[一二]樓/);                                              // 目標在別處，人在樓上
}
{ // 2. 洞裡
  const g = scene({ people: [npc('helga', 8, 208), npc('gray', 40, 190)] }); g.guide.met(); only(g, 'den', 1); g.cave.inside = true;
  blind(g.go(30, 866), /舊巢石室/); assert.doesNotMatch(g.see().text, /先出洞/);
  only(g, 'den', 2); let s = g.go(30, 866); assert.match(s.text, /^先出洞・回聯隊本部/); assert.equal(s.dist, '30 公尺');
  blind(g.go(79, 899), /^先出洞/);                                                      // 隔著岩壁
  only(g, 'bounty', 2); blind(g.go(30, 866), /^擊倒血狼/);                               // 沒有固定地點：不趕人出去
  const n = scene(); n.cave.inside = true; assert.match(n.go(30, 866).text, /^先出洞・/);
}
{ // 3. 瞭望塔
  const g = scene(); g.guide.met(); only(g, 'watch', 1);
  assert.equal(g.go(-60, 40).dist, '20 公尺');
  for (const [x, z] of [[-56, 64], [-60, 68.3], [-60, 64]]) blind(g.go(x, z), /瞭望塔/);
}
{ // 6. 出城不折返
  const g = scene({ x: 0, z: 150 }); g.guide.met(); only(g, 'scout'); g.cam.yaw = 0; g.see();
  for (let z = 150; z > 120; z -= 0.5) { const { arrow } = g.go(0, z); assert.ok(Math.abs(arrow) < 60, `z=${z} 箭頭 ${arrow}`); }
}
{ // 7、8. 收著的時候也記進度；一變就重算
  const g = scene(); g.guide.show(false); assert.equal(g.see(), null); g.guide.met(); g.quests.emit('talk:solvi'); g.quests.emit('talk:torg'); g.see();
  g.guide.show(true); assert.match(g.see().text, /^收集素材/);
  g.guide.show(false); g.quests.emit('hqboard'); g.see(); g.quests.emit('talk:solvi'); g.quests.emit('board'); g.see(); g.guide.show(true); assert.match(g.see().text, /風旗塔/, '最後做的是哪一條');
  g.quests.emit('talk:helga'); assert.match(g.see().text, /床上睡一晚/, '下一格就是新的');
  const w = scene(); w.guide.met(); only(w, 'scout'); w.see(); w.cave.inside = true; w.player.z = 866; assert.match(w.see().text, /^先出洞/);
  w.cave.inside = false; w.player.z = 100; const s = w.see(); assert.ok(parseInt(s.dist, 10) < 200, s.dist);
}
{ // 箭頭還成不成立，每一格都問：不成立當場收掉，停在那裡也不會留著
  const stop = (g, from, to, text) => { assert.notEqual(g.go(...from).arrow, null, `${from} 本來有箭頭`); [g.player.x, g.player.z] = to; blind(g.see(), text); blind(g.see(600), text); };
  const a = scene(); a.guide.met(); a.quests.emit('talk:helga'); stop(a, [10, 220.2], [10, 219.9], /^二樓・/);           // 跨過旅店門檻
  const b = scene({ people: [npc('gray', 40, 190)] }); b.guide.met(); only(b, 'den', 2); b.cave.inside = true; stop(b, [30, 869.8], [30, 870.1], /^先出洞・/);      // 洞裡往旁邊一步，中間就有岩壁
  const c = scene(); c.guide.met(); only(c, 'watch', 1); stop(c, [-54.6, 64], [-55, 64], /瞭望塔/);                      // 踏上石階
  const d = scene(); d.guide.met(); d.quests.emit('talk:helga'); d.go(1, 201); d.go(8, 208); d.boxes.push({ x0: 10, x1: 12, z0: 208.3, z1: 212 }); assert.notEqual(d.see().arrow, null);
  d.player.z = 208.4; blind(d.see());                                                                                  // 樓上，牆擋在中間了
}
{ // 出城：靠邊走也不折返；門洞外面照人走的路
  const g = scene({ x: 2, z: 150 }); g.guide.met(); only(g, 'scout'); g.cam.yaw = 0; g.see(); let none = 0;
  for (let z = 150; z > 120; z -= 3.4 / 60) { g.player.z = z; const { arrow } = g.see(); if (arrow === null) none += 1; else assert.ok(Math.abs(arrow) <= 90, `z=${z.toFixed(2)} 箭頭 ${arrow}`); }
  assert.ok(none < 3 * 43, `${none} 格沒有箭頭`);                                     // 換區之後最多等一次規劃
  const w = scene({ x: 0, z: 143.2 }); w.guide.met(); only(w, 'scout'); assert.notEqual(w.see().arrow, null); w.player.z = 142.9; assert.equal(w.see().arrow, null); assert.notEqual(w.see(60).arrow, null, '停在門洞裡：下次規劃就畫回來');
  const h = scene({ x: 4, z: 142.7 }); h.guide.met(); only(h, 'scout'); h.cam.yaw = 0; assert.ok(Math.abs(h.see().arrow) > 60 && h.paths === 1, '門塔後面：先走到城門中間');
}
{ // 5. 面板開著
  const g = scene(); g.guide.met(); g.covered = true; assert.equal(g.see(), null); g.covered = false; assert.notEqual(g.see(), null);
  g.free = false; assert.equal(g.see(), null);
}
{ // 13. 沒動就不寫、不重算；人動了、目標動了才算
  const g = scene(); g.guide.met(); g.see(); writes = 0; g.paths = 0; g.see(600); assert.deepEqual([writes, g.paths], [0, 0]);
  const m = scene(); m.guide.met(); only(m, 'scout'); m.see(); m.asked = 0; m.see(600); assert.equal(m.asked, 0, '沒動就不拿世界資料');
  g.people[0].n.group.position.x += 3; g.see(60); assert.equal(g.paths, 1); g.go(12, 185); assert.ok(g.paths >= 2 && writes > 0);
}
console.log('seed-guide：全部通過');
