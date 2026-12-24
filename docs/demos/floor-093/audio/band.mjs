// 真的樂器（層主 2026-12-24：電子感太重，不要像 8 位元）。錄音是 CC0 的 VSCO 2 Community Edition 與 VCSL，裁好放在 band/，
// 由本機的整理工具產生。樂譜仍然是 scores/ 那些 JSON；這裡只決定每個音用哪一段錄音、多大聲、怎麼收尾。
// 和合成器的差別：每個音是錄下來的、強弱會改變音色、長音會漸強漸弱、同時的音不會整整齊齊落在同一毫秒，最後一起進音樂廳的殘響。
import { notesIn, loops, lengthOf } from '../../../shared/audio/synth/score-player.mjs';

const AHEAD = 0.6, // 提前排程幾秒
  { exp, max, min, PI, random, round, sin } = Math;

// 樂譜裡的樂器名 → 怎麼演奏。use：用哪幾段錄音 [名稱, 音量, 走音幾音分]；a、r：起音與收尾秒數；wet：送進殘響多少；
// pan：左右位置；soft：最弱時把高音壓到幾 Hz；swell：長音中途漸強多少；slur：連奏時接得多近（秒）；at：沒有音高的樂器固定彈第幾段
const PLAY = {
  // 手風琴：兩排簧片，一排準、一排略高，低八度再墊一點
  accordion: {
    use: [
      ['accordion', 0.5, -4],
      ['accordion2', 0.4, 7],
      ['accordion', 0.16, 3, -12],
    ],
    a: 0.035, r: 0.09, wet: 0.3, pan: -0.12, soft: 2600, swell: 0.16, slur: 0.05,
  },
  reed: null, // 合成器用的第二片簧，錄音裡已經有了
  clarinet: { use: [['clarinet', 0.62]], a: 0.04, r: 0.12, wet: 0.34, pan: 0.22, soft: 1900, swell: 0.18, slur: 0.07 },
  harp: { use: [['harp', 0.62]], r: 0.9, wet: 0.42, pan: 0.36, soft: 3200, ring: true },
  piano: { use: [['piano', 0.6]], r: 0.35, wet: 0.26, pan: -0.24, soft: 1700, ring: true },
  pianolow: { use: [['piano', 0.4]], r: 0.5, wet: 0.24, pan: -0.1, soft: 1200, ring: true }, // 團長戰墊在底下的低音八度
  grand: { use: [['piano', 0.85]], r: 1.7, wet: 0.36, pan: -0.16, soft: 1700, ring: true }, // 踩著踏板
  bass: { use: [['pizz', 0.85]], r: 0.25, wet: 0.18, pan: 0.1, soft: 900, ring: true },
  deep: { use: [['bass', 0.58]], a: 0.22, r: 0.6, wet: 0.34, pan: 0.12, soft: 600, swell: 0.12, slur: 0.1 },
  cello: { use: [['cello', 0.52]], a: 0.07, r: 0.34, wet: 0.38, pan: 0.18, soft: 1500, swell: 0.24, slur: 0.12 },
  violin: { use: [['violin', 0.78]], a: 0.06, r: 0.28, wet: 0.4, pan: -0.2, soft: 3000, swell: 0.24, slur: 0.1 },
  strings: { use: [['strings', 0.28]], a: 0.3, r: 0.8, wet: 0.5, pan: -0.05, soft: 1800, swell: 0.16, wide: 0.5 },
  legno: { use: [['legno', 0.6]], r: 0.1, wet: 0.35, pan: -0.3, soft: 2400, ring: true },
  wood: { use: [['wood', 0.32]], r: 0.05, wet: 0.35, pan: -0.34, ring: true, at: 0 },
  hammer: { use: [['anvil', 0.95]], r: 0.2, wet: 0.36, pan: 0.05, ring: true, at: 0 },
  anvil: null, // 餘音已經在鐵砧的錄音裡
  hum: { use: [['bass', 0.6]], a: 1.2, r: 2.2, wet: 0.5, soft: 320 },
  drip: { use: [['harp', 0.4, 0, 0]], r: 0.2, wet: 0.9, pan: 0.3, ring: true },
  // 團長戰的樂團
  violins: { use: [['violins', 0.85]], a: 0.07, r: 0.3, wet: 0.36, pan: -0.34, soft: 2600, swell: 0.18, slur: 0.09, wide: 0.24 },
  violins2: {
    use: [['violins', 0.62, 5]], a: 0.07, r: 0.3, wet: 0.4, pan: -0.06, soft: 2300, swell: 0.18, slur: 0.09, wide: 0.24,
  },
  violas: { use: [['violas', 0.32]], a: 0.09, r: 0.32, wet: 0.36, pan: 0.16, soft: 2000, swell: 0.16, slur: 0.09 },
  celli: { use: [['celli', 0.5]], a: 0.06, r: 0.3, wet: 0.32, pan: 0.32, soft: 1500, swell: 0.18, slur: 0.09 },
  basses: { use: [['bass', 0.48]], a: 0.09, r: 0.35, wet: 0.28, pan: 0.42, soft: 700, swell: 0.1 },
  spic: { use: [['spic', 0.62]], r: 0.12, wet: 0.34, pan: -0.28, soft: 2600, ring: true, wide: 0.2 },
  spiclow: { use: [['spiclow', 0.5]], r: 0.14, wet: 0.28, pan: 0.3, soft: 1300, ring: true },
  horn: { use: [['horn', 0.5]], a: 0.06, r: 0.3, wet: 0.5, pan: -0.16, soft: 1300, swell: 0.2, slur: 0.08 },
  hornsoft: { use: [['hornsoft', 0.62]], a: 0.08, r: 0.4, wet: 0.55, pan: -0.14, soft: 1000, swell: 0.2, slur: 0.1 },
  timp: { use: [['timp', 1.1]], r: 0.5, wet: 0.34, pan: 0.06, soft: 420, ring: true },
  timpsoft: { use: [['timpsoft', 0.7]], r: 0.5, wet: 0.36, pan: 0.06, soft: 380, ring: true },
  roll: { use: [['roll', 0.6]], a: 0.5, r: 0.4, wet: 0.36, pan: 0.06, soft: 500, rise: 0.75 },
  drum: { use: [['drum', 1.35]], r: 0.6, wet: 0.3, soft: 300, ring: true, at: 1 },
  tom: { use: [['drum', 0.7]], r: 0.4, wet: 0.3, soft: 400, ring: true, at: 0 },
  swell: { use: [['swell', 0.46]], r: 0.8, wet: 0.4, pan: 0.2, ring: true, at: 0 },
  cymbal: { use: [['cymbal', 0.52]], r: 1, wet: 0.4, pan: 0.2, ring: true, at: 0 },
};
// 正式 Demo 的樂譜用的名字
Object.assign(PLAY, { skin: PLAY.tom, violin2: PLAY.violins2 });
export const PLAYS = PLAY;

