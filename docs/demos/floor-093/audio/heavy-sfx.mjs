// 重擊用的音效：石板裂開、重步、重劍破風、拖劍、霜碎、兩劍相撞。全部原創，用共用 synth 的音效格式，只在整合版多載入。
// addHeavySfx(sound) 之後，照原本的 sound.sfx('slab', { gain, rate }) 就能用；沒聽過的名字會交回給正式 Demo 的音效。
import { check, renderEffect } from '../../../shared/audio/synth/synth.mjs';
import { context } from './context.mjs';

const envelope = ([attack, decay, sustain, release]) => ({ attack, decay, sustain, release });
const noise = (start, duration, gain, type, from, to, q, env) => ({
  source: 'noise', start, duration, frequency: { from: 1000, to: 1000, curve: 'linear' }, gain, envelope: envelope(env),
  filter: { type, from, to, q },
});
const tone = (waveform, start, duration, gain, from, to, env, cutoff = 9000) => ({
  source: 'oscillator', waveform, start, duration, frequency: { from, to, curve: 'exponential' }, gain, envelope: envelope(env),
  filter: { type: 'lowpass', from: cutoff, to: cutoff, q: 0.7 },
});
const effect = (id, title, duration, layers) => ({
  schemaVersion: 1,
  id: 'f093-' + id,
  title,
  purpose: title, original: true,
  duration,
  gain: 1, stackable: true,
  layers,
});

export const HEAVY = {
  // 低音下沉、石頭碎開兩聲、碎石落地
  slab: effect('slab', '石板裂開', 0.9, [
    tone('sine', 0, 0.6, 0.62, 82, 27, [0.004, 0.3, 0.12, 0.1]),
    tone('triangle', 0, 0.16, 0.2, 150, 48, [0.002, 0.1, 0.05, 0.04], 700),
    noise(0, 0.42, 0.5, 'lowpass', 620, 90, 0.8, [0.003, 0.24, 0.1, 0.1]),
    noise(0, 0.07, 0.42, 'bandpass', 2600, 1100, 1.1, [0.001, 0.05, 0.05, 0.01]),
    noise(0.055, 0.06, 0.3, 'bandpass', 1900, 800, 1.3, [0.001, 0.045, 0.05, 0.01]),
    noise(0.2, 0.05, 0.1, 'bandpass', 3100, 2400, 3, [0.001, 0.03, 0.05, 0.01]),
    noise(0.31, 0.05, 0.08, 'bandpass', 2500, 2000, 3, [0.001, 0.03, 0.05, 0.01]),
    noise(0.46, 0.05, 0.05, 'bandpass', 3400, 2700, 3, [0.001, 0.03, 0.05, 0.01]),
  ]),
  thud: effect('thud', '重步', 0.3, [
    tone('sine', 0, 0.2, 0.55, 92, 36, [0.003, 0.13, 0.08, 0.05]),
    noise(0, 0.1, 0.3, 'lowpass', 420, 110, 0.8, [0.002, 0.07, 0.05, 0.03]),
    noise(0.012, 0.03, 0.1, 'bandpass', 2300, 1700, 2, [0.001, 0.02, 0.05, 0.01]),
  ]),
  heavy: effect('heavy', '重劍破風', 0.5, [
    noise(0, 0.15, 0.42, 'bandpass', 190, 760, 0.8, [0.05, 0.08, 0.3, 0.03]),
    noise(0.1, 0.3, 0.48, 'bandpass', 720, 150, 0.8, [0.02, 0.2, 0.12, 0.06]),
    tone('sine', 0.06, 0.24, 0.3, 74, 40, [0.03, 0.15, 0.1, 0.06]),
  ]),
  drag: effect('drag', '劍尖刮過石板', 0.8, [
    noise(0, 0.66, 0.2, 'bandpass', 2300, 3300, 6, [0.08, 0.3, 0.55, 0.1]),
    noise(0, 0.66, 0.12, 'bandpass', 5200, 4300, 8, [0.12, 0.3, 0.4, 0.1]),
    noise(0, 0.5, 0.12, 'lowpass', 300, 180, 0.8, [0.06, 0.2, 0.4, 0.1]),
  ]),
  // 彈反：先是一記悶的撞擊，接著鋼被敲響、慢慢散掉。幾個泛音不成整數倍，才像金屬
  clang: effect('clang', '兩劍相撞', 1, [
    tone('sine', 0, 0.2, 0.6, 150, 48, [0.001, 0.13, 0.06, 0.05]),
    noise(0, 0.03, 0.55, 'highpass', 4800, 3600, 0.8, [0.001, 0.02, 0.05, 0.005]),
    noise(0, 0.08, 0.42, 'bandpass', 1750, 880, 1.1, [0.001, 0.055, 0.05, 0.02]),
    tone('triangle', 0, 0.86, 0.24, 1180, 1172, [0.001, 0.7, 0.02, 0.13], 12000),
    tone('sine', 0, 0.8, 0.2, 1873, 1866, [0.001, 0.62, 0.02, 0.12], 12000),
    tone('sine', 0.002, 0.6, 0.15, 2964, 2955, [0.001, 0.46, 0.02, 0.1], 12000),
    tone('sine', 0.003, 0.4, 0.1, 4418, 4406, [0.001, 0.3, 0.02, 0.07], 12000),
    tone('sine', 0.004, 0.26, 0.06, 6152, 6140, [0.001, 0.18, 0.02, 0.05], 12000),
  ]),
  frost: effect('frost', '霜碎', 0.5, [
    noise(0, 0.12, 0.26, 'highpass', 4200, 7600, 0.8, [0.001, 0.09, 0.05, 0.03]),
    tone('triangle', 0.01, 0.16, 0.12, 3150, 3020, [0.001, 0.12, 0.04, 0.04]),
    tone('triangle', 0.05, 0.16, 0.1, 4230, 4100, [0.001, 0.12, 0.04, 0.04]),
    tone('triangle', 0.11, 0.2, 0.08, 5270, 5120, [0.001, 0.15, 0.04, 0.05]),
    tone('triangle', 0.19, 0.18, 0.05, 3700, 3600, [0.001, 0.13, 0.04, 0.05]),
  ]),
};

export function addHeavySfx(sound, onError = () => {}) {
  const rendered = {},
    buffers = {},
    base = sound.sfx.bind(sound);
  let out = null;
  for (const [name, data] of Object.entries(HEAVY)) {
    const errors = check(data);
    if (errors.length) onError(`${data.id}: ${errors[0]}`);
    else rendered[name] = renderEffect(data);
  }
  sound.sfx = (name, options = {}) => {
    const effect = rendered[name],
      { volume, muted } = sound.state();
    if (!effect) return base(name, options);
    if (muted || volume <= 0) return;
    const ac = context();
    if (!out) {
      out = ac.createGain();
      out.connect(ac.destination);
    }
    out.gain.value = volume / 100;
    const buffer = (buffers[name] ??= (() => {
      const b = ac.createBuffer(1, effect.samples.length, effect.sampleRate);
      b.copyToChannel(effect.samples, 0);
      return b;
    })());
    const source = ac.createBufferSource(),
      gain = ac.createGain();
    source.buffer = buffer;
    source.playbackRate.value = options.rate ?? 1;
    gain.gain.value = options.gain ?? 1;
    source.connect(gain).connect(out);
    source.start();
  };
  return sound;
}
