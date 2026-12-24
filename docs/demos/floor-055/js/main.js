/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 程式入口（組裝器）
 * 職責：建立 kernel、依原單檔順序註冊並初始化全部模組、接入共用模組。
 * 想改某個功能不要改這裡，去對應模組（見 README 目錄導覽）。
 */
import * as THREE_NS from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { createKernel } from './core/context.js';
import { loadSharedModules } from './core/shared-modules.js';
import * as m0 from './utils/math.js';
import * as m1 from './core/renderer.js';
import * as m2 from './world/sky.js';
import * as m3 from './world/textures.js';
import * as m4 from './world/geometry.js';
import * as m5 from './systems/collision.js';
import * as m6 from './world/terrain.js';
import * as m7 from './world/building-parts.js';
import * as m8 from './world/walls-gates.js';
import * as m9 from './world/fortress.js';
import * as m10 from './world/teleport-gate.js';
import * as m11 from './world/town.js';
import * as m12 from './world/snowfield.js';
import * as m13 from './world/canyon.js';
import * as mArt from './world/art-polish.js';
import * as m14 from './systems/particles.js';
import * as m15 from './characters/figure-core.js';
import * as m16 from './characters/face.js';
import * as m17 from './characters/hair.js';
import * as m18 from './characters/garments.js';
import * as m19 from './characters/weapons.js';
import * as m20 from './ui/labels.js';
import * as m21 from './characters/npcs.js';
import * as m22 from './characters/monsters.js';
import * as m23 from './characters/white-wyrm.js';
import * as m24 from './systems/audio.js';
import * as m25 from './characters/player.js';
import * as m26 from './ui/hud.js';
import * as m27 from './systems/dialogue.js';
import * as m28 from './systems/interaction.js';
import * as m29 from './systems/input.js';
import * as m30 from './systems/daynight.js';
import * as mSky from './systems/sky-system.js';
import * as mSkyBridge from './systems/sky-bridge.js';
import * as m31 from './systems/loop.js';
import * as x1 from './world/expansion-places.js';
import * as x2 from './world/exploration.js';
import * as x3 from './ui/expansion-ui.js';
import * as x4 from './systems/npc-schedule.js';
import * as x5 from './systems/expansion.js';
import * as m32 from './characters/boss-ironlord.js';
import * as mPolish from './systems/boss-polish.js';
import * as m33 from './systems/boss.js';

import * as mSharedMenu from './ui/shared-menu.js';
import * as mSharedHud from './ui/shared-hud.js';
import * as mSharedModels from './world/shared-models.js';

const modules = [mSharedMenu, m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13, mArt, m14, m15, m16, m17, m18, m19, m20, m21, m22, m23, m24, m25, m26, m27, m28, m29, m30, mSky, mSkyBridge, x1, x2, x3, x4, x5, m32, m33, m31, mSharedHud, mSharedModels];

// 原單檔把 Three.js 與 addons 打包成全域 THREE；模組版用 importmap 載入，
// 再組回同形狀的物件，場景程式碼一行不用改。
const THREE = { ...THREE_NS, RoundedBoxGeometry, RoomEnvironment, BufferGeometryUtils };
const kernel = createKernel(THREE);
window.__kernel = kernel; // 驗收/除錯用

addEventListener('error', e => {
  const d = document.getElementById('err');
  if (d) { d.style.display = 'block'; d.textContent = '發生錯誤：' + (e.message || e.error || '未知'); }
});

// 共用模組（LINK START 登入、SAO VFX）先載入，失敗不擋場景。
loadSharedModules(kernel, { floorNumber: 55, floorTitle: '鋼鐵要塞格朗札姆' });

modules.splice(modules.indexOf(m32), 0, mPolish); // Boss 打磨演出（55）
// 兩階段組裝：先註冊全部函數（等同原閉包函數提升），再依序初始化。
for (const m of modules) m.register(kernel);
for (const m of modules) await m.init(kernel);

// 共用光影管線（floor-001 aincrad-lighting）在場景就緒後接入，
// 軟體渲染或 ?lighting=legacy 時自動退回原本的渲染路徑。
loadSharedModules(kernel, { floorNumber: 55, floorTitle: '鋼鐵要塞格朗札姆', lightingOnly: true });
