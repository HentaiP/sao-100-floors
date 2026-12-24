// 全部的配樂（層內共用）。一首曲子拆成幾層樂器，各自控音量；曲目在 scores/，由 compose.mjs 產生。
// 用真的樂器錄音演奏（band.mjs）；樂器檔下載失敗時，改用全塔共用的合成器 score-player 頂著。
import { createScorePlayer, secondsOf } from '../../../shared/audio/synth/score-player.mjs';
import { createBandPlayer, createHall } from './band.mjs';
export const IDS = [
  'city', 'avenue', 'forge', 'grave', 'oath-full', 'hill', 'golem', 'oath', 'shade', 'night', 'vow', 'last-note',
];
// 樂器演奏時每首的音量，讓各曲的響度接近（在本機算出整首的響度量的）
export const LOUD = {
  city: 1.15, avenue: 1.05, forge: 1, grave: 1.7, hill: 0.78, golem: 0.7, oath: 0.6, shade: 0.72, night: 0.6, vow: 1.35,
  'oath-full': 1.55, 'last-note': 1.15,
};
export const layersOf = spec => [...new Set(spec.voices.map(v => v.layer ?? 'main'))];
export const split = spec =>
  Object.fromEntries(layersOf(spec).map(l => [l, { ...spec, voices: spec.voices.filter(v => (v.layer ?? 'main') === l) }]));

// 依位置決定的音量在邊界會來回跳，所以進去和離開用不同的距離
export function near(was, d, [inside, outside]) {
  return was ? d < outside : d < inside;
}

