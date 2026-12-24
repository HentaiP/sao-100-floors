---
floor: 22
audio_pack_id: "audio-floor-022"
composer_or_curator: "@iotya"
license: "CC-BY-SA-4.0"
status: "proposal"
floor_keeper: "@skmcarmen"
ai_assisted: true
ai_role: "AI 依層主既有的 README、boss.md、environment.yaml 起草全部編曲規格與主題動機；未經真人試奏與審閱"
human_curator: "@iotya"
human_reviewed: false
---

# 🎵 第 22 層音樂與聲景規格（Audio & Music Spec）

> 共同建造提案，層主 @skmcarmen 尚未審閱。本層沒有音檔，以下是編曲規格、可哼的主題與復現用 Prompt。旋律全部原創，不引用、不模仿任何現成曲目。
> 聲景只取自 `environment.yaml`；規格沒寫到的聲音列在第 7 節，等層主決定，不先加。

這一層的聲音以環境為主、音樂為輔：湖浪、針葉風聲與遠處鳥鳴（`environment.yaml:65`）一直都在，音樂每一句之後都留空拍讓它們進來。

## 0. 共用動機與記譜

- **湖面動機**：五個音，級數 1–3–5–6–5（上三度、上三度、上二度、回落二度）。F 大調是 `F4 A4 C5 D5 C5`。城鎮、野外、迷宮、Boss 都由它變形，玩家聽得出是同一層。
- **木頭的聲音**：木塊、原木鼓、木琴這類木質打擊貫穿全層，對應木屋區「規律輕柔的木工敲擊聲」（`environment.yaml:67`）。不用鐘、合成墊音、人聲合唱。
- **記譜**：`音名·時值`，`｜` 分小節，`休` 是休止。6/8 拍以八分音符為 1（2＝四分、3＝附點四分、6＝整小節）；4/4 拍以四分音符為 1。C4 為中央 C（MIDI 60）。

## 1. 主城主題曲〈炊煙與棧橋〉（Coral 村）

- **情緒關鍵詞**：木頭的暖、清晨的炊煙、慢、可以坐下來
- **BPM / 拍號 / 調性**：附點四分音符 = 54（四分音符 = 81）· 6/8 拍 · F 大調
- **配器**：單簧管（主旋律）、鋼弦吉他指彈分解和弦、撥奏低音提琴、木塊；第三次 A 段加長笛高八度疊奏。沒有鼓組。
- **木塊**：每小節第 1、4 個八分音符各一下，偶數小節第 6 個八分音符再加一下輕的。聽起來像隔壁有人在釘木板，音量不超過吉他。
- **結構與循環點（Loop）**：A–A–B–A，各 8 小節，共 32 小節，0:00–1:11.1 無縫循環。
- **主題 A（8 小節）**
  - `F4·2 A4·1 C5·3 ｜ D5·2 C5·1 A4·3 ｜ B♭4·2 A4·1 G4·2 F4·1 ｜ G4·6`
  - `F4·2 A4·1 C5·3 ｜ D5·2 F5·1 C5·3 ｜ B♭4·2 A4·1 G4·2 E4·1 ｜ F4·6`
  - 和聲：F ｜ Dm7 ｜ B♭ ｜ C ｜ F ｜ B♭ ｜ Gm7–C7 ｜ F
- **主題 B（8 小節，湖面起了一點風）**
  - `A4·3 D5·2 E5·1 ｜ F5·3 E5·2 D5·1 ｜ C5·3 A4·2 C5·1 ｜ G4·6`
  - `A4·3 D5·2 E5·1 ｜ F5·2 G5·1 A5·3 ｜ G5·2 F5·1 D5·2 C5·1 ｜ C5·6`
  - 和聲：Dm ｜ B♭ ｜ F/A ｜ C ｜ Dm ｜ B♭ ｜ Gm7–C7 ｜ Csus4–C
