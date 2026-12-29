// FSPT Golf 2027 results from the groups' ordinary Golf Live rooms.
// Format: holes 1-9 individual stroke play; holes 10-18 team scramble, where every member of a group gets the team's score.
// Ranking: System 36 net on those actual scores, with extra points under par (albatross 5, eagle 4, birdie 3,
// par 2, bogey 1, worse 0; a hole in one counts by its score, so on a par 3 it is an eagle); HDC = 36 - points, never below 0; net = gross - HDC. Ties: lower HDC ranks higher. Groups and branches rank by their members' average net.
import * as K from '../golf.js';

export const OUT = 9; // hole index where the scramble starts (hole 10)
// Score types from best to worst, with their points.
export const KINDS = [['HIO', null], ['Albatross', 5], ['Eagle', 4], ['Birdie', 3], ['Par', 2], ['Bogey', 1], ['Double+', 0]];
export const kind = (s, par) => s === 1 ? 0 : Math.min(6, Math.max(1, s - par + 4));
export const pts = (s, par) => Math.max(0, Math.min(5, 2 + par - s));

// Team score on a scramble hole: the value most members entered (one entry is enough, so the captain can enter it alone);
// on a tie between different values, the lower one. `conflict` lists holes where members entered different numbers.
function teamScore(vals) {
  const v = vals.filter(x => x != null); if (!v.length) return { s: null, conflict: false };
  const n = {}; v.forEach(x => n[x] = (n[x] || 0) + 1);
  const s = +Object.keys(n).sort((a, b) => n[b] - n[a] || a - b)[0];
  return { s, conflict: Object.keys(n).length > 1 };
}

const keyName = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// rooms: [{ code, name: 'A', G: <room data>, br: { pid: 'BP'|'SSK' } }]; roster: published groups ({ list: [{ name, players: [{ name, branch }] }] })
export function results(rooms, roster) {
  const brOf = {}; (roster?.list || []).forEach(g => g.players.forEach(p => brOf[keyName(p.name)] = p.branch));
  const players = [], groups = [], warn = [];
  for (const r of rooms) {
    const G = r.G; if (!G?.players) { warn.push(`Group ${r.name}: ยังไม่พบก๊วน ${r.code}`); continue; }
    const N = K.nHoles(G), ps = K.players(G), par = i => K.par(G, i);
    if (N !== 18) warn.push(`Group ${r.name}: ก๊วนตั้งไว้ ${N} หลุม (ต้องเป็น 18)`);
    const team = Array.from({ length: N }, (_, i) => i < OUT ? null : teamScore(ps.map(p => K.score(G, p.id, i))));
    team.forEach((t, i) => t?.conflict && warn.push(`Group ${r.name} หลุม ${i + 1}: จดสกอร์ทีมไม่ตรงกัน (${ps.map(p => K.score(G, p.id, i)).filter(x => x != null).join(', ')}) ใช้ ${t.s}`));
    const mine = [];
    for (const p of ps) {
      const holes = Array.from({ length: N }, (_, i) => i < OUT ? K.score(G, p.id, i) : team[i].s);
      let gross = 0, out = 0, inn = 0, pt = 0, thru = 0, parSum = 0; const kinds = KINDS.map(() => 0);
      holes.forEach((s, i) => { if (s == null) return; thru++; kinds[kind(s, par(i))]++; gross += s; (i < OUT ? (out += s) : (inn += s)); pt += pts(s, par(i)); parSum += par(i); });
      // HDC over the holes played (2 points a hole is level); over 18 holes this is 36 - points.
      const hdc = Math.max(0, 2 * thru - pt);
      const branch = r.br?.[p.id] || brOf[keyName(p.name)] || null;
      if (!branch) warn.push(`Group ${r.name}: ไม่รู้สาขาของ ${p.name} (ตั้งในหน้าผู้จัด)`);
      const e = { id: `${r.code}/${p.id}`, name: p.name, group: r.name, branch, holes, kinds, gross, out, inn, pts: pt, thru, done: thru === N,
        hdc, net: gross - hdc, netToPar: gross - parSum - hdc };
      mine.push(e); players.push(e);
    }
    groups.push({ name: r.name, code: r.code, players: mine, pars: Array.from({ length: N }, (_, i) => par(i)) });
  }
  // Individual: live order by net to par over the holes played (players with no score yet last), like a tour leaderboard.
  const byNet = (a, b) => (!!b.thru - !!a.thru) || (a.netToPar - b.netToPar) || (a.hdc - b.hdc) || (b.thru - a.thru);
  players.sort(byNet); players.forEach((p, i) => p.rank = i + 1);
  const avg = (list, f) => list.length ? list.reduce((s, p) => s + f(p), 0) / list.length : null;
  // Averages count only members who have started, so a group that has not teed off yet is not shown as level par.
  const agg = (name, list) => { const on = list.filter(p => p.thru);
    return { name, n: list.length, done: list.length > 0 && list.every(p => p.done), netToPar: avg(on, p => p.netToPar), net: avg(on, p => p.net), hdc: avg(on, p => p.hdc), gross: avg(on, p => p.gross) }; };
  const cmp = (a, b) => ((a.netToPar == null) - (b.netToPar == null)) || (a.netToPar - b.netToPar) || (a.hdc - b.hdc);
  const teams = groups.map(g => agg(g.name, g.players)).sort(cmp); teams.forEach((t, i) => t.rank = i + 1);
  const branches = ['BP', 'SSK'].map(b => agg(b, players.filter(p => p.branch === b))).filter(b => b.n).sort(cmp);
  // Booby: highest actual (gross) score among finished players; on a tie, the higher HDC.
  const fin = players.filter(p => p.done);
  const booby = fin.length ? fin.slice().sort((a, b) => (b.gross - a.gross) || (b.hdc - a.hdc))[0] : null;
  const pars = groups[0]?.pars || [];
  return { players, teams, branches, booby, groups, warn, nearPin: pars.map((p, i) => p === 3 ? i : -1).filter(i => i >= 0), longDrive: pars.map((p, i) => p === 5 ? i : -1).filter(i => i >= 0) };
}
