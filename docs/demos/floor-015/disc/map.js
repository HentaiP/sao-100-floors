// 全層地圖與小地圖：底圖 data/map.webp 由高度場與分布圖烘焙，地點、玩家與任務標記在這裡疊上去。
// ai_assisted: true
import { DISC_R, CORE_R } from './field.js';
import { TYPE_COLOR } from './places.js';
export const MAP_URL = new URL('./data/map.webp', import.meta.url).href;
const W = 720, C = W / 2, K = (C - 14) / DISC_R, X = (v) => C + v * K;
let img = null; const image = () => { if (!img) { img = new Image(); img.decoding = 'async'; img.src = MAP_URL; } return img.complete && img.naturalWidth ? img : null; };
const CORE = [['布萊恩港', -98, 0], ['沉潮海閘塔', 0, -152]];
let labels = null;
/** 貪婪擺放地名，避免互相重疊 */
function place(places) {
  const box = [], hit = (b) => box.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]), out = []; for (const p of places) { const x = X(p.cx), y = X(p.cz); box.push([x - 5, y - 5, x + 5, y + 5]); }
  for (const p of [...places].sort((a, b) => (b.scene ? 1 : 0) - (a.scene ? 1 : 0))) {
    const x = X(p.cx), y = X(p.cz), s = p.scene ? 13 : 11, w = p.name.length * s; let best = null;
    for (const [dx, dy, an] of [[8, s * 0.36, 'start'], [-8, s * 0.36, 'end'], [0, -8, 'middle'], [0, s + 5, 'middle'], [7, -6, 'start'], [-7, -6, 'end'], [7, s + 2, 'start'], [-7, s + 2, 'end']]) { const l = an === 'start' ? x + dx : an === 'end' ? x + dx - w : x - w / 2, b = [l, y + dy - s, l + w, y + dy + 2]; if (l < 4 || l + w > W - 4) continue; if (!hit(b)) { best = [x + dx, y + dy, an, b]; break; } best ??= [x + dx, y + dy, an, b]; }
    box.push(best[3]); out.push({ p, x, y, tx: best[0], ty: best[1], an: best[2], s });
  }
  return out;
}
export function discMapSvg(disc, pos, yaw, waterY) {
  labels ??= place([...disc.places.values()]); const here = disc.siteAt(pos.x, pos.z)?.id, px = X(pos.x).toFixed(1), pz = X(pos.z).toFixed(1);
  return `<svg class="fjord-chart fjord-chart-disc f15-worldmap" viewBox="0 0 ${W} ${W}" role="img" aria-label="第 15 層全圖，直徑 8.6 公里">
    <rect width="${W}" height="${W}" fill="#0a121c"/><image href="${MAP_URL}" x="14" y="14" width="${W - 28}" height="${W - 28}"/>
    <circle cx="${C}" cy="${C}" r="${C - 13}" fill="none" stroke="#d6a85a" stroke-width="2"/><circle cx="${C}" cy="${C}" r="${(CORE_R * K).toFixed(1)}" fill="none" stroke="rgba(255,236,192,.55)" stroke-width="1" stroke-dasharray="3 3"/>
    ${labels.map(({ p, x, y, tx, ty, an, s }) => `<g class="f15-pin" data-action="warp-disc_${p.id}" tabindex="0" role="button" aria-label="前往${p.name}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="transparent"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${p.scene ? 5 : 3.8}" fill="${TYPE_COLOR[p.type] || '#d6a85a'}" stroke="${p.id === here ? '#fff' : '#10161d'}" stroke-width="${p.id === here ? 2 : 1.2}"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${an}" style="font-size:${s}px;font-weight:${p.scene ? 700 : 600};fill:${p.scene ? '#ffe3a6' : '#eef1f4'};paint-order:stroke;stroke:#0b1119;stroke-width:3px;stroke-linejoin:round">${p.name}</text></g>`).join('')}
    ${CORE.map(([n, x, z]) => `<circle cx="${X(x).toFixed(1)}" cy="${X(z).toFixed(1)}" r="4" fill="#7ceeff" stroke="#10161d" stroke-width="1.2"/><text x="${(X(x) + (x < 0 ? -8 : 8)).toFixed(1)}" y="${(X(z) + 4).toFixed(1)}" text-anchor="${x < 0 ? 'end' : 'start'}" style="font-size:12px;font-weight:700;fill:#c9f5ff;paint-order:stroke;stroke:#0b1119;stroke-width:3px">${n}</text>`).join('')}
    <text x="${C}" y="11" text-anchor="middle" style="font-size:11px;font-weight:700;fill:#fde68a">N</text>
    <g transform="translate(${px} ${pz}) rotate(${(180 - yaw * 57.29578).toFixed(1)})"><path d="M0 -11 L7 8 L0 4 L-7 8 Z" fill="#fff" stroke="#10161d" stroke-width="1.4"/></g>
    <g transform="translate(24 ${W - 22})"><path d="M0 0 h${(1000 * K).toFixed(1)}" stroke="#eef1f4" stroke-width="2"/><path d="M0 -4 v8 M${(1000 * K).toFixed(1)} -4 v8" stroke="#eef1f4" stroke-width="1.4"/><text x="${(500 * K).toFixed(1)}" y="-7" text-anchor="middle" style="font-size:11px;fill:#eef1f4">1 km</text></g>
    <text x="${W - 20}" y="${W - 18}" text-anchor="end" style="font-size:11px;fill:#cbd5e1">水位 ${waterY.toFixed(1)} m</text></svg>`;
}
/** 依東西岸與峽谷分組，供傳送清單使用 */
export function discGroups(disc) {
  const g = { '主要場景': [], '西岸高地': [], '峽谷沿岸': [], '東岸高地': [] }; for (const p of disc.places.values()) g[p.scene ? '主要場景' : Math.abs(p.cx) < 560 || p.elev < 24 ? '峽谷沿岸' : p.cx < 0 ? '西岸高地' : '東岸高地'].push(p); for (const k in g) g[k].sort((a, b) => a.cz - b.cz); return g;
}
/** 外圈小地圖：以玩家為中心、北方朝上，半徑 520 m */
export function drawDiscRadar(ctx, data, disc) {
  const cx = 76, R = 71, s = R / 520, p = data.pos, m = image(), T = Math.PI * 2; ctx.clearRect(0, 0, 152, 152); ctx.save(); ctx.beginPath(); ctx.arc(cx, cx, R, 0, T); ctx.clip(); ctx.fillStyle = '#0c1622'; ctx.fillRect(0, 0, 152, 152);
  if (m) { const u = m.naturalWidth / (2 * DISC_R), w = 520 * 2 * u; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(m, (p.x - 520 + DISC_R) * u, (p.z - 520 + DISC_R) * u, w, w, cx - R, cx - R, R * 2, R * 2); }
  if (disc.marks) for (const q of disc.marks()) { let x = (q.x - p.x) * s, y = (q.z - p.z) * s; const d = Math.hypot(x, y); if (d > R - 7) { x *= (R - 7) / d; y *= (R - 7) / d; } ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(cx + x, cx + y - 5); ctx.lineTo(cx + x + 4, cx + y); ctx.lineTo(cx + x, cx + y + 5); ctx.lineTo(cx + x - 4, cx + y); ctx.fill(); }
  ctx.font = '600 9px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.6; ctx.strokeStyle = '#0b1119';
  for (const q of disc.places.values()) { const x = (q.cx - p.x) * s, y = (q.cz - p.z) * s, d = Math.hypot(x, y); if (d > R - 4) continue; ctx.fillStyle = TYPE_COLOR[q.type] || '#d6a85a'; ctx.beginPath(); ctx.arc(cx + x, cx + y, 3, 0, T); ctx.fill(); if (d < R - 16) { ctx.strokeText(q.name, cx + x, cx + y - 6); ctx.fillStyle = '#eef1f4'; ctx.fillText(q.name, cx + x, cx + y - 6); } }
  ctx.save(); ctx.translate(cx, cx); ctx.rotate(-data.yaw + Math.PI); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.2, 5); ctx.lineTo(0, 2.6); ctx.lineTo(-4.2, 5); ctx.fill(); ctx.restore(); ctx.restore();
  ctx.strokeStyle = 'rgba(214, 168, 90, 0.72)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cx, R, 0, T); ctx.stroke(); ctx.fillStyle = '#d6a85a'; ctx.font = 'bold 10px Consolas, monospace'; ctx.fillText('N', cx, 13);
}