- **時段變奏**：清晨只有吉他與單簧管；白天加入低音提琴與木塊；黃昏主旋律改由吉他單音彈奏、單簧管吹長音；夜晚只留吉他，速度不變、力度減半。夜間的暖意由木屋窗燈（`environment.yaml:34`）負責，音樂退後。
- **室內**：進木屋後同一首曲子切掉 2 kHz 以上，加短的木質殘響（`environment.yaml:71`「溫暖的木質殘響」）。
- **AI / 編曲參考 Prompt**：`Original quiet lakeside log-cabin village theme, solo clarinet melody, fingerpicked steel-string guitar, pizzicato upright bass, soft woodblock taps like distant carpentry, 6/8 lilting, dotted quarter = 54, F major, warm and unhurried, no drums, no synth pads, loopable 32 bars`

## 2. 野外〈針葉與水紋〉（針葉林與湖岸）

- **情緒關鍵詞**：空氣乾淨、留白、走路的速度
- **BPM / 拍號 / 調性**：60 BPM · 4/4 拍 · D 多利安（B 還原音是這首的亮點）
- **配器**：中音長笛（主旋律）、鋼弦吉他（分解和弦與泛音）、大提琴長音、玻璃琴或鐵琴的單顆點音。沒有鼓。
- **結構與循環點（Loop）**：主題 8 小節＋留白 8 小節，共 16 小節，0:00–1:04.0 無縫循環。
- **主題（8 小節）**
  - `D4·1 F4·1 A4·2 ｜ B4·1.5 A4·0.5 F4·2 ｜ G4·1 A4·1 E4·2 ｜ D4·3 休·1`
  - `D4·1 F4·1 A4·2 ｜ C5·1.5 B4·0.5 A4·2 ｜ G4·1 F4·1 E4·1 G4·1 ｜ D4·4`
  - 和聲：Dm ｜ G/D ｜ C ｜ Dm ｜ Dm ｜ Gsus4–G ｜ Am7 ｜ Dm
- **留白段（8 小節）**：沒有旋律。大提琴持續 D2–A2 空五度；吉他泛音每兩小節一顆（D5、A5 交替）；點音隨機落在弱拍。這一段是留給聲景的。
- **野外動態變奏**
  - 白天：如上。
  - 黃昏：主題改由大提琴低八度演奏，長笛只吹每句最後一個長音；加一層弦樂長音。
  - 夜晚：只播留白段，主題不出現。
- **湖岸與林內的混音差別**（依 `environment.yaml:71`）：湖岸開闊、聲音衰減快，殘響開到最小，點音多一些；林內有輕微吸音，殘響短而暖，6 kHz 以上略收，大提琴往前。
- **AI / 編曲參考 Prompt**：`Original sparse conifer forest and lakeshore exploration ambience, alto flute melody in D dorian, fingerpicked steel-string guitar with harmonics, sustained cello fifths, occasional single glass-like notes, 60 BPM, 4/4, long rests between phrases, no drums, no choir, loopable 16 bars`

## 3. 迷宮〈根與鏽〉（林間古塔與根部迷宮）

- **情緒關鍵詞**：潮濕、低、等待（對應入口的「潮濕木苔與淡淡的金屬鏽氣」，`environment.yaml:50`）
- **BPM / 拍號 / 調性**：50 BPM · 4/4 拍 · D 弗里吉安
- **配器**：低音提琴持續音 D1–A1、低音單簧管、低音馬林巴（木根）、弓擦金屬板（鏽）。沒有鼓，沒有旋律樂句。
- **主題**：湖面動機倒過來，往下走：`D3·2 B♭2·2 ｜ G2·2 F2·2 ｜ G2·4 ｜ 休·4`。馬林巴每四小節奏一次，其餘只有持續音與一聲弓擦金屬。
- **結構與循環點（Loop）**：16 小節，0:00–1:16.8 無縫循環。越接近 Boss 門，馬林巴的間隔由四小節縮到兩小節，音量不變。
- **AI / 編曲參考 Prompt**：`Original low damp root-labyrinth ambience, contrabass drone on D, bass clarinet, bass marimba playing a slow descending four-note figure every four bars, single bowed metal plate swells, D phrygian, 50 BPM, no drums, no melody line, loopable`

