#!/usr/bin/env python3
"""Fill gaps in the Hole19 course list: each course page lists its 6 nearest courses, so walk outward from the
known ones (closest to Bangkok first) until nothing new turns up. 1 request/second.
  python3 -I tools/courses/h19_nearby.py <h19.json> [max_km]
"""
import html, json, math, re, sys, time, urllib.request

BKK = (13.7563, 100.5018)


def km(a, b):
    R = 6371; r = math.pi / 180
    x = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))


def page(slug):
    for k in range(3):
        try:
            s = urllib.request.urlopen(urllib.request.Request(f'https://www.hole19golf.com/courses/{slug}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read().decode()
            for nm, b in re.findall(r'data-dom-id="([A-Za-z]+)-react-component[^"]*">(\{.*?\})</script>', s, re.S):
                if nm == 'CourseProfile': return json.loads(html.unescape(b))
            return None
        except Exception as e:
            if '404' in str(e): return None
            time.sleep(3 + 3 * k)


def main():
    f = sys.argv[1]; lim = float(sys.argv[2]) if len(sys.argv) > 2 else 9999
    L = {x['slug']: x for x in json.load(open(f))}; seen = set()
    while True:
        todo = sorted([x for x in L.values() if x['slug'] not in seen and km(BKK, (x['lat'], x['lng'])) <= lim], key=lambda x: km(BKK, (x['lat'], x['lng'])))
        if not todo: break
        x = todo[0]; seen.add(x['slug']); time.sleep(1); d = page(x['slug'])
        if not d: continue
        ci = d['course_identity']
        x['holes'] = sum((c.get('holes_count') or 0) for c in ci.get('courses') or []) or None
        for n in ci.get('nearby_course_identities') or []:
            if n.get('country_code') == 'TH' and n['slug'] not in L:
                L[n['slug']] = {'slug': n['slug'], 'name': n['name'], 'location': n.get('location'), 'lat': n['latitude'], 'lng': n['longitude'], 'where': 'nearby'}
                print('new', n['name'], flush=True)
        json.dump(list(L.values()), open(f, 'w'), ensure_ascii=False)
    print('total', len(L))


if __name__ == '__main__':
    main()
