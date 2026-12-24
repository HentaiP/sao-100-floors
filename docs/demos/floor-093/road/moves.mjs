// 六具空甲的十八招（本機試做，暫訂）。每具三招，全部不重複，其中至少一招位移（層主 2026-12-22 指定）。
// 索引 0–5 是各具的招牌招，招名出處 floors/floor-093/boss.md 第四階段第 1–6 劍；6–17 是 AI 暫訂的新招。
// reach、half：扇形；inner：貼近到這個距離內掃不到；lane：直線的半寬。evade：any 都行、back 往後、side 往旁邊、gap 看花瓣。parried：彈反換到的破綻秒數，沒寫就不能彈反
// hits：[出手後幾秒, 傷害]，沒寫就是出手當下一擊。step：出手時往前幾公尺。move：位移招的說明
// shift：前兆途中的位移，以玩家為圓心。from、to 是前兆的比例；arc 轉幾度、r 移到多遠、add 比原本遠多少、air 跳多高、zig 左右折幾次、mark 落在鎖定的位置
export const MOVES = [
  {
    foe: 0, move: '低劍探步', tip: '劍尖壓低就要刺來了：格擋，或在最後一刻彈反', tele: 1.2, reach: 3.4, half: 35, evade: 'any',
    guard: 0.2, parried: 1.8, step: 1.3, dmg: 16, recover: 1, start: 2.9,
  },
  {
    foe: 1, move: '轉腰橫斬', tip: '身體往後扭就是橫掃：往後退，左右閃會被掃到', tele: 1.1, reach: 3.5, half: 100, evade: 'back',
    guard: 0.35, step: 0.4, dmg: 18, recover: 1.1, start: 2.8,
  },
  {
    foe: 2, move: '長步送劍', tip: '槍尖對準你：往左右閃，後退會被追上', tele: 1.2, reach: 7.5, lane: 0.75, evade: 'side',
    guard: 0.4, step: 3.6, dmg: 24, recover: 1.3, start: 5, dash: true,
  },
  {
    foe: 3, move: '沉肩封線', tip: '正面砍不動：等它撞出來，繞到側面或背後', tele: 1, reach: 4.2, lane: 1.1, evade: 'any',
    guard: 0.5, step: 2.6, dmg: 20, recover: 1.5, start: 3.2, dash: true,
  },
  {
    foe: 4, move: '踏步上挑', tip: '槍尖垂到地面再往上挑：彈反能換到很長的破綻', tele: 1, reach: 3.7, half: 45, evade: 'any',
    guard: 0.45, parried: 2.8, step: 1, dmg: 24, recover: 0.8, start: 3.2,
  },
  {
    foe: 5, move: '回身斜切', tip: '它轉身背對你：看花瓣讓開的縫，往空的一側閃', tele: 1, reach: 4.6, half: 180, evade: 'gap',
    guard: 0.5, step: 0.8, dmg: 20, recover: 1.3, start: 3,
  },
  // 第 1 具・劍
  {
    foe: 0, move: '退步返斬', tip: '它先往後跳，再衝回來砍：別追，等它回來時格擋或彈反', tele: 1.4, reach: 5.6, lane: 1,
    evade: 'any', guard: 0.3, parried: 2, step: 4.2, dmg: 18, recover: 1.2, start: 3.4,
    shift: { from: 0.1, to: 0.42, add: 2.6, air: 0.35 },
  },
  {
    foe: 0, move: '落霜劈', tip: '劍舉過頭，只砍正前方：往左右閃', tele: 1.1, reach: 3.4, lane: 0.7, evade: 'side', guard: 0.55,
    step: 0.7, dmg: 24, recover: 1.3, start: 2.8,
  },
  // 第 2 具・劍
  {
    foe: 1, move: '迴風連斬', tip: '左右兩刀往前壓：後退兩次，或一直格擋', tele: 1.1, reach: 3.4, half: 85, evade: 'back',
    guard: 0.3, step: 1.2,
    hits: [
      [0, 12],
      [0.5, 14],
    ],
    dmg: 12, recover: 1.3, start: 2.7,
  },
  {
    foe: 1, move: '滑步側斬', tip: '它會滑到你的側面再砍：等它停下來，格擋、彈反或閃開', tele: 1.35, reach: 3.5, half: 45,
    evade: 'any', guard: 0.3, parried: 1.8, step: 0.9, dmg: 18, recover: 1.1, start: 3.8,
    shift: { from: 0.16, to: 0.56, arc: 110, r: 2.6 },
  },
  // 第 3 具・槍
  {
    foe: 2, move: '掃雪迴桿', tip: '長桿掃一整圈：退遠，或貼到它身邊就掃不到', tele: 1.2, reach: 4.7, inner: 1.9, half: 180,
    evade: 'back', guard: 0.4, step: 0, dmg: 20, recover: 1.4, start: 3.6,
  },
  {
    foe: 2, move: '躍空下刺', tip: '它會跳到你頭上刺下來：看地上的圈，離開就好', tele: 1.5, reach: 1.9, half: 180, evade: 'any',
    guard: 0.6, step: 0, dmg: 26, recover: 1.6, start: 6.5, shift: { from: 0.5, to: 1, mark: true, air: 2.6 },
  },
  // 第 4 具・盾
  {
    foe: 3, move: '砸盾震地', tip: '盾舉過頭砸地，四周都會震到：往後退', tele: 1.2, reach: 3.6, half: 180, evade: 'back',
    guard: 0.4, step: 0, dmg: 22, recover: 1.6, start: 2.8,
  },
  {
    foe: 3, move: '盾後藏鋒', tip: '劍從盾後面刺出來：看見盾往旁邊開就彈反', tele: 1, reach: 3.3, half: 28, evade: 'any',
    guard: 0.25, parried: 2.4, step: 0.9, dmg: 16, recover: 0.9, start: 2.9,
  },
  // 第 5 具・槍
  {
    foe: 4, move: '三連點刺', tip: '連刺三下，每下都會重新對準你：一直往旁邊繞，或舉劍格擋', tele: 1.1, reach: 4.8, lane: 0.6,
    evade: 'side', guard: 0.3, step: 0.5,
    hits: [
      [0, 11],
      [0.4, 11],
      [0.85, 16],
    ],
    aim: true, dmg: 11, recover: 1.2, start: 3.9,
  },
  {
    foe: 4, move: '撐竿躍背', tip: '它撐竿跳到你背後再掃：鏡頭轉過去後，格擋、彈反或閃開', tele: 1.5, reach: 3.6, half: 65,
    evade: 'any', guard: 0.35, parried: 2.2, step: 0.7, dmg: 20, recover: 1.2, start: 4.2,
    shift: { from: 0.14, to: 0.52, arc: 180, r: 2.8, air: 1.7 },
  },
  // 第 6 具・盾
  {
    foe: 5, move: '擲盾迴旋', tip: '盾飛出去還會飛回來：往旁邊閃，趁它手上沒有盾時攻擊', tele: 1.2, reach: 9, lane: 0.8,
    evade: 'side', guard: 0.4, step: 0,
    hits: [
      [0.12, 14],
      [0.8, 14],
    ],
    thrown: true, dmg: 14, recover: 1.2, start: 5.5,
  },
  {
    foe: 5, move: '折步迫近', tip: '它左右折步衝過來再砍：等最後一步停下，往後退或彈反', tele: 1.5, reach: 3.4, half: 80,
    evade: 'back', guard: 0.4, parried: 2, step: 0.8, dmg: 18, recover: 1.4, start: 6.5,
    shift: { from: 0.1, to: 0.64, r: 2.7, zig: 3 },
  },
];
// 每具的三招與連段。數字是 MOVES 的索引；前三次出招依序是這三招各一次，讓玩家都看過
export const KIT = [
  {
    moves: [0, 7, 6],
    chains: [
      [0, 7],
      [6, 0],
      [7, 0],
    ],
  },
  {
    moves: [1, 9, 8],
    chains: [
      [1, 9],
      [9, 8],
      [8, 1],
    ],
  },
  {
    moves: [2, 10, 11],
    chains: [
      [2, 10],
      [10, 11],
      [11, 10],
    ],
  },
  {
    moves: [3, 13, 12],
    chains: [
      [13, 12],
      [3, 13],
      [12, 3],
    ],
  },
  {
    moves: [4, 15, 14],
    chains: [
      [15, 4],
      [14, 15],
      [4, 14],
    ],
  },
  {
    moves: [5, 17, 16],
    chains: [
      [16, 17],
      [17, 5],
      [5, 16],
    ],
  },
];
export const moves = m => !!(m.shift || m.dash); // 是不是位移招
