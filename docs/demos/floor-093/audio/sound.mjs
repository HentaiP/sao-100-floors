// 音效（FR-11，接入索引 S09）：本層原創的合成樂譜 sfx/，載入時用共用 synth 渲染。頁面剛開時不出聲，第一次操作才建立聲音裝置。
// 由正式 Demo 的 audio/sound.mjs 改寫（2026-12-24）：前三條血的配樂原本在這裡先算成音檔再播，現在和其他曲子一樣由 stage-music.mjs
// 用真的樂器演奏。庭院照舊呼叫 play、stop、intensity，這裡只記下該放哪一首，由 boss/court.mjs 每格轉告。
import { check, renderEffect } from '../../../shared/audio/synth/synth.mjs';

export const BAR_TRACK = ['oath', 'shade', 'night']; // 第一、二、三條血
// 規則事件與招式用到的音效。檔名是 sfx/<名稱>.json，id 是 f093-<名稱>
export const SFX = [
  'echo', 'scatter', 'sweep', 'embrace', 'bind', 'unbind', 'shadow', 'bare', 'refuse', 'wing', 'salute', 'petal', 'dash', 'roots',
  'rush', 'burst', 'beat', 'glint', 'strike', 'gust', 'swing', 'dodge', 'block', 'chop', 'strong', 'skill', 'skill-hit', 'link',
  'guard', 'parry', 'hurt', 'switch', 'dim', 'cut', 'root', 'sleep', 'wake', 'win', 'lose', 'step', 'step-last',
];
const HERE = new URL('./sfx/', import.meta.url);

// 一次最多 n 個請求：共用驗收腳本的本機伺服器連線佇列只有 5，一次發 40 多個會被重置
async function pool(list, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < list.length) {
        const k = i++;
        out[k] = await fn(list[k]);
      }
    }),
  );
  return out;
}

// onError(訊息)：校驗或載入失敗時呼叫，遊戲照常進行
export async function createSound({ volume = 70, muted = false, onError = () => {} } = {}) {
  const effects = {},
    buffers = {};
  let vol = volume,
    mute = muted,
    ac = null,
    out = null,
    music = null,
    track = null,
    power = 1;
  const files = await pool(SFX, 3, async n => {
    const r = await fetch(new URL(n + '.json', HERE));
    if (!r.ok) throw new Error(`${r.status} ${n}.json`);
    return [n, await r.json()];
  }).catch(e => {
    onError(String(e.message || e));
    return [];
  });
  for (const [n, e] of files) {
    const errs = check(e);
    if (errs.length) onError(`${e.id}: ${errs[0]}`);
    else effects[n] = renderEffect(e);
  }
  const buffer = n => {
      const r = effects[n];
      if (!r || !ac) return null;
      if (!buffers[n]) {
        const b = ac.createBuffer(1, r.samples.length, r.sampleRate);
        b.copyToChannel(r.samples, 0);
        buffers[n] = b;
      }
      return buffers[n];
    },
    level = () => (mute ? 0 : vol / 100);
  return {
    // 配樂的播放器（stage-music.mjs）做好之後接上來
    attach(m) {
      music = m;
    },
    // 每次使用者操作時呼叫
    unlock() {
      if (!ac) {
        try {
          ac = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)();
          out = ac.createGain();
          out.connect(ac.destination);
        } catch {
          ac = null;
        }
      }
      ac?.resume();
      if (out) out.gain.value = level();
    },
    // pan：-1 左到 1 右；rate：播放速度（也改音高）
    sfx(n, { pan = 0, rate = 1, gain = 1 } = {}) {
      const b = buffer(n);
      if (!b || mute || vol <= 0) return;
      const s = ac.createBufferSource(),
        g = ac.createGain();
      s.buffer = b;
      s.playbackRate.value = rate;
      g.gain.value = gain;
      let node = s.connect(g);
      if (pan) {
        const p = ac.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        node = node.connect(p);
      }
      node.connect(out);
      s.start();
    },
    play(k) {
      track = k;
    },
    stop() {
      track = null;
    },
    intensity(v, ms = 300) {
      power = v;
      music?.power(v, ms / 1000);
    },
    setVolume(v) {
      vol = v;
      if (out) out.gain.value = level();
    },
    setMuted(m) {
      mute = m;
      if (out) out.gain.value = level();
    },
    state: () => ({ track, intensity: power, volume: vol, muted: mute }),
    dispose() {
      ac?.close();
    },
  };
}