// 每個音固定的小差異：同一首每次聽起來一樣，但不會整齊得像機器
const jitter = (a, b, k) => {
  const x = sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};

export function createBand({ base = new URL('./band/', import.meta.url), get = fetch, decode = null, onError = () => {} } = {}) {
  const packs = {}; // 樂器名 → { buffer, shift, zones }
  let state = 'idle',
    done = null;
  // 解壓不必等玩家按開始：用離線的聲音裝置就能做
  const open = async bytes => {
    if (decode) return decode(bytes);
    const Off = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
    return new Off(1, 1, 44100).decodeAudioData(bytes);
  };
  async function one({ file, click, instruments }) {
    const r = await get(new URL(file, base));
    if (!r.ok) throw new Error(`${r.status} ${file}`);
    const buffer = await open(await r.arrayBuffer()),
      data = buffer.getChannelData(0),
      rate = buffer.sampleRate;
    // 開頭有一聲「嗒」。每個瀏覽器解出來的位置差幾十毫秒，找到它就知道要挪多少
    let at = -1;
    for (let i = 0; i < rate * 0.22 && at < 0; i++) if (Math.abs(data[i]) > 0.35) at = i / rate;
    const shift = at < 0 ? 0 : at - click;
    for (const [name, zones] of Object.entries(instruments)) packs[name] = { buffer, shift, zones };
  }
  const band = {
    get state() {
      return state;
    },
    has: name => !!packs[name],
    // 下載並解開兩包樂器；失敗就用合成器頂著，遊戲照常
    load() {
      return (done ??= (async () => {
        state = 'loading';
        try {
          const r = await get(new URL('index.json', base));
          if (!r.ok) throw new Error(`${r.status} index.json`);
          await Promise.all(Object.values((await r.json()).packs).map(one));
          state = 'ready';
        } catch (e) {
          state = 'failed';
          onError(String(e?.message || e));
        }
        return state;
      })());
    },
    // 排一個音。t：什麼時候（聲音裝置的秒數）；d：多長；v：力度 0～1；n：第幾次（同一個音輪流用不同的錄音）；near：和前一個音連著
    note(ac, out, name, { midi, t: on, d, v, n = 0, near = false }) {
      const how = PLAY[name];
      if (!how) return;
      const spread = how.wide ?? 0;
      for (const [k, [inst, gain, cents = 0, shift = 0]] of how.use.entries()) {
        const pack = packs[inst];
        if (!pack) continue;
        const want = midi + shift,
          tuned = pack.zones[0][2] > 0,
          zone = tuned ? pick(pack.zones, want, n) : pack.zones[min(pack.zones.length - 1, how.at ?? 0)],
          [from, len, pitch, late, ls, le] = zone,
          src = ac.createBufferSource(),
          amp = ac.createGain(),
          rate = tuned ? 2 ** ((want - pitch + (cents + 4 * jitter(on, midi, k)) / 100) / 12) : 1,
          top = gain * (0.25 + 0.75 * v) * v ** 0.6,
          a = how.ring ? 0.002 : near ? max(0.05, how.slur ?? 0) : (how.a ?? 0.01) * (1.25 - 0.4 * v),
          r = how.r ?? 0.2,
          hold = max(d, a + 0.02),
          skip = near && !how.ring ? 0.1 : 0, // 連奏不重新起弓：從錄音的第 0.1 秒開始
          t = how.rise || near ? on : max(ac.currentTime, on - min(0.12, (late / rate) * 0.85)); // 起音慢的提早開始，響起來才在拍子上
        src.buffer = pack.buffer;
        src.playbackRate.value = rate;
        const start = pack.shift + from + skip;
        let tail = r;
        if (ls) {
          src.loop = true;
          src.loopStart = pack.shift + from + ls;
          src.loopEnd = pack.shift + from + le;
        } else tail = min(r, max(0.03, len / rate - hold));
        const g = amp.gain,
          end = how.ring ? min(on + hold, t + len / rate) : on + hold;
        g.setValueAtTime(how.ring ? top : 0, t);
        if (!how.ring) {
          if (how.rise)
            (g.linearRampToValueAtTime(top * (1 - how.rise), t + a), g.linearRampToValueAtTime(top, max(t + a + 0.01, end)));
          else {
            g.linearRampToValueAtTime(top * (1 - (how.swell ?? 0) * 0.5), t + a);
            // 長音：中間漸強、快結束時放鬆
            if (d > 0.7 && how.swell) {
              g.linearRampToValueAtTime(top * (1 + how.swell * 0.5), t + max(a + 0.02, d * 0.45));
              g.linearRampToValueAtTime(top * (1 - how.swell * 0.6), max(t + a + 0.04, end));
            }
          }
        }
        // 讓音自己消失的樂器，放開之後慢慢停；拉的、吹的，照收尾秒數淡掉
        g.setTargetAtTime?.(0, end, tail / 3.2);
        let node = src;
        if (how.soft && v < 0.98) {
          const f = ac.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = how.soft * (16000 / how.soft) ** min(1, max(0, v) ** 0.9);
          node = node.connect(f);
        }
        node = node.connect(amp);
        const pan = (how.pan ?? 0) + spread * jitter(midi, k, 3);
        if (pan && ac.createStereoPanner) {
          const p = ac.createStereoPanner();
          p.pan.value = max(-1, min(1, pan));
          node = node.connect(p);
        }
        node.connect(out.dry);
        if (out.wet && how.wet) {
          const w = ac.createGain();
          w.gain.value = how.wet;
          node.connect(w).connect(out.wet);
        }
        src.start(t, start);
        src.stop(end + tail * 1.6 + 0.05);
      }
    },
  };
  return band;
}
// 最接近的那一段錄音；同一個音高有好幾段就輪流用
function pick(zones, midi, n) {
  let best = Infinity;
  for (const z of zones) best = min(best, Math.abs(z[2] - midi));
  const near = zones.filter(z => Math.abs(z[2] - midi) < best + 0.6);
  return near[n % near.length];
}

