// FSPT Golf 2027: live results and rules views (Thai / English). Pure rendering from score.js results.
import { esc } from './common.js';
import { KINDS } from './score.js';

const KS = { HIO: 'HIO', Albatross: 'Alb', Eagle: 'Eag', Birdie: 'Bir', Par: 'Par', Bogey: 'Bog', 'Double+': 'D+' };
const sgn = x => x == null ? '-' : Math.abs(x) < 0.005 ? 'E' : (x > 0 ? '+' : '') + (Number.isInteger(x) ? x : x.toFixed(2));
const f2 = x => x == null ? '-' : x.toFixed(2);
const thru = p => p.done ? 'F' : p.thru ? `${p.thru}` : '-';
const tag = b => b ? `<span class="tag ${esc(b)}">${esc(b)}</span>` : '';
const medal = i => ['🥇', '🥈', '🥉'][i] || '';

export const SUBS = [['sum', 'สรุป', 'Summary'], ['ind', 'รายบุคคล', 'Individual'], ['team', 'รายทีม', 'Groups'], ['br', 'BP vs SSK', 'BP vs SSK'], ['map', '🗺️ แผนที่สด', '🗺️ Live map'], ['perf', '📊 วิเคราะห์', '📊 Analysis'], ['card', 'สกอร์การ์ด', 'Scorecards']];
export const PERF = [['ind', 'รายบุคคล', 'Individual'], ['team', 'รายทีม', 'Groups'], ['br', 'สาขา', 'Branches'], ['holes', 'หลุม', 'Holes']];

export function warnings(R) { return R?.warn?.length ? `<div class="warn">⚠️ ${R.warn.map(esc).join('<br>⚠️ ')}</div>` : ''; }

