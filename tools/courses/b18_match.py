"""Match pending queue courses to 18Birdies clubs from b18_th.json by distance + name.
Usage: python3 -I b18_match.py N   -> prints JSON lines {id, name, km, url, b18name, dist_m, score} for the next N pending courses."""
import json, math, re, sys, os
D = os.path.dirname(os.path.abspath(__file__))
Q = json.load(open(os.path.join(D, 'queue.json'))); B = json.load(open(os.path.join(D, 'b18_th.json')))
STOP = {'golf', 'club', 'country', 'course', 'resort', 'and', 'the', 'spa', 'sports', 'sport', 'gc', 'cc', 'at', 'links', 'th', 'by', 'royal', 'thai'}
def words(s): return {w for w in re.findall(r'[a-z0-9]+', s.lower()) if w not in STOP}
def dist(a, b, c, d): return math.hypot((a - c) * 110600, (b - d) * 110600 * math.cos(math.radians(a)))
n = int(sys.argv[1]) if len(sys.argv) > 1 else 50
for x in [q for q in Q if q['status'] == 'pending'][:n]:
    best = None
    for b in B:
        dm = dist(x['lat'], x['lng'], b['lat'], b['lng'])
        if dm > 5000: continue
        wq, wb = words(x['name']), words(b['name'])
        sim = len(wq & wb) / max(1, len(wq | wb))
        score = sim * 2 - dm / 3000
        if not best or score > best[0]: best = (score, b, dm, sim)
    out = {'id': x['id'], 'name': x['name'], 'km': x['km']}
    if best: out.update({'url': best[1]['url'], 'b18name': best[1]['name'], 'dist_m': round(best[2]), 'sim': round(best[3], 2), 'holes': best[1].get('holes')})
    print(json.dumps(out, ensure_ascii=False))
