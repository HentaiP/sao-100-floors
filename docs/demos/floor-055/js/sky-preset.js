/**
 * 第 55 層 格朗札姆 — 天空樓層覆寫（Floor Preset）
 * 共用底座見 js/systems/sky-system.js；本檔只寫本層差異（填法同 47 層 preset 檔頭）。
 * 三氣候以 zones 區域覆寫：西雪原飄雪、要塞晴雪藍天、東峽谷塵霧。
 * Gemini 美術回饋（2026-12-15，參考圖 floor055-granzam-snow.jpg）：白天改晴朗雪原藍天
 * #1F6BC1→#63A8E8→#DFF2FF、exposure 1.12；night 寒星保留。
 * Gemini 死黑修正（同日審查）：主光 #FFF0D8 sunI 1.8、天光 #7AAEE8 hemiDay 0.9
 * （hemi 色在 renderer.js，sky-system 只驅動強度）、城內霧 #B8C4D0 near55 far230、雪原冷白 #DCEBF7 near45 far180 動態插值。
 * 與 js/sky-preset.json（社群 schema）同步：gradient day zenith/horizon、fog color、exposure。
 */
export const SKY_PRESET = {
  floor: 55,
  steelCeiling: 0.48,
  palette: {
    day:   { top: 0x1f6bc1, mid: 0x63a8e8, bot: 0xd8e9f6, fog: 0xc7d9e8, sun: 0xfff0d8 }, // 霧色與天空底色銜接（2026-12-23 消深灰橫帶；往雪原插值冷白 #DCEBF7）
    dusk:  { top: 0x37415e, mid: 0x9a6a5e, bot: 0xd99a63, fog: 0xa88d7d, sun: 0xffa668 },
    night: { top: 0x060f1e, mid: 0x12233a, bot: 0x243144, fog: 0x131e2c, sun: 0x9fc0e8 }, // 寒星
  },
  light: { sunI: 1.8, moonI: 0.8, hemiDay: 0.9, hemiNight: 0.28, expDay: 1.12, expNight: 1.04 }, // 主光 1.8 / 天光 0.9
  fog: { nearDay: 55, farDay: 230, nearNight: 52, farNight: 285 },
  clouds: { cover: 0.38, tint: 0xffffff, speed: 1.25 },  // 晴天白雲
  weather: { type: "snow", intensity: 0.45 },
  special: { aurora: 0.35, bloodMoon: false, denseFog: 0, meteors: 0.7, starBright: 1.1, moonScale: 1 },
  zones: [
    { x: -95, z: -10, r: 85, fogNear: 45, fogFar: 180, fog: 0xdcebf7, cover: 0.55, label: "西雪原・飄雪" },
    { x: 95,  z: 2,   r: 80, fogNear: 55, fogFar: 230, fog: 0xd3c9b2, cover: 0.35, label: "東峽谷・塵霧" },
    { x: 0,   z: 0,   r: 70, fogNear: 55, fogFar: 230, fog: 0xc7d9e8, cover: 0.38, label: "要塞・晴雪" },
  ],
  clock: { suffixDay: "晴雪冷風", suffixNight: "龍醒之夜" },
};
