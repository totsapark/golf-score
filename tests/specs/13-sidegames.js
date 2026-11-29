// Side games: Olympic (1-putt points by distance, birdie x2) and Best one / Best two (teams), plus the net settlement
const path = require('path'), { pathToFileURL } = require('url');
const { phone, open, createGang, mockdb } = require('../helpers');
module.exports = async t => {
  const S = await import(pathToFileURL(path.join(t.root, 'sidegames.js')));
  const holes = {}; for (let i = 0; i < 18; i++) holes['h' + i] = { par: 4 };
  const sc = (on, putt, pd) => ({ on, putt, ...(pd ? { pd } : {}) });
  const G = { meta: { money: false, lunch: 1000, oly: { on: true, rate: 10, mul: 2 }, best: { on: true, one: 50, two: 30, matches: [{ a: ['a', 'b'], b: ['c', 'd'] }] } }, holes,
    players: { a: { name: 'A', joinedAt: 1 }, b: { name: 'B', joinedAt: 2 }, c: { name: 'C', joinedAt: 3 }, d: { name: 'D', joinedAt: 4 }, w: { name: 'W', role: 'watch', lunch: true, joinedAt: 5 } },
    scores: { a: { h0: sc(2, 1, 20), h1: sc(3, 2) }, b: { h0: sc(2, 2), h1: sc(3, 1, 6) }, c: { h0: sc(2, 1, 12), h1: sc(2, 2) }, d: { h0: sc(3, 2), h1: sc(3, 2) } } };
  const h0 = S.olyHole(G, 0);
  t.ok('olympic: farthest 1-putt gets n points, birdie doubles', h0.map(x => x.id + x.pts).join() === 'a8,c6', h0);
  t.ok('olympic: lone 1-putt (par) gets n points', S.olyHole(G, 1).map(x => x.id + x.pts).join() === 'b4');
  G.scores.c.h0.pd = 20; const tie = S.olyHole(G, 0); G.scores.c.h0.pd = 12;
  t.ok('olympic: equal distance → equal points', tie[0].pts === tie[1].pts, tie);
  const GR = JSON.parse(JSON.stringify(G)); GR.scores.a.h0 = { on: 2, putt: 1, or: 3 }; GR.scores.c.h0 = { on: 2, putt: 1, or: 1 };
  const hr = S.olyHole(GR, 0);
  t.ok('olympic by distance rank: points = players + 1 − rank (birdie ×2)', hr.map(x => x.id + x.pts).join() === 'c8,a4', hr);
  const O = S.olympic(G);
  t.ok('olympic money is zero-sum: rate × (n·pts − total)', O.net.a === 10 * (4 * 8 - 18) && Object.values(O.net).reduce((a, b) => a + b, 0) === 0, O.net);
  const B = S.best(G), m = B.matches[0];
  // h0: A team best 3 vs C team best 3 → tie; two: 3+4=7 vs 3+5=8 → A. h1: best 4 vs 4 tie; two 8 vs 8 tie
  t.ok('best one / two hole wins', m.one.a === 0 && m.one.t === 2 && m.two.a === 1 && m.two.b === 0, { one: m.one, two: m.two });
  t.ok('best two money: losers pay diff × amount each', m.net.c === -30 && m.net.d === -30 && m.net.a === 30 && m.net.b === 30, m.net);
  const T = S.settlement(G);
  const sumTotals = Object.values(T.per).reduce((a, r) => a + r.total, 0) + T.watchers.reduce((a, w) => a + w.total, 0);
  t.ok('settlement: everyone + spectator together pay exactly the bill', sumTotals === 1000 && T.extra === 200, { per: T.per, w: T.watchers });
  G.meta.oly.settle = 'pot'; const T2 = S.settlement(G);
  t.ok('olympic into the pot: only negative balances go in', T2.pot === Object.values(O.net).filter(v => v < 0).reduce((a, b) => a - b, 0), T2.pot);

  // UI
  const P = await phone(t), H = await P.page();
  await open(t, H);
  const code = await createGang(H, { money: false });
  for (const n of ['เบิร์ด', 'หนุ่ม', 'ปิง']) { await H.fill('#addname', n); await H.tap('[data-act=addp]'); await H.waitForTimeout(150); }
  await H.tap('[data-act=olyon]'); await H.waitForTimeout(200);
  await H.tap('[data-act=beston]'); await H.waitForTimeout(200);
  let g = (await mockdb(H)).games[code];
  const ids = Object.entries(g.players).sort((a, b) => a[1].joinedAt - b[1].joinedAt).map(x => x[0]);
  t.ok('side games switched on with defaults', g.meta.oly.on && g.meta.oly.rate === 10 && g.meta.best.on && g.meta.best.one === 20, g.meta);
  for (const [k, taps] of [[0, 1], [1, 1], [2, 2], [3, 2]]) for (let j = 0; j < taps; j++) { await H.tap(`[data-act=bteam][data-m="0"][data-v="${ids[k]}"]`); await H.waitForTimeout(120); }
  g = (await mockdb(H)).games[code];
  const mt = g.meta.best.matches[0] || Object.values(g.meta.best.matches)[0];
  t.ok('teams picked by tapping names', mt.a.join() === [ids[0], ids[1]].join() && mt.b.join() === [ids[2], ids[3]].join(), mt);
  await H.tap('[data-tab=hole]'); await H.waitForSelector('[data-act=inc]');
  const plan = [[0, 1, 1, 1], [1, 1, 2], [2, 1, 1, 2], [3, 2, 2]]; // [player, on taps, putts, distance rank]
  for (const [k, on, putt, rk] of plan) {
    await H.tap(`[data-act=editfor][data-v="${ids[k]}"]`);
    for (let j = 0; j < on; j++) await H.tap('[data-act=inc][data-f=on]');
    await H.tap('[data-act=inc][data-f=putt]'); if (putt === 1) await H.tap('[data-act=dec][data-f=putt]');
    if (rk) { await H.tap(`[data-act=orank][data-v="${rk}"]`); await H.waitForTimeout(150); }
  }
  await H.waitForTimeout(300);
  const note = await H.$eval('.note.oly', e => e.innerText).catch(() => '');
  t.ok('hole shows olympic points (8 for longest birdie 1-putt, 6 next)', /ต้น 8/.test(note) && /หนุ่ม 6/.test(note), note);
  t.ok('hole shows best one / two result', /Best one/.test(await H.$eval('.note.best', e => e.innerText).catch(() => '')));
  await H.tap('[data-tab=sum]'); await H.waitForTimeout(400);
  const txt = await H.$eval('#app', e => e.innerText);
  t.ok('summary has Olympic, Best and net cards', txt.includes('🥇 Olympic') && txt.includes('🤝 Best one / Best two') && txt.includes('สรุปจ่ายสุทธิ'));
  const net = await H.$eval('.card:has(h2:text("สรุปจ่ายสุทธิ"))', e => e.innerText);
  t.ok('net card shows pay / receive amounts', /รับ/.test(net) && /จ่าย/.test(net), net);
  t.ok('no page errors', !P.errs.length, P.errs);
  await P.ctx.close();
  // all three money games can be chosen when creating the gang
  const Q = await phone(t), C = await Q.page();
  await open(t, C); await C.tap('[data-act=create]');
  await C.tap('#c_oly'); await C.fill('#c_orate', '5'); await C.tap('#c_oset [data-v=pot]');
  await C.tap('#c_best'); await C.fill('#c_b1', '30'); await C.fill('#c_b2', '0');
  await C.fill('#c_name', 'ต้น'); await C.fill('#c_pin', '1234'); await C.tap('[data-act=docreate]'); await C.waitForSelector('.qr svg');
  const c2 = await C.$eval('.code', e => e.textContent), m2 = (await mockdb(C)).games[c2].meta;
  t.ok('create form: Unlucky Draw + Olympic + Best one/two saved', m2.money === true && m2.oly.on && m2.oly.rate === 5 && m2.oly.settle === 'pot' && m2.best.on && m2.best.one === 30 && m2.best.two === 0, { oly: m2.oly, best: m2.best });
  t.ok('gang tab shows team picker straight away', !!(await C.$('.match')));
  t.ok('no page errors (create)', !Q.errs.length, Q.errs);
  await Q.ctx.close();
};
