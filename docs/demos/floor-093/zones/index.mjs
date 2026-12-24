// 區域表。座標沿用樓層座標：東 +x、北 -z，1 單位 1 公尺（README 的 (x, y) 換成 (x, -y)）。
// court 用正式 Demo 的檔案，外面包一層 boss/court.mjs（極光斷與第四階段）。
export const ZONES = {
  castle: { kind: 'safe', load: () => import('./castle.mjs') }, avenue: { kind: 'field', load: () => import('./avenue.mjs') },
  mountain: { kind: 'field', load: () => import('./mountain.mjs') },
  court: { kind: 'boss', load: () => import('../boss/court.mjs') },
};
export const pickZone = (search = '') => {
  const z = new URLSearchParams(search).get('zone');
  return z && Object.hasOwn(ZONES, z) ? z : 'castle';
};
// 其他地圖要用的檔，先抓進瀏覽器的快取，換地圖才不用等。清單由 tests/tools/preload.mjs 寫進發布版的頁面，平常開發時沒有。
// 這裡只抓不執行：抓失敗沒關係，真的要用時會再抓一次
export async function warmUp() {
  const list = JSON.parse(document.querySelector('#ahead')?.textContent || '[]'),
    line = async () => {
      while (list.length)
        await fetch(list.shift(), { priority: 'low' })
          .then(r => r.arrayBuffer())
          .catch(() => {});
    };
  await Promise.all([line(), line(), line(), line()]);
}
export async function load(id) {
  return (await ZONES[id].load()).createZone;
}
