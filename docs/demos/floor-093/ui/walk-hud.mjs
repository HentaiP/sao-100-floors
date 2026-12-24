// 走路地圖的 HUD：地點與路程、對手血條、玩家 HP、劍技列、訊息、傷害數字。版面用正式 Demo 的 ui/hud.css。
import * as THREE from 'three';
import { max, min, round, clamp } from '../core/math.mjs';
const $ = s => document.querySelector(s);
const put = (el, k, v) => {
  el._c ??= {};
  if (el._c[k] === v) return false;
  el._c[k] = v;
  return true;
};
const text = (el, s) => {
    if (put(el, 's', s)) el.textContent = s;
  },
  scaleX = (el, k) => {
    const v = `scaleX(${clamp(k).toFixed(3)})`;
    if (put(el, 't', v)) el.style.transform = v;
  };

export function createWalkHud({ t, camera, skills }) {
  const V = new THREE.Vector3();
  let msgT = 0,
    hurt = 0,
    ni = 0,
    cells = [];
  const nums = Array.from({ length: 10 }, () => {
    const e = document.createElement('div');
    e.className = 'hud num';
    $('#nums').append(e);
    return { e, t: 9, p: new THREE.Vector3() };
  });
  const el = {
    hud: $('#hud'),
    where: $('#where'),
    way: $('#way'),
    fill: $('#way i'),
    top: $('#top'),
    boss: $('#boss'),
    foe: $('#boss .name'),
    bar: $('#boss .bar'),
    foeHp: $('#boss .bar i'),
    hp: $('#pState'),
    pBar: $('#pBar'),
    pFill: $('#pBar i'),
    skills: $('#skills'),
    msg: $('#msg'),
    hurt: $('#hurt'),
    hint: $('#hint'),
  };
  function paint() {
    el.skills.innerHTML = Object.entries(skills)
      .map(([id, k]) => `<div data-id="${id}"><i></i><span><kbd>${k.key}</kbd> ${t('skill.' + id)}</span></div>`)
      .join('');
    cells = [...el.skills.children];
    el.skills.style.setProperty('--copied', `"${t('w.copied')}"`);
    el.hint.innerHTML = t('w.hint');
    for (const k of ['where', 'foe', 'hp']) el[k]._c = {};
  }
  return {
    paint,
    // 進出走路地圖時切換：團長專用的項目收起來，離開時還原
    enter() {
      document.body.classList.add('walk');
      $('#sw').classList.add('off');
      $('#mark').hidden = true;
      el.boss.classList.remove('sealed');
      el.skills.style.visibility = '';
      paint();
    },
    exit() {
      document.body.classList.remove('walk');
      el.boss.hidden = false;
      el.top.hidden = true;
      el.bar.style.visibility = '';
      el.foe.textContent = t('boss.name');
      this.marks([]);
      this.reset();
    },
    say(a, b = '', sec = 2.4, bad = false) {
      el.msg.querySelector('strong').textContent = a;
      el.msg.querySelector('span').textContent = b;
      el.msg.className = 'hud' + (bad ? ' bad' : '');
      msgT = sec;
    },
    num(label, x, y, z, color, big) {
      const n = nums[ni++ % nums.length];
      n.e.textContent = label;
      n.e.style.color = color;
      n.e.style.fontSize = big ? '24px' : '16px';
      n.t = 0;
      n.p.set(x + (Math.random() - 0.5) * 0.6, y, z);
    },
    hurt() {
      hurt = 1;
    },
    play(on) {
      el.hud.hidden = !on;
      document.body.classList.toggle('play', on);
      if (on) {
        $('#start').hidden = $('#end').hidden = true;
        document.activeElement?.blur?.();
      }
    },
    reset() {
      for (const n of nums) {
        n.t = 9;
        n.e.style.opacity = 0;
      }
      msgT = 0;
      hurt = 0;
      el.msg.classList.add('off');
    },
    marks(list) {
      el.way.querySelectorAll('b').forEach(b => b.remove());
      for (const k of list) {
        const b = document.createElement('b');
        b.style.left = k * 100 + '%';
        el.way.append(b);
      }
    },
    // s：{ where, way(0–1 或 null), foe: { name, hp(0–1 或 null) } 或 null, player, skill, copied }
    update(dt, s) {
      text(el.where, s.where);
      el.way.hidden = s.way === null;
      if (s.way !== null) {
        const w = (clamp(s.way) * 100).toFixed(1) + '%';
        if (put(el.fill, 'w', w)) el.fill.style.width = w;
      }
      el.boss.hidden = !s.foe;
      el.top.hidden = !!s.foe;
      if (s.foe) {
        text(el.foe, s.foe.name);
        el.bar.style.visibility = s.foe.hp === null ? 'hidden' : '';
        if (s.foe.hp !== null) scaleX(el.foeHp, s.foe.hp);
      }
      const p = s.player,
        h = p.hp / p.max;
      text(el.hp, `${Math.ceil(p.hp)} / ${p.max}`);
      scaleX(el.pFill, h);
      const c = h >= 0.5 ? '#8fdc5a' : h >= 0.2 ? '#f5c02e' : '#ee4438';
      if (put(el.pBar, 'c', c)) el.pBar.style.setProperty('--c', c);
      const k = s.skill,
        last = k ? k.hits.at(-1)[0] : 0;
      for (const e of cells) {
        const use = !!k && p.skill === e.dataset.id;
        e.classList.toggle('on', use);
        e.classList.toggle('copied', s.copied === e.dataset.id);
        e.classList.toggle('lock', use && p.t > last);
        scaleX(e.firstElementChild, !use ? 0 : p.t > last ? max(0, 1 - (p.t - last) / (k.t - last)) : p.t / last);
      }
      hurt = max(0, hurt - dt * 1.8);
      const o = (hurt * 0.6).toFixed(2);
      if (put(el.hurt, 'o', o)) el.hurt.style.opacity = o;
      if ((msgT -= dt) <= 0) el.msg.classList.add('off');
      for (const n of nums) {
        if (n.t > 0.8) continue;
        n.t += dt;
        V.copy(n.p)
          .setY(n.p.y + n.t * 0.7)
          .project(camera);
        n.e.style.transform = `translate(${round((V.x * 0.5 + 0.5) * innerWidth)}px, ${round((-V.y * 0.5 + 0.5) * innerHeight)}px) translate(-50%, -50%)`;
        n.e.style.opacity = V.z > 1 || n.t > 0.8 ? 0 : min(1, 2.4 - n.t * 3);
      }
    },
  };
}
