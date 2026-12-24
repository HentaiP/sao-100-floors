// 第 028 層在 The Seed 外殼裡用的檔案：預先下載的檔案都在，而且最先接上外殼。node scripts/test_floor_028_shell.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import assert from 'node:assert/strict';
const DEMO = new URL('../docs/demos/floor-028/', import.meta.url).pathname, read = (p) => readFileSync(resolve(DEMO, p), 'utf8');
const boot = read('seed-boot.js'), asked = [...boot.matchAll(/'(\.\.?\/[^']+)'/g)].map((m) => m[1]);
for (const u of asked) assert.ok(existsSync(resolve(DEMO, u.split('?')[0])), `預先下載的檔案不存在：${u}`);
// 外殼 10 秒聽不到就當作壞了：接上外殼是第一件要等的事
const main = read('main.js'); const first = main.split('\n').find((l) => !l.startsWith('//') && /\bawait\b/.test(l)); assert.match(first, /seed-link\.js/, '第一個 await 要是接上外殼');
for (const page of ['index.html', 'boss.html']) assert.match(read(page), /<body[^>]*>\n<script src="\.\/seed-boot\.js"><\/script>/, `${page}：seed-boot.js 要是 <body> 裡的第一個`);
console.log(`通過：${asked.length} 個預先下載的檔案`);