export function liveView(R, prizes, sub, L) {
  const x = (th, en) => L === 'th' ? th : en;
  if (!R) return `<section class="card"><p class="mut">${x('อันดับสดจะเริ่มในวันแข่ง เมื่อผู้จัดใส่รหัสก๊วนครบ', 'Live results start on the day, once the organiser has set up the groups.')}</p></section>`;
  const hole = n => x(`หลุม ${n}`, `Hole ${n}`);
  function sum() {
    const fin = R.players.filter(p => p.done), all = R.players.length, over = all > 0 && fin.length === all;
    const w = (lab, v, s = '') => `<div><small>${lab}</small><b>${v || `<span class="mut">${x('รอผล', 'Pending')}</span>`}</b>${s ? `<small>${s}</small>` : ''}</div>`;
    const pr = (kind, i) => { const p = prizes[kind]?.['h' + i]; return w(`${kind === 'np' ? '📍 Near Pin' : '💥 Long Drive'} · ${hole(i + 1)}`, p?.name && esc(p.name), p?.d ? esc(p.d) : ''); };
    const live = over ? '' : ` <span class="mut" style="font-size:13px;font-weight:400">${x('(สด · ยังเปลี่ยนได้)', '(live · may change)')}</span>`;
    const top = R.players.filter(p => p.thru), B = R.branches;
    return `<section class="card"><h2>${over ? x('🏁 ผลการแข่งขัน', '🏁 Final results') : x('⛳ ระหว่างเล่น', '⛳ In play')} <span class="pill">${x('จบแล้ว', 'Finished')} ${fin.length}/${all}</span></h2>
      <h3 style="margin:14px 0 6px">🏅 ${x('รายบุคคล', 'Individual')}${live}</h3>
      <table><tbody>${top.map((p, i) => `<tr><td class="rk">${medal(i) || i + 1}</td><td>${esc(p.name)} ${tag(p.branch)} <span class="mut">G.${esc(p.group)}</span></td><td class="mut">${over ? '' : hole(thru(p))}</td><td class="num">${over ? `Net <b>${p.net}</b>` : `<b>${sgn(p.netToPar)}</b>`}</td><td class="num mut">HDC ${p.hdc}</td></tr>`).join('') || `<tr><td class="mut">${x('ยังไม่มีสกอร์', 'No scores yet')}</td></tr>`}</tbody></table>
      <h3 style="margin:16px 0 6px">👥 ${x('รายทีม', 'Groups')}${live}</h3>
      <table><tbody>${R.teams.map((t, i) => `<tr><td class="rk">${medal(i) || i + 1}</td><td>Group ${esc(t.name)}</td><td class="num">${over ? `${x('Net เฉลี่ย', 'Avg net')} <b>${f2(t.net)}</b>` : `<b>${sgn(t.netToPar)}</b>`}</td><td class="num mut">HDC ${f2(t.hdc)}</td></tr>`).join('')}</tbody></table>
      <h3 style="margin:16px 0 6px">🏆 BP vs SSK${live}</h3>
      <div class="vs">${B.map((b, i) => `<div class="${esc(b.name)}">${i === 0 && B.length === 2 ? (over ? '🏆 ' : '▲ ') : ''}${esc(b.name)} · ${b.n} ${x('คน', 'players')}<b>${over ? f2(b.net) : sgn(b.netToPar)}</b>${over ? x('Net เฉลี่ย', 'Average net') : x('Net เฉลี่ย เทียบพาร์', 'Average net to par')}</div>`).join('')}</div>
      <p class="mut">${x('ระหว่างเล่นเทียบ Net กับพาร์ของหลุมที่เล่นแล้ว (−2 = ดีกว่าพาร์ 2) จึงเทียบคนที่เล่นไม่เท่ากันได้', 'While play is on, net is compared with par for the holes played (−2 = two under), so players on different holes can be compared.')}</p></section>
    <section class="card"><h2>${x('รางวัลอื่น', 'Other prizes')}</h2><div class="pz">
      ${w(x('🐢 Booby (สกอร์จริงมากสุด)', '🐢 Booby (highest gross)'), over && R.booby && `${esc(R.booby.name)} ${tag(R.booby.branch)}`, over && R.booby ? `Gross ${R.booby.gross}` : x('ประกาศเมื่อทุกคนจบ', 'Announced when everyone finishes'))}
      ${R.nearPin.map(i => pr('np', i)).join('')}${R.longDrive.map(i => pr('ld', i)).join('')}
    </div></section>`;
  }
  function ind() {
    return `<section class="card"><h2>${x('รายบุคคล', 'Individual')} · ${R.players.length}</h2><div style="overflow-x:auto"><table style="min-width:860px;font-size:14px"><thead><tr><th>#</th><th>${x('ชื่อ', 'Name')}</th><th>${x('ทีม', 'Group')}</th><th>${x('หลุม', 'Thru')}</th><th class="num">Out</th><th class="num">In</th><th class="num">Gross</th>${KINDS.map(k => `<th class="num" title="${k[0]}">${KS[k[0]]}</th>`).join('')}<th class="num">${x('แต้ม', 'Pts')}</th><th class="num">HDC</th><th class="num">Net</th><th class="num">±Par</th></tr></thead><tbody>${
      R.players.map(p => `<tr><td class="rk">${p.rank}</td><td>${esc(p.name)} ${tag(p.branch)}</td><td>${esc(p.group)}</td><td>${thru(p)}</td><td class="num">${p.out || '-'}</td><td class="num">${p.inn || '-'}</td><td class="num"><b>${p.gross || '-'}</b></td>${p.kinds.map(n => `<td class="num${n ? '' : ' mut'}">${n || '·'}</td>`).join('')}<td class="num">${p.pts}</td><td class="num">${p.thru ? p.hdc : '-'}</td><td class="num"><b>${p.thru ? p.net : '-'}</b></td><td class="num">${p.thru ? sgn(p.netToPar) : '-'}</td></tr>`).join('')
    }</tbody></table></div><p class="mut">${x('เรียงตาม Net (System 36) เทียบพาร์ของหลุมที่เล่นแล้ว · เท่ากันตัดที่ HDC น้อยกว่า · หลุม 10–18 ทุกคนในทีมได้สกอร์ Scramble เท่ากัน', 'Ranked by System 36 net to par over the holes played · ties go to the lower HDC · on holes 10–18 everyone in a group gets the scramble score')}</p></section>`;
  }
  function team() {
    return `<section class="card"><h2>${x('รายทีม', 'Groups')}</h2><table><thead><tr><th>#</th><th>${x('ทีม', 'Group')}</th><th class="num">${x('คน', 'Players')}</th><th class="num">${x('Gross เฉลี่ย', 'Avg gross')}</th><th class="num">${x('HDC เฉลี่ย', 'Avg HDC')}</th><th class="num">${x('Net เฉลี่ย', 'Avg net')}</th><th class="num">±Par</th></tr></thead><tbody>${
      R.teams.map((t, i) => `<tr><td class="rk">${medal(i) || t.rank}</td><td>Group ${esc(t.name)}${t.done ? '' : ` <span class="mut">${x('(กำลังเล่น)', '(playing)')}</span>`}</td><td class="num">${t.n}</td><td class="num">${f2(t.gross)}</td><td class="num">${f2(t.hdc)}</td><td class="num"><b>${f2(t.net)}</b></td><td class="num">${sgn(t.netToPar)}</td></tr>`).join('')
    }</tbody></table><p class="mut">${x('ค่าเฉลี่ย Net (System 36) ของสมาชิก ทีมละ 4–5 คนจึงเทียบกันได้ · เท่ากันตัดที่ HDC เฉลี่ยน้อยกว่า', 'Average System 36 net of the members, so groups of 4 and 5 compare fairly · ties go to the lower average HDC')}</p></section>
    ${R.groups.map(g => `<section class="card"><h2>Group ${esc(g.name)}</h2><table><tbody>${g.players.map(p => `<tr><td>${esc(p.name)} ${tag(p.branch)}</td><td>${thru(p)}</td><td class="num">Gross ${p.gross || '-'}</td><td class="num">Net ${p.thru ? p.net : '-'}</td></tr>`).join('')}</tbody></table></section>`).join('')}`;
  }
  function br() {
    const done = R.branches.every(b => b.done);
    return `<section class="card"><h2>BP vs SSK</h2><div class="vs">${R.branches.map((b, i) => `<div class="${esc(b.name)}">${i === 0 && done ? '🏆 ' : ''}${esc(b.name)} · ${b.n} ${x('คน', 'players')}<b>${f2(b.net)}</b>${x('Net เฉลี่ย', 'Average net')} (${sgn(b.netToPar)})<br><small>Gross ${f2(b.gross)} · HDC ${f2(b.hdc)}</small></div>`).join('')}</div>
    <p class="mut">${x('เทียบค่าเฉลี่ย Net (System 36) ต่อคน เพื่อให้แฟร์กับฝั่งที่คนน้อยกว่า · ต่ำกว่าชนะ · เท่ากันตัดที่ HDC เฉลี่ย', 'Average System 36 net per player, fair to the smaller branch · lower wins · ties go to the lower average HDC')}</p></section>`;
  }
  function card() {
    return R.groups.map(g => { const H = [...g.pars.keys()];
      const cell = (s, i) => { if (s == null) return '<td></td>'; const d = s - g.pars[i]; return `<td class="${d <= -2 ? 'e' : d === -1 ? 'b' : d === 1 ? 'bi' : ''}">${s}</td>`; };
      return `<section class="card"><h2>Group ${esc(g.name)} <small class="mut">${x('หลุม 10–18 = Scramble', 'holes 10–18 = scramble')}</small></h2><div class="sc"><table><thead><tr><th>${x('หลุม', 'Hole')}</th>${H.map(i => `<th>${i + 1}</th>`).join('')}<th>${x('รวม', 'Tot')}</th><th>${x('แต้ม', 'Pts')}</th></tr><tr><th>Par</th>${g.pars.map(p => `<th>${p}</th>`).join('')}<th>${g.pars.reduce((a, b) => a + b, 0)}</th><th></th></tr></thead><tbody>${
        g.players.map(p => `<tr><td>${esc(p.name)}</td>${p.holes.map(cell).join('')}<td><b>${p.gross || ''}</b></td><td>${p.pts}</td></tr>`).join('')}</tbody></table></div></section>`; }).join('');
  }
  return ({ sum, ind, team, br, card })[sub]();
}

