# 第 28 層在 The Seed 裡

<!-- ai_assisted: true · human_reviewed: false -->

第 28 層原作者：@clktease。這份只說放進 [The Seed](https://github.com/waterdolphinkiller/the-seed) 的網站時（在它的框裡，網址有 `?shell=`）多出來的東西。直接打開 `index.html`、`boss.html` 時，玩法與畫面照舊。接法見 [docs/shared/seed-port/README.md](../../shared/seed-port/README.md)。

登入、輸入列、回答、語音都在外殼那一邊，這一層拿不到，也不需要。

## 在外殼裡哪裡不同

**進場**
- 沒有 LINK START，也沒有說明卡：載入完就站在遺跡哨，面向城門。
- 蓋好之前只有載入畫面與進度。

**對話**
- 站在凜、赫爾嘉、索爾維、托爾格、葛雷旁邊，按 E 或點外殼的按鈕，就能打字聊天。外殼沒有接手的人，用原本的台詞與提示。
- 走近時先出現一句原本的招呼，小字、不出聲。
- 談話時鏡頭轉到看得見對方臉的地方，玩家不能動，也不會受傷。
- 有別人走近也不會打斷；玩家問的事還沒聽到回答，他會留在原地（最多 10 分鐘）。
- 門、布告板和人，哪個近，E 就做哪個，提示也寫那一個。
- 隔著旅店的牆不能談話。

**時間、天氣與存檔**
- 天色、作息與天氣跟 The Seed 的世界走。網址有 `?h=` 或 `?date=` 時照網址。
- 換時段時，天色用 30 秒慢慢過去。
- 天氣對到這一層原有的狀態。冷霧與陰天只改畫面，嗅跡、狼的視距和風向照舊：

  | The Seed 的天氣 | 這一層 |
  | :--- | :--- |
  | `clear_cold_wind` | 平常的晴天 |
  | `cold_fog` | 陰天，霧變濃，看得到 90 公尺左右 |
  | `overcast` | 雲變厚，光線暗一點 |
  | `sudden_storm` | 先升黑旗、敲三聲鐘，90 秒後下暴風雨；世界的雨停了就停 |
  | 不知道，或這裡沒有的代號 | 照這一層自己的時程 |

- The Seed 不會先說要下雨，所以這裡的雨比世界晚 90 秒。玩家進場前就在下的，進來時已經在下。
- 天色與倒數照真的時間走，不受手機幀數影響。切到別的 App 時會停，回來接著數。
- 夜裡大家不回家，留在狼燈亭一樓。
- 旅店與寄物箱的存檔只留到離開這一頁，睡醒後的提示也這樣寫。

**畫面**
- 上方一行「現在要做什麼」：還沒跟五位之一說過話時是最近的人，之後是 `quests.js` 現在的那一步，附方向與距離。不確定怎麼走就只寫字，不畫箭頭。外殼的選單可以收起它。
- 原本的介面收在外殼的選單裡，一次看一塊。戰鬥時血量與技能自己出現。
- 提示點得到。手機沒有 F 鍵，所以托爾格、奧托、薇拉旁邊各有一顆「訂製」「點餐」「換防具」。
- 數值來源、音樂作者與授權在「聲音與畫質」裡打開。

**效能**
- 人物用預先算好的身體（`models/npc-bodies.bin`），不現場算。檔案下載不到或內容不對，整批改回現場算。
- 草與地面切成一塊一塊，看不到的不畫。
- 手機另外：18 公尺外的草葉用較少的段數；十幾盞點光源每格只算影響最大的四盞；陰影隔一格更新；45 公尺外的狼三格換一次姿勢，40 公尺外的旗面隔一格才動。
- 顏色、材質、草的位置與數量、燈的亮度都沒有動。

## 檔案

| 檔案 | 做什麼 |
| :--- | :--- |
| `seed-boot.js` | `<body>` 裡的第一支：在外殼裡先收好介面、先開始下載大檔案。直接打開時什麼都不做 |
| `seed-link.js`、`seed-link.css` | 接上外殼：誰在旁邊、跟誰說話 |
| `seed-world.js` | 世界的時段與天氣 |
| `seed-acts.js` | 等回答時的動作 |
| `seed-lite.js`、`npc-bodies.js` | 分段蓋場景、讀人物的身體、草、地面與燈 |
| `seed-screen.js`、`seed-walls.js` | 談話鏡頭、手機的介面、鏡頭不退進牆裡 |
| `seed-guide.js`、`seed-goal.js` | 「現在要做什麼」與方向 |
| `seed-craft.js` | 「訂製」「點餐」「換防具」 |

除了 `seed-boot.js`，直接打開時都不會載入。

## 改了東西之後

**改了人物的身體**（`npcs.js`、`poi.js`、`forest-folk.js`、`npc-body.js`）：重做 `models/npc-bodies.bin`。沒重做也不會壞，指紋不合的身體會現場算，只是載入變慢。指紋包含人物的形狀與產生網格的每一個函式；`npc-bodies.test.mjs` 會檢查有沒有漏。在裝了 `playwright-core` 與 `meshoptimizer`（0.22）的資料夾執行，`--three` 是解開的 three 0.170 套件：

```bash
node <repo>/docs/demos/floor-028/tools/bake-npcs.mjs --three <three>            # 重做
node <repo>/docs/demos/floor-028/tools/bake-npcs.mjs --three <three> --check    # 只檢查：整份重算，逐位元組比對
```

**加了 `tripo-models.js` 的模型**：把檔名加進 `seed-lite.js` 的 `MODELS`，外殼收掉載入畫面前才會等它。漏了，下面的測試會指出來。

```bash
node scripts/test_floor_028_shell.mjs
node scripts/test_floor_028_storage.mjs
for f in docs/demos/floor-028/*.test.mjs; do node "$f"; done
```
