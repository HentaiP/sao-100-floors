// 照遊戲裡即時播放的方式渲染成 WAV：每個音都過低通濾波（共用的 cli.mjs 不會），可以指定各層音量。用來校響度與試聽。
// node preview.mjs <輸出資料夾> [曲名…]
import { mkdirSync, writeFileSync } from 'node:fs';
import { notesIn, lengthOf } from '../../../shared/audio/synth/score-player.mjs';
import { encodeWav } from '../../../shared/audio/synth/synth.mjs';
import { integratedLoudness, truePeak } from '../../../shared/audio/synth/loudness.mjs';
const RATE = 32000,
  wave = (k, p) =>
    k === 'sine'
      ? Math.sin(2 * Math.PI * p)
      : k === 'triangle'
        ? (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * p))
        : k === 'sawtooth'
          ? 2 * (p - Math.floor(p + 0.5))
          : p % 1 < 0.5
            ? 1
            : -1;
// mix：{ 層: 音量 }，或 (層, 這一輪進行到幾成) => 音量
export function renderLive(spec, { mix = {}, seconds } = {}) {
  const beat = 60 / spec.bpm,
    len = lengthOf(spec) * beat,
    total = seconds ?? len,
    out = new Float32Array(Math.ceil((total + (spec.loop?.enabled === false ? 2 : 0)) * RATE));
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  for (const voice of spec.voices) {
    const inst = spec.instruments[voice.instrument],
      e = inst.envelope,
      w = (2 * Math.PI * Math.min(inst.filterHz, RATE * 0.45)) / RATE,
      q = 10 ** (1 / 20),
      al = Math.sin(w) / (2 * q),
      c = Math.cos(w),
      a0 = 1 + al,
      b0 = (1 - c) / 2 / a0,
      b1 = (1 - c) / a0,
      a1 = (-2 * c) / a0,
      a2 = (1 - al) / a0;
    for (const n of notesIn({ ...spec, voices: [voice] }, 0, total / beat)) {
      const at = n.beat * beat,
        hold = Math.max(e.attack + e.decay, n.length * beat),
        g = typeof mix === 'function' ? mix(voice.layer, at / total) : (mix[voice.layer] ?? 1);
      if (g <= 0) continue;
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
      for (let i = Math.floor(at * RATE), end = Math.min(out.length, Math.ceil((at + hold + e.release) * RATE)); i < end; i++) {
        const t = i / RATE - at,
          x = inst.waveform === 'noise' ? rnd() : wave(inst.waveform, n.hz * Math.max(0, t)),
          y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        const v =
          t < 0
            ? 0
            : t < e.attack
              ? t / e.attack
              : t < e.attack + e.decay
                ? 1 + ((e.sustain - 1) * (t - e.attack)) / e.decay
                : t < hold
                  ? e.sustain
                  : e.sustain * Math.max(0, 1 - (t - hold) / e.release);
        out[i] += y * v * inst.gain * n.velocity * g;
      }
    }
  }
  return out;
}
export const loud = a => ({ lufs: +integratedLoudness([a], RATE).toFixed(1), peak: +truePeak([a], RATE).toFixed(1) });
if (process.argv[1]?.endsWith('preview.mjs')) {
  const { SCORES } = await import('./compose.mjs'),
    [out, ...ids] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  for (const [k, s] of Object.entries(SCORES))
    if (!ids.length || ids.includes(k)) {
      const a = renderLive(s, { mix: { answer: 0, legno: 0, drip: k === 'hill' ? 0 : 1 } });
      writeFileSync(`${out}/${k}.wav`, encodeWav(a, RATE));
      console.log(k.padEnd(10), (a.length / RATE).toFixed(0).padStart(3) + ' 秒', loud(a));
    }
}
