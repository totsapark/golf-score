#!/usr/bin/env python3
"""Number hand-mapped holes from the scorecard (README step 11: needs a numbered layout to check against).

  python3 -I tools/courses/route_holes.py <cid> <segs.json> <points-out.json> [--club lat,lng] [--beam 30000] [--show 4]

segs.json: the holes read off satellite pictures, in any order and without numbers:
  [{"t": [lat, lng], "g": [lat, lng], "m": [lat, lng]?, "fix": true?}, ...]
t and g are the two ends of a fairway (tee box and green); m is a dogleg corner. Without "fix" the hole may be
played either way round; with it, t is known to be the tee.

A course is a chain: each hole is about as long as the card says, and its tee is a short walk from the previous
green; holes 1 and 10 start at the clubhouse, 9 and 18 end there. The search (beam search over orders and
directions) scores every numbering on those rules and prints the best few. Trust it only when the best is well
ahead of the runner-up; check it on a picture (satgrid.py --pts) before add_geo.py, and record these courses as
unverified: players fix wrong holes in the app (saveCourseGeo).
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def dist(a, b):
    dy = (a[0] - b[0]) * 110574.0; dx = (a[1] - b[1]) * 111320.0 * math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot(dx, dy)


def seg_len(s, rev):
    t, g = (s['g'], s['t']) if rev else (s['t'], s['g'])
    return dist(t, s['m']) + dist(s['m'], g) if s.get('m') else dist(t, g)


def ends(s, rev):
    return (s['g'], s['t']) if rev else (s['t'], s['g'])


def len_cost(L, c):
    e = abs(L - c) - max(20.0, 0.07 * c)
    return (e / 25.0) ** 2 if e > 0 else 0.0


def walk_cost(w, free=120.0):
    return ((w - free) / 40.0) ** 2 if w > free else 0.0


MISS = 6.0  # cost of leaving a hole unmapped (the app lets players place it)


def solve(S, card_len, club=None, beam=30000):
    n = len(card_len); half = n // 2 if n >= 18 else None
    opts = [(i, r) for i in range(len(S)) for r in ((False, True) if not S[i].get('fix') else (False,))]
    states = [(0.0, ())]
    for h in range(n):
        nxt = []
        for c, seq in states:
            used = {i for i, _ in seq}
            prev_g = ends(S[seq[-1][0]], seq[-1][1])[1] if seq and seq[-1][0] is not None else None
            nxt.append((c + MISS, seq + ((None, False),)))
            for i, r in opts:
                if i in used: continue
                t, g = ends(S[i], r)
                cc = c + len_cost(seg_len(S[i], r), card_len[h])
                if h == 0 or h == half:
                    if club: cc += walk_cost(dist(club, t), 200)
                    if h == half and prev_g: cc += 0.3 * walk_cost(dist(prev_g, t), 250)
                elif prev_g:
                    cc += walk_cost(dist(prev_g, t))
                if club and (h == n - 1 or h + 1 == half): cc += walk_cost(dist(g, club), 250)
                nxt.append((cc, seq + ((i, r),)))
        nxt.sort(key=lambda x: x[0]); states = nxt[:beam]
    if not club:  # no clubhouse: close the loop instead
        def close(q):
            if q[-1][0] is None or q[0][0] is None: return 0.0
            return walk_cost(dist(ends(S[q[-1][0]], q[-1][1])[1], ends(S[q[0][0]], q[0][1])[0]), 200)
        states = [(c + close(q), q) for c, q in states]
    # a mapped hole left out of the numbering is as bad as an unmapped one
    states = sorted(((c + MISS * (len(S) - sum(1 for i, _ in q if i is not None)), q) for c, q in states), key=lambda x: x[0])
    return states


def main():
    a = sys.argv[1:]; opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    cid, sfile, pout = a[0], a[1], a[2]
    card = json.load(open(os.path.join(HERE, 'out', f'{cid}.card.json')))
    n = card['course']['holes']; L = [card['dist_m'][f'h{i}'] for i in range(n)]; P = [card['course']['pars'][f'h{i}'] for i in range(n)]
    S = json.load(open(sfile))
    club = list(map(float, opt('--club').split(','))) if opt('--club') else None
    res = solve(S, L, club, int(opt('--beam', 30000)))
    best = res[0][1]
    for k, (c, seq) in enumerate(res[:int(opt('--show', 4))]):
        diff = sum(1 for x, y in zip(seq, best) if x != y)
        print(f'#{k + 1} score {c:8.2f}  holes differing from best: {diff:2d}')
    out = {}; prev = club
    for h, (i, r) in enumerate(best):
        if i is None: print(f'  H{h + 1:2d} par {P[h]} card {L[h]:3d} m  -- not mapped'); prev = None; continue
        t, g = ends(S[i], r); Lm = seg_len(S[i], r)
        w = dist(prev, t) if prev else 0
        print(f'  H{h + 1:2d} par {P[h]} card {L[h]:3d} m  map {Lm:4.0f} m  walk from previous {w:4.0f} m  seg #{i}{" reversed" if r else ""}')
        out[f'h{h}'] = {'tee': t, 'green': g, **({'aim': S[i]['m']} if S[i].get('m') else {})}
        prev = g
    json.dump(out, open(pout, 'w'), indent=1); print('wrote', pout)


if __name__ == '__main__':
    main()
