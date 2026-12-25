#!/usr/bin/env python3
"""Add hole positions to a course that already has a scorecard (import_scorecard.py wrote out/<cid>.card.json).

  python3 -I tools/courses/add_geo.py <queue-id> <points.json> [--dry] [--force] [--fit-card] [--src "..."]

--fit-card: when the mapped length is 15-120 m off the card, move the tee along the line of play to the card length
(sources often mark the forward tee).

points.json: {"h0": {"tee": [lat, lng], "green": [lat, lng], "aim": [lat, lng]?}, ...}  (0-based hole keys;
holes may be missing: the app lets players place those themselves). Front/back of green are set 12 m either side
of the green centre along the line of play. Sources: OSM golf=hole ways (osm_holes.py), or hand-mapping from
satellite imagery (see README step 9).

Checks tee-green lengths against par and, when the scorecard has distances, against the card (warns past 40 m).
The queue entry becomes `done` (all holes) or stays `partial` (some holes).
"""
import json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_course as ic  # noqa: E402


def build(card, pts, fit=False):
    course = card['course']; dists = card.get('dist_m') or {}
    tee_name = (course.get('tees') or ['Tee'])[0]
    holes, warn = {}, []
    for k, p in sorted(pts.items(), key=lambda kv: int(kv[0][1:])):
        if k not in course['pars'] or not p.get('tee') or not p.get('green'): continue
        tee, g, aim = [round(x, 7) for x in p['tee']], [round(x, 7) for x in p['green']], p.get('aim')
        prev = [round(x, 7) for x in aim] if aim else tee
        if fit and dists.get(k):  # source tee is a forward tee: move it back along the line of play to the card length
            L0 = (ic.dist(tee, prev) + ic.dist(prev, g)) if aim else ic.dist(tee, g); d = dists[k] - L0
            if 15 < abs(d) < 120: tee = ic.move(tee, prev if aim else g, -d); prev = prev if aim else tee
        h = {'par': course['pars'][k], 'tee': tee, 'tees': {ic.re.sub(r'[.$#\[\]/]', '-', tee_name): tee}, 'green': g,
             'front': ic.move(g, prev, 12), 'back': ic.move(g, prev, -12), 'line': [tee, prev, g] if aim else [tee, g]}
        if aim: h['aim'] = prev
        holes[k] = h
        L = (ic.dist(tee, prev) + ic.dist(prev, g)) if aim else ic.dist(tee, g)
        if dists.get(k) and abs(dists[k] - L) > 40: warn.append(f'H{int(k[1:]) + 1}: map {round(L)} m vs card {dists[k]} m')
    return holes, warn


def main():
    a = sys.argv[1:]
    if len(a) < 2: raise SystemExit(__doc__)
    qid, pfile = a[0], a[1]; opt = lambda k: a[a.index(k) + 1] if k in a else None
    Q = json.load(open(ic.QUEUE)); item = next((x for x in Q if x['id'] == qid), None)
    if not item: raise SystemExit(f'{qid} is not in queue.json')
    cid = (item.get('cids') or [ic.slug(qid.split('/', 1)[1])])[0]
    card = json.load(open(os.path.join(ic.OUT, cid + '.card.json')))
    holes, warn = build(card, json.load(open(pfile)), '--fit-card' in a)
    course = card['course']
    cen = [round(sum(h['green'][0] for h in holes.values()) / len(holes), 6), round(sum(h['green'][1] for h in holes.values()) / len(holes), 6)]
    sub = {k: course['pars'][k] for k in holes}
    errs = [e for e in ic.check(holes, sub, {}, cen, [item['lat'], item['lng']]) if not e.endswith(' holes')]
    n = course['holes']
    print(f"{cid}: {course['name']} · {len(holes)}/{n} holes positioned")
    for w in warn: print('   warn', w)
    for e in errs: print('   ERROR', e)
    t = int(time.time() * 1000)
    geo = {'center': cen, 'holes': holes, 't': t}
    course = dict(course, center=cen, t=t, src=opt('--src') or course['src'].replace(' (no hole positions yet)', '') + ' + hole positions')
    json.dump({'cid': cid, 'course': course, 'geo': geo, 'errors': errs, 'warnings': warn}, open(os.path.join(ic.OUT, cid + '.json'), 'w'), ensure_ascii=False, indent=1)
    if '--dry' in a: print('dry run: nothing uploaded'); return
    if errs and '--force' not in a: raise SystemExit('not uploaded: fix the errors above (or --force after checking the preview)')
    tk = ic.token(); ic.put(tk, 'coursegeo/' + cid, geo); ic.put(tk, 'courses/' + cid, course); print('uploaded', cid)
    missing = [str(int(k[1:]) + 1) for k in course['pars'] if k not in holes]
    item.update({'status': 'done' if not missing else 'partial', 'cids': [cid], 'when': time.strftime('%Y-%m-%d'),
                 'note': course['src'] + ('' if not missing else f"; holes without positions: {', '.join(missing)}")})
    json.dump(Q, open(ic.QUEUE, 'w'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main()
