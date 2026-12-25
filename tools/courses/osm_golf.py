#!/usr/bin/env python3
"""Count / fetch OSM golf features around a course: osm_golf.py <lat> <lng> [radius_deg] [--json out.json]"""
import sys, json, time, urllib.request, xml.etree.ElementTree as ET
def fetch(lat, lng, r=0.012):
    url = f'https://api.openstreetmap.org/api/0.6/map?bbox={lng-r:.5f},{lat-r:.5f},{lng+r:.5f},{lat+r:.5f}'
    req = urllib.request.Request(url, headers={'User-Agent': 'golf-live-course-import/1.0'})
    root = ET.fromstring(urllib.request.urlopen(req, timeout=90).read())
    nodes = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
    feats = []
    for el in list(root.iter('way')) + list(root.iter('node')):
        tags = {t.get('k'): t.get('v') for t in el.iter('tag')}
        if 'golf' not in tags and tags.get('leisure') != 'golf_course': continue
        pts = [nodes[nd.get('ref')] for nd in el.iter('nd') if nd.get('ref') in nodes] if el.tag == 'way' else [(float(el.get('lat')), float(el.get('lon')))]
        feats.append({'type': el.tag, 'id': el.get('id'), 'tags': tags, 'pts': pts})
    return feats
if __name__ == '__main__':
    lat, lng = float(sys.argv[1]), float(sys.argv[2]); r = float(sys.argv[3]) if len(sys.argv) > 3 and not sys.argv[3].startswith('-') else 0.012
    f = fetch(lat, lng, r)
    from collections import Counter
    print(dict(Counter(x['tags'].get('golf', 'course') for x in f)))
    if '--json' in sys.argv: json.dump(f, open(sys.argv[sys.argv.index('--json') + 1], 'w'))
