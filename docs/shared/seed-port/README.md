# 接上 The Seed，與 NPC 對話

<!-- ai_assisted: true · human_reviewed: false -->

樓層要在 [The Seed](https://github.com/waterdolphinkiller/the-seed) 中開啟才需要接。單獨開啟單層頁時，玩法不變。

The Seed 的頁面（下稱外殼）負責登入、輸入與對話。**樓層讀不到玩家帳號與對話內容。**

## 看範例

在倉庫根目錄執行 `python3 -m http.server`，開啟 `http://localhost:8000/docs/shared/seed-port/example.html`。

範例模擬外殼，不需要 The Seed、帳號或模型。

## 接法

每頁在第一個 `await` 前呼叫一次 `connectShell()`。沒有 NPC 的頁面填 `npcs: []`。換頁時保留網址的 `shell` 參數。

這是最少要接的部分。移動、鏡頭、距離判斷與原有台詞，請接上樓層自己的程式。

```js
import { connectShell } from '../../shared/seed-port/scene-port.js';

const TALK_KEY = 'KeyE';                          // 對話鍵只在這裡改；scenes.json 的 talkKey 也要改（'KeyF' 寫 "F"）
let talking = false;

// 要在任何 await 之前：頁面 load 之後 10 秒內沒接上，玩家會看到「尚未連上場景」
const shell = connectShell({                      // 單獨開啟時，shell 是 null
  npcs: ['musician', 'guard'],                    // NPC 代號
  progress: true,                                 // 會用 progress() 回報載入進度；到 1，玩家才進得來
  talkKey: TALK_KEY,
  onTalk({ open, npc, clear }) {                  // 現在有沒有在對話。clear：畫面從上往下，到哪裡以下會被字蓋住（0～1）
    if (open) { stopPlayer(); lookAt(npc, clear); }        // 手指可能還在拖曳，先停下來
    else if (talking) lookBack();                 // 剛接上時也會收到一次 open: false，那時不用還原
    talking = open;
  }
});

shell?.progress(0.4);                             // 載入中，一路到 1
shell?.progress(1);

let beside = null;                                // 玩家現在站在誰旁邊
function frame() {                                // 每一格都呼叫；有變化才會送出
  beside = whoIsClose();                          // 'musician'；旁邊沒有人是 null
  shell?.near(beside);
}

function talk() {
  if (beside === null) return;
  if (!shell?.meet(beside)) showYourOwnLines(beside);
}
addEventListener('keydown', (e) => { if (e.code === TALK_KEY && !e.repeat) talk(); });   // 按住不放會重複觸發
```

靠近可對話的 NPC 時，外殼會顯示對話按鈕，手機也能用。

`onTalk` 會重複通知同一個狀態，例如對話中縮放視窗。鏡頭原本的位置，只在對話開始時記一次。

`meet()` 回傳 `false` 時，使用樓層原有台詞。過場中、對話中或 NPC 不在可對話清單時，都會回傳 `false`。樓層有過場或面板時，在 `talk()` 開頭先擋下，免得台詞疊上去。

未登入也能開啟對話。按下「送出」後，外殼會要求登入，**訊息尚未送出**。

### 先接上，再載入場景

場景載入前，每種通知只留最後一次。載入後先處理通知，再呼叫 `progress(1)`。

```js
const early = new Map();                          // 每一種只留最後一次
let on = null;                                    // 載入後才有的真正做法
const keep = (name) => (...said) => { if (on) on[name](...said); else early.set(name, said); };
const port = connectShell({ npcs: ['guard'], progress: true, onTalk: keep('talk'), onPause: keep('pause'), onTime: keep('time') });

await buildScene((share) => port?.progress(share * 0.99));
on = { talk({ open, npc }) {}, pause(yes) {}, time(phase) {} };
for (const [name, said] of early) on[name](...said);
port?.progress(1);                                // 都處理完才回報 1，玩家這時才進得來
```

`onThinking`、`onSpeaking` 要按 NPC 代號分別記錄。

### 選用功能

**寫了就要真的做。** 外殼會照樓層宣告的功能顯示選單與動作。

傳給 `connectShell()`：

| 寫法 | 外殼做什麼 | 樓層要做什麼 |
| --- | --- | --- |
| `onOpen(what)` | 選單列出七項：`map`、`quests`、`bag`、`skills`、`places`、`weather`、`settings` | 七項都要打開對應的面板。做不到就不要寫 |
| `acts: true` | 等待回答時指定動作代號 | 用 `onThinking(npc, on, act)` 演出 `scenes.json` 的每個 `act`。沒寫時只會收到 `'think'` |
| `onThinking(npc, on, act)` | 通知開始、結束等待回答 | 演出動作，結束時恢復站姿 |
| `onSpeaking(npc, on)` | 通知 NPC 有回答還沒說完 | 讓 NPC 留在原地，停掉原有的招呼 |
| `onPresent(npcs)` | 通知目前可對話的代號，接上後至少一次 | 更新樓層自己的提示 |
| `onPause(on)` | 玩家還在入口，或正在回答資料使用的詢問 | 停住角色與操作。打開外殼選單時不會通知，失去焦點時要自己放開按住的鍵 |
| `onTime(phase, weather)` | 通知時段與天氣代號，例如 `'night'` | 切換日夜。`null` 是不知道，維持原樣 |
| `onGuide(on)` | 選單多一列「目標提示」，通知開或關 | 自己畫目標提示，`false` 時收起 |
| `steps: true` | 第一次來的玩家會看到新手教學 | 用 `shell?.did()` 回報玩家做了什麼 |

需要時呼叫：

| 呼叫 | 什麼時候用 |
| --- | --- |
| `shell?.busy(true)`、`shell?.busy(false)` | 過場動畫或樓層面板開始、結束。中間不能對話 |
| `shell?.carries(true)` | 玩家有進度會在離開時遺失，外殼會提醒一次 |
| `shell?.did('walk')`、`shell?.did('talk')`、`shell?.did('quests')` | 有寫 `steps: true` 時：玩家走了幾步、跟樓層自己的 NPC 說話、打開任務欄。每次都回報，玩家可以重看教學 |
| `shell?.failed()` | 場景打不開，例如沒有 WebGL、檔案下載失敗。玩家會看到說明與離開的方法 |

## 進場與操作

### 進場

- 載入期間只顯示載入畫面與進度。可在 `<body>` 開頭用外部 script 檢查 `shell` 參數，先隱藏介面。
- 玩家還在入口時會收到 `onPause(true)`。收到第一次 `onPresent` 且已解除暫停後，再播放開場。
- 進場後直接開始，不再顯示「開始」卡片。
- 手機介面建議不超過畫面的 15%，其餘收進選單。開門、採集等操作要能點選。
- 有日夜變化的場景用 `onTime` 同步時段。夜間也要看得見 NPC。

### 對話

- `F6` 留給外殼，用來把焦點移到選單按鈕。
- 對話期間停止角色移動，結束後再恢復操作。
- 對話框覆蓋畫面下方，場景尺寸不變。從玩家一側取景，讓 NPC 的臉在 `clear` 以上，避開牆面與其他角色。

**在外殼內，禁止要求玩家輸入名字、帳號或密碼，也不要仿製外殼的對話框。** 可用 `connectShell()` 的回傳值判斷，單獨開啟時為 `null`。

玩家打字時不要呼叫 `focus()`。反覆搶走焦點會關閉場景，草稿不會送出。

### 新手教學與目標提示（選用）

兩項各自獨立，建議一起接：`steps` 是新手教學，由外殼顯示；`onGuide` 是目標提示，由樓層畫，方向要跟著鏡頭轉。

- 新手教學依序是移動、對話、打開任務欄。沒寫 `onOpen` 時少最後一步。
- 寫了 `steps` 且收到過 `onGuide`，就停用樓層自己的操作提示。兩項都比 the-seed #14 新，舊版外殼會略過，那時沿用原有提示。
- 桌機上方 60px 留給目標提示，再往下 60px 留給教學。手機直向是 92px 與 100px。有瀏海或文字換行時會更高。

## 打包限制

| 項目 | 可以用 | 打包會擋下 |
| --- | --- | --- |
| 程式 | 獨立的 `.js`、`.css` 檔 | 行內執行的 `<script>`、`onclick=` 等屬性 |
| 套件 | `three`、`three/addons/…` 的裸 import | 其他裸 import、CDN、外部字型 |
| 素材 | 本機模型、貼圖、音效，副檔名小寫 | `.svg`、大寫副檔名 |
| 瀏覽器功能 | WebAssembly、`blob:` 貼圖、滑鼠鎖定、搖桿 | Worker、Service Worker、WebRTC |
| 網路 | 場景內的相對路徑 | 連到其他伺服器、`preconnect`、`dns-prefetch` |

外部檔案請放進專案，改用相對路徑。`.svg` 改用 `.png` 或 `.webp`。

### 存檔與其他限制

**離開場景後，本層暫存進度會消失。** 有進度會遺失時，呼叫 `carries(true)`，外殼會在玩家離開前提醒一次。

- `localStorage`、`sessionStorage` 可在場景內使用，下次進入時清空。`navigator.locks`（共用任務日誌會用）只在當頁有效。
- IndexedDB、Cache、`document.cookie` 無法使用。打包時會提醒，場景仍須能在沒有存檔時運作。
- `new Image()`、`<audio>` 接到畫布、WebGL 或 WebAudio 前，先設 `crossOrigin = 'anonymous'`。`three` 載入器已設定。
- 開新視窗、下載、表單、`alert`／`confirm`、全螢幕與子母畫面均無效。
- 移除通往其他網站、樓層目錄或場景外頁面的連結。

## 本機測試

工具在 [the-seed #14](https://github.com/waterdolphinkiller/the-seed/pull/14)，合併前要用該分支：

```bash
git clone --branch feat/shared-world-pr https://github.com/HentaiP/the-seed.git
```

### 用自己的樓層測試

建立 `scenes.json`。以下是最小的一份，換成自己的樓層、區域與 NPC：

```json
{
  "scenes": {
    "my-floor": {
      "title": "我的樓層",
      "url": "{scenes}/docs/demos/floor-0XX/index.html",
      "reviewed": true,
      "zone": "my-zone",
      "talkKey": "E",
      "npcs": {
        "musician": { "name": "老樂師" },
        "guard": { "name": "守門人" }
      }
    }
  }
}
```

NPC 代號只能用英文、數字、`-`、`_`，最多 32 個字，和程式裡的 `npcs` 一致。角色檔的 `character_id` 太長時，另取短的。

`{scenes}` 照抄，工具會換成場景的網址。**`"reviewed": true` 只限本機測試**，正式部署須填審閱過的版本號。

在 SAO 100 Floors 倉庫根目錄執行以下指令。將 `〈〉` 內的內容換成實際路徑或資料，`--zone` 要和 `scenes.json` 的 `zone` 一致。`--three` 是同時有 `build/` 和 `examples/jsm/` 的目錄，用樓層現在的版本：`npm pack three@〈版本〉`，解開後的 `package/` 就是。

```bash
python3 〈the-seed〉/clients/bridge3d/dev/serve.py --docs docs --scenes 〈scenes.json〉 --three 〈解開的 three 套件〉 \
        --rewrite --csp scene --speaking --zone my-zone=〈區域名稱〉
```

開啟終端機列出的文字版網址，登入並建立角色，再開啟 `/clients/shell/?scene=my-floor`。

### 檢查打包

`〈清單〉` 是文字檔，每行列一個本層用到的檔案，路徑從 `docs/` 或 `vendor/three/` 開始。`three` 用到的檔案也要列，例如 `vendor/three/build/three.module.js`。

```bash
python3 〈the-seed〉/clients/shell/tools/deploy_files.py scene --docs docs --three 〈解開的 three 套件〉 --files 〈清單〉 --out 〈新目錄〉
```

工具只讀取原檔。檢查通過後將結果寫入 `--out`，未通過則列出問題，不產生打包檔。

## 提供給 The Seed 的資料

- 單層頁路徑
- 區域 ID（`environment.yaml` 的 `zone_id`）
- NPC 代號與對應角色
- 對話鍵

NPC 名稱以 The Seed 的清單為準。

## 和全塔主程式（S40）的關係

兩者可並用。The Seed 直接開啟單層頁，因此單層頁仍須能獨立運作。

| | 全塔主程式：樓層模組 | 全塔主程式：嵌入舊頁 | `seed-port` |
| --- | --- | --- | --- |
| 用途 | 登入一次後換層（RFC-0011，試驗中） | 同左 | 在 The Seed 中與 NPC 對話 |
| 接法 | 照 [`docs/shared/shell/`](../shell/README.md) 的介面寫模組 | 同源框架開啟單層頁 | 單層頁呼叫 `connectShell()` |
| 畫面更新與輸入 | 由主程式統一管理 | 舊頁自己處理，並[配合主程式的輸入通知](../shell/INTERFACE.md#舊頁怎麼配合主程式的輸入規則草案) | 樓層自己處理，對話時停止操作 |
| 存檔 | 主程式的存檔服務 | 舊頁自己的存檔 | 暫存進度只留到離開場景 |

全塔主程式嵌入單層頁時，網址沒有 `?shell=`，`connectShell()` 回傳 `null`，也不處理主程式的通知。

## 來源與授權

`scene-port.js` 複製自 The Seed 的 [`clients/shell/kit/scene-port.js`](https://github.com/HentaiP/the-seed/blob/243228d2aaee8b04daa6c97e176f54d95df4ce48/clients/shell/kit/scene-port.js)，版本 `243228d2aaee8b04daa6c97e176f54d95df4ce48`，內容未改。授權為 MIT，全文見 [LICENSE](LICENSE)。請勿修改這裡的複本。
