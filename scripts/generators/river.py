"""Десна: пруд у плотины, русло ниже неё и ручьи (owner request 2026-12-23: «берег реки»).

data/overrides/river-desna.json holds the mapped outlines and assumed levels.
`shape_terrain` presses the basin into the conditioned 10 m elevation grid;
where that ground rises through the level is the shoreline, so the water sheet
itself reaches a few metres under the bank. `apply_river` adds the sheets.
"""
import json
import math


def _spec(root):
    p = root/'data/overrides/river-desna.json'
    return json.loads(p.read_text()) if p.exists() else None


def _segment(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dz)


def _line(p, line):
    return min(_segment(p, a, b) for a, b in zip(line, line[1:]))


def _signed(p, ring):
    """Distance to the outline, negative inside."""
    inside = False
    for a, b in zip(ring, ring[1:]+ring[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:
            inside = not inside
    d = _line(p, ring+ring[:1])
    return -d if inside else d


def _bank(natural, level, d, slope, reach):
    """Ground height at signed distance d from the waterline."""
    if d <= 0:
        return level-min(1.6, slope*-d)
    t = min(1, d/reach)
    s = t*t*(3-2*t)
    return level+slope*d*(1-s)+max(.5, natural-level)*s


def shape_terrain(grid, root):
    spec = _spec(root)
    if not spec:
        return
    pond, low, isle = spec['pond'], spec['channel'], spec['island']
    points = pond['points']+low['points']
    x0, x1 = min(p[0] for p in points)-pond['bank'], max(p[0] for p in points)+pond['bank']
    z0, z1 = min(p[1] for p in points)-pond['bank'], max(p[1] for p in points)+pond['bank']
    out, cols, step, changed = grid['heights'], grid['columns'], grid['step'], 0
    dam = spec['dam']['points']
    for j in range(grid['rows']):
        z = grid['z0']+j*step
        if not z0 <= z <= z1:
            continue
        for i in range(cols):
            x = grid['x0']+i*step
            if not x0 <= x <= x1:
                continue
            natural = h = out[j*cols+i]
            p = (x, z)
            a = _signed(p, pond['points'])
            b = _line(p, low['points'])-low['halfWidth']
            # East of the weir the ground belongs to the lower channel.
            east = x > dam[0][0]+(dam[-1][0]-dam[0][0])*(z-dam[0][1])/(dam[-1][1]-dam[0][1])
            if b < low['bank'] and (east or a > 0):
                h = _bank(h, low['level'], b, low['slope'], low['bank'])
            if a < pond['bank'] and not (east and b < low['bank']):
                h = _bank(natural, pond['level'], a, pond['slope'], pond['bank'])
                c = _signed(p, isle['points'])
                if c < 0:
                    h = pond['level']+min(isle['rise'], .12*-c)
            for e in spec['embankments']:
                d = _line(p, e['points'])
                if d < e['halfWidth']+10:
                    t = max(0, (d-e['halfWidth'])/10)
                    h = max(h, e['height']-(e['height']-min(h, e['height']))*t)
            if h != natural:
                out[j*cols+i] = max(grid['min'], round(h, 3))  # the source crop gives the lowest level
                changed += 1
    grid['min'] = min(out)
    grid['conditioning']['water'] = dict(cells=changed, levels=[pond['level'], low['level']], confidence='inferred',
                                         note='Basin and banks of the Desna shaped from the mapped outline; levels and bank slopes are assumptions, not a survey.')


def _grow(ring, d):
    """Offset outline (mitred, clamped), enough for a sheet hidden under its banks."""
    area = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(ring, ring[1:]+ring[:1]))
    s = 1 if area > 0 else -1
    out = []
    for i, p in enumerate(ring):
        a, b = ring[i-1], ring[(i+1) % len(ring)]
        n = []
        for u, v in ((a, p), (p, b)):
            L = math.dist(u, v) or 1
            n.append((s*(v[1]-u[1])/L, -s*(v[0]-u[0])/L))
        mx, mz = n[0][0]+n[1][0], n[0][1]+n[1][1]
        k = d/max(.6, (mx*mx+mz*mz)/2)
        out.append([round(p[0]+mx*k, 1), round(p[1]+mz*k, 1)])
    return out


def _cross(a, b, ring):
    """Crossings of the segment a→b with the outline: (along the segment, along the ring)."""
    out = []
    for i, (p, q) in enumerate(zip(ring, ring[1:]+ring[:1])):
        dx, dz, ex, ez = b[0]-a[0], b[1]-a[1], q[0]-p[0], q[1]-p[1]
        k = dx*ez-dz*ex
        if abs(k) < 1e-9:
            continue
        t, u = ((p[0]-a[0])*ez-(p[1]-a[1])*ex)/k, ((p[0]-a[0])*dz-(p[1]-a[1])*dx)/k
        if 0 <= t <= 1 and 0 <= u < 1:
            out.append((t, i+u))
    return sorted(out)


def _between(ring, s, e):
    """Corners of the outline met when going forward from s to e."""
    n = len(ring)
    span = (e-s) % n
    return [ring[(math.floor(s)+k) % n] for k in range(1, n+1) if (math.floor(s)+k-s) < span]


def _notch(shore, pier, isle):
    """Cuts a walkable deck out of the outline that stops a walker. The deck
    starts on the bank; a footbridge also opens the island behind it."""
    (ax, az), (bx, bz) = pier['points']
    d = math.dist((ax, az), (bx, bz))
    nx, nz, half, n = -(bz-az)/d, (bx-ax)/d, pier['width']/2+.12, len(shore)
    side = lambda k: ((ax+nx*k, az+nz*k), (bx+nx*k, bz+nz*k))
    cut, ends = [], []
    for k in (half, -half):
        a, b = side(k)
        t, u = _cross(a, b, shore)[0]
        cut.append(([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t], u))
        ends.append((a, b))
    (p, u), (q, v) = cut
    if pier.get('toIsland'):
        meet = [_cross(a, b, isle)[0] for a, b in ends]
        spot = [[a[0]+(b[0]-a[0])*m[0], a[1]+(b[1]-a[1])*m[0]] for (a, b), m in zip(ends, meet)]
        way, back = _between(isle, meet[0][1], meet[1][1]), _between(isle, meet[1][1], meet[0][1])[::-1]
        inner = [spot[0], *max(way, back, key=len), spot[1]]
    else:
        inner = [list(ends[0][1]), list(ends[1][1])]
    if (v-u) % n < (u-v) % n:  # the shoreline under the deck lies between u and v
        path = [p, *inner, q, *_between(shore, v, u)]
    else:
        path = [q, *inner[::-1], p, *_between(shore, u, v)]
    return [[round(x, 2), round(z, 2)] for x, z in path]


def _decks(spec, dated):
    """Piers, sheds on the water and the pipe across the pond, with the outline each year leaves to a walker."""
    items, shores = [], {}
    level = spec['pond']['level']
    for row, kind in [(r, 'pier') for r in spec.get('piers', [])]+[(r, 'pipe') for r in spec.get('pipes', [])]:
        assert set(row['eras']) <= {1985, 2005, 2025} and set(row['eras']) != {1985, 2025}, row['key']
        items.append(dict(id='desna-'+row['key'], name=row['name'], kind=kind, points=row['points'], width=row['width'], level=round(level+row['height'], 2),
                          **{k: row[k] for k in ('rails', 'color', 'roof') if k in row},
                          **dict(dated, **{'from': min(row['eras']), 'to': max(row['eras']), 'evidence': row['evidence'], 'note': row['note']})))
    isle = _grow(spec['island']['points'], -1.4)
    for y in (1985, 2005, 2025):
        shore = spec['pond']['points']
        for row in spec.get('piers', []):
            if y in row['eras'] and 'S' not in row['rails'] and not row.get('afloat'):
                shore = _notch(shore, row, isle)
        shores[str(y)] = shore
    return items, shores


def apply_river(data, root):
    spec = _spec(root)
    if not spec:
        return
    dated = {'from': 1985, 'to': 2025, 'confidence': 'inferred', 'evidence': spec['refs'], 'note': spec['note']}
    weir = {tuple(p) for p in spec['dam']['points']}
    ring = spec['pond']['points']
    sheet = [p if tuple(p) in weir else q for p, q in zip(ring, _grow(ring, 6))]  # the weir itself holds the water back
    low = spec['channel']
    items = [dict(id='desna-pond', name='Десна', kind='sheet', points=sheet, shore=ring, level=spec['pond']['level'], **dated),
             dict(id='desna-lower', name='Десна', kind='channel', points=low['points'], width=2*low['halfWidth']+8, level=low['level'], **dated)]
    items.append(dict(id='desna-dam', name='Плотина', kind='dam', points=spec['dam']['points'], width=spec['dam']['width'], level=spec['dam']['level'], **dated))
    items += [dict(id='stream-'+s['key'], name=s['name'], kind='stream', points=s['points'], width=s['width'], **dated) for s in spec['streams']]
    decks, shores = _decks(spec, dated)
    items[0]['shores'] = shores
    data['environment']['water'] = items+decks
