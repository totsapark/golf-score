"""Crawl 18Birdies' public "nearby clubs" API to list every club in Thailand with its location (1 request/second).
Writes b18_th.json: [{id, name, lat, lng, holes, address, url}]. Used to find the 18Birdies page of a queued course by distance."""
import json, re, sys, time, urllib.request, os
API = 'https://18birdies.com/usercentral/api/course/listing/getNearByClubs'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'b18_th.json')
def near(cid):
    req = urllib.request.Request(API, data=json.dumps({'clubId': {'id': cid}}).encode(), headers={'content-type': 'application/json', 'User-Agent': 'golf-live-course-import'})
    d = json.loads(urllib.request.urlopen(req, timeout=30).read())
    return [c['clubBrief'] for c in d.get('clubCards') or []]
def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
seeds = sys.argv[1:] or ['7a808f20-86ac-11e4-8c28-020000005b00']
clubs = {c['id']: c for c in json.load(open(OUT))} if os.path.exists(OUT) else {}
todo = list(dict.fromkeys(seeds + list(clubs))); done = set()
TH = None
while todo:
    cid = todo.pop(0)
    if cid in done: continue
    done.add(cid)
    try: res = near(cid)
    except Exception as e: print('fail', cid, e); time.sleep(3); continue
    for b in res:
        g = b.get('geoPoint') or {}; lat, lng = g.get('latitude'), g.get('longitude')
        if lat is None or not (5.4 < lat < 20.6 and 97.2 < lng < 105.8): continue
        if TH is None and b.get('countryId'): TH = b['countryId'].get('id') if isinstance(b['countryId'], dict) else b['countryId']
        ctry = b['countryId'].get('id') if isinstance(b.get('countryId'), dict) else b.get('countryId')
        if ctry != TH: continue
        i = b['id']['id'] if isinstance(b['id'], dict) else b['id']
        if i not in clubs:
            clubs[i] = {'id': i, 'name': b.get('name', '').strip(), 'lat': lat, 'lng': lng, 'holes': b.get('totalHoleCount') or b.get('holeCount'),
                        'address': (b.get('address') or '').strip(), 'url': f"https://18birdies.com/golf-courses/club/{i}/{slug(b.get('name', 'club'))}"}
            todo.append(i)
    if len(done) % 20 == 0:
        json.dump(list(clubs.values()), open(OUT, 'w'), ensure_ascii=False, indent=0); print(len(done), 'queried,', len(clubs), 'clubs', flush=True)
    time.sleep(1)
json.dump(list(clubs.values()), open(OUT, 'w'), ensure_ascii=False, indent=0); print('done:', len(clubs), 'clubs')
