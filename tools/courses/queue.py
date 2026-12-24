#!/usr/bin/env python3
"""Course import queue: every golf course in Thailand, nearest to Bangkok first.

  python3 -I tools/courses/queue.py build-h19 <h19.json>        # (re)build from h19_list.py output, keeps statuses
  python3 -I tools/courses/queue.py build <osm-courses.json>   # (or) from an OpenStreetMap export
  python3 -I tools/courses/queue.py next [N]                     # the next N pending courses (default 10)
  python3 -I tools/courses/queue.py skip <id> "<reason>"         # e.g. not on 18Birdies, closed, driving range only
  python3 -I tools/courses/queue.py stats
"""
import json, math, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
QUEUE = os.path.join(HERE, 'queue.json')
BKK = (13.7563, 100.5018)  # Bangkok centre
# courses already in the library before the queue existed (their OSM ids or names)
DONE_BEFORE = {'way/154652547': 'osm-way-154652547', 'way/764608240': 'osm-way-764608240'}


def dist_km(a, b):
    R = 6371; r = math.pi / 180
    x = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


def load():
    return json.load(open(QUEUE)) if os.path.exists(QUEUE) else []


def save(Q):
    json.dump(Q, open(QUEUE, 'w'), ensure_ascii=False, indent=0)


def build(src):
    old = {x['id']: x for x in load()}
    els = json.load(open(src)); out = []
    for e in els:
        t = e.get('tags', {}); c = e.get('center') or {}
        if not c or t.get('golf') in ('miniature', 'driving_range') or t.get('leisure') != 'golf_course': continue
        name = t.get('name') or t.get('name:en') or t.get('name:th')
        if not name: continue
        if any(w in (name + ' ' + (t.get('name:en') or '')).lower() for w in ('driving range', 'mini golf', 'minigolf', 'ไดร์ฟ', 'ไดรฟ์')): continue
        qid = f"{e['type']}/{e['id']}"
        it = {'id': qid, 'name': name, 'name_en': t.get('name:en'), 'name_th': t.get('name:th'), 'lat': round(c['lat'], 6), 'lng': round(c['lon'], 6),
              'km': round(dist_km(BKK, (c['lat'], c['lon'])), 1), 'status': 'pending'}
        if qid in old: it.update({k: v for k, v in old[qid].items() if k in ('status', 'cids', 'b18', 'note', 'when', 'aliases')})
        if qid in DONE_BEFORE and it['status'] == 'pending': it.update({'status': 'done', 'cids': [DONE_BEFORE[qid]], 'note': 'already in the library'})
        out.append(it)
    # keep hand-added entries (no OSM object)
    out += [x for x in old.values() if not x['id'].startswith(('way/', 'relation/'))]
    out.sort(key=lambda x: x['km'])
    save(out); stats(out)


def library():
    """Centres of the courses already in the app's library: {cid: [lat, lng]}"""
    import urllib.request
    key = 'AIzaSyDyAcF752XpBKRK-c2jKCi1TKi97UTjmXY'; db = 'https://golf-live-3cf01-default-rtdb.asia-southeast1.firebasedatabase.app'
    t = json.load(urllib.request.urlopen(urllib.request.Request(f'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key={key}', data=b'{"returnSecureToken":true}', headers={'Content-Type': 'application/json'}), timeout=20))['idToken']
    cs = json.load(urllib.request.urlopen(f'{db}/courses.json?auth={t}', timeout=40)) or {}
    return {cid: c['center'] for cid, c in cs.items() if c.get('center')}


def build_h19(src):
    old = {x['id']: x for x in load()}; lib = library(); out = []
    taken = {cid for x in old.values() for cid in x.get('cids') or []}
    for c in json.load(open(src)):
        qid = 'h19/' + c['slug']
        it = {'id': qid, 'name': c['name'], 'location': c.get('location'), 'lat': c['lat'], 'lng': c['lng'], 'km': round(dist_km(BKK, (c['lat'], c['lng'])), 1), 'status': 'pending'}
        if qid in old: it.update({k: v for k, v in old[qid].items() if k in ('status', 'cids', 'b18', 'note', 'when', 'aliases', 'name_th')})
        near = [cid for cid, cen in lib.items() if dist_km(cen, (c['lat'], c['lng'])) < 1.5]
        if it['status'] == 'pending' and near:
            it.update({'status': 'done', 'cids': near, 'note': 'already in the library'}); taken |= set(near)
        out.append(it)
    out += [x for x in old.values() if not x['id'].startswith('h19/') and not set(x.get('cids') or []) & {c for o in out for c in o.get('cids') or [] if o['id'].startswith('h19/')}]
    out.sort(key=lambda x: x['km'])
    save(out); stats(out)


def stats(Q=None):
    Q = Q or load(); from collections import Counter
    c = Counter(x['status'] for x in Q)
    print(f"{len(Q)} courses · " + ' · '.join(f'{k} {v}' for k, v in c.items()))
    done = [x for x in Q if x['status'] == 'done']
    if done: print('furthest done:', max(x['km'] for x in done), 'km from Bangkok')


def main():
    a = sys.argv[1:]
    if not a: raise SystemExit(__doc__)
    if a[0] == 'build': build(a[1])
    elif a[0] == 'build-h19': build_h19(a[1])
    elif a[0] == 'next':
        n = int(a[1]) if len(a) > 1 else 10
        for x in [x for x in load() if x['status'] == 'pending'][:n]:
            print(json.dumps({k: x.get(k) for k in ('id', 'name', 'name_en', 'name_th', 'location', 'lat', 'lng', 'km') if x.get(k) is not None}, ensure_ascii=False))
    elif a[0] == 'skip':
        Q = load(); x = next(x for x in Q if x['id'] == a[1]); x.update({'status': 'skipped', 'note': a[2] if len(a) > 2 else '', 'when': time.strftime('%Y-%m-%d')}); save(Q); print('skipped', x['name'])
    elif a[0] == 'add':  # add <id> <name> <lat> <lng>: a course OSM does not have
        Q = load(); lat, lng = float(a[3]), float(a[4])
        Q.append({'id': a[1], 'name': a[2], 'lat': lat, 'lng': lng, 'km': round(dist_km(BKK, (lat, lng)), 1), 'status': 'pending'}); Q.sort(key=lambda x: x['km']); save(Q)
    elif a[0] == 'stats': stats()


if __name__ == '__main__':
    main()
