#!/usr/bin/env python3
"""Satellite image of a course with a lat/lng grid, for hand-mapping hole positions (README step 9).

  python3 -I tools/courses/satgrid.py <lat> <lng> <out.png> [--z 17] [--half 0.008] [--bbox s,w,n,e]
                                      [--osm] [--pts points.json] [--split 2]

The area is the OSM golf course outline around <lat,lng> when there is one (else ±half degrees). The grid lines
are labelled with their latitude (yellow, horizontal) and longitude (cyan, vertical), so a point read off the
picture is a coordinate. --osm draws OSM greens (magenta) and fairways (white). --pts draws a points.json
(T1..T18 tees in red, G1..G18 greens in yellow, joined by the line of play) to check a mapping before upload.
--split 2 writes a 2x2 set of quarter pictures (out-NW.png ...) at zoom+1 for detail.
Imagery: Esri World Imagery tiles (cached under out/tiles).
"""
import io, json, math, os, re, sys, urllib.request
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import osm_golf  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__)); TILES = os.path.join(HERE, 'out', 'tiles')


def xy(lat, lng, z):
    n = 2 ** z; return (lng + 180) / 360 * n * 256, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n * 256


def tile(z, x, y):
    os.makedirs(TILES, exist_ok=True); f = f'{TILES}/{z}_{x}_{y}.jpg'
    if not os.path.exists(f):
        u = f'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        data = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'golf-live-course-import'}), timeout=30).read()
        open(f, 'wb').write(data)
    return Image.open(f).convert('RGB')


def render(s, w, n, e, z, out, feats=(), pts=None):
    X0, Y0 = xy(n, w, z); X1, Y1 = xy(s, e, z)
    img = Image.new('RGB', (int(X1 - X0), int(Y1 - Y0)))
    for tx in range(int(X0 // 256), int(X1 // 256) + 1):
        for ty in range(int(Y0 // 256), int(Y1 // 256) + 1):
            img.paste(tile(z, tx, ty), (int(tx * 256 - X0), int(ty * 256 - Y0)))
    d = ImageDraw.Draw(img); P = lambda la, lo: (xy(la, lo, z)[0] - X0, xy(la, lo, z)[1] - Y0)
    for f in feats:
        g = f['tags'].get('golf'); col = {'green': (255, 0, 255), 'fairway': (255, 255, 255), 'tee': (255, 80, 80)}.get(g)
        if col and len(f['pts']) > 1: d.line([P(*p) for p in f['pts']], fill=col, width=2)
        lab = re.sub(r'\D', '', f['tags'].get('ref') or f['tags'].get('name') or '')
        if col and lab: cx, cy = P(sum(p[0] for p in f['pts']) / len(f['pts']), sum(p[1] for p in f['pts']) / len(f['pts'])); d.text((cx, cy), lab, fill=(255, 255, 255))
    step = 0.0005 if z >= 18 else 0.001 if z >= 16 else 0.002
    la = math.ceil(s / step) * step
    while la < n:
        y = P(la, w)[1]; d.line([(0, y), (img.width, y)], fill=(255, 255, 0)); d.text((3, y + 1), f'{la:.4f}', fill=(255, 255, 0)); d.text((img.width // 2, y + 1), f'{la:.4f}', fill=(255, 255, 0)); la += step
    lo = math.ceil(w / step) * step
    while lo < e:
        x = P(s, lo)[0]; d.line([(x, 0), (x, img.height)], fill=(0, 255, 255)); d.text((x + 2, 3), f'{lo:.4f}', fill=(0, 255, 255)); d.text((x + 2, img.height // 2), f'{lo:.4f}', fill=(0, 255, 255)); lo += step
    if pts:
        for k, h in pts.items():
            i = int(k[1:]) + 1; line = [h['tee']] + ([h['aim']] if h.get('aim') else []) + [h['green']]
            d.line([P(*p) for p in line], fill=(255, 255, 255), width=2)
            for p, c, lab in ((h['tee'], (255, 60, 60), f'T{i}'), (h['green'], (255, 230, 0), f'G{i}')):
                x, y = P(*p); d.ellipse((x - 5, y - 5, x + 5, y + 5), outline=c, width=3); d.text((x + 7, y - 6), lab, fill=c)
    img.save(out); return img.size


def main():
    a = sys.argv[1:]; opt = lambda k, dflt=None: a[a.index(k) + 1] if k in a else dflt
    lat, lng, out = float(a[0]), float(a[1]), a[2]; z = int(opt('--z', 17)); half = float(opt('--half', 0.008))
    feats = osm_golf.fetch(lat, lng, max(half, 0.012)) if ('--osm' in a or not opt('--bbox')) else []
    if opt('--bbox'): s, w, n, e = map(float, opt('--bbox').split(','))
    else:
        crs = [f for f in feats if f['tags'].get('leisure') == 'golf_course' and len(f['pts']) > 3]
        crs = [f for f in crs if min(p[0] for p in f['pts']) <= lat <= max(p[0] for p in f['pts']) and min(p[1] for p in f['pts']) <= lng <= max(p[1] for p in f['pts'])] or crs
        if crs:
            c = max(crs, key=lambda f: len(f['pts'])); m = 0.0015
            s, n = min(p[0] for p in c['pts']) - m, max(p[0] for p in c['pts']) + m
            w, e = min(p[1] for p in c['pts']) - m, max(p[1] for p in c['pts']) + m
        else: s, w, n, e = lat - half, lng - half, lat + half, lng + half
    pts = json.load(open(opt('--pts'))) if opt('--pts') else None
    if '--osm' not in a: feats = []
    if opt('--split'):
        ml, mg = (s + n) / 2, (w + e) / 2; base = out[:-4]
        for nm, bb in (('NW', (ml, w, n, mg)), ('NE', (ml, mg, n, e)), ('SW', (s, w, ml, mg)), ('SE', (s, mg, ml, e))):
            o = 0.0006; print(nm, render(bb[0] - o, bb[1] - o, bb[2] + o, bb[3] + o, z + 1, f'{base}-{nm}.png', feats, pts))
    print('bbox', round(s, 5), round(w, 5), round(n, 5), round(e, 5), render(s, w, n, e, z, out, feats, pts))


if __name__ == '__main__':
    main()
