// 測姿勢用的假 three：網頁的 three 從 CDN 載入，Node 這邊沒有。姿勢與時間軸只算數字，不真的畫東西，
// 所以把 three 的每個名字都換成「怎麼用都不會出錯」的空物件。要看模型本身的測試不能用這個，請用瀏覽器檢查。
import { register } from 'node:module';
register(
  'data:text/javascript,' +
    encodeURIComponent(`
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const any = 'const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "prototype" ? t.prototype : any()), set: () => true, apply: () => any(), construct: () => any() });';
export async function resolve(s, c, n) {
  if (s !== 'three' && !s.startsWith('three/')) return n(s, c);
  const text = readFileSync(fileURLToPath(c.parentURL), 'utf8'),
    names = new Set([...text.matchAll(/\\bTHREE\\.(\\w+)/g)].map(m => m[1]));
  for (const [, list, from] of text.matchAll(/import\\s*\\{([^}]*)\\}\\s*from\\s*['"]([^'"]+)['"]/g)) if (from === s) for (const x of list.split(',')) if (x.trim()) names.add(x.trim().split(/\\s+as\\s+/)[0]);
  return { url: 'data:text/javascript,' + encodeURIComponent(any + [...names].map(k => 'export const ' + k + ' = any();').join('') + 'export default any();'), shortCircuit: true };
}`),
);
