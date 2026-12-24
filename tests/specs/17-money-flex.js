// Unlucky Draw with any number of paying places (last N + R random ranks), payment caps for every money game, groups of up to 20 players
const path = require('path'), { pathToFileURL } = require('url');
const { phone, open, createGang, mockdb, closeDialogs } = require('../helpers');
module.exports = async t => {
  const K = await import(pathToFileURL(path.join(t.root, 'golf.js')));
  const S = await import(pathToFileURL(path.join(t.root, 'sidegames.js')));
  const holes = {}; for (let i = 0; i < 18; i++) holes['h' + i] = { par: 4 };
  const ids = ['a', 'b', 'c', 'd', 'e'], players = {}; ids.forEach((id, k) => { players[id] = { name: id.toUpperCase(), joinedAt: k }; });
  const scores = {}; ids.forEach((id, k) => { scores[id] = { h0: { on: 1 + k, putt: 2 }, h1: { on: 1 + k, putt: 2 } }; }); // a 3 … e 7 every hole
  const G = { meta: { code: 'T', nLast: 3, nRand: 0, amounts: [30, 20, 10] }, holes, players, scores, draws: { h0: { L: 3, t: 1 } } }; // empty picks are dropped by Firebase

  let m = K.holeMoney(G, 0);
  t.ok('last 3 pay, no random draw', m.pay.e === 30 && m.pay.d === 20 && m.pay.c === 10 && !m.pay.a && !m.pay.b && m.hits.length === 3, m);
  t.ok('no random rank drawn when nRand = 0', K.drawPicks(G, 5).length === 0 && K.newDraw(G, 5).L === 3);
  G.meta = { ...G.meta, nLast: 0, nRand: 2, amounts: [15, 25] }; G.draws.h0 = { picks: [1, 5], L: 0 };
  m = K.holeMoney(G, 0);
  t.ok('random only: 2 drawn ranks pay their own amounts', m.pay.a === 15 && m.pay.e === 25 && Object.keys(m.pay).length === 2, m.pay);
  t.ok('draws R distinct ranks', K.drawPicks(G, 5).length === 2);
  G.meta = { ...G.meta, nLast: 1, nRand: 2, amounts: [50, 10, 5] }; G.draws.h0 = { picks: [5, 2], L: 1 };
  m = K.holeMoney(G, 0);
  t.ok('last place + 2 random: random adds on top of last place', m.pay.e === 60 && m.pay.b === 5, m.pay);
  t.ok('amount slots follow the counts', K.amounts(G).length === 3 && K.amounts({ meta: { nLast: 4, nRand: 2, amounts: [40, 30] } }).join() === '40,30,30,30,30,30');
  t.ok('old groups keep their format', K.moneyCfg({ meta: { moneyMode: 'last2' } }).L === 2 && K.moneyCfg({ meta: { moneyMode: 'last2' } }).R === 1 && K.moneyCfg({ meta: {} }).R === 3 && K.moneyCfg({ meta: {} }).L === 0);
  G.meta.nLast = 2; G.meta.amounts = [50, 50, 10, 5]; m = K.holeMoney(G, 0); // as the group-tab stepper rewrites the amounts
  t.ok('changing the count later keeps drawn holes on their own count', m.pay.e === 60 && !m.pay.d, m.pay);
  G.meta.nLast = 1; G.meta.amounts = [50, 10, 5];

  // cap: Unlucky Draw
  G.draws.h1 = { picks: [5, 2], L: 1 }; G.meta.kinCap = 80;
  const se = K.stats(G, 'e');
  t.ok('Unlucky Draw cap: total paid stops at the cap', se.money === 80 && se.moneyRaw === 120, se);
  const kt = K.kinTotal(G, 'e', 0), kt1 = K.kinTotal(G, 'e', 1);
  t.ok('running total per hole respects the cap', kt.paid === 60 && !kt.capped && kt1.paid === 80 && kt1.capped, { kt, kt1 });
  const T = S.settlement(G);
  t.ok('settlement uses the capped amount', T.per.e.kin === 80 && T.per.e.kinRaw === 120 && T.pot === 80 + 10, T.per);

  // cap: Olympic / Best (zero-sum kept: winners reduced in proportion)
  const c = S.capNet({ a: -100, b: -20, c: 120 }, 50);
  t.ok('capNet: loser pays the cap, winner reduced, still zero-sum', c.net.a === -50 && c.net.b === -20 && c.net.c === 70 && c.capped.join() === 'a', c);
  t.ok('capNet: 0 = no limit', S.capNet({ a: -100, b: 100 }, 0).net.a === -100);
  const GB = { meta: { money: false, best: { on: true, one: 30, cap: 20, matches: [{ a: ['a', 'b'], b: ['c', 'd'] }] } }, holes, players, scores };
  const B = S.best(GB);
  t.ok('Best cap: losing team pays at most the cap', B.net.c === -20 && B.net.d === -20 && B.net.a === 20 && B.raw.c === -60 && B.capped.length === 2, { net: B.net, raw: B.raw });
  const GO = { meta: { money: false, oly: { on: true, rate: 10, cap: 30 } }, holes, players, scores: { a: { h0: { on: 2, putt: 1, or: 1 } }, b: { h0: { on: 2, putt: 2 } }, c: { h0: { on: 2, putt: 2 } } } };
  const O = S.olympic(GO), sum = Object.values(O.net).reduce((x, y) => x + y, 0);
  t.ok('Olympic cap: nobody loses more than the cap, total still zero', Math.min(...Object.values(O.net)) >= -30 && Math.abs(sum) < 0.01, O.net);

  // UI: create form
  const P = await phone(t), H = await P.page();
  await open(t, H); await H.tap('[data-act=create]');
  const amts = () => H.$$eval('#c_amts input', a => a.length);
  t.ok('create form: default 2 last places + 1 random → 3 amounts', (await amts()) === 3);
  await H.tap('#c_cnt [data-cm=R][data-d="1"]'); await H.tap('#c_cnt [data-cm=R][data-d="1"]');
  await H.tap('#c_cnt [data-cm=L][data-d="1"]');
  t.ok('stepper adds amount boxes (3 last + 3 random)', (await amts()) === 6, await amts());
  const labels = await H.$eval('#c_amts', e => e.innerText);
  t.ok('labels: last, second last, 3rd from last, draws 1–3', /อันดับสุดท้าย/.test(labels) && /อันดับท้ายที่ 3/.test(labels) && /สุ่มครั้งที่ 3/.test(labels), labels);
  await H.fill('#c_amts input[data-k="2"]', '15'); await H.fill('#c_kcap', '200');
  await H.tap('#c_oly'); await H.fill('#c_ocap', '100'); await H.tap('#c_best'); await H.fill('#c_bcap', '150');
  await H.fill('#c_name', 'ต้น'); await H.fill('#c_pin', '1234'); await H.tap('[data-act=docreate]'); await H.waitForSelector('.qr svg');
  const code = await H.$eval('.code', e => e.textContent); let g = (await mockdb(H)).games[code];
  t.ok('create saves counts, amounts and caps', g.meta.nLast === 3 && g.meta.nRand === 3 && g.meta.amounts.length === 6 && g.meta.amounts[2] === 15 && g.meta.kinCap === 200 && g.meta.oly.cap === 100 && g.meta.best.cap === 150, g.meta);
  // group tab: steppers + cap field
  await H.tap('[data-act=kincnt][data-k=nRand][data-d="-1"]'); await H.waitForTimeout(200);
  await H.fill('input[data-kin=cap]', '120'); await H.press('input[data-kin=cap]', 'Tab'); await H.waitForTimeout(200);
  g = (await mockdb(H)).games[code];
  t.ok('group tab: change the random count and the cap', g.meta.nRand === 2 && g.meta.amounts.length === 5 && g.meta.kinCap === 120, g.meta);
  t.ok('group tab describes the format', /3 อันดับท้ายเสีย/.test(await H.$eval('#app', e => e.innerText)));
  // 20 players
  for (let k = 2; k <= 21; k++) { await H.fill('#addname', 'P' + k); await H.tap('[data-act=addp]'); await H.waitForTimeout(60); }
  g = (await mockdb(H)).games[code];
  t.ok('group holds up to 20 players', Object.values(g.players).filter(p => p.role !== 'watch').length === 20, Object.keys(g.players).length);
  t.ok('no page errors', !P.errs.length, P.errs);
  await P.ctx.close();

  // draw popup: last place only + cap reached
  const Q = await phone(t), C = await Q.page();
  await open(t, C); const c2 = await createGang(C);
  await C.tap('[data-act=kincnt][data-k=nRand][data-d="-1"]'); await C.waitForTimeout(150);
  await C.tap('[data-act=kincnt][data-k=nLast][data-d="-1"]'); await C.waitForTimeout(150);
  await C.fill('[data-amt="0"]', '20'); await C.press('[data-amt="0"]', 'Tab');
  await C.fill('input[data-kin=cap]', '30'); await C.press('input[data-kin=cap]', 'Tab');
  await C.fill('#addname', 'เบิร์ด'); await C.tap('[data-act=addp]'); await C.waitForTimeout(150);
  const g2 = (await mockdb(C)).games[c2], bird = Object.keys(g2.players).find(id => g2.players[id].name === 'เบิร์ด'), me = g2.meta.hostPid;
  await C.tap('[data-tab=hole]'); await C.waitForSelector('[data-act=inc]');
  const play = async () => {
    await C.tap(`[data-act=editfor][data-v="${me}"]`); await C.tap('[data-act=inc][data-f=on]'); await C.tap('[data-act=inc][data-f=on]'); await C.tap('[data-act=inc][data-f=putt]');
    await C.tap(`[data-act=editfor][data-v="${bird}"]`); await C.tap('[data-act=inc][data-f=on]'); await C.tap('[data-act=inc][data-f=putt]');
    await C.waitForSelector('.dlg .pick', { timeout: 8000 }).catch(() => {}); await C.waitForTimeout(300);
    const txt = await C.$eval('.dlg', e => e.innerText).catch(() => ''); await closeDialogs(C); return txt;
  };
  const p1 = await play();
  t.ok('last place only: popup says who pays (no dice draw)', /คนซวยหลุม 1/.test(p1) && /อันดับสุดท้าย/.test(p1) && /คุณเสีย 20/.test(p1) && /20\/30/.test(p1), p1);
  await C.tap('[data-act=next]'); await C.waitForTimeout(200);
  const p2 = await play();
  t.ok('cap reached: popup shows the real amount to pay', /ครบเพดาน/.test(p2) && /จ่ายจริง 10/.test(p2), p2);
  await C.tap('[data-act=next]'); await C.waitForTimeout(200);
  const p3 = await play();
  t.ok('after the cap: nothing more to pay', /ไม่ต้องจ่ายเพิ่ม/.test(p3), p3);
  await C.tap('[data-tab=sum]'); await C.waitForTimeout(400);
  const net = await C.$eval('.card:has(h2:text("สรุปจ่ายสุทธิ"))', e => e.innerText).catch(() => '');
  t.ok('summary notes the cap (60 → 30)', /จ่ายสูงสุด 30/.test(net) && /60→30/.test(net), net);
  t.ok('no page errors (draw)', !Q.errs.length, Q.errs);
  await Q.ctx.close();
};