## 4. 守層 Boss 戰〈守湖者〉（碧湖守護者・針葉巨熊）

依 `boss.md` 的設計提示「誤解與驅趕，而非純粹殺伐」（`boss.md:25`），這首不是處決曲。Phase 1 沉重但不兇，是否變兇由玩家的準備決定。全曲 6/8 拍，和主城同一種搖晃感。

- **Phase 1（HP 100%–60%，警戒驅趕）**：附點四分音符 = 90 · D 小調。法國號八度齊奏主題，大提琴與低音提琴頑固低音，原木鼓與大框鼓打「跺腳」節奏（每小節第 1、4、6 個八分音符）。循環 16 小節，0:00–0:21.3。
  - 主題：`D4·2 F4·1 A4·3 ｜ B♭4·2 A4·1 F4·3 ｜ G4·2 F4·1 E4·2 C♯4·1 ｜ D4·6`
  - 「低吼威嚇」（`boss.md:47`）時旋律與鼓全停，只留低音提琴，讓玩家聽見吼聲。
  - 低頻留空：Boss 跺腳的水花聲會先從腳底傳來（`boss.md:36`），60 Hz 以下不放持續音。
- **Phase 2 轉折（HP 60%，用力吸氣）**：全體休止兩小節，只剩定音鼓弱滾奏。之後依氣味安撫是否成立（`boss.md:52`）分成兩條：
  - **困惑**：附點四分音符 = 72 · D 多利安。鼓退到只剩原木鼓；單簧管吹半句就停：`D4·2 F4·1 A4·3 ｜ B4·6 ｜ 休·6 ｜ 休·6`。停在 B 不解決，像牠在想。
  - **狂暴**：附點四分音符 = 104 · D 小調。弦樂震音、加小鼓；主題壓成八分音符：`D4·1 F4·1 A4·1 B♭4·1 A4·1 F4·1 ｜ G4·1 F4·1 E4·1 C♯4·1 D4·2`，重音改成每兩個八分音符一下（三對二），聽起來站不穩。
- **Phase 3 收尾（HP 25%–0%）**
  - **安撫成功、沉睡〈湖面平了〉**：速度在 8 小節內由 72 放慢到 54，D 小調轉到 F 大調。鼓一件一件退場，最後只剩單簧管與吉他奏主城主題 A 的後四小節 `F4·2 A4·1 C5·3 ｜ D5·2 F5·1 C5·3 ｜ B♭4·2 A4·1 G4·2 E4·1 ｜ F4·6`，收在 F 大三和弦加九度的長音。不循環，全長 16 小節約 33 秒，之後交還聲景。選擇和平結束時不接戰鬥勝利曲。
  - **狂暴〈最後一撲〉**：附點四分音符 = 120 · D 小調，銅管與弦樂齊奏 Phase 1 主題。「最後一擊」（`boss.md:65`）前一小節全體收掉，只留小提琴高音泛音；撲空後的 2 秒倒地硬直正好是兩小節，只有大鼓一聲長音與餘響，第三小節全體回來。擊破後接全塔通用的 Boss 擊破曲（`audio/bgm/README.md`）。
- **AI / 編曲參考 Prompt**：`Original heavy but not cruel beast-guardian boss theme, French horns in octaves, cello and bass ostinato, log drums and large frame drum in a stomping 6/8 pattern, D minor, dotted quarter = 90 rising to 120 in the enraged ending; alternate calm ending slows to 54 and resolves to F major with solo clarinet and guitar lullaby; no choir, no synths, no magic chimes`

## 5. 聲景（全部取自 `environment.yaml`）

