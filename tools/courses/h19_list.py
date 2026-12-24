#!/usr/bin/env python3
"""List every Thai golf course from Hole19's public course directory (name + location), for queue.py build-h19.
Walks country → regions → cities (each directory page shows 10 courses), politely (1 request/second).
  python3 -I tools/courses/h19_list.py <out.json>
"""
import html, json, re, sys, time, urllib.request

BASE = 'https://www.hole19golf.com/courses/countries/thailand'


def get(url):
    for k in range(4):
        try:
            s = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read().decode()
            for nm, b in re.findall(r'data-dom-id="([A-Za-z]+)-react-component[^"]*">(\{.*?\})</script>', s, re.S):
                if nm == 'LocationCourses': return json.loads(html.unescape(b))
            return None
        except Exception as e:
            if '404' in str(e): return None
            time.sleep(3 + 3 * k)
    return None


def main():
    out = sys.argv[1]; found = {}; time.sleep(0)
    def take(d, where):
        for c in (d or {}).get('course_identities', []):
            found.setdefault(c['slug'], {'slug': c['slug'], 'name': c['name'], 'location': c.get('location'), 'lat': c['latitude'], 'lng': c['longitude'], 'where': where})
    top = get(BASE); take(top, 'thailand'); total = top['total_count']
    for r in top['places']:
        time.sleep(1); d = get(f"{BASE}/regions/{r['slug']}"); take(d, r['slug'])
        if not d: print('no page', r['slug'], flush=True); continue
        if d['total_count'] > len(d['course_identities']):
            for c in d['places']:
                time.sleep(1); take(get(f"{BASE}/cities/{c['slug']}"), r['slug'] + '/' + c['slug'])
        print(f"{r['slug']}: {d['total_count']} · found so far {len(found)}/{total}", flush=True)
        json.dump(list(found.values()), open(out, 'w'), ensure_ascii=False)
    json.dump(list(found.values()), open(out, 'w'), ensure_ascii=False)
    print('done', len(found), 'of', total)


if __name__ == '__main__':
    main()
