/** 第 55 層雪原霧（純函數）：城內 #B8C4D0 → 冷白 #DCEBF7 動態插值。
 * sky-system（共用核心）與 expansion-logic（測試）共用，避免循環依賴。 */
/** 雪原霧動態插值：城內 #B8C4D0 → 冷白 #DCEBF7（x -18→-58），
 * 雪原端 near45 far180；夜間顏色向夜霧壓暗，HUD/燈光共用 night 門檻。 */
export function snowFogAt(x, night = 0) {
  const t0 = Math.min(1, Math.max(0, (-18 - x) / 40));
  const t = t0 * t0 * (3 - 2 * t0);
  const city = [0xc7 / 255, 0xd9 / 255, 0xe8 / 255]; // 與天空底色銜接
  const snow = [0xdc / 255, 0xeb / 255, 0xf7 / 255];
  const nightFog = [0x13 / 255, 0x1e / 255, 0x2c / 255];
  const rgb = city.map((c, i) => {
    const day = c + (snow[i] - c) * t;
    return day + (nightFog[i] - day) * Math.min(1, night) * 0.85;
  });
  return { t, rgb, near: 55 + (45 - 55) * t, far: 230 + (180 - 230) * t };
}
