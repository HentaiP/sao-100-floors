/**
 * 共用音效播放器（Shared SFX Player）
 *
 * 音檔單次放置於 docs/demos/floor-001/audio/sfx/（CC BY-SA 4.0，
 * 見 global/manifest.json），各樓層以相對路徑複用、不複製檔案，
 * 與共用 BGM（bgm-player.js）同一模式。
 *
 * 用法（樓層 audio.js）：
 *   const { createSharedSfx } = await import("../../../../shared/audio/sfx-player.js");
 *   const sfx = createSharedSfx({
 *     map: { ui: "ui-button-click.ogg", step: ["footstep-grass-01.ogg", "..."] },
 *     getContext: () => ctx,            // 樓層既有 AudioContext
 *     getDestination: () => master,     // 樓層既有 master gain（音量/開關沿用）
 *     isEnabled: () => soundOn,
 *     getVolume: () => volume,          // 0–1，接到樓層音量面板
 *   });
 *   sfx.preload();
 *   if (!sfx.play("ui")) localProceduralUi();   // 未載入/失敗 → 程序化 fallback
 *
 * map 值可為檔名、檔名陣列（輪替變體），或 { file/files, gain, pitch }。
 * 檔名相對 global/ 資料夾；"../xxx.ogg" 指向 sfx/ 頂層音檔。
 * 載入失敗、瀏覽器不支援或 ?sfx=local 時 play() 回傳 false，
 * 呼叫端照原程序化合成播放，不白屏、不無聲、不丟 console error。
 */

const DEFAULT_BASE = new URL(
  "../../demos/floor-001/audio/sfx/global/",
  import.meta.url,
);

function isLocalForced() {
  try {
    return new URLSearchParams(globalThis.location?.search || "").get("sfx") === "local";
  } catch {
    return false;
  }
}

function normalize(entry) {
  if (!entry) return null;
  if (typeof entry === "string") return { files: [entry], gain: 1, pitch: 1 };
  if (Array.isArray(entry)) return { files: entry.slice(), gain: 1, pitch: 1 };
  const files = entry.files || (entry.file ? [entry.file] : []);
  if (!files.length) return null;
  return { files: files.slice(), gain: entry.gain ?? 1, pitch: entry.pitch ?? 1 };
}

export function createSharedSfx({
  map = {},
  base = DEFAULT_BASE,
  getContext,
  getDestination,
  isEnabled = () => true,
  getVolume = () => 1,
} = {}) {
  const entries = new Map();
  for (const [name, entry] of Object.entries(map)) {
    const normalized = normalize(entry);
    if (normalized) entries.set(name, { ...normalized, next: 0 });
  }
  const buffers = new Map(); // file -> AudioBuffer
  const loading = new Map(); // file -> Promise<boolean>
  const failed = new Set();
  const disabled = isLocalForced();

  async function loadFile(file) {
    if (buffers.has(file)) return true;
    if (failed.has(file)) return false;
    if (loading.has(file)) return loading.get(file);
    const task = (async () => {
      try {
        const ctx = getContext?.();
        if (!ctx || typeof fetch !== "function") return false;
        const res = await fetch(new URL(file, base));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.arrayBuffer();
        const buffer = await ctx.decodeAudioData(data);
        buffers.set(file, buffer);
        return true;
      } catch {
        failed.add(file);
        return false;
      } finally {
        loading.delete(file);
      }
    })();
    loading.set(file, task);
    return task;
  }

  /** 預載映射表全部音檔（去重）；個別失敗只記 failed，不影響其他音效。 */
  async function preload() {
    if (disabled) return { loaded: 0, failed: 0, disabled: true };
    const files = [...new Set([...entries.values()].flatMap((e) => e.files))];
    const results = await Promise.all(files.map(loadFile));
    return {
      loaded: results.filter(Boolean).length,
      failed: results.filter((ok) => !ok).length,
      disabled: false,
    };
  }

  /**
   * 播放共用音效。成功排程回傳 true；
   * 未對應、未載入完成、載入失敗、停用時回傳 false，呼叫端走程序化 fallback。
   */
  function play(name, { pitch = 1, gain = 1 } = {}) {
    if (disabled || !isEnabled()) return false;
    const entry = entries.get(name);
    if (!entry) return false;
    const file = entry.files[entry.next % entry.files.length];
    entry.next += 1;
    const buffer = buffers.get(file);
    if (!buffer) {
      loadFile(file); // 背景補載，本次先 fallback
      return false;
    }
    try {
      const ctx = getContext?.();
      const destination = getDestination?.() || ctx?.destination;
      if (!ctx || !destination) return false;
      if (ctx.state === "suspended") ctx.resume?.();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = Math.min(2.5, Math.max(0.4, entry.pitch * pitch));
      const node = ctx.createGain();
      const volume = Math.min(1, Math.max(0, getVolume() ?? 1));
      node.gain.value = entry.gain * gain * volume;
      source.connect(node);
      node.connect(destination);
      source.start();
      return true;
    } catch {
      return false;
    }
  }

  function stats() {
    return {
      disabled,
      mapped: entries.size,
      loadedFiles: buffers.size,
      failedFiles: failed.size,
      ready: [...entries.values()].every((e) => e.files.some((f) => buffers.has(f))),
    };
  }

  return { play, preload, stats };
}
