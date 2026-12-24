// 花眠與纏根的進度，每個人各自一塊：頭上的標示寫「救誰、還剩幾秒」與樹根剩多少，左上隊伍欄的血條也換成樹根。
// 正式 Demo 只有一塊標示，兩個人同時睡著（或她的主根同時在場）時只看得到一個（層主 2026-12-23 回報）。
import { aidOf, rescueOf, saving } from './rules/combat.mjs';

const LOW = 110,
  SIDE = 80,
  GAP = 46,
  WIDE = 150,
  KEYS = 156; // 離畫面上下、左右至少多遠；兩塊標示靠太近時錯開多少；手機右邊要讓出按鍵的寬度
const stuck = a => ['sleep', 'bound'].includes(a.state) && !a.dead && !a.sealed && a.rootMax > 0;
export const rootLeft = a => (stuck(a) ? Math.max(0, a.rootHp / a.rootMax) : null);

export function createRescue({ t, camera }) {
  const hud = document.querySelector('#hud'),
    V = new camera.position.constructor();
  for (const e of hud.querySelectorAll('.rescue')) e.remove();
  const make = (key, id) => {
    const e = document.createElement('div');
    e.className = 'hud mark rescue';
    e.hidden = true;
    e.innerHTML = '<kbd hidden>R</kbd><span></span><div class="bar"><i></i></div>';
    hud.append(e);
    return { key, id, e, cap: e.firstChild, text: e.querySelector('span'), bar: e.querySelector('i'), x: 0, y: 0 };
  };
  const marks = [make('hud.saveAlly', 'ally'), make('hud.save2', 'ally2'), make('hud.saveMe', 'player')];

  // 投影到畫面上；離開畫面就貼在邊緣
  function place(m, a) {
    V.set(a.x, 1.5, a.z).project(camera);
    const behind = V.z > 1,
      x = (V.x * 0.5 + 0.5) * innerWidth,
      y = (-V.y * 0.5 + 0.5) * innerHeight;
    // 手機右側是藥水與 Switch，標示不要疊上去
    const right = document.body.classList.contains('touch') ? KEYS : SIDE;
    m.x = Math.min(innerWidth - right, Math.max(SIDE, behind ? innerWidth - x : x));
    m.y = Math.min(innerHeight - LOW, Math.max(LOW, behind ? innerHeight : y));
  }

  return {
    // on：戰鬥進行中。回傳現在有沒有人需要救
    update(g, on) {
      const seen = [],
        aim = on ? aidOf(g) : null,
        // 按 R 會去救的那一位（手機是另一顆鍵）
        next = on ? (saving(g) ?? rescueOf(g)) : null;
      for (const m of marks) {
        const a = g[m.id],
          show = on && !g.over && stuck(a);
        if (m.e.hidden === show) m.e.hidden = !show;
        if (!show) continue;
        place(m, a);
        // 正在救他，或現在揮劍就會砍他的樹根：標示亮起來
        m.e.classList.toggle('aim', a === aim);
        if (m.cap.hidden === (a === next)) m.cap.hidden = a !== next;
        const near = seen.find(o => Math.abs(o.x - m.x) < WIDE && Math.abs(o.y - m.y) < GAP);
        if (near) m.y = near.y - GAP < LOW ? near.y + GAP : near.y - GAP;
        seen.push(m);
        const words = t('hud.secs', { what: t(m.key), s: Math.ceil(a.state === 'sleep' ? a.sleepT : a.bindT) });
        if (m.words !== words) m.text.textContent = m.words = words;
        m.bar.style.transform = `scaleX(${rootLeft(a).toFixed(3)})`;
        m.e.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) translate(-50%, -100%)`;
      }
      return seen.length > 0;
    },
  };
}
