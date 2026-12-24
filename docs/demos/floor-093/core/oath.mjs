// 立誓（floors/floor-093/README.md §2）：四條誓約怎樣算違誓、對手怎麼讓、違誓之後的誓痕。
// 不碰畫面，可以用 Node 測。空甲與花影（avenue/）、人偶（field/golem.mjs）、團長（boss/rules/combat.mjs）共用這一份。
// 誓約存在 world.oath：{ id, broken }，沒有立誓時 id 是 null。每一場的規則物件 g.oath 指向同一份。
// 數值都是試作值，說明見 OATHS.md。
const { abs, atan2, sin, cos, round, PI } = Math,
  wrap = a => atan2(sin(a), cos(a)),
  toward = (a, b) => atan2(b.x - a.x, b.z - a.z);
export const OATHS = ['back', 'crowd', 'retreat', 'resolve']; // 不背擊、不以眾凌寡、不追退者、信念不可動搖
export const OATH = {
  back: 110, // 偏離對手正面超過幾度算背後（正後方左右各 70 度）
  sign: 0.25, // 不背擊：出招前先舉劍示意，長度是這一招前兆的幾倍
  slots: [-40, 40], // 不以眾凌寡：花影齊斬只剩她和一具分身，站在這兩個角度
  hold: { foe: 5, boss: 8 }, // 不追退者：退到幾公尺外，對手就停下來等
  field: { met: 6.5, warn: 7.5, out: 10 }, // 信念不可動搖：離空甲超過 out 公尺算離開戰場。met：靠近過才開始算
  court: { r: 26, far: 6, sec: 2 }, // 庭院裡退到半徑 r 外、而且離她超過 far 公尺，連續 sec 秒
  guard: 0.5,
  parried: 1.25, // 信念不可動搖：格擋後對手的破綻多幾秒、彈反的破綻變成幾倍
  scar: 1.25, // 誓痕：受到的傷害變成幾倍；走路也不會自動回血
  golem: { near: 5.2, sec: 2, calm: 5 }, // 不背擊：在人偶身邊站定 sec 秒、之前 calm 秒沒有攻擊它，它就讓路
};
export const createOath = () => ({ id: null, broken: false });
export const keeps = (g, id) => g.oath?.id === id && !g.oath.broken; // 立了這條，而且守著
export const scarred = g => !!g.oath?.broken;
// 立了「信念不可動搖」就不能改誓，除非已經違誓
export const canSwear = o => !(o.id === 'resolve' && !o.broken);
export function swear(o, id) {
  if (!OATHS.includes(id) || !canSwear(o)) return false;
  o.id = id;
  o.broken = false;
  return true;
}
// say(g, 類型, 內容)：由各自的規則傳入，畫面收到 oathBroken 才顯示誓痕
export function breakOath(g, id, say) {
  if (!keeps(g, id)) return false;
  g.oath.broken = true;
  say(g, 'oathBroken', { id });
  return true;
}
export const burden = (g, dmg) => (scarred(g) ? round(dmg * OATH.scar) : dmg);

// 背後：b.f 是對手的正面。bare 表示它自己轉身或衝過頭才露出背後，這時砍它不算違誓
export const behind = (b, p) => abs(wrap(toward(b, p) - b.f)) > (OATH.back * PI) / 180;
// mine：它現在的對手是不是玩家。團長轉身去對付隊友時露出的背，仍然不能砍
export function watchTurn(b, p, move, mine = () => true) {
  const was = behind(b, p);
  move();
  if (!behind(b, p) || !mine()) b.bare = false;
  else if (!was) b.bare = true;
}
