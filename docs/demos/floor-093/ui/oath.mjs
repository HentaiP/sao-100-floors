// 立誓的介面：城門旁的面板、HP 下方的誓約名、違誓與讓步的訊息。規則在 core/oath.mjs，四張地圖共用這一份。
import { OATHS, canSwear, swear } from '../core/oath.mjs';
const $ = s => document.querySelector(s);

// 規則送出的事件。提醒類的一趟遊玩只說一次；違誓每次都說
export function oathEvents({ t, say, sfx, world }) {
  const told = (world.told ??= new Set()),
    once = (k, f) => {
      if (told.has(k)) return;
      told.add(k);
      f();
    };
  return {
    sign: () => sfx('glint', { gain: 0.16, rate: 1.5 }),
    oathWait: () => once('wait', () => say(t('oath.wait'), t('oath.waitSub'), 3)),
    oathMind: () => say(t('oath.mind'), t('oath.mindSub'), 2.4),
    oathWarn: () => say(t('oath.warn'), t('oath.warnSub'), 1.8, true),
    oathBroken: e => {
      sfx('dim');
      sfx('beat', { rate: 0.6 });
      say(t('oath.broke.' + e.id), t('oath.brokeSub'), 5.5, true);
    },
  };
}

// near()：站在門柱旁；act(id)：走過去把手按在黑鋼上，回傳 false 表示不在門柱旁，直接立誓
export function createOathUi({ t, world, near, act, onOpen, onClose }) {
  const box = $('#oath'),
    tag = $('#vow'),
    ask = $('#ask'),
    o = world.oath,
    name = id => t('oath.' + id);
  let pick = null,
    shown = null;
  const el = (n, text, cls) => {
    const e = document.createElement(n);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  function choose(id) {
    pick = id;
    for (const b of box.querySelectorAll('.vows button')) b.setAttribute('aria-pressed', b.dataset.id === id);
    box.querySelector('.primary').disabled = !pick;
  }
  function build() {
    const free = canSwear(o),
      head = el('h2', t('oath.title')),
      now = el(
        'p',
        o.id ? t(o.broken ? 'oath.nowBroken' : free ? 'oath.now' : 'oath.nowFixed', { name: name(o.id) }) : t('oath.nowNone'),
        'now' + (o.broken ? ' bad' : ''),
      ),
      list = el('div', '', 'vows'),
      row = el('div', '', 'row'),
      yes = el('button', t('oath.yes'), 'primary'),
      no = el('button', t(o.id && !o.broken ? 'oath.keep' : 'oath.no'));
    head.id = 'oathTitle';
    for (const [i, id] of OATHS.entries()) {
      const b = el('button');
      b.type = 'button';
      b.dataset.id = id;
      b.disabled = !free;
      b.append(el('strong', name(id)), el('span', t('oath.' + id + '.keep')), el('em', t('oath.' + id + '.give')));
      b.onclick = () => choose(id);
      if (i === 0) b.autofocus = free;
      list.append(b);
    }
    yes.onclick = () => {
      const id = pick;
      if (!id) return;
      pick = null;
      box.close();
      if (!act(id)) swear(o, id);
    };
    no.onclick = () => box.close();
    if (!free) no.autofocus = true;
    row.append(...(free ? [yes] : []), no);
    if (!free) no.className = 'primary';
    box.replaceChildren(head, el('p', t('oath.lead')), now, list, row);
    if (free) choose(null);
  }
  box.addEventListener('close', () => onClose());
  box.addEventListener('keydown', e => {
    const i = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
    if (i !== undefined && canSwear(o)) {
      choose(OATHS[i]);
      box.querySelectorAll('.vows button')[i].focus();
    }
  });
  return {
    get open() {
      return box.open;
    },
    show() {
      if (box.open) return;
      build();
      onOpen();
      box.showModal();
    },
    // 每格呼叫；沒有變化就不碰畫面
    update(lang) {
      const key = lang + o.id + o.broken;
      if (key !== shown) {
        shown = key;
        tag.hidden = !o.id;
        tag.classList.toggle('bad', o.broken);
        tag.textContent = o.id ? (o.broken ? t('oath.scar', { name: name(o.id) }) : name(o.id)) : '';
        ask.innerHTML = `<kbd>F</kbd> ${t('oath.ask')}`;
      }
      const off = !near();
      if (ask.hidden !== off) ask.hidden = off;
    },
  };
}
