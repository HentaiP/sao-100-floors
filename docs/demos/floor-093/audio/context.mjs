// 配樂共用同一個聲音裝置（手機同時能開的數量有限）。第一次操作時才建立
let ac = null;
export const context = () => (ac ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)());

// 手機的聲音（層主 2026-12-23：iPhone 沒有聲音）。做法和上游 docs/shared/phone/sound.js（S41）相同；
// 我們的分支還沒有那個資料夾，更新到有它之後改用上游的，把這兩個函式刪掉。
// iPhone 的靜音鍵會關掉網頁的 WebAudio。設成 playback，靜音時也照樣播放。回傳瀏覽器收不收
export function playWhenSilent(nav = globalThis.navigator) {
  if (!nav?.audioSession) return false;
  try {
    nav.audioSession.type = 'playback';
    return true;
  } catch {
    return false;
  }
}
// iOS 只在手指放開、點擊、按鍵時准許開聲音，按下去的那一刻不算。來電、鎖屏後聲音會被系統停掉，所以每次都要再試
export function unlockOnTap(run, doc = document) {
  const types = ['touchend', 'click', 'keydown'],
    call = () => run();
  for (const t of types) doc.addEventListener(t, call, { capture: true, passive: true });
  return () => {
    for (const t of types) doc.removeEventListener(t, call, { capture: true });
  };
}