export function rulesView(L) {
  const x = (th, en) => L === 'th' ? th : en;
  const name = k => k === 'Double+' ? x('Double Bogey ขึ้นไป', 'Double bogey or worse') : k === 'HIO' ? 'Hole in One' : k;
  return `<section class="card why"><h2>${x('กติกา', 'Rules')}</h2><ul>
    <li>${x('<b>หลุม 1–9:</b> ตีของใครของมัน (Individual)', '<b>Holes 1–9:</b> individual stroke play')}</li>
    <li>${x('<b>หลุม 10–18:</b> Team Scramble ทุกคนตี เลือกลูกที่ดีที่สุด บนกรีนใครพัตต์ลงก่อนจบหลุม ทุกคนในทีมได้สกอร์เท่ากัน', '<b>Holes 10–18:</b> team scramble. Everyone hits, the best ball is chosen; on the green the hole ends when anyone holes out. Everyone in the group gets the same score.')}</li>
    <li>${x('<b>System 36:</b> แต้มต่อหลุมจากสกอร์จริง', '<b>System 36:</b> points per hole from the actual score')}<table style="max-width:380px;margin:6px 0"><tbody>${KINDS.map(([k, p]) => `<tr><td>${name(k)}</td><td class="num">${p == null ? x('นับตามสกอร์ (Par 3 = Eagle)', 'by its score (par 3 = eagle)') : `<b>${p}</b> ${x('แต้ม', 'pts')}`}</td></tr>`).join('')}</tbody></table>${x('HDC = 36 − แต้มรวม 18 หลุม (ต่ำสุด 0 ถ้าได้แต้มเกิน 36) · Net = สกอร์รวม − HDC', 'HDC = 36 − total points over 18 holes (never below 0) · Net = gross − HDC')}</li>
    <li>${x('<b>รายบุคคล:</b> Net ต่ำสุดชนะ เรียงรวมทุกคนทุกทีม · เท่ากันตัดที่ HDC น้อยกว่า', '<b>Individual:</b> lowest net wins, all players ranked together · ties go to the lower HDC')}</li>
    <li>${x('<b>รายทีม (อันดับ 1–3):</b> Net เฉลี่ยของสมาชิกในทีม', '<b>Groups (1st–3rd):</b> average net of the members')}</li>
    <li>${x('<b>BP vs SSK:</b> Net เฉลี่ยต่อคนของแต่ละสาขา', '<b>BP vs SSK:</b> average net per player of each branch')}</li>
    <li>${x('<b>Booby:</b> สกอร์จริง (Gross) มากที่สุด', '<b>Booby:</b> highest gross score')}</li>
    <li>${x('<b>Near Pin:</b> Par 3 ทั้ง 4 หลุม (3, 8, 12, 17) · <b>Long Drive:</b> Par 5 ทั้ง 4 หลุม (2, 7, 11, 18)', '<b>Near pin:</b> the four par 3s (3, 8, 12, 17) · <b>Long drive:</b> the four par 5s (2, 7, 11, 18)')}</li>
  </ul></section>`;
}

