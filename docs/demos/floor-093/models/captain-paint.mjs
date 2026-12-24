// 團長的貼圖：讀進來之前先用純色頂著，讀不到也不會壞；手機縮成一半。
// 圖由 AI 繪圖（OpenAI Codex）依本層的三面圖畫成，再對位、調色、做成可以重複的貼圖。
import * as THREE from 'three';

export const PAINT = {
  low: new URL('../textures/captain/face-low.webp', import.meta.url).href,
  open: new URL('../textures/captain/face-open.webp', import.meta.url).href,
  steel: new URL('../textures/captain/steel.webp', import.meta.url).href,
  cloth: new URL('../textures/captain/cloth.webp', import.meta.url).href,
};
export function picture(url, { half = false, fill = '#767676', repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = fill;
  g.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = half ? 4 : 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const im = new Image();
  im.onload = () => {
    if (t.userData.gone) return;
    const k = half ? 0.5 : 1,
      d = document.createElement('canvas');
    d.width = im.width * k;
    d.height = im.height * k;
    d.getContext('2d').drawImage(im, 0, 0, d.width, d.height);
    // 換了尺寸要整張重傳
    t.dispose();
    t.image = d;
    t.needsUpdate = true;
  };
  im.src = url;
  return t;
}
export const drop = t => {
  t.userData.gone = true;
  t.dispose();
};
