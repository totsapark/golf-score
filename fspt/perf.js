// FSPT Golf 2027: performance analysis per player, group and branch, from the groups' Golf Live rooms.
// Individual skill (putts, greens in regulation, penalties, par 3/4/5 scoring) uses holes 1-9 only, the individual
// part; holes 10-18 are a team scramble, so they count for the group. Drives come from shots recorded in the app.
import * as K from '../golf.js';
import { shotAnalysis } from '../analysis.js';
import { OUT } from './score.js';

const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;

// list: [{ name, code, G, geo }] as given to results(); R: results(list, roster)
export function perf(list, R) {
  const byId = {}; R.players.forEach(p => byId[p.id] = p);
  const players = [];
  for (const r of list) {
    const G = r.G; if (!G?.players) continue;
    for (const p of K.players(G)) {
      const P = byId[`${r.code}/${p.id}`]; if (!P) continue;
      const m = { id: P.id, name: P.name, group: P.group, branch: P.branch, holes: 0, toPar: 0, putts: [], three: 0, gir: 0, pen: 0, byPar: { 3: [], 4: [], 5: [] }, drives: [] };
      for (let i = 0; i < Math.min(OUT, K.nHoles(G)); i++) {
        const s = K.score(G, p.id, i); if (s == null) continue;
        const e = K.ent(G, p.id, i), par = K.par(G, i);
        m.holes++; m.toPar += s - par; (m.byPar[par] || (m.byPar[par] = [])).push(s - par);
        if (e.putt != null) { m.putts.push(+e.putt); if (+e.putt >= 3) m.three++; }
        if (K.gir(G, p.id, i)) m.gir++;
        m.pen += K.penOf(e);
      }
      try { m.drives = shotAnalysis(G, p.id, r.geo?.holes).drives.map(d => d.d); } catch (e) { m.drives = []; }
      players.push({
        ...m, birdies: Object.values(m.byPar).flat().filter(x => x < 0).length,
        p3: avg(m.byPar[3]), p4: avg(m.byPar[4]), p5: avg(m.byPar[5]),
        puttsPH: avg(m.putts), girPct: m.holes ? m.gir / m.holes * 100 : null, penPH: m.holes ? m.pen / m.holes : null,
        toParPH: m.holes ? m.toPar / m.holes : null, drive: avg(m.drives), longest: m.drives.length ? Math.max(...m.drives) : null,
      });
    }
  }
  const agg = (name, list) => ({
    name, n: list.length,
    toParPH: avg(list.map(p => p.toParPH).filter(x => x != null)), p3: avg(list.map(p => p.p3).filter(x => x != null)),
    p4: avg(list.map(p => p.p4).filter(x => x != null)), p5: avg(list.map(p => p.p5).filter(x => x != null)),
    puttsPH: avg(list.map(p => p.puttsPH).filter(x => x != null)), girPct: avg(list.map(p => p.girPct).filter(x => x != null)),
    penPH: avg(list.map(p => p.penPH).filter(x => x != null)), drive: avg(list.map(p => p.drive).filter(x => x != null)),
    longest: list.some(p => p.longest != null) ? Math.max(...list.map(p => p.longest ?? 0)) : null, birdies: list.reduce((s, p) => s + p.birdies, 0),
  });
  // Groups: individual part from the members, plus the scramble (holes 10-18) as a team.
  const groups = R.groups.map(g => {
    const a = agg(g.name, players.filter(p => p.group === g.name));
    const sc = g.players[0]?.holes.slice(OUT) || [], pars = g.pars.slice(OUT);
    const played = sc.map((s, k) => s == null ? null : s - pars[k]).filter(x => x != null);
    return { ...a, scrHoles: played.length, scrToPar: played.reduce((s, x) => s + x, 0), scrBirdies: played.filter(x => x < 0).length,
      scrPars: played.filter(x => x === 0).length, net: R.teams.find(t => t.name === g.name)?.net };
  });
  const branches = ['BP', 'SSK'].map(b => ({ ...agg(b, players.filter(p => p.branch === b)), netToPar: R.branches.find(x => x.name === b)?.netToPar })).filter(b => b.n);
  // Hole difficulty: holes 1-9 from every player, holes 10-18 from every group's team score.
  const pars = R.groups[0]?.pars || [];
  const holes = pars.map((par, i) => {
    const v = i < OUT ? R.players.map(p => p.holes[i]) : R.groups.map(g => g.players[0]?.holes[i]);
    const d = v.filter(s => s != null).map(s => s - par);
    return { i, par, n: d.length, avg: avg(d), birdies: d.filter(x => x < 0).length, doubles: d.filter(x => x >= 2).length };
  });
  return { players, groups, branches, holes };
}
