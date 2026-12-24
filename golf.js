// คำนวณสกอร์ / เงิน / สถิติ จากข้อมูลก๊วน (G) — ไม่มีการแตะ UI หรือฐานข้อมูล
export const PEN = [['lost', '🌳', 'ป่า/หาย', 1], ['water', '💧', 'ตกน้ำ', 1], ['ob', '🚫', 'OB', 1], ['bunker', '🏖️', 'บังเกอร์', 0]];
// ประเภทสกอร์ (แบบนาฬิกา Garmin): HIO, Albatross, Eagle, Birdie, Par, Bogey, Double, Worst (+3 ขึ้นไป)
export const DIST = [['HIO', '#6a1b9a', '#fff'], ['Albatross', '#880e4f', '#fff'], ['Eagle', '#b71c1c', '#fff'], ['Birdie', '#e57373', '#1c2b1c'], ['Par', '#cfd8dc', '#1c2b1c'], ['Bogey', '#90caf9', '#1c2b1c'], ['Double', '#42a5f5', '#1c2b1c'], ['Worst', '#1565c0', '#fff']];
export function distIdx(sc, p) { if (sc === 1) return 0; const d = sc - p; return d <= -3 ? 1 : d === -2 ? 2 : d === -1 ? 3 : d === 0 ? 4 : d === 1 ? 5 : d === 2 ? 6 : 7; }
export const hk = i => 'h' + i;

