// 第 93 層的曲子，照 floors/floor-093/audio.md 寫。執行 node compose.mjs 會重新產生 scores/*.json（格式見 docs/shared/audio/synth/README.md）。
// 全層動機是 B–D–E–F♯–A：誓詞前半句是前三音，後半句是後兩音。日常的每一句都停在第三個音，後面空著。
// 每個聲部多一個 layer 欄位：播放時可以分層控音量（stage-music.mjs）。
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { bossScores } from './boss-scores.mjs';
const STEP = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 },
  here = f => new URL('./scores/' + f, import.meta.url);
// C4 = 60
export const midi = s => {
  const m = /^([A-G]#?)(\d)$/.exec(s);
  if (!m) throw new Error('音名不對：' + s);
  return STEP[m[1]] + 12 * (+m[2] + 1);
};

// 音色：遊戲裡用真的樂器錄音演奏（band.mjs）。這裡的波形只有兩個用途：樂器檔下載失敗時頂著，以及讓共用的格式檢查與工具讀得懂
const env = (attack, decay, sustain, release) => ({ attack, decay, sustain, release }),
  KIT = {
    accordion: { waveform: 'sawtooth', range: [55, 90], gain: 0.062, envelope: env(0.045, 0.1, 0.85, 0.09), filterHz: 2300 },
    reed: { waveform: 'square', range: [55, 90], gain: 0.02, envelope: env(0.05, 0.1, 0.8, 0.09), filterHz: 1700 }, // 疊在手風琴下面的第二片簧
    clarinet: { waveform: 'square', range: [50, 86], gain: 0.055, envelope: env(0.04, 0.08, 0.8, 0.12), filterHz: 1150 },
    harp: { waveform: 'triangle', range: [36, 100], gain: 0.13, envelope: env(0.003, 0.55, 0.04, 0.5), filterHz: 4200 },
    piano: { waveform: 'triangle', range: [24, 96], gain: 0.13, envelope: env(0.004, 0.4, 0.14, 0.25), filterHz: 3200 },
    bass: { waveform: 'triangle', range: [24, 52], gain: 0.3, envelope: env(0.006, 0.32, 0.06, 0.2), filterHz: 520 }, // 低音提琴撥奏
    deep: { waveform: 'sawtooth', range: [24, 52], gain: 0.2, envelope: env(0.35, 0.3, 0.85, 0.7), filterHz: 260 }, // 低音提琴拉奏
    cello: { waveform: 'sawtooth', range: [36, 72], gain: 0.15, envelope: env(0.16, 0.25, 0.85, 0.5), filterHz: 820 },
    violin: { waveform: 'sawtooth', range: [55, 96], gain: 0.07, envelope: env(0.11, 0.2, 0.82, 0.35), filterHz: 2700 },
    strings: { waveform: 'sawtooth', range: [48, 84], gain: 0.026, envelope: env(0.5, 0.3, 0.85, 0.9), filterHz: 1400 },
    legno: { waveform: 'triangle', range: [40, 80], gain: 0.16, envelope: env(0.002, 0.05, 0, 0.03), filterHz: 2600 }, // 弓桿輕擊琴弦
    wood: { waveform: 'noise', range: [60, 60], gain: 0.05, envelope: env(0.001, 0.03, 0, 0.02), filterHz: 2200 },
    hammer: { waveform: 'noise', range: [60, 60], gain: 0.2, envelope: env(0.001, 0.06, 0, 0.04), filterHz: 3400 },
    anvil: { waveform: 'sine', range: [76, 100], gain: 0.045, envelope: env(0.001, 0.5, 0, 0.3), filterHz: 6000 }, // 鐵砧的餘音
    hum: { waveform: 'triangle', range: [20, 48], gain: 0.34, envelope: env(1.6, 0.5, 0.9, 2.2), filterHz: 170 },
    drip: { waveform: 'sine', range: [78, 100], gain: 0.12, envelope: env(0.001, 0.09, 0, 0.12), filterHz: 6000 },
    grand: { waveform: 'triangle', range: [24, 96], gain: 0.13, envelope: env(0.004, 0.6, 0.2, 0.6), filterHz: 3200 }, // 踩著踏板的鋼琴
    pianolow: { waveform: 'triangle', range: [24, 96], gain: 0.13, envelope: env(0.004, 0.6, 0.2, 0.6), filterHz: 3200 },
    // 團長戰的樂團（boss-scores.mjs）
    violins: { waveform: 'sawtooth', range: [55, 88], gain: 0.05, envelope: env(0.09, 0.2, 0.85, 0.3), filterHz: 2600 },
    violins2: { waveform: 'sawtooth', range: [55, 88], gain: 0.04, envelope: env(0.09, 0.2, 0.85, 0.3), filterHz: 2200 },
    violas: { waveform: 'sawtooth', range: [48, 76], gain: 0.03, envelope: env(0.12, 0.2, 0.85, 0.35), filterHz: 1600 },
    celli: { waveform: 'sawtooth', range: [36, 69], gain: 0.06, envelope: env(0.1, 0.2, 0.85, 0.3), filterHz: 900 },
    basses: { waveform: 'triangle', range: [26, 45], gain: 0.14, envelope: env(0.1, 0.2, 0.85, 0.35), filterHz: 400 },
    spic: { waveform: 'sawtooth', range: [55, 88], gain: 0.04, envelope: env(0.003, 0.1, 0.05, 0.05), filterHz: 2400 },
    spiclow: { waveform: 'sawtooth', range: [33, 62], gain: 0.07, envelope: env(0.004, 0.12, 0.08, 0.06), filterHz: 1000 },
    horn: { waveform: 'sawtooth', range: [40, 77], gain: 0.05, envelope: env(0.09, 0.2, 0.85, 0.3), filterHz: 900 },
    hornsoft: { waveform: 'triangle', range: [45, 68], gain: 0.09, envelope: env(0.1, 0.2, 0.85, 0.4), filterHz: 900 },
    timp: { waveform: 'sine', range: [33, 45], gain: 0.22, envelope: env(0.003, 0.5, 0, 0.3), filterHz: 500 },
    tom: { waveform: 'noise', range: [60, 60], gain: 0.1, envelope: env(0.001, 0.12, 0, 0.08), filterHz: 300 },
    drum: { waveform: 'noise', range: [60, 60], gain: 0.2, envelope: env(0.001, 0.25, 0, 0.2), filterHz: 160 },
    swell: { waveform: 'noise', range: [60, 60], gain: 0.02, envelope: env(1.2, 0.3, 0.2, 0.4), filterHz: 6000 },
    cymbal: { waveform: 'noise', range: [60, 60], gain: 0.03, envelope: env(0.002, 0.9, 0.05, 0.5), filterHz: 7000 },
  };
const CHORD = {
  D: ['D4', 'F#4', 'A4'], Bm: ['B3', 'D4', 'F#4'], G: ['B3', 'D4', 'G4'], A: ['A3', 'C#4', 'E4'], Em: ['B3', 'E4', 'G4'],
  'F#m': ['A3', 'C#4', 'F#4'], 'F#': ['A#3', 'C#4', 'F#4'],
};
const ROOT = { D: 'D2', Bm: 'B1', G: 'G2', A: 'A2', Em: 'E2', 'F#m': 'F#2', 'F#': 'F#2' },
  FIFTH = { D: 'A2', Bm: 'F#2', G: 'D2', A: 'E2', Em: 'B1', 'F#m': 'C#2', 'F#': 'C#2' };

// 一小節寫成 'F#5:1 G5:.5 -:1'；同時的音用 + 相連；@ 後面是這個音的力度（和聲部的力度相乘後再對齊到 0.7）
function bar(text, v = 0.7) {
  let at = 0;
  const out = [];
  for (const w of text.trim().split(/\s+/).filter(Boolean)) {
    const [names, rest] = w.split(':'),
      [len, own] = rest.split('@'),
      d = +len;
    if (names !== '-')
      for (const q of names.split('+'))
        out.push([+at.toFixed(4), midi(q), d, own ? +Math.min(1, (+own * v) / 0.7).toFixed(3) : v]);
    at += d;
  }
  return out;
}
// level：整首的音量倍率，讓各曲在遊戲裡的響度接近（preview.mjs 會量）
// accent：每小節第一拍重多少、弱拍輕多少
function track({
  id,
  title,
  scene,
  bpm,
  sig = [3, 4],
  key = ['D', 'major'],
  voices,
  loop = true,
  note = '',
  level = 1,
  accent = 0.05,
}) {
  const bars = Math.max(...voices.map(v => v[2].length)),
    patterns = {},
    seen = new Map(),
    used = new Set(),
    out = [];
  for (const [layer, inst, list, v] of voices) {
    used.add(inst);
    const sequence = Array.from({ length: bars }, (_, i) => {
      const q = list[i];
      if (!q || (typeof q === 'string' && !q.trim())) return null;
      const loud = typeof v === 'function' ? v(i) : v;
      if (!loud) return null;
      const notes = (typeof q === 'string' ? bar(q, loud) : q).map(([at, m, d, p]) => [
          at,
          m,
          d,
          +Math.min(1, p * (1 + (at === 0 ? accent : at % 1 ? -accent : 0))).toFixed(3),
        ]),
        k = JSON.stringify(notes);
      if (!seen.has(k)) {
        const name = 'p' + seen.size;
        seen.set(k, name);
        patterns[name] = notes;
      }
      return seen.get(k);
    });
    out.push({ instrument: inst, layer, sequence });
  }
  const beats = (bars * sig[0] * 4) / sig[1];
  return {
    schemaVersion: 1,
    id: 'f093-' + id,
    title,
    scene,
    description: '原創樂譜。' + note,
    original: true,
    bpm,
    timeSignature: sig, key: { tonic: key[0], scale: key[1] },
    bars,
    loop: loop ? { startBeat: 0, endBeat: beats } : { enabled: false },
    instruments: Object.fromEntries([...used].map(k => [k, { ...KIT[k], gain: +Math.min(1, KIT[k].gain * level).toFixed(4) }])),
    patterns,
    voices: out,
  };
}
const MOTIF = 'B4:1 D5:1 E5:1'; // 前三音；下一小節一定空著

/* ---------- 主城〈無火之窗〉：126、三拍、D 大調 ---------- */
const CITY = {
  A: {
    c: 'D D Bm Bm G A Em A',
    m: [
      'F#5:1 A5:.5 F#5:.5 E5:1', 'D5:2 A5:1', 'B5:1 A5:.5 F#5:.5 E5:1', 'F#5:2 D5:1', 'G5:1 B5:1 A5:1', 'A5:1.5 G5:.5 E5:1',
      MOTIF, '',
    ],
    r: ['', '-:1 F#4:.5 A4:.5 D5:1', '', '-:1 D5:.5 C#5:.5 B4:1', '', '', '', ''],
  },
  A2: {
    c: 'D D Bm Bm G A Em A',
    m: [
      'A5:1 F#5:.5 G5:.5 A5:1', 'D6:2 A5:1', 'B5:1 D6:.5 B5:.5 A5:1', 'F#5:2 A5:1', 'G5:1 E5:.5 F#5:.5 G5:1',
      'E5:1.5 F#5:.5 C#5:1', MOTIF, '',
    ],
    r: ['', '-:1 A4:.5 D5:.5 F#5:1', '', '-:1 F#5:.5 E5:.5 D5:1', 'B4:3', 'A4:3', '', ''],
  },
  B: {
    c: 'G D Em Bm G F#m Em A', lead: true,
    m: [
      'D5:1.5 E5:.5 G5:1', 'F#5:2 D5:1', 'E5:1 G5:1 B5:1', 'F#5:2 D5:1', 'G5:1 E5:.5 F#5:.5 D5:1', 'C#5:1.5 D5:.5 E5:1', MOTIF,
      '',
    ],
  },
  C: {
    c: 'Bm F#m G D Em Bm Em A',
    m: ['F#5:1 D5:1 B4:1', 'C#5:2 A4:1', 'B4:1 D5:1 G5:1', 'F#5:2 D5:1', 'E5:1 B5:1 G5:1', 'D5:1.5 C#5:.5 B4:1', MOTIF, ''],
    r: ['D4:3', '-:1 C#5:.5 B4:.5 A4:1', 'G4:3', '-:1 A4:.5 B4:.5 D5:1', '', '', '', ''],
  },
  C2: {
    c: 'Bm F#m G D Em Bm Em A',
    m: ['D6:1 B5:1 F#5:1', 'A5:2 F#5:1', 'G5:1 B5:1 D6:1', 'A5:2 F#5:1', 'G5:1 B5:1 A5:1', 'F#5:1.5 E5:.5 D5:1', MOTIF, ''],
    r: ['F#4:1 D4:1 B3:1', 'C#5:2 A4:1', 'B4:1 D5:1 G4:1', 'F#4:2 D4:1', 'B4:3', 'B4:3', '', ''],
  },
};
const waltz = c => c.split(' '),
  oom = (c, i) => `${i % 2 ? FIFTH[c] : ROOT[c]}:1`,
  pah = c => `-:1 ${CHORD[c].join('+')}:.5 -:.5 ${CHORD[c].join('+')}:.5 -:.5`;
const up = (c, o = 0) => {
  const [a, b, d] = CHORD[c].map(q => q.replace(/\d/, k => +k + o)),
    top = [a, b].map(q => q.replace(/\d/, k => +k + 1));
  return `${a}:.5 ${b}:.5 ${d}:.5 ${top[0]}:.5 ${top[1]}:.5 ${top[0]}:.5`;
};
const form = ['A', 'A2', 'B', 'A', 'C', 'C2', 'B', 'A2'].map(k => CITY[k]),
  each = f => form.flatMap(f),
  none = Array(8).fill('');
const city = track({
  id: 'city', level: 1.62, title: '無火之窗', scene: '守誓騎士城', bpm: 126,
  note: '每一句少最後兩個音；通關後由 answer 聲部補上。',
  voices: [
    ['accordion', 'accordion', each(p => (p.lead ? none : p.m)), 0.74],
    ['accordion', 'reed', each(p => (p.lead ? none : p.m)), 0.7],
    ['clarinet', 'clarinet', each(p => (p.lead ? p.m : p.r)), 0.72],
    [
      'harp',
      'harp',
      each(p => waltz(p.c).map((c, i) => (i === 7 ? 'A4:.5 C#5:.5 E5:.5 A5:.5 C#6:.5 E6:.5' : p.lead ? up(c, 1) : ''))),
      0.42,
    ],
    ['piano', 'piano', each(p => waltz(p.c).map(pah)), 0.36],
    ['bass', 'bass', each(p => waltz(p.c).map(oom)), 0.62],
    ['answer', 'accordion', each(() => [...Array(7).fill(''), 'F#5:1 A5:2']), 0.74],
    ['answer', 'violin', each(() => [...Array(6).fill(''), 'B5:1 D6:1 E6:1', 'F#6:1 A6:2']), 0.6],
  ],
});

/* ---------- 櫻並木道〈落瓣成霜〉：96、主城圓舞曲的慢速變奏。往北樂器一樣一樣停下 ---------- */
const ROAD = [
    {
      c: 'D D Bm Bm G A Em A', m: ['F#5:2 E5:1', 'D5:3', 'B5:2 G5:1', 'F#5:3', 'G5:2 A5:1', 'A5:2 E5:1', MOTIF, ''],
      r: ['A4:3', 'F#4:1 A4:2', 'D5:3', 'B4:1 D5:2', 'B4:3', 'C#5:3', 'G4:3', ''],
    },
    {
      c: 'G D Em Bm G F#m Em A', m: ['D5:2 G5:1', 'F#5:3', 'E5:2 B5:1', 'F#5:3', 'G5:2 D5:1', 'C#5:2 E5:1', MOTIF, ''],
      r: ['B4:3', 'A4:1 D5:2', 'G4:3', 'B4:1 D5:2', 'B4:3', 'A4:3', 'G4:3', ''],
    },
    {
      c: 'Bm F#m G D Em Bm Em A', m: ['F#5:2 D5:1', 'C#5:3', 'B4:1 D5:1 G5:1', 'F#5:3', 'E5:2 G5:1', 'F#5:2 B4:1', MOTIF, ''],
      r: ['D5:3', 'A4:1 F#4:2', 'G4:3', 'A4:1 D5:2', 'B4:3', 'D5:3', 'G4:3', ''],
    },
    {
      c: 'G D Em Bm G A Em A', m: ['B5:2 A5:1', 'F#5:3', 'G5:2 E5:1', 'D5:3', 'B4:1 D5:1 G5:1', 'E5:2 C#5:1', MOTIF, ''],
      r: ['D5:3', 'A4:1 D5:2', 'B4:3', 'F#4:1 B4:2', 'B4:3', 'A4:3', 'G4:3', ''],
    },
  ],
  road = f => ROAD.flatMap(f),
  slow = c => {
    const [a, b, d] = CHORD[c];
    return `${ROOT[c].replace(/\d/, k => +k + 1)}:.5 ${a}:.5 ${b}:.5 ${d}:.5 ${b}:.5 ${a}:.5`;
  };
const avenue = track({
  id: 'avenue', level: 1.72, title: '落瓣成霜', scene: '櫻並木道', bpm: 96,
  note: '越往北樂器越少；對峙空甲時旋律讓開，換成弓桿輕擊琴弦。',
  voices: [
    ['accordion', 'accordion', road(p => p.m), 0.66],
    ['accordion', 'reed', road(p => p.m), 0.6],
    ['clarinet', 'clarinet', road(p => p.r), 0.62],
    ['clarinet', 'bass', road(p => waltz(p.c).map(c => `${ROOT[c]}:2 -:1`)), 0.5],
    ['harp', 'harp', road(p => waltz(p.c).map(slow)), 0.5],
    [
      'legno',
      'legno',
      road(p =>
        waltz(p.c).map(c => {
          const a = CHORD[c][0],
            b = CHORD[c][2];
          return `${a}:.25 -:.75 ${b}:.25 -:.25 ${b}:.25 -:.25 ${a}:.25 -:.75`;
        }),
      ),
      0.7,
    ],
    ['legno', 'wood', road(p => waltz(p.c).map(() => 'C4:.25 -:.75 C4:.25 -:.25 C4:.25 -:.25 C4:.25 -:.75')), 0.7],
  ],
});

/* ---------- 鍛造區〈只為鎖鏈〉：76、四拍、每一拍一樣重 ---------- */
const FORGE = ['E', 'E', 'C', 'C', 'A', 'A', 'B', 'B'],
  even = q => Array(4).fill(`${q}:1`).join(' ');
const forge = track({
  id: 'forge', accent: 0, level: 1.7, title: '只為鎖鏈', scene: '黑鋼鍛造區', bpm: 76, sig: [4, 4], key: ['E', 'minor'],
  note: '鎚聲、鋼琴與低音提琴對齊，每一拍輕重相同。',
  voices: [
    [
      'piano',
      'piano',
      FORGE.map(r => {
        const lo = { E: 'E1', C: 'C2', A: 'A1', B: 'B1' }[r],
          hi = { E: 'E2', C: 'C3', A: 'A2', B: 'B2' }[r];
        return even(`${lo}+${hi}`);
      }),
      0.62,
    ],
    ['bass', 'bass', FORGE.map(r => even({ E: 'E2', C: 'C2', A: 'A1', B: 'B1' }[r])), 0.55],
    ['hammer', 'hammer', FORGE.map(() => even('C4')), 0.6],
    ['hammer', 'anvil', FORGE.map(() => even('B5+F#6')), 0.55],
    ['motif', 'piano', ['B3:2 D4:2', 'E4:4', '', '', '', '', '', ''], 0.4],
  ],
});

/* ---------- 墓園：大提琴獨奏，聽起來沒有固定的拍子 ---------- */
const grave = track({
  id: 'grave', level: 1.78, title: '碑前', scene: '無名騎士墓園', bpm: 50, sig: [4, 4], key: ['B', 'minor'],
  note: '只有大提琴，動機停在第三個音。',
  voices: [
    [
      'cello',
      'cello',
      [
        'B2:2.5 D3:1.5', 'E3:4', '', 'F#2:1.5 A2:1 B2:1.5', 'D3:3 C#3:1', 'B2:4', '-:3 F#2:1', 'B2:2 D3:2', 'E3:3.5 -:.5',
        '-:1 G2:1.5 F#2:1.5', 'E2:4', '',
      ],
      0.72,
    ],
  ],
});
const oath = track({
  id: 'oath-full', level: 1.43, title: '花落之日，方可言歸', scene: '讀到誓詞後半句', bpm: 52, sig: [4, 4], key: ['B', 'minor'],
  loop: false, note: '動機第一次完整出現。',
  voices: [
    ['cello', 'cello', ['B2:1 D3:1 E3:2', 'F#3:1.5 A3:2.5', ''], 0.85],
    ['harp', 'harp', ['B4:1 D5:1 E5:2', 'F#5:1.5 A5:2.5', ''], 0.5],
  ],
});

/* ---------- 櫻花山：72、三拍、D 大調轉 B 小調；進坑道只剩低音提琴與滴水聲 ---------- */
const HILL = [
    { c: 'D Em D D A D Em A', m: ['D5:2 A5:1', 'G5:1.5 F#5:.5 E5:1', 'F#5:3', '-:1 A5:1 D6:1', 'C#6:2 B5:1', 'A5:3', MOTIF, ''] },
    {
      c: 'Bm F#m Em Em Bm Bm Em F#m',
      m: ['F#5:2 B5:1', 'A5:1.5 B5:.5 F#5:1', 'G5:3', '-:1 E5:1 G5:1', 'F#5:2 E5:1', 'D5:3', MOTIF, ''],
    },
    { c: 'Bm Bm D G Em Bm Em F#m', m: ['D6:2 C#6:1', 'B5:3', 'A5:1 B5:1 F#5:1', 'G5:3', 'E5:1 F#5:1 G5:1', 'F#5:3', MOTIF, ''] },
  ],
  climb = f => HILL.flatMap(f);
const hill = track({
  id: 'hill', level: 1.45, title: '花落在礦脈上', scene: '櫻花山', bpm: 72, note: '小提琴獨奏；坑道裡只剩低音提琴與滴水聲。',
  voices: [
    ['violin', 'violin', climb(p => p.m), 0.78],
    ['strings', 'strings', climb(p => waltz(p.c).map(c => `${CHORD[c].join('+')}:3`)), 0.8],
    ['deep', 'deep', climb(p => waltz(p.c).map(c => `${ROOT[c]}:3`)), 0.6],
    [
      'drip',
      'drip',
      climb(() => [
        'B6:.25 -:2.75', '-:1.75 F#6:.25 -:1', '', '-:.5 D6:.25 -:.25 A6:.25 -:1.75', '', '-:2.25 B6:.25 -:.5',
        '-:1 E6:.25 -:1.75', '-:.25 F#6:.25 -:2.5',
      ]),
      0.7,
    ],
  ],
});

/* ---------- 黑鋼騎士人偶：沒有旋律。盾的低鳴；玩家停手才有大提琴長音 ---------- */
const golem = track({
  id: 'golem', level: 0.75, title: '盾', scene: '礦口平台', bpm: 30, sig: [4, 4], key: ['E', 'minor'],
  note: '低鳴為主；玩家停手時，cello 聲部才浮現。',
  voices: [
    ['hum', 'hum', ['E1+B1:4', 'E1+B1:4', 'D1+A1:4', 'E1+B1:4'], 0.7],
    ['cello', 'cello', ['E3:3.6 -:.4', 'D3:3.6 -:.4', 'B2:3.6 -:.4', ''], 0.6],
  ],
});

/* ---------- 守層戰〈歸誓〉：66、只剩鋼琴與大提琴，每次都停在第四個音 ---------- */
const VOW = 'Bm Bm G F# Bm G Em F# Bm D Em F# Bm Bm G F#'.split(' '),
  left = c => {
    const r = ROOT[c].replace(/\d/, k => +k + (c === 'Bm' || c === 'D' || c === 'Em' || c === 'F#' ? 1 : 0)),
      [a, b, d] = CHORD[c];
    return `${r}:1 ${a}:1 ${b}:1 ${d}:1`;
  };
const vow = track({
  id: 'vow', level: 1.72, title: '花落之日・歸誓', scene: '第四階段', bpm: 66, sig: [4, 4], key: ['B', 'minor'],
  note: '鋼琴獨奏動機，大提琴在第二句加入，每次都停在第四個音。',
  voices: [
    [
      'piano',
      'grand',
      [
        'B4:1.5 D5:.5 E5:2', 'F#5:4', '', '', 'B4:1 D5:1 E5:1 F#5:1', '', 'B4:1 D5:1 E5:2', 'F#5:4', 'D5:1 C#5:1 B4:2',
        'A4:2 F#4:2', 'G4:1 B4:1 E5:2', 'C#5:4', 'B4:1.5 D5:.5 E5:2', 'F#5:4', '', '',
      ],
      0.82,
    ],
    ['piano', 'grand', VOW.map(left), 0.4],
    [
      'cello',
      'cello',
      [
        '', '', '', '', 'B2:2 D3:2', 'G2:4', 'E3:2 D3:2', 'C#3:4', 'F#3:3 E3:1', 'D3:4', 'B2:2 E3:2', 'F#3:4', 'D3:4', 'B2:4',
        'G2:4', 'F#2:4',
      ],
      0.7,
    ],
  ],
});
const last = track({
  id: 'last-note', level: 2.5, title: '最後一個音', scene: '她化為光片之後', bpm: 44, sig: [4, 4], loop: false,
  note: '鋼琴補上動機的第五個音。',
  voices: [
    ['piano', 'grand', ['A5:4', ''], 0.85],
    ['piano', 'grand', ['D3+A3+D4+F#4:4', ''], 0.34],
  ],
});

export const SCORES = {
  city,
  avenue,
  forge,
  grave,
  'oath-full': oath,
  hill,
  golem,
  ...bossScores(track),
  vow,
  'last-note': last,
};
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  for (const f of readdirSync(here('.'))) if (f.endsWith('.json')) unlinkSync(here(f));
  for (const [k, s] of Object.entries(SCORES)) writeFileSync(here(k + '.json'), JSON.stringify(s) + '\n');
  console.log('寫好', Object.keys(SCORES).length, '首');
}
