// 第 028 層嵌在 The Seed 的外殼頁裡時（網址有 ?shell=），從第一個畫面就是對的樣子。直接打開這一層時，這支什麼都不做。
// 放在 <body> 的最前面、一般的 script：要在瀏覽器畫出任何東西之前跑完。
// AI-assisted；第 28 層原作者：@clktease。human_reviewed: false
(function () {
  var shell = null;                                            // 真的在外殼的框裡才算；把框裡的網址複製出來直接開，照平常的樣子
  try { if (window.parent !== window) shell = new URL(new URLSearchParams(location.search).get('shell')).origin; } catch (e) { /* 沒有外殼 */ }
  if (!shell || shell === 'null') return;
  document.body.classList.add('in-shell');
  function link(rel, href) { var l = document.createElement('link'); l.rel = rel; l.href = href; document.head.appendChild(l); }
  link('stylesheet', './seed-link.css');
  ['./seed-link.js', './seed-acts.js', '../../shared/seed-port/scene-port.js', '../../shared/phone/sound.js'].forEach(function (u) { link('modulepreload', u); });
}());
