// Money game switched off → no draws, no money column
const { phone, open, createGang, record, mockdb } = require('../helpers');
module.exports = async t => {
  const P = await phone(t), H = await P.page();
  await open(t, H);
  const code = await createGang(H, { money: false });
  await H.fill('#addname', 'เบิร์ด'); await H.tap('[data-act=addp]'); await H.waitForTimeout(300);
  await H.tap('[data-tab=hole]');
  for (const k of [0, 1]) { await H.tap(`[data-act=editfor] >> nth=${k}`); await record(H, 1 + k, 1); }
  await H.waitForTimeout(2500);
  const g = (await mockdb(H)).games[code];
  t.ok('meta.money is false', g.meta.money === false);
  t.ok('no draws', !g.draws, g.draws);
  t.ok('no money column', !(await H.$$eval('table th', ths => ths.some(x => x.textContent === 'เสีย'))));
  // ลูกโทษแบบนาฬิกา: กด OB → ช่องตีถึงออน +1 เอง, กดจนหาย → ลบคืน
  const onVal = () => H.$eval('[data-f=on]', b => +b.parentElement.querySelector('span').textContent);
  const before = await onVal();
  await H.tap('[data-act=pen][data-v=ob]'); await H.waitForTimeout(150);
  t.ok('penalty adds a stroke to "strokes to green"', (await onVal()) === before + 1);
  t.ok('formula shows score = on (incl. penalty) + putts', /รวมโทษ/.test(await H.$eval('.formula', e => e.innerText)));
  for (let k = 0; k < 3; k++) { await H.tap('[data-act=pen][data-v=ob]'); await H.waitForTimeout(120); }
  t.ok('clearing the penalty takes the stroke back', (await onVal()) === before);
  await H.tap('[data-act=pen][data-v=bunker]'); await H.waitForTimeout(120);
  t.ok('bunker adds no stroke', (await onVal()) === before);
  t.ok('no page errors', !P.errs.length, P.errs);
  await P.ctx.close();
};
