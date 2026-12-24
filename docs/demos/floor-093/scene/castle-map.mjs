// 守誓騎士城的平面。座標：東 +x、北 -z；城中心 (0, 320)、半徑 200（floors/floor-093/README.md「城內地點」）。
// 沒有依賴 three，Node 測試直接讀這一份。
export const CITY = { x: 0, z: 320, r: 200 },
  LOOK = 7; // LOOK：南城牆望台的高度
export const STREET = 6,
  LANE = 5;
export const SHAPES = [
  { id: 'gate', x: 0, z: 320, r: 5.1, y: () => 0.42 },
  { id: 'step', x: 0, z: 320, r: 6.3, y: () => 0.22 }, // 轉移門的台階
  { id: 'plaza', x: 0, z: 320, r: 30 },
  { id: 'south', x0: -STREET, x1: STREET, z0: 340, z1: 508 },
  { id: 'southGate', x0: -3.6, x1: 3.6, z0: 505, z1: 530 },
  { id: 'landing', x: 0, z: 536, r: 12 },
  { id: 'north', x0: -STREET, x1: STREET, z0: 131, z1: 300 },
  { id: 'northGate', x0: -3.6, x1: 3.6, z0: 118, z1: 134 },
  { id: 'northYard', x0: -8.7, x1: 8.7, z0: 125.85, z1: 134 },
  { id: 'west', x0: -112, x1: -25, z0: 320 - LANE, z1: 320 + LANE },
  { id: 'forge', x: -128, z: 320, r: 22 },
  { id: 'westGate', x0: -203, x1: -145, z0: 316.6, z1: 323.4 }, // 礦工走的側門，通往櫻花山
  { id: 'east', x0: 25, x1: 100, z0: 320 - LANE, z1: 320 + LANE },
  { id: 'eastNorth', x0: 90, x1: 100, z0: 214, z1: 325 },
  { id: 'grave', x: 95, z: 198, r: 22 },
  { id: 'ramp', x0: 5, x1: 34, z0: 494, z1: 500, y: x => LOOK * Math.min(1, Math.max(0, (x - 8) / 25)) },
  { id: 'lookout', x0: 33, x1: 64, z0: 494, z1: 511, y: () => LOOK },
];
// 北半圈，朝向圓心；六座刻誓詞、六座空著
export const TOMBS = Array.from({ length: 12 }, (_, i) => {
  const a = Math.PI + ((i + 0.5) / 12) * Math.PI,
    r = 15.5;
  return { x: 95 + Math.cos(a) * r, z: 198 + Math.sin(a) * r, a, carved: i % 2 === 0 };
});
export const VOWS = [-6.6, 6.6].map(x => ({ x, z: 126.2 })); // 北門兩座門塔正面的誓詞板，立誓時站的位置
export const PORTAL = { x: 0, z: 320 },
  ANVIL = { x: -128, z: 322 },
  SMITH = { x: -128, z: 322.92, face: Math.PI },
  FURNACE = { x: -141, z: 320 };
export const LAMPS = [];
for (let z = 352, i = 0; z < 500; z += 18, i++) LAMPS.push([i % 2 ? 5.4 : -5.4, z]);
for (let z = 286, i = 0; z > 138; z -= 18, i++) LAMPS.push([i % 2 ? 5.4 : -5.4, z]);
for (let x = -44, i = 0; x > -104; x -= 18, i++) LAMPS.push([x, i % 2 ? 324.4 : 315.6]);
for (let x = 44, i = 0; x < 88; x += 18, i++) LAMPS.push([x, i % 2 ? 324.4 : 315.6]);
for (let z = 300, i = 0; z > 222; z -= 18, i++) LAMPS.push([i % 2 ? 99.4 : 90.6, z]);
for (let i = 0; i < 8; i++) {
  const a = ((i + 0.5) / 8) * Math.PI * 2;
  LAMPS.push([Math.cos(a) * 24, 320 + Math.sin(a) * 24]);
}
export const BLOCKS = [
  [PORTAL.x - 3.4, PORTAL.z, 1],
  [PORTAL.x + 3.4, PORTAL.z, 1],
  [ANVIL.x, ANVIL.z, 0.9],
  [SMITH.x, SMITH.z, 0.35],
  [FURNACE.x, FURNACE.z, 4.6],
  [-126, 336, 2.2],
  ...TOMBS.map(t => [t.x, t.z, 0.8]),
  ...LAMPS.map(([x, z]) => [x, z, 0.25]),
  [-17, 337, 0.7],
  [17, 337, 0.7],
  [-17, 303, 0.7],
  [17, 303, 0.7],
  [95, 190, 0.7],
];
export const TREES = [
  [-17, 337, 1.15],
  [17, 337, 1.1],
  [-17, 303, 1.1],
  [17, 303, 1.15],
  [95, 190, 1.35],
];
export const PLACES = [
  ['landing', 'w.stairs'],
  ['southGate', 'w.southGate'],
  ['ramp', 'w.lookout'],
  ['lookout', 'w.lookout'],
  ['plaza', 'w.plaza'],
  ['forge', 'w.forge'],
  ['westGate', 'w.westGate'],
  ['grave', 'w.grave'],
  ['northGate', 'w.northGate'],
  ['northYard', 'w.northGate'],
  ['south', 'w.southStreet'],
  ['north', 'w.northStreet'],
  ['west', 'w.westStreet'],
  ['east', 'w.eastStreet'],
  ['eastNorth', 'w.eastStreet'],
];
// x、z、面向（0 朝南）
export const GUARDS = [
  [-4.6, 498, 0],
  [4.6, 484, 0],
  [-4.6, 140, Math.PI],
  [4.6, 140, Math.PI],
  [-22, 312, Math.PI / 2],
  [22, 330, -Math.PI / 2],
  [58, 509, 0],
  [80, 214, Math.PI / 2],
];
