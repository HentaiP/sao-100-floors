# 共用地面攻擊預警（ground-warn）

怪物出手前在地上標出會打到的範圍，有圓形和扇形兩種。內側的填色隨出手進度往外擴大，碰到邊線就是命中的時刻。three.js 由樓層傳入，不直接匯入，已在 r170 與第 61 層的版本測試。

## 用法

```js
import * as THREE from 'three';
import { createGroundWarn } from '../../shared/ground-warn/ground-warn.js';

// 同時會出現幾個就建幾個，之後重複使用
const warn = createGroundWarn({ THREE, scene });

// 開始蓄力：半徑與角度直接用傷害判定的數字
const area = { x: foe.x, y: groundY, z: foe.z, radius: 3.9, facing: foe.yaw, halfAngle: 1.1 };
warn.show(area);
// 蓄力期間每幀，0 到 1
warn.progress(1 - timeLeft / windup);
// 命中那一刻，用同一份範圍判定
if (warn.covers(player.x, player.z)) hurt();
warn.land();
// 怪物被打斷或倒下
warn.cancel();
// 每幀
warn.update(dt);
// 換場或離開
warn.dispose();
```

- `radius` 單位為公尺。`halfAngle` 是扇形中線到一側的弧度，省略就是圓形。
- `facing` 為弧度，0 朝 +z、π/2 朝 +x，等於 `Math.atan2(dx, dz)`，和正面朝 +z 的模型的 `rotation.y` 相同。
- 預警不會自己結束，由樓層呼叫 `land()`（閃一下再淡出）、`cancel()`（直接淡出）或 `hide()`（立即消失）。暫停時不呼叫 `update` 即可。
- `show` 可另給 `color`，只用於這一次。
- 建立時的選項：`color` 預設顏色、`lift` 離地高度（預設 0.05 公尺）、`overGround` 為 `true` 時不被地面和物件遮住、`calm` 為 `true` 時沒有流動和閃光，供減少動態效果使用。

## 畫面與判定要一致

圖形的外緣就是 `radius` 與 `halfAngle`，沒有另外放大。判定時若加上角色體型或緩衝距離，傳入的 `radius` 也要加，否則玩家站在圈外仍會受傷。只做判定、不需要畫面時，可從 `ground-warn-core.js` 匯入 `covers(area, x, z)`。

預警圈不會被射線打到，樓層用整個場景做點選時不必另外排除。

## 限制

預警是一片水平面，不會貼合斜坡。坡地可調高 `lift` 或用 `overGround`。

## 效能

每個預警 2 個三角形、1 次繪製，沒有顯示時不繪製。每幀不配置物件。

## 測試

```
node --test "docs/shared/ground-warn/tests/*.test.mjs"
```

畫面看 [範例頁](example.html)，`?three=r170` 換 three.js 版本，`?t=0.6` 停在指定進度，`?calm=1` 看減少動態效果。

## 來源與授權

著色器改自 [00GameDevs-VFX-Library](https://github.com/00vchannel/00GameDevs-VFX-Library)（MIT）。授權全文在 [LICENSE.txt](LICENSE.txt)，複製本模組時要一併保留。