// 音樂廳的殘響：先是幾次早反射，再是越來越暗的尾音。用算的，不必下載
export function createHall(ac, { seconds = 2.4, dark = 0.5 } = {}) {
  const rate = ac.sampleRate,
    n = round(seconds * rate),
    ir = ac.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const s = i / rate,
        k = exp((-6.9 * s) / seconds),
        cut = 0.62 * exp((-s * 2.2 * dark) / 0.5) + 0.06; // 越晚的回音越悶
      y += (random() * 2 - 1 - y) * cut;
      d[i] = (y * k * min(1, s / 0.02) * 0.9) / Math.sqrt(cut);
    }
    for (const [ms, g] of [
      [13, 0.5],
      [21, 0.42],
      [34, 0.34],
      [47, 0.28],
      [61, 0.22],
      [83, 0.17],
    ])
      d[round(((ms + c * 3.7) / 1000) * rate)] += g * (c && ms % 2 ? -1 : 1);
  }
  const hall = ac.createConvolver();
  hall.buffer = ir;
  return hall;
}

// 把 track.upto 到 upto 拍之間的音排進去。track：{ spec, dry, wet, zero 第 0 拍的時間, upto, last, count }
export function fill(ac, track, band, upto) {
  const sec = 60 / track.spec.bpm;
  for (const n of notesIn(track.spec, track.upto, upto)) {
    const midi = 69 + 12 * Math.log2(n.hz / 440),
      how = PLAY[n.instrument];
    if (!how) continue;
    // 每個音晚 0～14 毫秒；一群人一起拉的，再散開一點
    const late = 0.007 + 0.007 * jitter(n.beat, midi, 1) + (how.wide ? 0.006 * (1 + jitter(midi, n.beat, 2)) : 0),
      t = track.zero + n.beat * sec + late,
      d = n.length * sec,
      was = track.last[n.instrument];
    if (t + d < ac.currentTime) continue;
    band.note(ac, track, n.instrument, {
      midi,
      t: max(t, ac.currentTime),
      d,
      n: track.count++,
      v: max(0.05, min(1, n.velocity * (1 + 0.07 * jitter(midi, n.beat, 5)))),
      near: !!how.slur && !!was && was.midi !== midi && Math.abs(was.end - n.beat) < 0.06,
    });
    track.last[n.instrument] = { end: n.beat + n.length, midi };
  }
}

