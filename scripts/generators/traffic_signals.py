"""Traffic lights on the approaches to mapped signals (owner request 2026-12-23).

data/overrides/traffic-signals-2026-12-23.json names the signals and their years.
Every carriageway that leaves the signal is an approach: the post stands on the
right of the driver, before the crossing or the edge of the crossed road, clear of
all roads and walks. Posts are inferred, only the signal itself is mapped or seen.
"""
import json
import math

CARRIAGEWAYS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service',
                'secondary_link', 'tertiary_link', 'trunk_link', 'primary_link'}
MAIN = CARRIAGEWAYS-{'service'}


def _routes(data, year):
    out = []
    for r in data['roads']+data['environment']['paths']:
        for p in r.get('periods') or []:
            if p['year'] == year:
                out.append(dict(id=r['id'], kind=r['kind'], width=p.get('width') or r['width'], points=p.get('points') or r['points']))
    return out


def _nearest(p, line):
    best = None
    for i, (a, b) in enumerate(zip(line, line[1:])):
        dx, dz = b[0]-a[0], b[1]-a[1]
        size = dx*dx+dz*dz
        if not size:
            continue
        t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/size))
        q = (a[0]+dx*t, a[1]+dz*t)
        d = math.dist(p, q)
        if best is None or d < best[0]:
            best = (d, q, i)
    return best


def _walk(line, i, q, way, length):
    """The point `length` metres along the line from q, or None where it ends before."""
    rest = [q, *(line[i+1:] if way > 0 else line[:i+1][::-1])]
    for a, b in zip(rest, rest[1:]):
        d = math.dist(a, b)
        if d >= length:
            return (a[0]+(b[0]-a[0])*length/d, a[1]+(b[1]-a[1])*length/d), ((b[0]-a[0])/d, (b[1]-a[1])/d)
        length -= d
    return None


def _clear(p, routes, solids, narrow):
    """On the second try a post may stand at the edge of a wide walk, as many do."""
    return (all(_nearest(p, r['points'])[0] > (min(.75, r['width']/2+.3) if narrow and r['kind'] not in CARRIAGEWAYS else r['width']/2+.3) for r in routes)
            and all(math.dist(p, q) > .8 for q in solids))


def _ring_distance(p, ring):
    inside = False
    for a, b in zip(ring, ring[1:]+ring[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:
            inside = not inside
    return 0 if inside else _nearest(p, ring+ring[:1])[0]


def apply_traffic_signals(data, root):
    path = root/'data/overrides/traffic-signals-2026-12-23.json'
    if not path.exists():
        return
    spec, known = json.loads(path.read_text()), {e['id'] for e in data['evidence']}
    env, out, bare = data['environment'], [], []
    for year in (1985, 2005, 2025):
        routes = _routes(data, year)
        lots = [s['points'] for s in env.get('parkingAreas', []) if s.get('from', 1985) <= year <= s.get('to', 2025)]
        homes = [b['footprint'] for b in data['buildings'] if year in b.get('observedPeriods', (1985, 2005, 2025))]
        posts = []
        for row in spec['signals']:
            if year not in row['eras']:
                continue
            refs = row['evidence'].get(str(year), [])
            assert refs and not set(refs)-known, (row['key'], set(refs)-known)
            at = row.get('places', {}).get(str(year), row['at'])  # the junction moved with the rebuilt highway
            near = [r for r in routes if _nearest(at, r['points'])[0] < 60]
            roads = [(r, _nearest(at, r['points'])) for r in near if r['kind'] in MAIN]
            roads = [(r, n) for r, n in roads if n[0] < 9]
            if not roads:
                roads = [(r, n) for r, n in ((r, _nearest(at, r['points'])) for r in near if r['kind'] in CARRIAGEWAYS) if n[0] < 6]
            if row['kind'] == 'crossing' and roads:
                roads = [min(roads, key=lambda q: q[1][0])]
            count = 0
            for r, (_d, q, i) in roads:
                others = [o['width']/2 for o, _n in roads if o['id'] != r['id']]
                for way in (1, -1):
                    hit = next((h for s in (3, 5, 7, 9, 12) if (h := _walk(r['points'], i, q, way, max([2.4, *[o+1.6 for o in others]])+s-3))
                                and all(_nearest(h[0], o['points'])[0] > o['width']/2+.6 for o, _n in roads if o['id'] != r['id'])), None)
                    if hit is None:
                        continue
                    p, u = hit  # the driver comes from u; their right hand is (-u.z, u.x)
                    spot = None
                    for k in range(36):
                        k, narrow = k % 18, k > 17
                        s = (p[0]-u[1]*(r['width']/2+.6+k*.25), p[1]+u[0]*(r['width']/2+.6+k*.25))
                        if _clear(s, near, posts, narrow) and all(_ring_distance(s, ring) > .3 for ring in lots) and all(_ring_distance(s, ring) > .6 for ring in homes):
                            spot = s
                            break
                    if spot is None:
                        continue
                    posts.append(spot)
                    count += 1
                    out.append({'id': 'signal-%s-%d-%d' % (row['key'], year, count), 'position': [round(spot[0], 2), round(spot[1], 2)],
                                'yaw': round(math.atan2(u[0], u[1]), 4), 'arm': round(min(6, math.dist(spot, p)), 1) if r['kind'] in ('trunk', 'primary') else 0,
                                'crossing': row['kind'] == 'crossing', 'from': year, 'to': year, 'confidence': 'inferred', 'evidence': refs,
                                'note': row.get('note', spec['note'])})
            if not count:
                bare.append((row['key'], year))
    env['trafficLights'] = out
    print('Traffic lights:', len(out), 'posts at', {y: len({o['id'].rsplit('-', 1)[0] for o in out if o['from'] == y}) for y in (2005, 2025)}, 'without a clear place:', bare)
