#!/usr/bin/env python3
"""Import one golf course into the Golf Live course library (Firebase: courses/<cid> + coursegeo/<cid>).

Source: the course's public 18Birdies club page (hole positions, pars, stroke index, tee yardages).

  python3 -I tools/courses/import_course.py <queue-id> <18birdies-club-url> [--dry] [--force] [--name "..."] [--alias "..."]

- <queue-id>: the course's id in tools/courses/queue.json (e.g. way/123456). Its OSM location is used to check
  that the 18Birdies page is really the same course (centres must be within 4 km).
- Writes the preview file tools/courses/out/<cid>.json (look at it with preview.mjs before trusting a course).
- Uploads only when every check passes (or --force), then marks the queue entry done.
- 27-hole clubs become three 18-hole combinations (A+B, B+C, C+A); 36-hole clubs become two 18-hole courses.
Only the standard library is used, so it runs anywhere with Python 3.
"""
import html, json, math, os, re, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
QUEUE = os.path.join(HERE, 'queue.json')
OUT = os.path.join(HERE, 'out')
API_KEY = 'AIzaSyDyAcF752XpBKRK-c2jKCi1TKi97UTjmXY'  # public web key of the Golf Live Firebase project (same as config.js)
DB = 'https://golf-live-3cf01-default-rtdb.asia-southeast1.firebasedatabase.app'
YD = 1.09361
UA = {'User-Agent': 'Mozilla/5.0 (golf-live course import)'}


def dist(a, b):
    R = 6371000; r = math.pi / 180
    x = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


def move(a, b, m):  # from a towards b by m metres (negative = away from b)
    L = dist(a, b) or 1; f = m / L
    return [round(a[0] + (b[0] - a[0]) * f, 7), round(a[1] + (b[1] - a[1]) * f, 7)]


P = lambda p: [round(p['latitude'], 7), round(p['longitude'], 7)] if p else None
mid = lambda a, b: [round((a[0] + b[0]) / 2, 7), round((a[1] + b[1]) / 2, 7)]


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')[:60]


def fetch_b18(url):
    s = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode()

    def dec(v):  # Astro island props: [type, value]
        if isinstance(v, list) and len(v) == 2 and isinstance(v[0], int):
            t, x = v
            return dec(x) if t == 0 else [dec(y) for y in x] if t == 1 else x
        if isinstance(v, dict): return {k: dec(y) for k, y in v.items()}
        return v
    for m in re.finditer(r'<astro-island[^>]*?props="([^"]*)"', s):
        p = html.unescape(m.group(1))
        if 'geoPoints' in p:
            return {k: dec(v) for k, v in json.loads(p).items()}['profile']['club']
    raise SystemExit('No hole data on that 18Birdies page (course not mapped there)')


def tee_names(club):
    names = []
    for t in club.get('tees') or []:
        n = re.sub(r'[.$#\[\]/]', '-', (t.get('name') or '').strip()) or 'Tee'  # Firebase keys cannot contain . $ # [ ] /
        names.append(n)
    return names


