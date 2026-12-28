#!/usr/bin/env python3
"""Hole positions from a round you played with a GPS watch (README step 12).

  python3 -I tools/courses/track_holes.py <cid> <round.fit> <points-out.json> [--start 10]   (pip install fitdecode)

Reads the watch's GPS track (Garmin activity .fit), finds the places the player stood still (tee shots, putting),
then picks, in time order, a tee stop and a green stop for each hole so that tee-to-green lengths match the card
(out/<cid>.card.json) and each tee is a short walk from the previous green. The time order fixes the hole numbers,
which satellite pictures cannot. Try --start 1 and --start 10 (a round may start on the back nine): the lower cost wins.
Check on a picture (satgrid.py --pts), then add_geo.py <queue-id> points.json --fit-card --src "... from a played round".
"""
import datetime, json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 110574, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))


def track(path):
    import fitdecode
    sc = 180 / 2 ** 31; out = []
    with fitdecode.FitReader(path) as fr:
        for m in fr:
            if isinstance(m, fitdecode.FitDataMessage) and m.name == 'record' and m.has_field('position_lat') and m.get_value('position_lat') is not None:
                out.append((m.get_value('timestamp').timestamp(), m.get_value('position_lat') * sc, m.get_value('position_long') * sc))
    return out


def stops(T, min_s=30, rad=12):
    out = []; i = 0
    while i < len(T):
        j = i; la, lo = T[i][1], T[i][2]
        while j + 1 < len(T) and dist((la, lo), T[j + 1][1:]) < rad:
            j += 1; la = sum(t[1] for t in T[i:j + 1]) / (j - i + 1); lo = sum(t[2] for t in T[i:j + 1]) / (j - i + 1)
        if T[j][0] - T[i][0] >= min_s: out.append(((round(la, 7), round(lo, 7)), T[j][0] - T[i][0]))
        i = j + 1
    return out


def number(S, L):
    """DP over stops in time order: hole h = (tee stop a, green stop b), a < b < next tee."""
    lc = lambda x, c: ((abs(x - c) - max(15, 0.06 * c)) / 20) ** 2 if abs(x - c) > max(15, 0.06 * c) else 0
    wc = lambda x: ((x - 90) / 30) ** 2 if x > 90 else 0
    P = [s[0] for s in S]; D = [s[1] for s in S]; N = len(P); n = len(L); INF = 1e18
    f = [[INF] * N for _ in range(n)]; arg = [[None] * N for _ in range(n)]
    for h in range(n):
        g = [0.0 if h == 0 else INF] * N; ga = [None] * N
        if h:
            for a in range(N):
                for b in range(a):
                    v = f[h - 1][b] + wc(dist(P[b], P[a]))
                    if v < g[a]: g[a], ga[a] = v, b
        for b in range(N):
            for a in range(b):
                v = g[a] + lc(dist(P[a], P[b]), L[h]) - min(D[b], 240) / 240 * 0.3  # putting: a long stop
                if v < f[h][b]: f[h][b], arg[h][b] = v, (a, ga[a])
    b = min(range(N), key=lambda x: f[n - 1][x]); cost = f[n - 1][b]; res = [None] * n
    for h in range(n - 1, -1, -1):
        a, pb = arg[h][b]; res[h] = (P[a], P[b]); b = pb
    return cost, res


def main():
    a = sys.argv[1:]; cid, fit, pout = a[0], a[1], a[2]
    start = int(a[a.index('--start') + 1]) if '--start' in a else 1
    card = json.load(open(os.path.join(HERE, 'out', f'{cid}.card.json')))
    n = card['course']['holes']; order = [(start - 1 + k) % n for k in range(n)]
    L = [card['dist_m'][f'h{h}'] for h in order]
    S = stops(track(fit)); cost, res = number(S, L); pts = {}
    for k, (t, g) in enumerate(res):
        h = order[k]; pts[f'h{h}'] = {'tee': list(t), 'green': list(g)}
        print(f'H{h + 1:2d} card {L[k]:3d} m  map {dist(t, g):4.0f} m')
    print(f'{len(S)} stops, cost {cost:.2f} (start on hole {start})')
    json.dump(pts, open(pout, 'w'), indent=1)


if __name__ == '__main__':
    main()