// ---- performance analysis (perf.js) ----
const YD = 1.0936;
export function perfView(P, L, mode) {
  const x = (th, en) => L === 'th' ? th : en;
  if (!P || !P.players.length) return `<section class="card"><p class="mut">${x('ยังไม่มีสกอร์ให้วิเคราะห์', 'No scores to analyse yet')}</p></section>`;
  const tp = v => v == null ? '-' : sgn(Math.round(v * 100) / 100);
  const n1 = v => v == null ? '-' : v.toFixed(1), pc = v => v == null ? '-' : Math.round(v) + '%', yd = v => v == null ? '-' : Math.round(v * YD);
  // Best value of each column in bold green (lower is better unless `hi`).
  const best = (rows, f, hi) => { const v = rows.map(f).filter(z => z != null); return v.length ? (hi ? Math.max(...v) : Math.min(...v)) : null; };
  const cell = (v, fmt, b) => `<td class="num"${v != null && b != null && Math.abs(v - b) < 1e-9 ? ' style="color:#1b7a3a;font-weight:800"' : ''}>${fmt(v)}</td>`;
  const COLS = [
    [x('±/หลุม', '±/hole'), r => r.toParPH, tp], ['Par 3', r => r.p3, tp], ['Par 4', r => r.p4, tp], ['Par 5', r => r.p5, tp],
    [x('พัตต์/หลุม', 'Putts/hole'), r => r.puttsPH, n1], ['GIR', r => r.girPct, pc, true], [x('โทษ/หลุม', 'Pen/hole'), r => r.penPH, n1],
    [x('เบอร์ดี้-', 'Birdie-'), r => r.birdies, v => v ?? '-', true], [x('ไดรฟ์เฉลี่ย', 'Avg drive'), r => r.drive, yd, true], [x('ไกลสุด', 'Longest'), r => r.longest, yd, true],
  ];
  const table = (rows, first, extra = []) => { const cols = [...extra, ...COLS], B = cols.map(c => best(rows, c[1], c[3]));
    return `<div style="overflow-x:auto"><table style="min-width:760px;font-size:14px"><thead><tr><th>${first}</th>${cols.map(c => `<th class="num">${c[0]}</th>`).join('')}</tr></thead><tbody>${
      rows.map(r => `<tr><td>${r.label}</td>${cols.map((c, k) => cell(c[1](r), c[2], B[k])).join('')}</tr>`).join('')}</tbody></table></div>`; };
  const note = `<p class="mut">${x('±/หลุม, Par 3/4/5, พัตต์, GIR และโทษ คิดจากหลุม 1–9 (ตีเดี่ยว) · ไดรฟ์จากคนที่เลือกโหมดบันทึกช็อต (หลา) · ตัวเขียว = ดีที่สุด', '±/hole, par 3/4/5, putts, GIR and penalties use holes 1–9 (individual) · drives come from players who record shots (yards) · green = best')}</p>`;
  if (mode === 'ind') {
    const rows = P.players.slice().sort((a, b) => (a.toParPH ?? 99) - (b.toParPH ?? 99)).map(p => ({ ...p, label: `${esc(p.name)} ${tag(p.branch)} <span class="mut">${esc(p.group)}</span>` }));
    const pick = (f, hi, fmt, lab) => { const r = P.players.filter(p => f(p) != null && p.holes).sort((a, b) => hi ? f(b) - f(a) : f(a) - f(b))[0]; return r ? `<div><small>${lab}</small><b>${esc(r.name)}</b><small>${fmt(f(r))}</small></div>` : ''; };
    return `<section class="card"><h2>${x('ไฮไลต์', 'Highlights')}</h2><div class="pz">
      ${pick(p => p.puttsPH, false, v => x(`${n1(v)} พัตต์/หลุม`, `${n1(v)} putts/hole`), x('🎯 พัตต์น้อยสุด', '🎯 Fewest putts'))}
      ${pick(p => p.girPct, true, v => `GIR ${pc(v)}`, x('🟢 ออนกรีนตามเรกูเลชั่นมากสุด', '🟢 Most greens in regulation'))}
      ${pick(p => p.birdies, true, v => x(`${v} หลุม`, `${v} holes`), x('🐦 เบอร์ดี้มากสุด (หลุม 1–9)', '🐦 Most birdies (holes 1–9)'))}
      ${pick(p => p.p3, false, tp, x('⛳ เก่ง Par 3 สุด', '⛳ Best on par 3s'))}
      ${pick(p => p.p5, false, tp, x('💪 เก่ง Par 5 สุด', '💪 Best on par 5s'))}
      ${pick(p => p.longest, true, v => `${yd(v)} ${x('หลา', 'yd')}`, x('💥 ไดรฟ์ไกลสุด (ที่บันทึก)', '💥 Longest recorded drive'))}
    </div></section><section class="card"><h2>${x('รายบุคคล', 'Individual')}</h2>${table(rows, x('ชื่อ', 'Name'))}${note}</section>`;
  }
  if (mode === 'team') {
    const rows = P.groups.map(g => ({ ...g, label: `Group ${esc(g.name)}` }));
    const scr = [[x('Scramble ±', 'Scramble ±'), r => r.scrHoles ? r.scrToPar : null, tp], [x('เบอร์ดี้ทีม', 'Team birdies'), r => r.scrHoles ? r.scrBirdies : null, v => v ?? '-', true]];
    return `<section class="card"><h2>${x('รายทีม', 'Groups')}</h2>${table(rows, x('ทีม', 'Group'), scr)}<p class="mut">${x('Scramble = สกอร์ทีมหลุม 10–18 เทียบพาร์ · คอลัมน์อื่นเป็นค่าเฉลี่ยของสมาชิก หลุม 1–9', 'Scramble = team score on holes 10–18 to par · other columns average the members on holes 1–9')}</p></section>`;
  }
  if (mode === 'br') {
    const B = P.branches; if (B.length < 2) return `<section class="card"><p class="mut">${x('ยังมีข้อมูลไม่ครบทั้งสองสาขา', 'Not enough data for both branches yet')}</p></section>`;
    const R = [[x('Net เฉลี่ย เทียบพาร์ (System 36)', 'Average net to par (System 36)'), b => b.netToPar, v => v == null ? '-' : sgn(Math.round(v * 100) / 100)], [x('±/หลุม (หลุม 1–9)', '±/hole (holes 1–9)'), b => b.toParPH, tp], ['Par 3', b => b.p3, tp], ['Par 4', b => b.p4, tp], ['Par 5', b => b.p5, tp],
      [x('พัตต์/หลุม', 'Putts/hole'), b => b.puttsPH, n1], ['GIR', b => b.girPct, pc, true], [x('โทษ/หลุม', 'Penalties/hole'), b => b.penPH, n1], [x('ไดรฟ์เฉลี่ย (หลา)', 'Average drive (yd)'), b => b.drive, yd, true]];
    return `<section class="card"><h2>BP vs SSK</h2><table><thead><tr><th></th>${B.map(b => `<th class="num">${tag(b.name)} <span class="mut">${b.n}</span></th>`).join('')}</tr></thead><tbody>${
      R.map(([lab, f, fmt, hi]) => { const v = B.map(f), ok = v.every(z => z != null) && fmt(v[0]) !== fmt(v[1]), w = ok ? ((hi ? v[0] > v[1] : v[0] < v[1]) ? 0 : 1) : -1;
        return `<tr><td>${lab}</td>${v.map((z, k) => `<td class="num"${k === w ? ' style="color:#1b7a3a;font-weight:800"' : ''}>${fmt(z)}${k === w ? ' ✓' : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
      <p class="mut">${x('ค่าเฉลี่ยต่อคน จึงเทียบได้แม้จำนวนคนไม่เท่ากัน · ✓ = ฝั่งที่ดีกว่า', 'Averages per player, so the branches compare fairly despite different sizes · ✓ = better side')}</p></section>`;
  }
  const H = P.holes.filter(h => h.n), rank = H.slice().sort((a, b) => b.avg - a.avg).map(h => h.i);
  return `<section class="card"><h2>${x('ความยากของแต่ละหลุม', 'Hole difficulty')}</h2><table><thead><tr><th>${x('หลุม', 'Hole')}</th><th class="num">Par</th><th class="num">${x('เฉลี่ย ±', 'Avg ±')}</th><th class="num">${x('เบอร์ดี้-', 'Birdie-')}</th><th class="num">${x('ดับเบิล+', 'Double+')}</th><th class="num">${x('ยากอันดับ', 'Hardest #')}</th></tr></thead><tbody>${
    H.map(h => `<tr><td>${h.i + 1}${h.i >= OUT_ ? ' <span class="mut">S</span>' : ''}</td><td class="num">${h.par}</td><td class="num"><b>${tp(h.avg)}</b></td><td class="num">${h.birdies}</td><td class="num">${h.doubles}</td><td class="num">${rank.indexOf(h.i) + 1}</td></tr>`).join('')
  }</tbody></table><p class="mut">${x('หลุม 1–9 จากทุกคน · หลุม 10–18 (S) จากสกอร์ Scramble ของแต่ละทีม', 'Holes 1–9 from every player · holes 10–18 (S) from each group\'s scramble score')}</p></section>`;
}
const OUT_ = 9;
