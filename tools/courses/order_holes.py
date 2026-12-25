#!/usr/bin/env python3
"""Number unlabelled holes: OSM fairway polygons (+ the green at one end) -> points.json in playing order.

  python3 -I tools/courses/order_holes.py <osm.json> <card.json> <out.json> [--clubhouse lat,lng] [--extra extra.json]
                                          [--skip i,j] [--flip i,j]

Each fairway becomes a candidate hole: green = the OSM green nearest one of its two far ends (that end is the green
end), tee = the other end. Par-3s without a fairway can be given in --extra as [{"tee": [..], "green": [..]}, ...]
(read off a satgrid.py picture). A beam search then finds the order that best fits the scorecard lengths, with the
green of each hole close to the tee of the next and holes 1 and 10 starting near the clubhouse (OSM clubhouse if
present). Prints the fit per hole; check it on a satgrid.py --pts picture before add_geo.py.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_course as ic  # noqa: E402

a = sys.argv[1:]; opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
F = json.load(open(a[0])); card = json.load(open(a[1])); out = a[2]
pars = card['course']['pars']; L = card['dist_m']; n = card['course']['holes']
cen = lambda P: [sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)]
greens = [cen(f['pts']) for f in F if f['tags'].get('golf') in ('green',) and f['pts']]
greens += [f['pts'][0] for f in F if f['tags'].get('golf') == 'pin' and f['type'] == 'node']
ch = [float(x) for x in opt('--clubhouse').split(',')] if opt('--clubhouse') else next((cen(f['pts']) for f in F if f['tags'].get('golf') == 'clubhouse' or f['tags'].get('building') == 'clubhouse'), None)
skip = {int(x) for x in (opt('--skip') or '').split(',') if x}; flip = {int(x) for x in (opt('--flip') or '').split(',') if x}
cands = []
for i, f in enumerate(x for x in F if x['tags'].get('golf') == 'fairway' and len(x['pts']) > 2):
    if i in skip: continue
    P = f['pts']; e1, e2 = max(((p, q) for p in P for q in P), key=lambda pq: ic.dist(*pq))
    g1 = min(greens, key=lambda g: ic.dist(g, e1)) if greens else e1; g2 = min(greens, key=lambda g: ic.dist(g, e2)) if greens else e2
    if ic.dist(g1, e1) <= ic.dist(g2, e2): g, t = (g1 if ic.dist(g1, e1) < 60 else e1), e2
    else: g, t = (g2 if ic.dist(g2, e2) < 60 else e2), e1
    if i in flip: g, t = t, g
    cands.append({'tee': ic.move(list(t), list(g), 8), 'green': list(g), 'src': f'fairway {i}'})
for x in json.load(open(opt('--extra'))) if opt('--extra') else []: cands.append(dict(x, src='extra'))
for c in cands: c['len'] = ic.dist(c['tee'], c['green'])
print(len(cands), 'candidate holes for', n, 'on the card')


def step_cost(i, prev, c):  # hole i (0-based) played on candidate c after candidate prev
    k = 'h%d' % i; want = L.get(k) or {3: 160, 4: 340, 5: 460}.get(pars.get(k), 340)
    cost = abs(c['len'] - want) / 25
    if pars.get(k) == 3 and c['len'] > 250: cost += 20
    if pars.get(k, 4) >= 4 and c['len'] < 190: cost += 20
    if prev is None or i in (0, 9) and ch: cost += (ic.dist(ch, c['tee']) / 120) if ch else 0
    else: cost += max(0, ic.dist(prev['green'], c['tee']) - 60) / 60
    return cost


beam = [(0.0, [])]
for i in range(n):
    nxt = []
    for cost, seq in beam:
        used = set(seq); prev = cands[seq[-1]] if seq else None
        for j, c in enumerate(cands):
            if j not in used: nxt.append((cost + step_cost(i, prev, c), seq + [j]))
    nxt.sort(key=lambda x: x[0]); beam = nxt[:4000]
cost, seq = beam[0]
pts = {}
for i, j in enumerate(seq):
    c = cands[j]; k = 'h%d' % i; pts[k] = {'tee': [round(x, 7) for x in c['tee']], 'green': [round(x, 7) for x in c['green']]}
    print(f"H{i + 1:2} par {pars.get(k)} card {L.get(k)} m  map {round(c['len'])} m  ({c['src']})")
print('total cost', round(cost, 1), '| runner-up', round(beam[1][0], 1) if len(beam) > 1 else '-')
json.dump(pts, open(out, 'w'), indent=1)
