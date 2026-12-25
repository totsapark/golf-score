#!/usr/bin/env python3
"""Map a hole that import_course.py --drop-bad left out (README step 9).

  python3 -I tools/courses/fix_hole.py show <cid> <hole> [<hole> ...]        picture of the area: the other holes
        (T/G numbered, from the library) and the wrong 18Birdies points for the missing hole (X), on a lat/lng grid
  python3 -I tools/courses/fix_hole.py put <queue-id> <cid>[,<cid>...] <hole> <tee lat,lng> <green lat,lng> [<aim lat,lng>] [--force]
        writes the hole into each listed course's map (same physical hole in several combinations), checks the
        length against par, and updates the queue note.

<hole> is the 1-based hole number of that combination. The wrong points come from out/<cid>.json of a dry run
without --drop-bad (`import_course.py <id> <url> --dry`).
"""
import json, os, re, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_course as ic, satgrid  # noqa: E402

P = lambda s: [float(x) for x in s.split(',')]
FORCE = '--force' in sys.argv
if FORCE: sys.argv.remove('--force')


def get(path):
    t = ic.token(); return json.loads(urllib.request.urlopen(f'{ic.DB}/{path}.json?auth={t}', timeout=40).read())


def show(cid, holes, out):
    geo = get('coursegeo/' + cid); raw = json.load(open(os.path.join(ic.OUT, cid + '.json')))
    pts = {k: {'tee': h['tee'], 'green': h['green'], **({'aim': h['aim']} if h.get('aim') else {})} for k, h in geo['holes'].items()}
    area = []
    for n in holes:
        k = 'h%d' % (n - 1); r = raw['geo']['holes'].get(k)
        if r: area += [r['tee'], r['green']]
        for j in (n - 2, n):
            if 'h%d' % j in pts: area += [pts['h%d' % j]['tee'], pts['h%d' % j]['green']]
        if r: pts['x%d' % n] = r
    s, n_ = min(p[0] for p in area) - 0.0015, max(p[0] for p in area) + 0.0015
    w, e = min(p[1] for p in area) - 0.0015, max(p[1] for p in area) + 0.0015
    show_pts = {k: v for k, v in pts.items() if k.startswith('h')}
    size = satgrid.render(s, w, n_, e, 18, out, (), show_pts)
    from PIL import Image, ImageDraw
    img = Image.open(out); d = ImageDraw.Draw(img); X0, Y0 = satgrid.xy(n_, w, 18)
    for n in holes:
        r = pts.get('x%d' % n)
        if not r: continue
        for p, lab in ((r['tee'], f'xT{n}'), (r['green'], f'xG{n}')):
            x, y = satgrid.xy(p[0], p[1], 18); x -= X0; y -= Y0
            d.line((x - 6, y - 6, x + 6, y + 6), fill=(0, 255, 255), width=2); d.line((x - 6, y + 6, x + 6, y - 6), fill=(0, 255, 255), width=2); d.text((x + 8, y), lab, fill=(0, 255, 255))
        print(f"hole {n}: par {raw['course']['pars'].get('h%d' % (n - 1))}", [w_ for w_ in raw['warnings'] if w_.startswith(f'H{n}:')], [e_ for e_ in raw['errors'] if e_.startswith(f'h{n - 1}:')])
    img.save(out); print(out, size)


def put(qid, cids, n, tee, green, aim=None):
    k = 'h%d' % (n - 1)
    for cid in cids:
        course = get('courses/' + cid); par = course['pars'][k]
        prev = aim or tee; L = (ic.dist(tee, aim) + ic.dist(aim, green)) if aim else ic.dist(tee, green)
        bad = (par == 3 and L > 260) or (par == 4 and not 200 <= L <= 520) or (par == 5 and L < 330)
        if bad and not FORCE: raise SystemExit(f'{cid} hole {n}: par {par} but {round(L)} m: check the points')
        tees = {nm: tee for nm in (course.get('tees') or ['Tee'])[:1]}
        h = {'par': par, 'tee': tee, 'tees': tees, 'green': green, 'front': ic.move(green, prev, 12), 'back': ic.move(green, prev, -12),
             'line': [tee, aim, green] if aim else [tee, green]}
        if aim: h['aim'] = aim
        t = ic.token(); ic.put(t, f'coursegeo/{cid}/holes/{k}', h); ic.put(t, f'coursegeo/{cid}/t', int(time.time() * 1000))
        print(f'{cid} hole {n}: par {par}, {round(L)} m -> saved')
    Q = json.load(open(ic.QUEUE)); item = next(x for x in Q if x['id'] == qid); note = item.get('note', '')
    for cid in cids:  # drop the hole from "cid: holes a, b" in the note
        def fix(m):
            hs = [x.strip() for x in m.group(2).split(',') if x.strip() != str(n)]
            return f"{m.group(1)}holes {', '.join(hs)}" if hs else ''
        note = re.sub(rf'({re.escape(cid)}: )holes ([0-9, ]+)', fix, note)
    note = re.sub(r'(; )+', '; ', note).strip('; ')
    if not re.search(r'holes \d', note):
        item.update({'status': 'done', 'note': 'missing holes mapped by hand from satellite imagery'})
    else: item['note'] = note
    json.dump(Q, open(ic.QUEUE, 'w'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['show']: show(a[1], [int(x) for x in a[2:] if x.isdigit()], f'/tmp/fix-{a[1]}.png' if not os.environ.get('OUTPNG') else os.environ['OUTPNG'])
    elif a[:1] == ['put']: put(a[1], a[2].split(','), int(a[3]), P(a[4]), P(a[5]), P(a[6]) if len(a) > 6 else None)
    else: raise SystemExit(__doc__)
