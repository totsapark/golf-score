// FSPT Golf 2027: one-off sign-up for average scores, and the group draw (balanced averages, SSK spread over the groups).
// Data lives under fspt/ in the Golf Live database; players can write only their own entry and nobody but the
// organiser can read the entries (database.rules.json). Delete the folder and fspt/ in the database after the event.
export const EVENT = { title: 'FSPT Golf 2027', date: 'เสาร์ 30 มกราคม 2027', course: 'Lotus Valley Golf Resort', branches: ['BP', 'SSK'] };
export const PAR = 72;

export async function connect() {
  const { makeStore } = await import('../store.js');
  const { FIREBASE_CONFIG } = await import('../config.js');
  const db = await makeStore(FIREBASE_CONFIG);
  const uid = await db.auth();
  return { db, uid };
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;

// Sizes as even as possible, larger groups first: 18 players in 4 groups -> 5, 5, 4, 4.
export function sizes(n, g) { return Array.from({ length: g }, (_, i) => Math.floor(n / g) + (i < n % g ? 1 : 0)); }

// How far a draw is from "every group has the same average": the spread between the best and worst group counts most,
// then the squared distance of every group from the overall average.
export function cost(groups) {
  const m = groups.map(g => mean(g.map(p => p.avg))); const all = mean(groups.flat().map(p => p.avg));
  return (Math.max(...m) - Math.min(...m)) * 100 + m.reduce((s, x) => s + (x - all) ** 2, 0);
}

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Balanced draw: SSK players are spread first (group counts differ by at most one, and go to the smaller groups first
// so the SSK share stays even), BP players fill the rest; then players of the same branch are swapped between groups
// while that brings the group averages closer. Many random starts; the best draw wins. `seed` gives a different draw.
export function draw(players, g, seed = 1) {
  const rnd = (() => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const sz = sizes(players.length, g);
  const ssk = players.filter(p => p.branch === 'SSK'), bp = players.filter(p => p.branch !== 'SSK');
  const quota = sizes(ssk.length, g).reverse(); // more SSK in the smaller (last) groups
  let best = null, bestC = Infinity;
  for (let start = 0; start < 400; start++) {
    const S = shuffle(ssk.slice(), rnd), B = shuffle(bp.slice(), rnd);
    const G = sz.map((n, i) => { const q = Math.min(quota[i], n); return S.splice(0, q); });
    G.forEach((grp, i) => grp.push(...B.splice(0, sz[i] - grp.length)));
    if (S.length) G.forEach((grp, i) => { while (S.length && grp.length < sz[i]) grp.push(S.shift()); });
    let c = cost(G), improved = true;
    while (improved) {
      improved = false;
      for (let a = 0; a < g; a++) for (let b = a + 1; b < g; b++) for (let i = 0; i < G[a].length; i++) for (let j = 0; j < G[b].length; j++) {
        if ((G[a][i].branch === 'SSK') !== (G[b][j].branch === 'SSK')) continue;
        [G[a][i], G[b][j]] = [G[b][j], G[a][i]];
        const c2 = cost(G);
        if (c2 < c - 1e-9) { c = c2; improved = true; } else [G[a][i], G[b][j]] = [G[b][j], G[a][i]];
      }
    }
    if (c < bestC - 1e-9) { bestC = c; best = G.map(grp => grp.slice()); }
  }
  // Group order: highest average first; inside a group, the captain (highest average by default) first.
  return best.map(grp => grp.sort((x, y) => y.avg - x.avg)).sort((x, y) => mean(y.map(p => p.avg)) - mean(x.map(p => p.avg)));
}

export function stats(grp) { const a = mean(grp.map(p => p.avg)); return { avg: a, hdc: a - PAR, ssk: grp.filter(p => p.branch === 'SSK').length }; }
