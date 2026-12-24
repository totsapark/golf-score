// เกมเสริม: Olympic และ Best one / Best two + สรุปเงินสุทธิของทุกเกม — คำนวณล้วน ไม่แตะหน้าจอหรือฐานข้อมูล
import { players, watchers, nHoles, par, ent, score, net, hasHC, holeMoney, lunchHeads, kinCap } from './golf.js';

const arr = v => Array.isArray(v) ? v.filter(Boolean) : Object.values(v || {}).filter(Boolean);
const settleOf = v => v === 'pot' ? 'pot' : 'direct';
const capOf = v => Math.max(0, +v || 0);
/* เพดานเงินที่ต้องจ่ายต่อคน (0 = ไม่จำกัด)
 * คนที่เสียเกินเพดาน จ่ายแค่เพดาน · ยอดที่ลดลงหักจากคนที่ได้ตามสัดส่วน (ยอดรวมยังเป็นศูนย์ จ่ายกันลงตัว) */
export function capNet(netv, cap) {
  if (!cap) return { net: netv, capped: [] };
  const ids = Object.keys(netv), lossRaw = ids.reduce((s, id) => s + Math.max(0, -netv[id]), 0), out = {}, capped = [];
  ids.forEach(id => { const v = netv[id]; if (v < -cap) { out[id] = -cap; capped.push(id); } else out[id] = v; });
  const loss = ids.reduce((s, id) => s + Math.max(0, -out[id]), 0), k = lossRaw ? loss / lossRaw : 1;
  ids.forEach(id => { if (out[id] > 0) out[id] = Math.round(out[id] * k * 100) / 100; });
  return { net: out, capped };
}

/* ---------- Olympic ----------
 * หลุมไหนมีคนลงด้วย 1 พัตต์ (หรือชิพลง) → ได้แต้มตามอันดับความไกลของลูกบนกรีน (เทียบกับทุกคนในหลุม)
 * แต้ม = n + 1 − อันดับ (n = จำนวนผู้เล่น: ไกลสุดได้ n) · ชิพลงได้ n · ทำเบอร์ดี้ขึ้นไป แต้มคูณ mul (ค่าเริ่มต้น ×2)
 * จบรอบคิดเงินตามส่วนต่างแต้ม: ทุกคู่จ่ายกัน (แต้มต่างกัน × บาทต่อแต้ม)
 * (ข้อมูลเก่าที่ใส่เป็นระยะฟุต pd ยังคิดได้: เรียงจากไกลไปใกล้)
 */
export function olyCfg(G) { const o = G.meta?.oly || {}; return { on: !!o.on, rate: +o.rate || 0, mul: +o.mul || 2, settle: settleOf(o.settle), cap: capOf(o.cap) }; }
export function olyHole(G, i) {
  const c = olyCfg(G), n = players(G).length, p = par(G, i);
  const q = players(G).map(pl => ({ id: pl.id, e: ent(G, pl.id, i), sc: score(G, pl.id, i) })).filter(x => x.e && x.sc != null && x.e.putt <= 1);
  const legacy = q.filter(x => x.e.putt === 1 && !(+x.e.or > 0) && +x.e.pd > 0).sort((a, b) => b.e.pd - a.e.pd);
  return q.map(x => {
    const chip = x.e.putt === 0, rank = chip ? 1 : +x.e.or > 0 ? +x.e.or : +x.e.pd > 0 ? legacy.findIndex(y => +y.e.pd === +x.e.pd) + 1 : null;
    const base = rank ? Math.max(1, n + 1 - rank) : 1, bird = x.sc <= p - 1;
    return { id: x.id, rank, chip, base, bird, pts: base * (bird ? c.mul : 1), missing: !rank };
  }).sort((a, b) => b.pts - a.pts);
}
export function olympic(G) {
  const c = olyCfg(G), ps = players(G), n = ps.length, pts = {}, ones = {}, birds = {}, holes = [];
  ps.forEach(p => { pts[p.id] = 0; ones[p.id] = 0; birds[p.id] = 0; });
  let missing = 0;
  for (let i = 0; i < nHoles(G); i++) {
    const h = olyHole(G, i); holes.push(h);
    h.forEach(x => { pts[x.id] += x.pts; ones[x.id]++; if (x.bird) birds[x.id]++; if (x.missing) missing++; });
  }
  const total = Object.values(pts).reduce((a, b) => a + b, 0), netv = {};
  ps.forEach(p => { netv[p.id] = c.rate * (n * pts[p.id] - total); });
  const cp = capNet(netv, c.cap);
  return { cfg: c, pts, ones, birds, holes, net: cp.net, raw: netv, capped: cp.capped, missing };
}

/* ---------- Best one / Best two ----------
 * แบ่งทีม A / B (ในก๊วนเดียวมีได้หลายคู่) · ทุกหลุม Best one = สกอร์ดีสุดของทีมชนกัน, Best two = สกอร์ดีสุด 2 คนรวมกันชนกัน
 * นับหลุมที่ชนะ จบรอบทีมที่ชนะมากกว่าได้เงิน: ต่างกันกี่หลุม × เงินต่อหลุม (คนในทีมแพ้จ่ายคนละเท่านี้ ทีมชนะหารกันเท่าๆ กัน)
 */
