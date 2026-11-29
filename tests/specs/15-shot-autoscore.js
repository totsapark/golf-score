// Shot recorders: strokes to green & putts counted from shots, prompt when walking off the green; GPS fusion; no shot buttons on the map tab
const { phone, open, mockdb } = require('../helpers');
const fakeGps = () => {
  let cur = { lat: 14.59, lng: 101.43, acc: 5 }; const cbs = [];
  const fix = () => ({ coords: { latitude: cur.lat, longitude: cur.lng, accuracy: cur.acc }, timestamp: Date.now() });
  window.__setPos = (lat, lng, acc = 5) => { cur = { lat, lng, acc }; cbs.forEach(f => f(fix())); };
  Object.defineProperty(navigator, 'geolocation', { value: { watchPosition(ok) { cbs.push(ok); setTimeout(() => ok(fix()), 20); return cbs.length; }, clearWatch() {}, getCurrentPosition(ok) { setTimeout(() => ok(fix()), 20); } } });
};
const TEE = [14.59, 101.43], GREEN = [14.5932, 101.43];
module.exports = async t => {
  const P = await phone(t, fakeGps), H = await P.page();
  await P.ctx.route(/arcgisonline|nominatim|overpass|mail\.ru/, r => r.abort());
  const geo = { center: TEE, holes: { h0: { tee: TEE, green: GREEN, par: 4 }, h1: { tee: [14.5935, 101.4302], green: [14.5965, 101.4305], par: 4 } }, features: [] };
  await open(t, H, { courses: { sc: { name: 'Shot Club', holes: 18, pars: {} } }, coursegeo: { sc: geo } });
  await H.tap('[data-act=create]'); await H.fill('#c_course', 'Shot Club'); await H.tap('[data-act=csearch]'); await H.waitForSelector('#cs_res [data-k]'); await H.tap('#cs_res [data-k="0"]');
  await H.waitForSelector('#c_geo .note', { timeout: 15000 });
  await H.fill('#c_name', 'ต้น'); await H.fill('#c_pin', '1234'); await H.tap('[data-act=docreate]'); await H.waitForSelector('.qr svg');
  const code = await H.$eval('.code', e => e.textContent);
  await H.tap('[data-tab=hole]'); await H.waitForTimeout(300);
  const pos = (ll, acc) => H.evaluate(([a, b, c]) => window.__setPos(a, b, c), [ll[0], ll[1], acc || 5]);
  const shot = async (main, sub) => { await H.tap('[data-act=shot]'); await H.tap(`.cmain [data-c="${main}"]`); if (sub) await H.tap(`.cnum [data-v="${sub}"]`); await H.waitForTimeout(1800); };
  await pos(TEE); await shot('D');
  await pos([14.5918, 101.4301]); await shot('Iron', '7i');
  await pos([14.59312, 101.43]); await shot('Putter');
  await pos([14.59318, 101.43]); await shot('Putter');
  const btn = await H.$eval('[data-act=hend]', e => e.innerText).catch(() => '');
  t.ok('hole tab offers "finish hole" with counted on/putts', /ออน 2/.test(btn) && /พัตต์ 2/.test(btn), btn);
  let g = (await mockdb(H)).games[code], me = Object.keys(g.players)[0];
  t.ok('no score written before confirming (no early money draw)', !g.scores?.[me]?.h0);
  t.ok('shots saved with GPS accuracy', Object.values(g.shots[me].h0).every(s => s.lat != null && s.acc <= 10));
  // walk off the green
  await pos([14.5937, 101.4302]); await H.waitForSelector('.dlg.hend', { timeout: 4000 }).catch(() => {});
  const txt = await H.$eval('.dlg.hend', e => e.innerText).catch(() => '');
  t.ok('walking off the green pops the hole summary', /จบหลุม 1/.test(txt) && /นับจากช็อตที่บันทึก 4 ช็อต/.test(txt), txt);
  const num = k => H.$eval('.dlg.hend', (e, k) => [...e.querySelectorAll('.step span')][k].textContent, k);
  t.ok('summary: on 2 · putts 2', (await num(0)) === '2' && (await num(1)) === '2');
  await H.tap('.dlg.hend [data-h=pen][data-v=ob]');
  t.ok('penalty in the summary adds a stroke (watch style)', (await num(0)) === '3');
  await H.tap('.dlg.hend [data-h=ok]'); await H.waitForTimeout(400);
  g = (await mockdb(H)).games[code];
  t.ok('confirmed score saved: on 3 (incl. OB) + 2 putts', g.scores[me].h0.on === 3 && g.scores[me].h0.putt === 2 && g.scores[me].h0.ob === 1, g.scores[me].h0);
  t.ok('moves on to the next hole', /หลุมที่\s*2/.test(await H.$eval('.holebar', e => e.innerText)) || (await H.$eval('.holebar .nm b', e => e.textContent)) === '2');
  // GPS: one bad reading does not drag the position
  await pos([14.5940, 101.4302], 5); await pos([14.5940, 101.4302], 6); await pos([14.5941, 101.4304], 60);
  const acc = await H.$eval('.gacc', e => e.innerText).catch(() => '');
  t.ok('GPS accuracy shown and stays good despite a poor reading', /±\s?[2-9] ม\./.test(acc), acc);
  await pos([14.5940, 101.4302], 300); await pos([14.5940, 101.4302], 300);
  await H.evaluate(() => { const b = document.querySelector('[data-act=next]'); b && b.click(); document.querySelector('[data-act=prev]')?.click(); });
  await H.tap('[data-tab=map]'); await H.waitForTimeout(500);
  t.ok('map tab has no shot buttons any more', !(await H.$('.mbot')) && !(await H.$('[data-m=shot]')));
  t.ok('no page errors', !P.errs.length, P.errs);
  await P.ctx.close();
};