export function nHoles(G) { return +G.meta?.holes || 18; }
const allP = G => Object.entries(G.players || {}).map(([id, p]) => ({ id, ...p })).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
// ผู้เล่น = คนที่ตีจริง (จดสกอร์ / นับอันดับ / กินตัง) · ผู้ชม (role: 'watch') = ดูและลุ้นอย่างเดียว
export function players(G) { return allP(G).filter(p => p.role !== 'watch'); }
export function watchers(G) { return allP(G).filter(p => p.role === 'watch'); }
export function isWatcher(G, pid) { return G.players?.[pid]?.role === 'watch'; }
// จำนวนคนหารค่าข้าว: ผู้เล่นทุกคน + ผู้ชมที่ร่วมกินข้าว (ค่าเริ่มต้น: ร่วม)
export function lunchHeads(G) { return players(G).length + watchers(G).filter(w => w.lunch !== false).length; }
export function par(G, i) { return +(G.holes?.[hk(i)]?.par) || 4; }
export function si(G, i) { return +(G.holes?.[hk(i)]?.si) || 0; }
export function totalPar(G) { let t = 0; for (let i = 0; i < nHoles(G); i++) t += par(G, i); return t; }
export function ent(G, pid, i) { return G.scores?.[pid]?.[hk(i)] || null; }
export function penOf(e) { return e ? (e.lost || 0) + (e.water || 0) + (e.ob || 0) : 0; }
// ลูกโทษ: แบบนาฬิกากอล์ฟ = "ตีถึงออน" นับรวมลูกโทษไว้แล้ว (ก๊วนตั้งแต่ 29 พ.ย. 2569 เป็นต้นไป)
// ก๊วนที่สร้างก่อนวันนั้น: ลูกโทษบวกเพิ่มแยกจากออน เพื่อไม่ให้สกอร์รอบที่เล่นไปแล้วเปลี่ยน
const PEN_IN_FROM = Date.UTC(2026, 10, 28, 17, 0); // 29 พ.ย. 2569 00:00 เวลาไทย
export function penIn(G) { const v = G.meta?.penIn; return v != null ? !!v : (+G.meta?.createdAt || 0) >= PEN_IN_FROM; }
export function onTotal(G, e) { return e.on + (penIn(G) ? 0 : penOf(e)); }      // ตีถึงออน รวมลูกโทษ
export function onPlay(G, e) { return onTotal(G, e) - penOf(e); }                // ตีถึงออน ไม่รวมลูกโทษ
export function score(G, pid, i) { const e = ent(G, pid, i); return e && e.on != null && e.putt != null ? onTotal(G, e) + e.putt : null; }
export function gir(G, pid, i) { const e = ent(G, pid, i); return !!(e && e.on != null && onTotal(G, e) <= par(G, i) - 2); }
export function hasHC(G) { return players(G).some(p => +p.hc); }
function hcOrder(G) { const a = []; for (let i = 0; i < nHoles(G); i++) a.push(i); return a.sort((x, y) => (si(G, x) || 99) - (si(G, y) || 99) || x - y); }
export function hStrokes(G, pid, i) {
  const hc = Math.max(0, Math.min(54, Math.round(+G.players?.[pid]?.hc || 0))); if (!hc) return 0;
  const N = nHoles(G), rank = hcOrder(G).indexOf(i) + 1; return Math.floor(hc / N) + (rank <= hc % N ? 1 : 0);
}
export function net(G, pid, i) { const s = score(G, pid, i); return s == null ? null : s - hStrokes(G, pid, i); }
export function metric(G, pid, i) { return G.meta?.moneyBy === 'net' && hasHC(G) ? net(G, pid, i) : score(G, pid, i); }
export function holeDone(G, i) { const ps = players(G); return ps.length > 0 && ps.every(p => score(G, p.id, i) != null); }
export function thru(G, pid) { let c = 0; for (let i = 0; i < nHoles(G); i++) if (score(G, pid, i) != null) c++; return c; }
export function label(sc, p) {
  if (sc == null) return ['', '']; if (sc === 1) return ['Hole in One!', 'b-eagle']; const d = sc - p;
  return d <= -3 ? ['Albatross', 'b-eagle'] : d === -2 ? ['Eagle', 'b-eagle'] : d === -1 ? ['Birdie', 'b-birdie'] : d === 0 ? ['Par', 'b-par'] : d === 1 ? ['Bogey', 'b-bogey'] : d === 2 ? ['Double', 'b-dbl'] : ['+' + d, 'b-worse'];
}
export function fd(d) { if (d == null || isNaN(d)) return '-'; const r = Math.round(d * 10) / 10; return r === 0 ? 'E' : (r > 0 ? '+' : '') + r; }
export function pc(a, b) { return b ? Math.round(a / b * 100) + '%' : '-'; }
export function av(a, b, dp = 1) { return b ? (a / b).toFixed(dp) : '-'; }
// เปิด/ปิดกินตัง (ค่าเริ่มต้น: เปิด)
export function moneyOn(G) { return G.meta?.money !== false; }
// จำนวนคนซวย: L = อันดับท้ายที่เสียทุกหลุม (สุดท้าย, รองสุดท้าย, ...), R = จำนวนอันดับที่สุ่มเพิ่ม
// ก๊วนเก่าไม่มี nLast/nRand → แปลงจากรูปแบบเดิม (last2 = 2 ท้าย + สุ่ม 1, rand3 = สุ่ม 3)
export const MAXP = 20;
export function moneyCfg(G) {
  const m = G.meta || {}, old = m.moneyMode === 'last2';
  const L = m.nLast != null ? +m.nLast || 0 : old ? 2 : 0, R = m.nRand != null ? +m.nRand || 0 : old ? 1 : 3;
  return { L: Math.max(0, Math.min(MAXP - 1, L)), R: Math.max(0, Math.min(MAXP, R)) };
}
// ช่องเงิน: amounts[0..L-1] = อันดับท้าย, amounts[L..L+R-1] = สุ่มครั้งที่ 1..R
export function amounts(G) { const { L, R } = moneyCfg(G), a = G.meta?.amounts || [30, 20, 10]; return Array.from({ length: Math.max(1, L + R) }, (_, k) => +(a[k] ?? a[a.length - 1] ?? 10) || 0); }
// เพดานเงินสุ่มซวยต่อคนต่อรอบ (0 = ไม่จำกัด)
export function kinCap(G) { return Math.max(0, +G.meta?.kinCap || 0); }