| 層 | 內容 | 出處 | 用法 |
| :--- | :--- | :--- | :--- |
| 底層 | 湖面微浪聲 | `environment.yaml:65` | 離岸越近越大；湖面開闊，離岸 40 m 外快速衰減（`:71`） |
| 底層 | 風吹過針葉林的沙沙聲 | `environment.yaml:65` | 音量跟風速 1.5–4.2 m/s（`:20`）連動，主風向西南西（`:19`） |
| 底層 | 遠處鳥鳴 | `environment.yaml:65` | 稀疏，不做成固定循環 |
| 中景 | 木屋區規律輕柔的木工敲擊聲 | `environment.yaml:67` | 只在 Coral 村與森林之家 K4 附近 |
| 中景 | 湖邊釣魚玩家的低聲交談 | `environment.yaml:68` | 有人物時才播 |
| 中景 | 林間小徑上偶爾的腳步與落葉聲 | `environment.yaml:69` | 林內，間隔不固定 |
| 中景 | 遠處迷宮塔方向偶爾傳來的低沉風聲 | `environment.yaml:70` | 方向固定在迷宮塔；一分鐘以上才一次 |
| 空間 | 湖面開闊衰減快、林內輕微吸音、木屋內溫暖木質殘響 | `environment.yaml:71` | 三種空間各一組殘響與濾波 |

腳步聲依 `environment.yaml:52-63` 的三種地面：

| 地面 | 摩擦 | 聲音（原文） |
| :--- | :---: | :--- |
| 湖畔木棧道 | 0.70 | 輕柔有彈性，木板微微回彈、聲響沉穩 |
| 針葉林落葉地 | 0.60 | 鞋底略微下陷，沙沙作響 |
| 湖邊淺水區石塊 | 0.45 | 輕微水花聲，容易滑步 |

## 6. Demo v0.1 用到的部分（合成版）

`docs/demos/floor-022/` v0.1 只有可行走的湖畔村落、棧道與林間小徑，用 `docs/shared/audio/synth/` 的 JSON 樂譜即時合成，不放音檔。

| 樂譜 | 來源 | 合成對照（提案） |
| :--- | :--- | :--- |
| `town` | 第 1 節 A–A–B–A，32 小節，`bpm: 81`、`timeSignature: [6, 8]` | 單簧管＝低通後的方波；吉他＝短衰減三角波；低音＝正弦波；木塊＝極短的濾波噪音 |
| `town_quiet` | 第 1 節同一段，只有吉他與單簧管，力度減半 | 清晨與夜晚共用，是 v0.1 的簡化；完整版照第 1 節的時段變奏分開 |
| `field` | 第 2 節 16 小節，`bpm: 60`、`timeSignature: [4, 4]` | 長笛＝慢起音的三角波；大提琴＝低通鋸齒波；點音＝短正弦波 |
| `field_night` | 第 2 節只取留白段，8 小節 | 同上，去掉長笛 |

迷宮與 Boss 的樂譜 v0.1 不做。響度以 -20 LUFS 為目標，四首彼此差距不超過 ±3 LU（`docs/shared/audio/synth/README.md` 的建議值）。

## 7. 規格沒寫到、等層主決定的聲音

下列聲音 `environment.yaml` 沒有列，本檔沒有加進聲景：

- 夜間：只把鳥鳴淡出，沒有加蟲鳴或夜行動物。
- 細雨：`weather_cycle` 有 `gentle_drizzle`（`environment.yaml:27`），但沒有雨聲的描述。
- 溪流：README 提到清澈溪流（`README.md:26`），聲景沒有水流聲。
- 木屋內的爐火聲、迷宮內部的滴水或木頭擠壓聲。
- Boss 血條 4 條（`boss.md:6`）與三個百分比階段（`boss.md:42`、`51`、`61`）的對應沒有寫明；本檔的換段點以百分比為準。
