// 手機操作：整份沿用 mobile/touch.js 的第三版手勢（停住格擋、圈縮到底往上滑彈反），每張地圖都一樣
import { menace } from '../boss/rules/crew.mjs';
const DEMO = new URL('../', import.meta.url).href;
// 眼前最快落下的那一擊還有幾秒：團長的前兆與殘影、十三劍的每一劍，或路上的空甲與野獸
export function danger(g) {
  if (!g) return null;
  const b = g.boss,
    f = b?.fin;
  if (b) {
    const own =
        b.state === 'tele' ? b.dur - b.t : b.state === 'finale' && ['swords', 'raise'].includes(f?.phase) ? f.dur - f.t : null,
      ghost = menace(g)?.left ?? null;
    return own === null ? ghost : ghost === null ? own : Math.min(own, ghost);
  }
  let left = null;
  for (const e of [...(g.foes ?? []), ...(g.wild?.beasts ?? []), g.shade, g.wild?.extra?.foe])
    if (e?.state === 'tele' && e.dur - e.t >= 0) left = Math.min(left ?? 9, e.dur - e.t);
  return left;
}
const next = g => (g.items.crystal > 0 && (g.player.hp < g.player.max * 0.35 || g.items.potion < 1) ? 'crystal' : 'potion');
// 殘影也能彈反（層主 2026-12-23：單挑時往上滑常變成閃避，因為手勢只認得金色圈）
const shade = g => {
  const m = g?.boss && menace(g);
  return m ? { id: 'ghost' + m.q.id, left: m.left } : null;
};
// 按鍵上的字。鍵名是按鍵代碼或類別，其餘是手勢的提示
const WORDS = {
  'zh-Hant': {
    KeyJ: '攻擊', Digit1: '斜斬', Digit2: '音速', Digit3: '垂直', Digit4: '四方', north: '朝北', swear: '立誓',
    hold: '按住格擋\n滑動閃避', dodge: '滑動閃避', early: '太早', late: '慢了', potion: '藥水', crystal: '結晶', busy: '收招中',
    tip: '點：攻擊　滑一下放開：閃避　按住拖：移動<br>停住不動：格擋　圈縮到底往上滑：彈反',
  },
  en: {
    KeyJ: 'Attack', Digit1: 'Slant', Digit2: 'Leap', Digit3: 'Arc', Digit4: 'Square', north: 'North', swear: 'Vow',
    hold: 'Hold: guard\nFlick: dodge', dodge: 'Flick: dodge', early: 'Early', late: 'Late', potion: 'Potion', crystal: 'Crystal',
    busy: 'Recovering', tip: 'Tap: attack　Flick: dodge　Drag: move<br>Hold still: guard　Ring closed, swipe up: parry',
  },
};
export async function mountPhone() {
  const T = await import('../touch/touch.js');
  if (!T.touchOnly) return null;
  await import('./text.mjs');
  await T.words(DEMO, {
    'menu.resume': '繼續', 'help.guardKeys': '手指停住不動（橫式用右半邊）。金色圈縮到底時往上滑＝彈反',
    'how.salute': '亮圈縮到光環上、第三聲響起時，往上滑', 'num.guardEarly': '格擋・往上滑才是彈反', 'w.goCity': '從南門進城',
    'help.attackKeys': '直式點一下畫面，橫式按「攻擊」。搆不到時會自己跑過去',
    'help.otherKeys': '有人花眠時按「救人」；☰ 選單（暫停、靜音、重新開始）；直式按 ⇄ 換左右手',
  });
  const { CFG } = await import('../boss/rules/config.mjs');
  let api = null;
  const say = () => WORDS[api?.lang] ?? WORDS['zh-Hant']; // 先載入整合版的數值，再換成手勢版的：順序反過來，手機的設定會被蓋掉
  const touch = T.mountTouch({
    ally: () => !api?.walking,
    look: () => !!api?.walking && !api.fighting,
    extra: [
      {
        cls: 'north', text: '朝北', wide: [54, 158, 58], tall: [48, 214, 62],
        show: () => !!api?.walking && !api.fighting,
        can: () => !!api?.zone.input.facing?.(),
        press: () => api.zone.input.north?.(),
      },
      { cls: 'swear', text: '立誓', wide: [330, 58, 66], tall: [48, 288, 66], show: () => !!api?.atVow, press: () => api.vow() },
      // 有人花眠或被纏住、樹根斬得斷時才出現：按一下就自己跑過去砍到他醒（層主 2026-12-24）
      {
        cls: 'aid', text: '救人', wide: [306, 134, 78], tall: [54, 136, 80],
        show: () => {
          const w = api?.save,
            b = document.querySelector('#pad .aid'),
            s = b?.firstElementChild;
          if (w && s && s.textContent !== w) s.textContent = w;
          b?.classList.toggle('busy', !!api?.g?.player.save);
          return !!w;
        },
        press: () => api.zone.input.press('aid'),
      },
      // 一顆鍵：血很少時先用結晶，其餘喝藥水。鍵上寫現在會用哪一種、還剩幾個
      {
        cls: 'heal', text: '藥', wide: [330, 58, 62], tall: [48, 296, 58],
        show: () => {
          const g = api?.g,
            on = !!g?.items && !api.walking && (g.items.potion > 0 || g.items.crystal > 0),
            s = document.querySelector('#pad .heal span');
          if (on && s) {
            const w = say()[next(g)] + ' ' + g.items[next(g)];
            if (s.textContent !== w) s.textContent = w;
          }
          return on;
        },
        can: () => {
          const p = api?.g?.player;
          return !!p && p.hp < p.max - 0.5;
        },
        press: () => api.zone.input.press(next(api.g)),
      },
    ],
    parry: {
      ...T.swipeParry(
        CFG,
        () => api?.cue,
        () => shade(api?.g),
      ),
      fight: () => !!api?.fighting,
    },
    danger: () => danger(api?.g),
    stuck: () => (api?.g?.player.state === 'skill' ? say().busy : ''),
    tell: text => api?.tell(text),
    words: () => ({ lang: api?.lang ?? 'zh-Hant', ...say() }),
  });
  return {
    touch,
    bind(a) {
      api = a;
      touch.ready();
    },
  };
}
