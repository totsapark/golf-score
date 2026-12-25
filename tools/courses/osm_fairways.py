#!/usr/bin/env python3
"""Numbered OSM fairway polygons (ref/name with the hole number) -> points.json for add_geo.py.

  python3 -I tools/courses/osm_fairways.py <osm.json> <out.json> <dirs>

<dirs>: for holes 1..N the compass end of the fairway where the green is, e.g. "EEWSNSEWNSSSNWEWNN" (read off
a satgrid.py --osm picture: green of one hole sits next to the tee of the next). The tee and green are the two far
ends of the polygon (its longest axis), pulled 8 m / 15 m inside the outline.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_course as ic  # noqa: E402

F = json.load(open(sys.argv[1])); dirs = sys.argv[3].upper(); pts = {}
for f in F:
    if f['tags'].get('golf') != 'fairway': continue
    n = re.sub(r'\D', '', f['tags'].get('ref') or f['tags'].get('name') or '')
    if not n or not 1 <= int(n) <= len(dirs): continue
    P = f['pts']; a, b = max(((p, q) for p in P for q in P), key=lambda pq: ic.dist(*pq))
    d = dirs[int(n) - 1]; key = {'N': lambda p: p[0], 'S': lambda p: -p[0], 'E': lambda p: p[1], 'W': lambda p: -p[1]}[d]
    g, t = (a, b) if key(a) > key(b) else (b, a)
    pts['h%d' % (int(n) - 1)] = {'tee': ic.move(list(t), list(g), 8), 'green': ic.move(list(g), list(t), 15)}
json.dump(pts, open(sys.argv[2], 'w'), indent=1); print(len(pts), 'holes ->', sys.argv[2])
