#!/usr/bin/env python3
"""OSM golf=hole ways -> points.json for add_geo.py.

  python3 -I tools/courses/osm_holes.py <lat> <lng> <out.json> [--prefix "North "] [--radius 0.015]

Tee = first node of the hole way, green = centre of the golf=green area nearest its last node (or the last node),
aim = the bend of a dogleg (the inner node farthest from the straight tee-green line, if > 25 m off it).
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import osm_golf, import_course as ic  # noqa: E402

a = sys.argv[1:]; opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
lat, lng, out = float(a[0]), float(a[1]), a[2]; prefix = opt('--prefix', '')
F = osm_golf.fetch(lat, lng, float(opt('--radius', 0.015)))
greens = [[sum(p[0] for p in f['pts']) / len(f['pts']), sum(p[1] for p in f['pts']) / len(f['pts'])] for f in F if f['tags'].get('golf') == 'green' and f['pts']]
def off(p, a_, b_):  # distance of p from line a-b, metres (flat approx)
    k = math.cos(math.radians(a_[0])); ax, ay, bx, by, px, py = a_[1] * k, a_[0], b_[1] * k, b_[0], p[1] * k, p[0]
    L = math.hypot(bx - ax, by - ay) or 1e-9
    return abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / L * 111000
pts = {}
for f in F:
    t = f['tags']; ref = (t.get('ref') or '').strip()
    if t.get('golf') != 'hole' or len(f['pts']) < 2 or not ref.startswith(prefix) or not ref[len(prefix):].isdigit(): continue
    n = int(ref[len(prefix):]); line = f['pts']; tee, end = list(line[0]), list(line[-1])
    g = min(greens, key=lambda c: ic.dist(c, end)) if greens else end
    if ic.dist(g, end) > 45: g = end
    p = {'tee': tee, 'green': g}
    inner = line[1:-1]
    if inner:
        b = max(inner, key=lambda q: off(q, tee, g))
        if off(b, tee, g) > 25: p['aim'] = list(b)
    pts['h%d' % (n - 1)] = p
json.dump(pts, open(out, 'w'), indent=1)
print(f'{len(pts)} holes from OSM ->', out)