def build_holes(club, idx):
    """idx: list of hole indexes in club['holes'] that make up this course, in play order."""
    names = tee_names(club); uniq = list(dict.fromkeys(names))
    holes, pars, si, warn = {}, {}, {}, []
    for j, i in enumerate(idx):
        h = club['holes'][i]; g = [P(x) for x in h.get('geoPoints') or []] + [None] * 5
        tee0, aim, front, gc, back = g[0], g[1], g[2], g[3], g[4]
        if not (tee0 and gc): raise SystemExit(f'hole {j + 1}: no tee/green position')
        par = int(h.get('menPar') or 0); yds = h.get('teeYardages') or []
        tg = [P(x) for x in (h.get('teeGeoPoints') or [])]
        dog = par >= 4 and aim and dist(tee0, aim) > 60 and dist(aim, gc) > 60
        tgt = aim if dog else gc
        path = (lambda p: dist(p, aim) + dist(aim, gc)) if dog else (lambda p: dist(p, gc))
        cands = [tee0] + [mid(tg[2 * k], tg[2 * k + 1]) for k in range(len(tg) // 2) if tg[2 * k] and tg[2 * k + 1]]
        tees = {}
        for n in uniq:
            k = names.index(n); Y = (yds[k] if k < len(yds) else 0) / YD
            if not Y: continue
            best = min(cands, key=lambda p: abs(path(p) - Y)); diff = Y - path(best)
            tees[n] = best if abs(diff) <= 12 else move(best, tgt, -diff) if abs(diff) < 120 else best
        back_tee = max(tees.values(), key=path) if tees else tee0
        hk = 'h%d' % j
        holes[hk] = {'par': par, 'tee': back_tee, 'tees': tees, 'green': gc, 'line': [back_tee, aim, gc] if dog else [back_tee, gc]}
        if front: holes[hk]['front'] = front
        if back: holes[hk]['back'] = back
        if dog: holes[hk]['aim'] = aim
        pars[hk] = par
        if h.get('menHandicap'): si[hk] = int(h['menHandicap'])
        card = max(yds) if yds else 0; got = round(path(back_tee) * YD)
        if card and abs(card - got) > 45: warn.append(f'H{j + 1}: map {got} yd vs card {card} yd')
    return holes, pars, si, uniq, warn


def check(holes, pars, si, center, want):
    errs = []; n = len(holes); tp = sum(pars.values())
    if n not in (9, 18): errs.append(f'{n} holes')
    lo, hi = (27, 38) if n == 9 else (54, 76)
    if not lo <= tp <= hi: errs.append(f'par total {tp}')
    if any(not 3 <= p <= 6 for p in pars.values()): errs.append('odd par value')
    for k, h in holes.items():
        d = dist(h['tee'], h['green'])
        if d > 700 or d < 40: errs.append(f'{k}: tee-green {round(d)} m')
        if pars.get(k) == 4 and d < 200: errs.append(f'{k}: par 4 but tee-green {round(d)} m (hole positions probably wrong)')
        if pars.get(k) == 5 and d < 330: errs.append(f'{k}: par 5 but tee-green {round(d)} m (hole positions probably wrong)')
        if pars.get(k) == 3 and d > 260: errs.append(f'{k}: par 3 but tee-green {round(d)} m (hole positions probably wrong)')
        if dist(h['green'], center) > 3500: errs.append(f'{k}: green {round(dist(h["green"], center))} m from centre')
    if want and dist(center, want) > 4000: errs.append(f'course centre {round(dist(center, want) / 1000, 1)} km from the queued location: probably a different course')
    if si and sorted(si.values()) != list(range(1, n + 1)) and sorted(si.values()) != list(range(1, 2 * n, 2)) and sorted(si.values()) != list(range(2, 2 * n + 1, 2)):
        si.clear()  # inconsistent stroke index: leave it out (the app works it out itself)
    return errs


def token():
    r = urllib.request.urlopen(urllib.request.Request(f'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={API_KEY}',
                                                      data=b'{"returnSecureToken":true}', headers={'Content-Type': 'application/json'}), timeout=20)
    return json.load(r)['idToken']


def put(t, path, body):
    r = urllib.request.Request(f'{DB}/{path}.json?auth={t}', method='PUT', data=json.dumps(body).encode())
    return urllib.request.urlopen(r, timeout=40).status


def main():
    a = sys.argv[1:]
    if len(a) < 2: raise SystemExit(__doc__)
    qid, url = a[0], a[1]; dry, force = '--dry' in a, '--force' in a
    opt = lambda k: a[a.index(k) + 1] if k in a else None
    Q = json.load(open(QUEUE)); item = next((x for x in Q if x['id'] == qid), None)
    if not item: raise SystemExit(f'{qid} is not in queue.json')
    club = fetch_b18(url); H = club['holes']; n = len(H)
    base_name = opt('--name') or club.get('name') or item.get('name_en') or item['name'].strip()
    osm = item['id'].startswith(('way/', 'relation/'))
    # OSM ids let the app add OSM bunkers/water too · Hole19 entries use their directory slug
    base_cid = 'osm-' + item['id'].replace('/', '-') if osm else slug(item['id'][4:]) if item['id'].startswith('h19/') else slug(item['id'])
    base_cid = opt('--cid') or base_cid  # e.g. one club page covering several queue entries ("... West", "... East")
    # combination names sometimes repeat the club name: "Lam Luk Ka Country Club ( West )" → "West"
    cname = lambda c: re.sub(r'^[\s()/-]+|[\s()/-]+$', '', c['name'].replace(club.get('name') or '\0', '')) or c['name']
    nines = [list(range(k, k + 9)) for k in range(0, n, 9)]
    if n == 18 or n == 9: layouts = [('', list(range(n)))]
    elif n == 27: layouts = [('-ab', nines[0] + nines[1]), ('-bc', nines[1] + nines[2]), ('-ca', nines[2] + nines[0])]
    elif n >= 36 and any(len(c.get('holeSetIndexes') or []) == 2 for c in club.get('courses') or []):
        # big clubs list their 18-hole combinations; each names its two nines (indexes into the hole list, 9 holes each)
        layouts = [('-' + slug(cname(c)), [9 * k + i for k in c['holeSetIndexes'] for i in range(9)]) for c in club['courses'] if len(c.get('holeSetIndexes') or []) == 2]
    elif n == 36: layouts = [('-1', list(range(18))), ('-2', list(range(18, 36)))]
    else: raise SystemExit(f'{n} holes: handle by hand')
    if len(layouts) == 1: layouts = [('', layouts[0][1])]  # one listed combination = the course itself
    if opt('--only'):  # keep only the named combinations (comma-separated suffixes, e.g. --only updated-course)
        keep = ['-' + k.strip('-') for k in opt('--only').split(',')]
        layouts = [l for l in layouts if l[0] in keep]
        if not layouts: raise SystemExit('--only matched no combination')
        if len(layouts) == 1: layouts = [('', layouts[0][1])]
    labels = {'-ab': ' (A-B)', '-bc': ' (B-C)', '-ca': ' (C-A)', '-1': ' (Course 1)', '-2': ' (Course 2)', '-3': ' (Course 3)', '': ''}
    labels.update({'-' + slug(cname(c)): f" ({cname(c)})" for c in club.get('courses') or [] if c.get('name')})
    os.makedirs(OUT, exist_ok=True); results = []; dropped = []
    nopos = []
    for suf, idx in layouts:
        try: holes, pars, si, tees, warn = build_holes(club, idx)
        except SystemExit as e:  # a combination whose nine has no positions on 18Birdies: skip it, keep the others
            if len(layouts) == 1: raise
            nopos.append(base_cid + suf); print(f'   skipping {base_cid + suf}: {e}'); continue
        cen = [round(sum(h['green'][0] for h in holes.values()) / len(holes), 6), round(sum(h['green'][1] for h in holes.values()) / len(holes), 6)]
        errs = check(holes, pars, si, cen, [item['lat'], item['lng']])
        if '--drop-bad' in a:  # keep the scorecard, leave out only the holes whose positions are wrong
            bad_h = sorted({e.split(':')[0] for e in errs if re.match(r'h\d+:', e)}, key=lambda k: int(k[1:]))
            for k in bad_h: holes.pop(k, None)
            errs = [e for e in errs if not re.match(r'h\d+:', e)]
            if bad_h: dropped.append(f"{base_cid + suf}: holes {', '.join(str(int(k[1:]) + 1) for k in bad_h)}"); print('   dropped hole positions:', ', '.join(str(int(k[1:]) + 1) for k in bad_h))
        cid = base_cid + suf; name = base_name + labels[suf]
        aliases = list(dict.fromkeys([x.strip() for x in [item.get('name'), item.get('name_en'), item.get('name_th'), (club.get('name') or '').strip(), *(item.get('aliases') or []), opt('--alias')] if x and x.strip() and x.strip() != name]))
        course = {'name': name, 'aliases': aliases, 'center': cen, 'holes': len(pars), 'pars': pars, 'si': si, 'tees': tees,
                  'src': '18Birdies hole positions + scorecard', 'b18': url, 't': int(time.time() * 1000)}
        geo = {'center': cen, 'holes': holes, 't': course['t']}
        json.dump({'cid': cid, 'course': course, 'geo': geo, 'errors': errs, 'warnings': warn}, open(os.path.join(OUT, cid + '.json'), 'w'), ensure_ascii=False, indent=1)
        print(f'{cid}: {name} · {len(pars)} holes · par {sum(pars.values())} · tees {tees}')
        for w in warn: print('   warn', w)
        for e in errs: print('   ERROR', e)
        results.append((cid, course, geo, errs))
    if not results: raise SystemExit('no combination has hole positions')
    if dry: print('dry run: nothing uploaded'); return
    bad = [r[0] for r in results if r[3]]
    if bad and '--partial' in a and len(bad) < len(results):  # big club: upload only the combinations that pass
        results = [r for r in results if not r[3]]; print('leaving out', ', '.join(bad))
    elif bad and not force: raise SystemExit('not uploaded: fix the errors above or pass --force after checking the preview (or --partial for clubs with several combinations)')
    t = token()
    for cid, course, geo, _ in results:
        put(t, 'coursegeo/' + cid, geo); put(t, 'courses/' + cid, course); print('uploaded', cid)
    item.update({'status': 'done', 'cids': [r[0] for r in results], 'b18': url, 'when': time.strftime('%Y-%m-%d')})
    if dropped: item.update({'status': 'partial', 'note': 'hole positions left out (wrong in source): ' + '; '.join(dropped)})
    if bad and len(results) < len(bad) + len(results): item['note'] = 'left out (bad hole data): ' + ', '.join(bad)
    if nopos: item['note'] = (item.get('note', '') + '; ' if item.get('note') else '') + 'left out (no hole positions on 18Birdies): ' + ', '.join(nopos)
    json.dump(Q, open(QUEUE, 'w'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main()
