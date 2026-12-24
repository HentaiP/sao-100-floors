// 配樂：格式、響度、規格寫的規則（floors/floor-093/audio.md），以及換曲與分層
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { register } from 'node:module';
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export async function resolve(s, c, n) { const m = /^(?:\\.\\.\\/)+shared\\/(.*)$/.exec(s); return n(m && c.parentURL?.includes('/prototypes/world/') ? new URL('../../../shared/' + m[1], ${JSON.stringify(import.meta.url)}).href : s, c); }`,
    ),
);
const { SCORES, midi } = await import('../audio/compose.mjs'),
  { renderLive, loud } = await import('../audio/preview.mjs'),
  { createStageMusic, IDS, layersOf, split, near } = await import('../audio/stage-music.mjs'),
  { check } = await import('../../../shared/audio/synth/synth.mjs');
const notes = (s, layer, bar) =>
  s.voices.filter(v => v.layer === layer && v.sequence[bar]).flatMap(v => s.patterns[v.sequence[bar]].map(n => n[1]));
test('每一首都通過共用格式的校驗，檔案和譜一致', () => {
  assert.deepEqual(readdirSync(new URL('../audio/scores/', import.meta.url)).sort(), IDS.map(i => i + '.json').sort());
  for (const id of IDS) {
    const s = JSON.parse(readFileSync(new URL(`../audio/scores/${id}.json`, import.meta.url), 'utf8'));
    assert.deepEqual(check(s), [], id);
    assert.deepEqual(s, JSON.parse(JSON.stringify(SCORES[id])), id + ' 要重新執行 compose.mjs');
  }
});
test('速度、拍號照規格', () => {
  const want = { city: [126, 3], avenue: [96, 3], forge: [76, 4], hill: [72, 3], vow: [66, 4] };
  for (const [k, [bpm, n]] of Object.entries(want)) {
    assert.equal(SCORES[k].bpm, bpm, k);
    assert.equal(SCORES[k].timeSignature[0], n, k);
  }
  assert.equal(SCORES.city.bars, 64);
});
test('循環曲的響度彼此差不超過 3 LU，真峰值低於 -1 dBTP', () => {
  const L = Object.entries(SCORES)
    .filter(([, s]) => s.loop.enabled !== false)
    .map(([k, s]) => [k, loud(renderLive(s, { mix: { answer: 0, legno: 0 } }))]);
  const v = L.map(x => x[1].lufs);
  assert.ok(Math.max(...v) - Math.min(...v) <= 3, JSON.stringify(L));
  for (const [k, x] of L) assert.ok(x.peak < -1, k);
});
test('日常的每一句都停在第三個音，後兩個音空著；通關後的聲部才補上', () => {
  const [B, D, E, Fs, A] = ['B4', 'D5', 'E5', 'F#5', 'A5'].map(midi),
    lead = { city: ['accordion', 'clarinet'], avenue: ['accordion'], hill: ['violin'] };
  for (const [k, layers] of Object.entries(lead))
    for (let b = 6; b < SCORES[k].bars; b += 8) {
      const sung = layers.flatMap(l => notes(SCORES[k], l, b));
      for (const n of [B, D, E]) assert.ok(sung.includes(n), `${k} 第 ${b + 1} 小節`);
      assert.deepEqual(
        layers.flatMap(l => notes(SCORES[k], l, b + 1)).filter(n => n >= 55),
        [],
        `${k} 第 ${b + 2} 小節要空著`,
      );
      if (k === 'city')
        assert.deepEqual(
          notes(SCORES.city, 'answer', b + 1)
            .filter(n => n < 84)
            .slice(0, 2),
          [Fs, A],
        );
    }
});
test('第四階段停在第四個音；最後一個音只在她化為光片之後', () => {
  const pitch = [...new Set(notes(SCORES.vow, 'piano', 0).concat(notes(SCORES.vow, 'piano', 1)))];
  for (const n of ['B4', 'D5', 'E5', 'F#5']) assert.ok(pitch.includes(midi(n)));
  assert.ok(!SCORES.vow.voices.some(v => v.sequence.some(q => q && SCORES.vow.patterns[q].some(n => n[1] === midi('A5')))));
  assert.ok(notes(SCORES['last-note'], 'piano', 0).includes(midi('A5')));
});
test('讀到後半句誓詞的短曲，五個音完整出現', () => {
  const s = SCORES['oath-full'];
  assert.equal(s.loop.enabled, false);
  assert.deepEqual([...notes(s, 'cello', 0), ...notes(s, 'cello', 1)], ['B2', 'D3', 'E3', 'F#3', 'A3'].map(midi));
});
test('鍛造區每一拍一樣重；鎚聲和鋼琴對齊', () => {
  const s = SCORES.forge;
  for (let b = 0; b < s.bars; b++)
    for (const l of ['piano', 'hammer']) {
      const list = s.voices.filter(v => v.layer === l).flatMap(v => s.patterns[v.sequence[b]]);
      assert.deepEqual([...new Set(list.map(n => n[0]))], [0, 1, 2, 3]);
    }
  for (const v of s.voices.filter(v => ['piano', 'hammer'].includes(v.layer)))
    assert.equal(new Set(v.sequence.flatMap(q => s.patterns[q].map(n => n[3]))).size, 1);
});
test('分層不會漏掉聲部', () => {
  for (const s of Object.values(SCORES))
    assert.equal(
      Object.values(split(s)).reduce((n, x) => n + x.voices.length, 0),
      s.voices.length,
    );
  assert.deepEqual(layersOf(SCORES.avenue), ['accordion', 'clarinet', 'harp', 'legno']);
});
test('邊界附近不會來回跳', () => {
  let was = false;
  const seen = [];
  for (const d of [40, 30, 25, 30, 33, 35, 30]) seen.push((was = near(was, d, [26, 34])));
  assert.deepEqual(seen, [false, false, true, true, true, false, false]);
});
// 假的聲音裝置，只記音量
function fake() {
  let made = 0;
  const node = () => ({
    connect: n => n,
    disconnect() {},
    start() {
      made++;
    },
    stop() {},
    frequency: {},
    gain: {
      value: 0,
      cancelScheduledValues() {},
      setValueAtTime(v) {
        this.value = v;
      },
      linearRampToValueAtTime(v) {
        this.value = v;
      },
    },
  });
  const ac = {
    state: 'running', currentTime: 0, sampleRate: 8000, destination: {}, createGain: node, createOscillator: node,
    createBiquadFilter: node, createBufferSource: node,
    createBuffer: () => ({ getChannelData: () => new Float32Array(8000) }),
    resume() {},
    suspend() {},
    close() {},
    get made() {
      return made;
    },
  };
  return ac;
}
const kit = () => {
  const ac = fake(),
    m = createStageMusic({ scores: SCORES, context: () => ac });
  m.unlock();
  return {
    ac,
    m,
    run(sec) {
      for (let i = 0; i < sec * 20; i++) {
        ac.currentTime += 0.05;
        m.update(0.05);
      }
    },
  };
};
test('同一首不重頭播；換地圖才換曲', () => {
  const { m, run } = kit();
  m.scene('city');
  run(3);
  const b = m.beat;
  m.scene('city');
  run(0.05);
  assert.ok(m.beat > b);
  m.scene('forge');
  run(0.1);
  assert.equal(m.state().now, 'forge');
  assert.ok(m.beat < 1);
  m.scene(null);
  assert.equal(m.state().now, null);
});
test('插播短曲時不換曲，播完回到原本那一首', () => {
  const { m, run } = kit();
  m.scene('grave');
  run(1);
  m.cue('oath-full');
  assert.equal(m.state().cue, 'oath-full');
  m.scene('city');
  assert.equal(m.state().now, 'grave');
  run(15);
  assert.equal(m.state().cue, null);
  m.scene('city');
  assert.equal(m.state().now, 'city');
});
// #836 的回饋：擋掉 audio/scores/city.json 再進城，每一幀都出現 parts[id] is not iterable，畫面停住
test('有曲子沒載到：那一首安靜跳過，不會出錯；換到別首照常放', () => {
  const ac = fake(),
    { city, 'oath-full': cut, ...rest } = SCORES,
    m = createStageMusic({ scores: rest, context: () => ac });
  assert.ok(city && cut);
  m.unlock();
  const run = sec => {
    for (let i = 0; i < sec * 20; i++) {
      ac.currentTime += 0.05;
      m.update(0.05);
    }
  };
  for (let i = 0; i < 40; i++) {
    m.scene('city', { answer: 0 });
    run(0.05);
  }
  assert.equal(m.state().now, null);
  assert.equal(m.beat, null);
  m.hush(true);
  m.hush(false);
  m.cue('oath-full');
  assert.equal(m.state().cue, null);
  m.scene('avenue');
  run(1);
  assert.equal(m.state().now, 'avenue');
  assert.ok(m.beat > 0);
  // 從放得出來的走到放不出來的：前一首收掉，不會一直停在前一首
  m.scene('city');
  run(1);
  assert.equal(m.state().now, null);
  m.stop();
});
test('暫時安靜時曲子照樣往前走', () => {
  const { m, run } = kit();
  m.scene('vow');
  run(2);
  m.hush(true);
  const b = m.beat;
  run(2);
  assert.ok(m.beat > b + 1.5);
  m.hush(false);
  assert.equal(m.state().now, 'vow');
});
test('沒有聲音裝置也不會出錯', () => {
  const m = createStageMusic({
    scores: SCORES,
    context: () => {
      throw new Error('沒有');
    },
  });
  m.unlock();
  m.scene('city');
  m.update(0.1);
  m.cue('oath-full');
  m.stop();
  assert.equal(m.beat, null);
});
/* ---------- 守層戰前三條血 ---------- */
const BOSS = ['oath', 'shade', 'night'];
test('守誓 92、花影與極夜 132，都是 B 小調，一輪至少 55 秒；沒有合唱與鐘聲', () => {
  assert.deepEqual(
    BOSS.map(k => SCORES[k].bpm),
    [92, 132, 132],
  );
  for (const k of BOSS) {
    const s = SCORES[k];
    assert.deepEqual([s.key.tonic, s.key.scale, s.original], ['B', 'minor', true], k);
    assert.ok((s.bars * 4 * 60) / s.bpm >= 55, k);
    for (const i in s.instruments) assert.ok(!/choir|chorus|bell|chime/i.test(i), `${k} 的 ${i}`);
  }
});
test('打贏之前，沒有一個聲部依序奏出完整的 B–D–E–F♯–A', () => {
  const motif = ['B4', 'D5', 'E5', 'F#5', 'A5'].map(q => midi(q) % 12).join(',');
  for (const k of [...BOSS, 'vow'])
    for (const v of SCORES[k].voices) {
      const pcs = v.sequence.filter(Boolean).flatMap(q => SCORES[k].patterns[q].map(n => n[1] % 12)),
        line = pcs.filter((p, i) => p !== pcs[i - 1]).join(',');
      assert.ok(!`,${line},`.includes(`,${motif},`), `${k} 的 ${v.instrument}`);
    }
});
test('花影是卡農：第二小提琴晚一小節拉同一句', () => {
  const seq = n =>
      SCORES.shade.voices.find(v => v.instrument === n).sequence.map(q => q && SCORES.shade.patterns[q].map(x => x[1]).join()),
    lead = seq('violins'),
    echo = seq('violins2');
  assert.ok(echo.filter((q, i) => q && q === lead[i - 1]).length >= 28);
});

/* ---------- 真的樂器（audio/band.mjs） ---------- */
const { createBand, PLAYS } = await import('../audio/band.mjs'),
  BAND = JSON.parse(readFileSync(new URL('../audio/band/index.json', import.meta.url), 'utf8')),
  ZONES = Object.assign({}, ...Object.values(BAND.packs).map(p => p.instruments));
test('每個聲部都對得到錄音，而且不必拉太遠（最多差 8 個半音）', () => {
  for (const [k, s] of Object.entries(SCORES))
    for (const v of s.voices) {
      const how = PLAYS[v.instrument];
      assert.ok(how !== undefined, `${k} 的 ${v.instrument} 沒有登記`);
      if (!how) continue;
      for (const [inst, , , shift = 0] of how.use) {
        const zones = ZONES[inst];
        assert.ok(zones?.length, `${k} 的 ${v.instrument} 找不到錄音 ${inst}`);
        if (!zones[0][2]) continue;
        for (const n of v.sequence.filter(Boolean).flatMap(q => s.patterns[q])) {
          const far = Math.min(...zones.map(z => Math.abs(z[2] - n[1] - shift)));
          assert.ok(
            far <= 8 || v.instrument === 'accordion',
            `${k} 的 ${v.instrument}：${n[1]} 離最近的錄音 ${far.toFixed(1)} 個半音`,
          );
        }
      }
    }
});
test('錄音的位置不重疊，循環的頭尾在錄音裡面', () => {
  for (const p of Object.values(BAND.packs)) {
    const all = Object.values(p.instruments)
      .flat()
      .sort((a, b) => a[0] - b[0]);
    for (const [i, [from, len, , late, ls, le]] of all.entries()) {
      if (i) assert.ok(from >= all[i - 1][0] + all[i - 1][1], `${from} 和前一段重疊`);
      assert.ok(late >= 0 && late < len);
      if (ls !== undefined) assert.ok(ls > 0.1 && le > ls + 1 && le <= len, `${from} 的循環`);
    }
  }
});
const files = ok => async url => {
  const name = String(url).split('/').pop();
  if (!ok) return { ok: false, status: 404 };
  return { ok: true, json: async () => BAND, arrayBuffer: async () => name };
};
test('樂器載到就用錄音，載不到就用合成器頂著；兩種都照樣分層、換曲', async () => {
  for (const ok of [true, false]) {
    const data = new Float32Array(8000);
    data[800] = 1; // 開頭那一聲「嗒」在 0.1 秒
    const errors = [],
      band = createBand({
        get: files(ok),
        onError: e => errors.push(e),
        decode: async () => ({ sampleRate: 8000, getChannelData: () => data }),
      });
    assert.equal(await band.load(), ok ? 'ready' : 'failed');
    assert.equal(errors.length, ok ? 0 : 1);
    const ac = fake();
    let sources = 0;
    const make = ac.createBufferSource;
    ac.createBufferSource = () => (sources++, { ...make(), playbackRate: {} });
    const m = createStageMusic({ scores: SCORES, context: () => ac, band });
    m.unlock();
    m.scene('oath');
    for (let i = 0; i < 60; i++) {
      ac.currentTime += 0.05;
      m.update(0.05);
    }
    assert.ok(ac.made > 20, '有在排音');
    if (ok) assert.equal(sources, ac.made, '每個音都是錄音');
    else assert.ok(sources < ac.made, '用振盪器');
    m.scene('vow');
    assert.equal(m.state().now, 'vow');
  }
});

// 重擊音效（audio/heavy-sfx.mjs）：格式正確、夠低、不會太長；沒聽過的名字交回給原本的音效
test('重擊音效：通過共用格式，石板與重步的能量集中在低音', async () => {
  const { HEAVY, addHeavySfx } = await import('../audio/heavy-sfx.mjs'),
    { renderEffect } = await import('../../../shared/audio/synth/synth.mjs');
  const low = id => {
    const { samples, sampleRate } = renderEffect(HEAVY[id]);
    let y = 0,
      a = 0,
      b = 0;
    const k = 1 - Math.exp((-2 * Math.PI * 160) / sampleRate);
    for (const x of samples) {
      y += (x - y) * k;
      a += y * y;
      b += x * x;
    }
    return a / b;
  };
  for (const [name, data] of Object.entries(HEAVY)) {
    assert.deepEqual(check(data), [], name);
    assert.ok(data.duration <= 1, name);
  }
  for (const id of ['slab', 'thud']) assert.ok(low(id) > 0.5, `${id} 低音只佔 ${low(id).toFixed(2)}`);
  const heard = [],
    sound = addHeavySfx({ sfx: n => heard.push(n), state: () => ({ volume: 0, muted: true }) });
  sound.sfx('strike');
  sound.sfx('slab');
  assert.deepEqual(heard, ['strike']);
});