export function createStageMusic({
  scores,
  band = null,
  phone = false,
  volume = 70,
  muted = false,
  context = () => new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(),
}) {
  let ac = null,
    master = null,
    duck = null,
    power = 1,
    vol = volume,
    mute = muted,
    now = null,
    cue = null,
    held = false,
    zero = 0,
    hushed = false;
  const parts = {},
    level = () => (mute ? 0 : (vol / 100) * 0.55);
  for (const [id, spec] of Object.entries(scores))
    parts[id] = Object.entries(split(spec)).map(([layer, one]) => {
      const p = { id, layer, gain: null, send: null, want: 1 },
        plain = createScorePlayer(() => ac, { x: one }, { out: () => p.gain }),
        real = band && createBandPlayer(() => ac, { x: one }, band, { out: () => ({ dry: p.gain, wet: p.send }) });
      let on = plain;
      p.player = {
        play(k, o) {
          on = real && band.state !== 'failed' ? real : plain;
          return on.play(k, on === real ? { ...o, volume: LOUD[id] ?? 1 } : o);
        },
        stop: fade => on.stop(fade),
        update: () => on.update(),
      };
      return p;
    });
  const ramp = (g, v, sec) => {
    const t = ac.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(v, t + sec);
  };
  // 一層樂器：直接的聲音與殘響一起變
  const turn = (p, v, sec) => {
    ramp(p.gain, v, sec);
    ramp(p.send, v, sec);
  };
  function start(id, fade, mix) {
    zero = ac.currentTime + 0.05;
    hushed = false;
    for (const p of parts[id]) {
      p.want = mix?.[p.layer] ?? 1;
      for (const g of [p.gain, p.send]) {
        g.gain.cancelScheduledValues(0);
        g.gain.value = p.want;
      }
      p.player.play('x', { fade });
    }
  }
  const end = (id, fade) => {
    for (const p of parts[id]) p.player.stop(fade);
  };
  return {
    // 第一次操作時呼叫
    unlock() {
      if (!ac) {
        try {
          ac = context();
        } catch {
          return;
        }
        master = ac.createGain();
        master.gain.value = level();
        master.connect(ac.destination);
        duck = ac.createGain();
        duck.gain.value = power;
        // 全奏時把最大聲的地方輕輕壓住，不會破音
        const glue = ac.createDynamicsCompressor?.();
        if (glue) {
          Object.assign(glue.threshold, { value: -16 });
          Object.assign(glue.ratio, { value: 2.6 });
          Object.assign(glue.attack, { value: 0.012 });
          Object.assign(glue.release, { value: 0.28 });
        }
        duck.connect(glue ?? master);
        glue?.connect(master);
        const hall = band && ac.createConvolver ? createHall(ac, { seconds: phone ? 1.6 : 2.6 }) : null;
        hall?.connect(duck);
        for (const list of Object.values(parts))
          for (const p of list) {
            p.gain = ac.createGain();
            p.gain.connect(duck);
            p.send = ac.createGain();
            if (hall) p.send.connect(hall);
          }
      }
      if (!held) ac.resume?.();
    },
    // 每格呼叫：現在該放哪一首、每一層多大聲。同一首不會重頭播。id 給 null 就停
    scene(id, mix = null, fade = 2.4) {
      if (!ac || cue) return;
      // 沒載到的曲子就安靜跳過（下載失敗時 loadScores 只記一筆）
      if (!parts[id]) id = null;
      if (id !== now) {
        if (now) end(now, fade);
        now = id;
        if (id) start(id, fade, mix);
        return;
      }
      if (id && mix)
        for (const p of parts[id]) {
          const v = mix[p.layer] ?? 1;
          if (Math.abs(v - p.want) > 0.02 || (v !== p.want && (v === 0 || v === 1))) {
            p.want = v;
            if (!hushed) turn(p, v, 0.9);
          }
        }
    },
    // 插播一次短曲：目前的曲子先讓開，播完回來
    cue(id, { low = 0.15, resume = true } = {}) {
      if (!ac || !parts[id]) return;
      cue = { id, left: secondsOf(scores[id]), back: now, resume };
      if (now) for (const p of parts[now]) turn(p, p.want * low, 0.5);
      start(id, 0.02);
    },
    // 目前的曲子走到第幾拍；沒有在放、或聲音裝置還沒啟動，就回傳 null
    get beat() {
      return now && ac?.state === 'running' && !cue ? Math.max(0, ((ac.currentTime - zero) * scores[now].bpm) / 60) : null;
    },
    // 暫時安靜，但曲子照樣往前走
    hush(on, sec = on ? 0.5 : 1.6) {
      if (!now || !ac || hushed === on) return;
      hushed = on;
      for (const p of parts[now]) turn(p, on ? 0 : p.want, sec);
    },
    stop(fade = 1.2) {
      if (now && ac) end(now, fade);
      now = null;
      if (cue) {
        end(cue.id, fade);
        cue = null;
      }
    },
    update(dt) {
      if (!ac) return;
      if (now) for (const p of parts[now]) p.player.update();
      if (!cue) return;
      for (const p of parts[cue.id]) p.player.update();
      if ((cue.left -= dt) <= 0) {
        const c = cue;
        cue = null;
        end(c.id, 1.5);
        if (c.back && c.back === now) {
          if (c.resume) for (const p of parts[now]) turn(p, p.want, 2);
          else {
            end(now, 0.1);
            now = null;
          }
        }
      }
    },
    // 大招的前兆把配樂壓低，提示音才聽得清楚
    power(v, sec = 0.3) {
      power = Math.max(0, Math.min(1.5, Number.isFinite(v) ? v : 1));
      if (ac) ramp(duck, power, Math.max(0.01, sec));
    },
    setVolume(v) {
      vol = v;
      if (ac) ramp(master, level(), 0.05);
    },
    setMuted(m) {
      mute = m;
      if (ac) ramp(master, level(), 0.05);
    },
    // 手機切回來時，系統不一定讓聲音自己恢復：碰一下畫面就再試一次
    wake() {
      if (ac && !held && ac.state !== 'running') ac.resume?.();
    },
    // 切走分頁時停住，回來從同一拍接著放
    hold(on) {
      held = on;
      if (!ac) return;
      on ? ac.suspend?.() : ac.resume?.();
    },
    state: () => ({ now, cue: cue?.id ?? null, mix: now ? Object.fromEntries(parts[now].map(p => [p.layer, p.want])) : null }),
    dispose() {
      ac?.close?.();
    },
  };
}
export async function loadScores(onError = () => {}) {
  const out = {};
  for (let i = 0; i < IDS.length; i += 3)
    await Promise.all(
      IDS.slice(i, i + 3).map(async id => {
        try {
          const r = await fetch(new URL(`./scores/${id}.json`, import.meta.url));
          if (!r.ok) throw new Error(r.status + ' ' + id);
          out[id] = await r.json();
        } catch (e) {
          onError(String(e.message || e));
        }
      }),
    );
  return out;
}