/** 播放器，介面同共用的 createScorePlayer。樂器還沒好的時候先不出聲，節拍照樣往前走 */
export function createBandPlayer(line, scores, band, { out }) {
  let now = null;
  const fadeOut = (track, t, sec) => {
    for (const g of [track.dry, track.wet]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + sec);
    }
    setTimeout?.(() => [track.dry, track.wet].forEach(g => g.disconnect?.()), (sec + 1) * 1000);
  };
  return {
    play(id, { fade = 2, out: gone = fade, volume = 1 } = {}) {
      const ac = line(),
        spec = scores[id];
      if (!ac || !spec) return false;
      if (now?.id === id) return true;
      const t = ac.currentTime,
        to = out();
      if (now) fadeOut(now, t, gone);
      const dry = ac.createGain(),
        wet = ac.createGain();
      for (const [g, dest] of [
        [dry, to.dry],
        [wet, to.wet],
      ]) {
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(volume, t + fade);
        if (dest) g.connect(dest);
      }
      now = { id, spec, dry, wet, zero: t + 0.05, upto: 0, last: {}, count: 0 };
      return true;
    },
    stop(fade = 2) {
      const ac = line();
      if (now && ac) fadeOut(now, ac.currentTime, fade);
      now = null;
    },
    update() {
      const ac = line();
      if (!ac || !now) return;
      const { spec } = now,
        sec = 60 / spec.bpm,
        beat = (ac.currentTime - now.zero) / sec,
        upto = beat + AHEAD / sec;
      if (upto <= now.upto) return;
      if (band.state === 'ready') fill(ac, now, band, upto);
      now.upto = upto;
      if (!loops(spec) && beat > lengthOf(spec) + 2) now.done = true;
    },
  };
}
