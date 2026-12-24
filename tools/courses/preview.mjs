// Picture check of an imported course before trusting it: the app's map tab on satellite imagery,
// all 18 holes overview (hole 1) plus a few holes, using the mock store (nothing is written to Firebase).
//   cd tests && node ../tools/courses/preview.mjs <cid> [hole ...]      → tools/courses/out/<cid>-h<N>.png
import { createRequire } from 'module'; import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(process.cwd() + '/x.js')('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const cid = process.argv[2], holes = process.argv.slice(3).map(Number);
const o = JSON.parse(fs.readFileSync(path.join(HERE, 'out', cid + '.json')));
const show = holes.length ? holes : [1, 5, 10, 15];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const base = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
await ctx.route(/wayback\.maptiles\.arcgis\.com|config\.maptiles\.arcgis\.com|s3-us-west-2\.amazonaws\.com/, r => r.abort());
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(base + '?mock=1&fast=1');
await p.evaluate(d => { localStorage.clear(); localStorage.setItem('golf_mockdb', JSON.stringify(d)); localStorage.setItem('golf2_prefs', JSON.stringify({ shots: false })); },
  { courses: { [cid]: o.course }, coursegeo: { [cid]: o.geo } });
await p.reload(); await p.waitForSelector('[data-act=create]'); await p.tap('[data-act=create]');
await p.fill('#c_course', o.course.name); await p.tap('[data-act=csearch]');
await p.waitForSelector('#cs_res [data-k]', { timeout: 40000 });
const k = await p.$$eval('#cs_res [data-k]', (els, n) => els.findIndex(e => e.innerText.includes(n)), o.course.name);
await p.tap(`#cs_res [data-k="${Math.max(0, k)}"]`); await p.waitForSelector('#c_geo .note', { timeout: 60000 });
console.log((await p.$eval('#c_geo', e => e.innerText)).replace(/\n/g, ' · '));
await p.fill('#c_name', 'check'); await p.fill('#c_pin', '1234'); await p.tap('[data-act=docreate]'); await p.waitForSelector('.qr svg');
await p.tap('[data-tab=map]'); await p.waitForTimeout(3500);
let cur = 1;
for (const h of show) {
  while (cur < h) { await p.tap('[data-m=next]'); cur++; await p.waitForTimeout(200); }
  await p.waitForTimeout(3000);
  const f = path.join(HERE, 'out', `${cid}-h${h}.png`); await p.screenshot({ path: f });
  console.log(f, (await p.$eval('.mtop', e => e.innerText)).replace(/\n/g, ' '));
}
console.log('errors', errs.length ? errs : 'none');
await b.close(); srv.close();
