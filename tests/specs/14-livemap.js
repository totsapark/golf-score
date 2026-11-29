// Live map: zoom buttons, full screen, and no "Map data not yet available" tiles where imagery stops at zoom 18
const { phone, open, createGang } = require('../helpers');
const NA = Buffer.alloc(2521, 7), OK = Buffer.alloc(9000, 9); // fake tiles: zoom 19 = Esri's "not available" image (2521 bytes)
module.exports = async t => {
  const P = await phone(t), H = await P.page();
  await P.ctx.route(/arcgisonline/, r => { const z = +r.request().url().split('/tile/')[1].split('/')[0];
    r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: z >= 19 ? NA : OK }); });
  const geo = { center: [14.59, 101.43], holes: { h0: { tee: [14.59, 101.43], green: [14.5932, 101.43], par: 4 }, h1: { tee: [14.594, 101.431], green: [14.597, 101.432], par: 4 } }, features: [] };
  await open(t, H, { courses: { lc: { name: 'Live Test Club', holes: 18, pars: {} } }, coursegeo: { lc: geo } });
  await H.tap('[data-act=create]'); await H.fill('#c_course', 'Live Test'); await H.tap('[data-act=csearch]'); await H.waitForSelector('#cs_res [data-k]'); await H.tap('#cs_res [data-k="0"]');
  await H.waitForSelector('#c_geo .note', { timeout: 15000 });
  await H.fill('#c_name', 'ต้น'); await H.fill('#c_pin', '1234'); await H.tap('[data-act=docreate]'); await H.waitForSelector('.qr svg');
  await H.tap('[data-tab=live]'); await H.waitForSelector('#livemap .leaflet-container'); await H.waitForTimeout(1200);
  t.ok('detected imagery stops at zoom 18 for this area', await H.evaluate(() => Object.values(JSON.parse(localStorage.getItem('golf2_nz') || '{}')).includes(18)));
  t.ok('live map uses zoom-18 imagery (no zoom-19 tiles)', await H.evaluate(() => window.__lm.sat.options.maxNativeZoom === 18));
  const z0 = await H.evaluate(() => window.__lm.m.getZoom());
  await H.tap('[data-act=lzoom][data-v="1"]'); await H.waitForTimeout(400); await H.tap('[data-act=lzoom][data-v="1"]'); await H.waitForTimeout(400);
  const z1 = await H.evaluate(() => window.__lm.m.getZoom());
  t.ok('＋ zooms in', z1 === Math.min(20, z0 + 2), { z0, z1 });
  await H.waitForTimeout(600);
  const src = await H.$$eval('#livemap img.leaflet-tile', ims => ims.map(i => i.src));
  t.ok('zoomed past 18 still shows real imagery (no z19+ requests)', src.length > 0 && !src.some(u => /\/tile\/(19|20)\//.test(u)), src.slice(0, 3));
  await H.tap('[data-act=lzoom][data-v="-1"]'); await H.waitForTimeout(400);
  t.ok('－ zooms out', await H.evaluate(() => window.__lm.m.getZoom()) === z1 - 1);
  // going full screen re-renders the tab (same path as a score update): zoom must stay where the user put it
  const zk = await H.evaluate(() => window.__lm.m.getZoom());
  await H.tap('[data-act=lfull]'); await H.waitForTimeout(500);
  const box = await H.$eval('.livecard.full', e => { const r = e.getBoundingClientRect(); return { h: r.height, w: r.width, top: r.top }; }).catch(() => null);
  t.ok('⛶ opens the live map full screen', box && box.h >= 800 && box.top === 0, box);
  const mapH = await H.$eval('#livemap', e => e.clientHeight);
  t.ok('map fills the screen', mapH > 650, mapH);
  t.ok('zoom kept when the tab re-renders (full screen)', await H.evaluate(() => window.__lm.m.getZoom()) === zk);
  await H.tap('.lhead [data-act=lfull]'); await H.waitForTimeout(300);
  t.ok('✕ closes full screen', !(await H.$('.livecard.full')));
  await H.tap('[data-act=lfull]'); await H.waitForTimeout(200);
  await H.goBack().catch(() => {}); await H.waitForTimeout(400);
  t.ok('phone back button closes full screen first', !(await H.$('.livecard.full')) && !!(await H.$('#livemap')));
  t.ok('no page errors', !P.errs.length, P.errs);
  await P.ctx.close();
};
