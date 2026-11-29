// Free imagery from several Esri sources: discover distinct Wayback captures, pick the best, switch with 🛰️, readiness checklist, auto offline download
const { phone, open, mockdb } = require('../helpers');
const NA = Buffer.alloc(2521, 7), CUR = Buffer.alloc(9000, 1), Y24 = Buffer.alloc(9100, 2), Y22 = Buffer.alloc(9200, 3);
const CFG = { 100: '2026-01-10', 99: '2025-06-01', 98: '2025-01-01', 97: '2024-06-01', 96: '2024-01-01', 95: '2023-01-01', 94: '2022-01-01' };
const H_ = { 'access-control-allow-origin': '*' };
module.exports = async t => {
  const P = await phone(t), H = await P.page();
  await P.ctx.route(/nominatim|overpass|mail\.ru/, r => r.abort());
  await P.ctx.route(/s3-us-west-2\.amazonaws\.com/, r => r.fulfill({ status: 200, headers: H_, contentType: 'application/json', body: JSON.stringify(Object.fromEntries(Object.entries(CFG).map(([k, d]) => [k, { itemTitle: `World Imagery (Wayback ${d})` }]))) }));
  await P.ctx.route(/wayback\.maptiles\.arcgis\.com/, r => {
    const m = r.request().url().match(/\/tile\/(\d+)\/(\d+)\/(\d+)\/(\d+)/), rel = m[1], z = +m[2];
    // (real Wayback answers with a redirect to the release that holds the capture; Playwright cannot fake cross-origin redirects, so duplicates come as identical images)
    const img = { 100: CUR, 99: CUR, 98: Y24, 97: Y24, 96: Y24, 95: Y22, 94: Y22 }[rel];
    r.fulfill({ status: 200, headers: H_, contentType: 'image/jpeg', body: z >= 19 ? NA : img });
  });
  await P.ctx.route(/server\.arcgisonline\.com/, r => { const z = +r.request().url().split('/tile/')[1].split('/')[0]; r.fulfill({ status: 200, headers: H_, contentType: 'image/jpeg', body: z >= 19 ? NA : CUR }); });
  const geo = { center: [14.59, 101.43], holes: { h0: { tee: [14.59, 101.43], green: [14.5925, 101.43], par: 4 }, h1: { tee: [14.5928, 101.4302], green: [14.595, 101.4305], par: 4 } }, features: [] };
  const pars = {}, si = {}; for (let i = 0; i < 18; i++) { pars['h' + i] = 4; si['h' + i] = i + 1; }
  await open(t, H, { courses: { ic: { name: 'Imagery Club', holes: 18, pars, si } }, coursegeo: { ic: geo } }, 'mock=1&fast=1&autotiles');
  await H.tap('[data-act=create]'); await H.fill('#c_course', 'Imagery'); await H.tap('[data-act=csearch]'); await H.waitForSelector('#cs_res [data-k]'); await H.tap('#cs_res [data-k="0"]');
  await H.waitForSelector('#c_geo .note', { timeout: 15000 });
  await H.fill('#c_name', 'ต้น'); await H.fill('#c_pin', '1234'); await H.tap('[data-act=docreate]'); await H.waitForSelector('.qr svg');
  await H.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('golf2_srcs') || '{}')).length, null, { timeout: 30000 });
  const src = await H.evaluate(() => Object.values(JSON.parse(localStorage.getItem('golf2_srcs')))[0]);
  t.ok('finds distinct imagery sets (current + 2024 + 2022, duplicate of current dropped)', src.list.map(x => x.id).join() === 'esri,wb:97,wb:94' && src.list.every(x => x.nz === 18), src);
  t.ok('best set = deepest zoom, newest on a tie', src.best === 'esri');
  await H.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('golf2_tiles') || '{}')).length, null, { timeout: 30000 }).catch(() => {});
  const cached = await H.evaluate(async () => (await (await caches.open('golflive-tiles')).keys()).length);
  t.ok('course imagery saved to the phone automatically', cached > 10, cached);
  await H.tap('[data-tab=gang]'); await H.waitForTimeout(300);
  const rd = await H.$eval('.rdylist', e => e.innerText).catch(() => '');
  t.ok('readiness checklist: par, greens, tees, imagery sets, offline', /Par ครบ/.test(rd) && /กรีน 2\/18/.test(rd) && /3 ชุด/.test(rd) && /อยู่ในเครื่องแล้ว/.test(rd), rd);
  await H.tap('[data-tab=map]'); await H.waitForTimeout(500);
  await H.tap('[data-m=mode]'); await H.waitForSelector('.dlg [data-v="wb:94"]');
  const opts = await H.$eval('.dlg', e => e.innerText);
  t.ok('🛰️ lists every imagery set + graphic map', /ภาพล่าสุด/.test(opts) && /2024-06/.test(opts) && /2022-01/.test(opts) && /กราฟิก/.test(opts), opts);
  await H.tap('.dlg [data-v="wb:94"]'); await H.waitForTimeout(800);
  const tiles = await H.$$eval('#map img.leaflet-tile', a => a.map(i => i.src));
  t.ok('switching shows the chosen set', tiles.length && tiles.every(u => /\/tile\/94\//.test(u)), tiles.slice(0, 2));
  t.ok('choice remembered for the course', await H.evaluate(() => Object.values(JSON.parse(localStorage.getItem('golf2_srcsel') || '{}'))[0] === 'wb:94'));
  t.ok('no page errors', !P.errs.length, P.errs);
  await P.ctx.close();
};