function hsh(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
// เรียงอันดับของหลุม (ใช้กติกาเสมอ: all = เสมอเสียทุกคน, putt = ตัดด้วยพัตต์, one = สุ่มคงที่ 1 คน)
export function holeOrder(G, i) {
  const t = G.meta?.tieRule || 'all', code = G.meta?.code || '';
  return players(G).map(p => {
    const sc = metric(G, p.id, i), pt = ent(G, p.id, i)?.putt ?? 0;
    return { id: p.id, sc, k: t === 'putt' ? sc + '|' + pt : t === 'one' ? p.id : String(sc), t: t === 'putt' ? pt : t === 'one' ? hsh(code + i + p.id) : 0 };
  }).filter(x => x.sc != null).sort((a, b) => a.sc - b.sc || a.t - b.t);
}
// รูปแบบ (ไว้แสดงผล): last = มีอันดับท้ายเสียประจำ, rand = สุ่มอย่างเดียว
export function moneyMode(G) { return moneyCfg(G).L ? 'last2' : 'rand3'; }
// สุ่มอันดับ (ไม่ซ้ำ) จาก 1..n
export function makePicks(n, k = 3) {
  k = Math.min(k, n); const arr = Array.from({ length: n }, (_, j) => j + 1), out = [];
  const rnd = m => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % m; };
  for (let j = 0; j < k; j++) out.push(arr.splice(rnd(arr.length), 1)[0]);
  return out;
}
export function drawPicks(G, n) { return makePicks(n, moneyCfg(G).R); }
// ผลสุ่มของหลุม เก็บจำนวนอันดับท้าย L ไว้ด้วย (เปลี่ยนตั้งค่ากลางรอบ หลุมที่สุ่มไปแล้วไม่เปลี่ยน)
export function newDraw(G, n) { const L = moneyCfg(G).L; return { picks: drawPicks(G, n), L, mode: L ? 'last2' : 'rand3', t: Date.now() }; }
function drawL(G, D) {
  if (D.L != null) return +D.L || 0;
  if (D.mode) return D.mode === 'last2' ? 2 : 0;
  return (D.picks || []).length > 1 ? 0 : moneyCfg(G).L; // ผลสุ่มรุ่นแรกสุด
}
// เงินของหลุม
// อันดับท้าย: สุดท้ายจ่าย amounts[0], รองสุดท้าย amounts[1], ... (เสมอกันจนโดนหลายช่อง จ่ายยอดสูงสุดครั้งเดียว)
// สุ่ม: อันดับที่สุ่มได้ครั้งที่ k จ่าย amounts[L+k] เพิ่มจากอันดับท้าย (โดนสุ่มหลายครั้งเพราะเสมอ จ่ายยอดสูงสุดครั้งเดียว)
export function holeMoney(G, i) {
  const D = moneyOn(G) ? G.draws?.[hk(i)] : null;
  const res = { pay: {}, hits: [], done: holeDone(G, i), picks: D ? D.picks || [] : null, L: D ? drawL(G, D) : moneyCfg(G).L };
  res.mode = res.L ? 'last2' : 'rand3';
  if (!res.done || !D) return res;
  const ord = holeOrder(G, i), am = amounts(G), n = ord.length, L = res.L, C = moneyCfg(G);
  // เงินตามบทบาทจากตั้งค่าปัจจุบัน (หลุมที่สุ่มตอนตั้งจำนวนต่างจากนี้ ใช้ช่องที่ใกล้ที่สุด)
  // ผลสุ่มรุ่นก่อนที่ไม่ได้เก็บ L ไว้ ใช้ช่องเงินตามตำแหน่งแบบเดิม
  const pos = D.L == null, at = x => +(am[x] ?? am[am.length - 1]) || 0;
  const lastAmt = j => at(pos ? j : Math.min(j, Math.max(0, C.L - 1))), randAmt = k => at(pos ? L + k : C.L + Math.min(k, Math.max(0, C.R - 1)));
  const group = r => { const key = ord[r - 1].k; return ord.filter(y => y.k === key).map(y => y.id); };
  if (n < 2) return res;
  const fixed = {}, rnd = {};
  for (let j = 0; j < L; j++) {
    const r = n - j; if (r < 1) break; const who = group(r), a = lastAmt(j);
    if (!res.hits.some(h => h.kind === 'last' && h.who.join() === who.join())) res.hits.push({ rank: r, amount: a, who, kind: 'last', j });
    who.forEach(id => { fixed[id] = Math.max(fixed[id] || 0, a); });
  }
  res.picks.forEach((r, k) => {
    if (r > n) return; const who = group(r), a = randAmt(k);
    res.hits.push({ rank: r, amount: a, who, kind: 'rand', k });
    who.forEach(id => { rnd[id] = Math.max(rnd[id] || 0, a); });
  });
  [fixed, rnd].forEach(o => Object.entries(o).forEach(([id, v]) => { res.pay[id] = (res.pay[id] || 0) + v; }));
  return res;
}
// ยอดสุ่มซวยของคนนี้จนถึงหลุม i (รวม) หลังใช้เพดาน → { raw, paid, capped }
export function kinTotal(G, pid, upto = nHoles(G) - 1) {
  let raw = 0; for (let i = 0; i <= upto; i++) raw += holeMoney(G, i).pay[pid] || 0;
  const c = kinCap(G), paid = c ? Math.min(raw, c) : raw; return { raw, paid, capped: paid < raw };
}
export function stats(G, pid) {
  let gross = 0, pr = 0, putts = 0, n = 0, g = 0, st = 0, l = 0, r = 0, money = 0, ags = 0, nt = 0;
  const N = nHoles(G);
  for (let i = 0; i < N; i++) {
    const sc = score(G, pid, i), e = ent(G, pid, i);
    if (sc != null) { gross += sc; pr += par(G, i); putts += e.putt; n++; nt += net(G, pid, i); if (gir(G, pid, i)) g++; ags += Math.min(sc, par(G, i) + 5); }
    if (e?.tee === 's') st++; if (e?.tee === 'l') l++; if (e?.tee === 'r') r++;
    money += holeMoney(G, i).pay[pid] || 0;
  }
  const moneyRaw = money; if (kinCap(G)) money = Math.min(money, kinCap(G));
  const tp = totalPar(G), cr0 = +G.meta?.cr, sl = +G.meta?.slope || 113;
  let hcp = null, ch = null;
  if (n) {
    const cr = cr0 ? cr0 * pr / tp : pr;
    let d = (113 / sl) * (ags - cr) * (18 / n); d = Math.max(-10, Math.min(54, d)); hcp = Math.round(d * 10) / 10;
    ch = Math.round(hcp * (N == 9 ? 0.5 : 1) * sl / 113 + ((cr0 || tp) - tp));
  }
  return { gross, par: pr, putts, n, g, st, l, r, money, moneyRaw, hcp, ch, net: nt };
}
export function more(G, pid) {
  const o = { dist: [0, 0, 0, 0, 0, 0, 0, 0], pt: { 3: [0, 0, 0], 4: [0, 0, 0], 5: [0, 0, 0] }, out: [0, 0, 0], inn: [0, 0, 0], one: 0, three: 0, chip: 0, gPutt: 0,
    scrO: 0, scrN: 0, bbO: 0, bbN: 0, fw: { n: 0, hit: 0, hitD: 0, missD: 0 }, best: null, worst: null, streak: 0, hits: 0,
    lost: 0, water: 0, ob: 0, bunker: 0, pen: 0, sandN: 0, sandO: 0 };
  let cur = 0, prevBad = false;
  for (let i = 0; i < nHoles(G); i++) {
    if (holeMoney(G, i).pay[pid]) o.hits++;
    const e = ent(G, pid, i);
    if (e) { o.lost += e.lost || 0; o.water += e.water || 0; o.ob += e.ob || 0; o.bunker += e.bunker || 0; o.pen += penOf(e); }
    const sc = score(G, pid, i); if (sc == null) { cur = 0; prevBad = false; continue; }
    const p = par(G, i), d = sc - p;
    o.dist[distIdx(sc, p)]++;
    const b = o.pt[p >= 5 ? 5 : p]; b[0]++; b[1] += sc; b[2] += p;
    const hf = i < 9 ? o.out : o.inn; hf[0]++; hf[1] += sc; hf[2] += p;
    if (e.putt === 1) o.one++; if (e.putt >= 3) o.three++; if (e.putt === 0) o.chip++;
    if (gir(G, pid, i)) o.gPutt += e.putt; else { o.scrN++; if (d <= 0) o.scrO++; }
    if (e.bunker) { o.sandN++; if (d <= 0) o.sandO++; }
    if (prevBad) { o.bbN++; if (d <= 0) o.bbO++; } prevBad = d >= 1;
    if (p >= 4 && e.tee) { o.fw.n++; if (e.tee === 's') { o.fw.hit++; o.fw.hitD += d; } else o.fw.missD += d; }
    cur = d <= 0 ? cur + 1 : 0; o.streak = Math.max(o.streak, cur);
    if (!o.best || d < o.best.d) o.best = { i, d, sc }; if (!o.worst || d > o.worst.d) o.worst = { i, d, sc };
  }
  return o;
}
export function awards(G, list) {
  const L = list.filter(x => x.s.n > 0), A = [];
  function pick(icon, title, val, fmt, better, cond) {
    const c = L.filter(x => cond ? cond(x) : true); if (!c.length) return;
    const vals = c.map(val), bv = better === 'min' ? Math.min(...vals) : Math.max(...vals);
    A.push({ icon, title, names: c.filter((x, k) => vals[k] === bv).map(x => x.p.name), v: fmt(bv) });
  }
  pick('🏆', 'แชมป์ Gross', x => x.s.gross - x.s.par, v => fd(v), 'min');
  if (hasHC(G)) pick('🥇', 'แชมป์ Net', x => x.s.net - x.s.par, v => fd(v), 'min');
  pick('🎯', 'ราชาพัตต์', x => x.s.putts / x.s.n, v => v.toFixed(2) + ' พัตต์/หลุม', 'min');
  pick('🟢', 'เทพ GIR', x => x.s.g / x.s.n, v => Math.round(v * 100) + '%', 'max', x => x.s.g > 0);
  pick('🏌️', 'ไดรฟ์ตรงสุด', x => x.m.fw.hit / x.m.fw.n, v => Math.round(v * 100) + '% ลงแฟร์เวย์', 'max', x => x.m.fw.n > 0 && x.m.fw.hit > 0);
  const under = x => x.m.dist[0] + x.m.dist[1] + x.m.dist[2] + x.m.dist[3]; pick('🐦', 'นักล่าเบอร์ดี้', under, v => v + ' หลุม', 'max', x => under(x) > 0);
  pick('🔥', 'ฟอร์มนิ่งสุด', x => x.m.streak, v => 'พาร์หรือดีกว่าติดกัน ' + v + ' หลุม', 'max', x => x.m.streak >= 2);
  pick('🛟', 'สายเซฟพาร์', x => x.m.scrO / x.m.scrN, v => 'Scrambling ' + Math.round(v * 100) + '%', 'max', x => x.m.scrN > 0 && x.m.scrO > 0);
  pick('🌳', 'นักสำรวจป่า', x => x.m.lost, v => 'หาลูกไม่เจอ ' + v + ' ครั้ง', 'max', x => x.m.lost > 0);
  pick('💧', 'นักดำน้ำ', x => x.m.water, v => 'ตกน้ำ ' + v + ' ครั้ง', 'max', x => x.m.water > 0);
  pick('🚫', 'ราชา OB', x => x.m.ob, v => 'OB ' + v + ' ครั้ง', 'max', x => x.m.ob > 0);
  pick('🏖️', 'ขาประจำบังเกอร์', x => x.m.bunker, v => v + ' ครั้ง', 'max', x => x.m.bunker > 0);
  pick('🎲', 'ดวงซวยประจำก๊วน', x => x.m.hits, v => 'เสียเงิน ' + v + ' หลุม', 'max', x => x.m.hits > 0);
  pick('💸', 'ATM ประจำก๊วน', x => x.s.money, v => v + ' บาท', 'max', x => x.s.money > 0);
  return A;
}

// WHS Handicap Index: จำนวนรอบ → ใช้กี่รอบที่ดีที่สุด, ปรับค่า
const WHS = [[3, 1, -2], [4, 1, -1], [5, 1, 0], [6, 2, -1], [8, 2, 0], [11, 3, 0], [14, 4, 0], [16, 5, 0], [18, 6, 0], [19, 7, 0], [20, 8, 0]];
export function hIndex(diffs) {
  const d = diffs.slice(-20), n = d.length; if (n < 3) return null;
  const row = WHS.find(r => n <= r[0]), best = [...d].sort((a, b) => a - b).slice(0, row[1]);
  return Math.round((best.reduce((a, b) => a + b, 0) / best.length + row[2]) * 10) / 10;
}

// ระยะทางบนพื้นโลก (เมตร)
export function dist(a, b) {
  if (!a || !b) return null;
  const R = 6371000, t = Math.PI / 180, dLat = (b[0] - a[0]) * t, dLng = (b[1] - a[1]) * t;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