export function bestCfg(G) {
  const b = G.meta?.best || {};
  return { on: !!b.on, one: +b.one || 0, two: +b.two || 0, by: b.by === 'net' ? 'net' : 'gross', settle: settleOf(b.settle), cap: capOf(b.cap),
    matches: arr(b.matches).map(m => ({ a: arr(m.a), b: arr(m.b) })) };
}
export function validMatches(G) {
  const ids = new Set(players(G).map(p => p.id));
  return bestCfg(G).matches.map(m => ({ a: m.a.filter(id => ids.has(id)), b: m.b.filter(id => ids.has(id)) })).filter(m => m.a.length && m.b.length);
}
function teamScore(G, ids, i, k, by) {
  const v = ids.map(id => by === 'net' && hasHC(G) ? net(G, id, i) : score(G, id, i));
  if (v.length < k || v.some(x => x == null)) return null;
  return v.sort((a, b) => a - b).slice(0, k).reduce((a, b) => a + b, 0);
}
export function bestHole(G, m, i, k) {
  const by = bestCfg(G).by, sa = teamScore(G, m.a, i, k, by), sb = teamScore(G, m.b, i, k, by);
  if (sa == null || sb == null) return null;
  return { sa, sb, w: sa < sb ? 'a' : sb < sa ? 'b' : 't' };
}
export function bestMatch(G, m) {
  const c = bestCfg(G), res = { a: m.a, b: m.b, net: {} };
  [...m.a, ...m.b].forEach(id => { res.net[id] = 0; });
  [['one', 1, c.one], ['two', 2, c.two]].forEach(([key, k, amt]) => {
    const r = { a: 0, b: 0, t: 0, played: 0, amt, on: amt > 0 && (k === 1 || (m.a.length >= 2 && m.b.length >= 2)) };
    for (let i = 0; i < nHoles(G); i++) { const h = bestHole(G, m, i, k); if (!h) continue; r.played++; r[h.w]++; }
    r.diff = r.a - r.b;
    if (r.on && r.diff) {
      const [W, L] = r.diff > 0 ? [m.a, m.b] : [m.b, m.a], d = Math.abs(r.diff);
      L.forEach(id => { res.net[id] -= d * amt; });
      W.forEach(id => { res.net[id] += d * amt * L.length / W.length; });
    }
    res[key] = r;
  });
  return res;
}
export function best(G) {
  const c = bestCfg(G), ms = validMatches(G).map(m => bestMatch(G, m)), netv = {};
  players(G).forEach(p => { netv[p.id] = 0; });
  ms.forEach(m => Object.entries(m.net).forEach(([id, v]) => { netv[id] = (netv[id] || 0) + v; }));
  const cp = capNet(netv, c.cap);
  return { cfg: c, matches: ms, net: cp.net, raw: netv, capped: cp.capped };
}

/* ---------- สรุปเงินสุทธิ ----------
 * กินตัง → เข้ากองกลาง (เกินเพดานจ่ายแค่เพดาน) · Olympic / Best: แบบ "จ่ายกันเอง" = ได้/เสียตามยอด, แบบ "เข้ากองกลาง" = คนที่ติดลบจ่ายเข้ากอง
 * ค่าข้าว: หักกองกลางก่อน ขาดเท่าไหร่หารคนกินข้าว (ผู้เล่น + ผู้ชมที่ร่วม)
 * สุทธิ = จ่ายเข้ากอง + ค่าข้าวส่วนที่ขาด − เงินที่ได้จากเกมแบบจ่ายกันเอง (บวก = ต้องจ่าย, ลบ = ได้รับ)
 */
export function settlement(G) {
  const O = olympic(G), B = best(G), ps = players(G), per = {};
  ps.forEach(p => { per[p.id] = { kin: 0, oly: O.cfg.on ? O.net[p.id] : 0, best: B.cfg.on ? B.net[p.id] || 0 : 0, potIn: 0, direct: 0 }; });
  for (let i = 0; i < nHoles(G); i++) Object.entries(holeMoney(G, i).pay).forEach(([id, v]) => { if (per[id]) per[id].kin += v; });
  const kc = kinCap(G); ps.forEach(p => { const r = per[p.id]; r.kinRaw = r.kin; if (kc && r.kin > kc) r.kin = kc; });
  ps.forEach(p => {
    const r = per[p.id]; r.potIn = r.kin;
    [['oly', O.cfg], ['best', B.cfg]].forEach(([k, c]) => { if (!c.on) return; if (c.settle === 'pot') r.potIn += Math.max(0, -r[k]); else r.direct += r[k]; });
  });
  const pot = ps.reduce((s, p) => s + per[p.id].potIn, 0), bill = +G.meta?.lunch || 0, heads = lunchHeads(G);
  const extra = bill > pot && heads ? Math.ceil((bill - pot) / heads) : 0, left = bill && pot > bill ? pot - bill : 0;
  ps.forEach(p => { const r = per[p.id]; r.lunch = extra; r.total = Math.round(r.potIn + extra - r.direct); });
  const wl = watchers(G).filter(w => w.lunch !== false).map(w => ({ id: w.id, name: w.name, lunch: extra, total: extra }));
  return { per, watchers: wl, pot, bill, heads, extra, left, oly: O, best: B };
}
