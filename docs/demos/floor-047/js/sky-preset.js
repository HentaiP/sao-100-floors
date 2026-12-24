/**
 * 第 47 層 繁花之城 — 天空樓層覆寫（Floor Preset）
 * 共用底座見 js/systems/sky-system.js；本檔只寫本層差異。
 * 填法：palette 五時段色、fog 霧距、clouds 雲量/色/速、weather 天氣、
 *       special 天象（aurora 0..1 / bloodMoon / denseFog 0..1 / meteors / starBright）、
 *       lockTime 鎖定時刻（null | 小時 | "midnight"）、zones 區域覆寫、shafts 光束。
 */
export const SKY_PRESET = {
  floor: 47,
  steelCeiling: 0.30,                       // 中層：底盤隱約可見
  palette: {
    day:   { top: 0x2e86de, mid: 0x8ec9f2, bot: 0xf2d9bc, fog: 0xdccfe8, sun: 0xfff2d8 }, // 2026-12-23：霧改粉紫、地平線不洗白
    dusk:  { top: 0x4a5aa8, mid: 0xf29bb4, bot: 0xffd9a0, fog: 0xf2c9c4, sun: 0xffb98a }, // 粉色晚霞
    night: { top: 0x081228, mid: 0x1d2f57, bot: 0x453a63, fog: 0x1a2138, sun: 0xbdd4ff }, // 繁星夜
  },
  light: { sunI: 2.78, moonI: 0.5, hemiDay: 0.58, hemiNight: 0.16, expDay: 1.02, expNight: 0.99 }, // 曝光回收，白牆不過曝
  fog: { nearDay: 88, farDay: 305, nearNight: 55, farNight: 215 }, // 2026-12-23：霧距拉遠，遠山巨花分層
  clouds: { cover: 0.30, tint: 0xfffdf5, base: 0xb8c4e0, speed: 0.8 }, // 雲受光 #FFFDF5／雲底 #B8C4E0
  weather: { type: "petal", intensity: 0.6 },
  special: { aurora: 0, bloodMoon: false, denseFog: 0, meteors: 1.4, starBright: 1.35, moonScale: 1 },
  clock: { suffixDay: "花田晴空", suffixNight: "螢火之夜" },
};
