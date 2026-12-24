// 系統選單的補強：改一項設定時整個選單會重畫，捲動位置跟著跳掉，下一下就點到別顆
// （層主 2026-12-23 回報「系統選單很多按鈕都有問題」）。正式 Demo 的 ui/settings.mjs 沒有改，在外面把位置放回去。
const scroller = dialog =>
  [...dialog.querySelectorAll('*')].find(
    e => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY),
  );

// 要在 createSettings() 之後呼叫：重畫發生在它的 click 監聽裡，這裡排在它後面
export function keepScroll(dialog) {
  let at = 0;
  dialog.addEventListener(
    'click',
    () => {
      at = scroller(dialog)?.scrollTop ?? 0;
    },
    true,
  );
  dialog.addEventListener('click', e => {
    if (!e.target.closest?.('[data-set]')) return;
    // 換語言時文字長短會變：位置放回去之後，剛按的那一顆還要看得到
    const { set, v } = e.target.closest('[data-set]').dataset,
      same = `[data-set="${set}"]${v === undefined ? '' : `[data-v="${v}"]`}`;
    const back = () => {
      const box = scroller(dialog);
      if (!box) return;
      box.scrollTop = at;
      dialog.querySelector(same)?.scrollIntoView({ block: 'nearest' });
    };
    back();
    requestAnimationFrame(back);
  });
}

// 音量滑桿自己畫，不用瀏覽器內建的（層主 2026-12-23、24）。iPhone 的內建滑桿有三個問題：
//   只有按到圓鈕才拖得動；圓鈕被程式移走後，舊位置不會擦掉，畫面上會有好幾顆；調完之後整個選單卡死。
// 內建的那一條還在，只是藏起來、負責存值，所以正式 Demo 的設定程式一個字都不用改。
// 按、拖的寫法和遊戲裡的搖桿相同：一般元素加 pointer 事件，不抓住指標（setPointerCapture），手指碰的時候也不給它焦點。
// onSlide(值) 回傳 true 表示順便解除了靜音；onDone() 在放開時呼叫
export function easySlide(dialog, { onSlide = () => false, onDone = () => {} } = {}) {
  const STEP = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 20, PageDown: -20, Home: -100, End: 100 };
  let held = null,
    id = null;
  const kept = s => s.nextElementSibling,
    tell = (s, type) => kept(s).dispatchEvent(new Event(type, { bubbles: true }));
  const show = s => {
    const { value } = kept(s);
    s.style.setProperty('--at', value / 100);
    s.setAttribute('aria-valuenow', value);
    s.setAttribute('aria-valuetext', value + '%');
  };
  const put = (s, v) => {
    v = String(Math.round(Math.min(100, Math.max(0, v))));
    if (v === kept(s).value) return;
    kept(s).value = v;
    tell(s, 'input');
    show(s);
    if (onSlide(Number(v))) dialog.querySelector('[data-set=muted]')?.setAttribute('aria-checked', 'false');
  };
  // 圓鈕中心對準手指。兩端各留半顆，才拉得到 0 和 100
  const follow = (s, x) => {
    const r = s.getBoundingClientRect(),
      half = s.lastElementChild.offsetHeight / 2;
    put(s, ((x - r.left - half) / (r.width - half * 2)) * 100);
  };
  // 選單每改一項就整個重畫，所以重畫之後要再換一次
  const dress = () => {
    for (const input of dialog.querySelectorAll('input[type=range]:not([hidden])')) {
      const s = document.createElement('span');
      s.className = 'slide';
      s.tabIndex = 0;
      s.innerHTML = '<i><u></u></i><b></b>';
      for (const [k, v] of [
        ['role', 'slider'],
        ['aria-label', input.getAttribute('aria-label')],
        ['aria-valuemin', 0],
        ['aria-valuemax', 100],
      ])
        s.setAttribute(k, v);
      input.hidden = true;
      input.before(s);
      show(s);
    }
  };
  new MutationObserver(dress).observe(dialog, { childList: true, subtree: true });
  dress();

  const mine = e => e.target.closest?.('.slide');
  dialog.addEventListener('pointerdown', e => {
    const s = mine(e);
    if (!s || e.button > 0) return;
    e.preventDefault();
    held = s;
    id = e.pointerId;
    if (e.pointerType === 'mouse') s.focus({ preventScroll: true, focusVisible: false });
    follow(s, e.clientX);
  });
  // 手指拖到滑桿外面也要跟，所以在整個視窗聽
  addEventListener('pointermove', e => {
    if (held?.isConnected && e.pointerId === id) follow(held, e.clientX);
  });
  const drop = e => {
    if (!held || e.pointerId !== id) return;
    const s = held;
    held = null;
    if (!s.isConnected) return;
    tell(s, 'change');
    onDone();
  };
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, drop);
  dialog.addEventListener('close', () => {
    held = null;
  });
  // 手指按在滑桿上時，不要捲動選單，也不要再算一次點擊
  dialog.addEventListener('touchstart', e => mine(e) && e.preventDefault(), { passive: false });
  dialog.addEventListener('keydown', e => {
    const s = mine(e);
    if (!s || !(e.key in STEP)) return;
    e.preventDefault();
    put(s, Number(kept(s).value) + STEP[e.key]);
    tell(s, 'change');
  });
}
