#!/usr/bin/env python3
"""Scorecard-only import for a course that has no hole positions anywhere (not on 18Birdies, not in OpenStreetMap).

Source: the course's public Golfify page or Hole19 page (par, stroke index and tees; Hole19 also gives the Thai name). The app then fills par/SI/tees when a group
picks the course; players can still place the holes themselves with the app's hole setup (map tab → ⚙️ → 🛠).

  python3 -I tools/courses/import_scorecard.py <queue-id> <golfify-or-hole19-url> [--dry] [--alias "..."]

The queue entry becomes `partial` (scorecard only), so a later run can add hole positions when a source appears.
"""
import json, os, re, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_course as ic  # noqa: E402  (shared helpers: dist, token, put, slug, QUEUE)


def main():
    a = sys.argv[1:]
    if len(a) < 2: raise SystemExit(__doc__)
    qid, url = a[0], a[1]; opt = lambda k: a[a.index(k) + 1] if k in a else None
    Q = json.load(open(ic.QUEUE)); item = next((x for x in Q if x['id'] == qid), None)
    if not item: raise SystemExit(f'{qid} is not in queue.json')
    s = urllib.request.urlopen(urllib.request.Request(url, headers=ic.UA), timeout=40).read().decode()
    if 'hole19golf.com' in url:
        ci = json.loads(re.search(r'id="js-react-on-rails-component-CourseProfile[^>]*>(.*?)</script>', s, re.S).group(1))['course_identity']
        card = ci['default_course_scorecard']['scorecard']; n = len(card)
        pars = {'h%d' % (h['hole_index'] - 1): int(h['par']) for h in card}
        si = {'h%d' % (h['hole_index'] - 1): int(h['stroke_index']) for h in card if h.get('stroke_index')}
        cen = [round(ci['latitude'], 6), round(ci['longitude'], 6)]
        tl = [t for c in ci.get('courses') or [] for t in (c.get('active_version') or {}).get('tees') or []]
        tee_names = list(dict.fromkeys(t['name'].title() for t in sorted(tl, key=lambda t: -t.get('distance', 0))))
        fac = {'clubName': ci['name']}; native = ci.get('native_name'); srcname = 'Hole19'
        unit = 1.0 if ci.get('distance_unit') == 'metric' else 0.9144
        dists = {'h%d' % (h['hole_index'] - 1): round(h['distance'] * unit) for h in card if h.get('distance')}
    else:
        d = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S).group(1))['props']['pageProps']
        fac, tees = d['facility'], d['tees']
        holes = tees[0]['holeInformation']; n = len(holes)
        pars = {'h%d' % (h['number'] - 1): int(h['par']) for h in holes}
        si = {'h%d' % (h['number'] - 1): int(h['si']) for h in holes if h.get('si')}
        cen = [round(fac['latitude'], 6), round(fac['longitude'], 6)]
        tee_names = [t.get('teeName') or t.get('teeColor') for t in tees]; native = None; srcname = 'Golfify'; dists = {}
    errs = []
    if n not in (9, 18): errs.append(f'{n} holes')
    if not (54 <= sum(pars.values()) <= 76 if n == 18 else 27 <= sum(pars.values()) <= 38): errs.append(f'par total {sum(pars.values())}')
    if ic.dist(cen, [item['lat'], item['lng']]) > 4000: errs.append(f'{srcname} location is more than 4 km from the queued course')
    if sorted(si.values()) != list(range(1, n + 1)): si = {}
    cid = ic.slug(qid[4:]) if qid.startswith('h19/') else ic.slug(qid)
    name = fac.get('clubName') or item['name']
    aliases = list(dict.fromkeys([x for x in [item['name'], native, opt('--alias')] if x and x != name]))
    course = {'name': name, 'aliases': aliases, 'center': cen, 'holes': n, 'pars': pars, 'si': si,
              'tees': tee_names, 'src': f'{srcname} scorecard (no hole positions yet)', 't': int(time.time() * 1000)}
    os.makedirs(ic.OUT, exist_ok=True); json.dump({'cid': cid, 'course': course, 'dist_m': dists, 'src_url': url}, open(os.path.join(ic.OUT, cid + '.card.json'), 'w'), ensure_ascii=False, indent=1)
    print(f"{cid}: {name} · {n} holes · par {sum(pars.values())} · tees {course['tees']}")
    for e in errs: print('   ERROR', e)
    if '--dry' in a: print('dry run: nothing uploaded'); return
    if errs: raise SystemExit('not uploaded')
    ic.put(ic.token(), 'courses/' + cid, course); print('uploaded', cid, '(scorecard only)')
    item.update({'status': 'partial', 'cids': [cid], 'note': f'scorecard only ({srcname}); no hole positions on 18Birdies or OSM', 'card': url, 'when': time.strftime('%Y-%m-%d')})
    json.dump(Q, open(ic.QUEUE, 'w'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main()
