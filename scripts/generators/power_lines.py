"""Опоры линий электропередачи в поле и в лесу (owner requests 2026-12-23 and 2026-12-24).

data/overrides/power-lines-2026-12-23.json holds the mapped tower positions, the
voltage and the years. A tower is `anchor` where the line turns or where a
photograph shows the heavy type, otherwise `suspension`; `none` marks a bend that
the map draws without a tower.

The owner wants the pylons only in woods and fields: a tower is drawn in the eras
in which no building stands within CLEAR metres of it. Wires are not drawn at all.
"""
import json
import math

from chronology import stage_at

YEARS = (1985, 2005, 2025)
CLEAR = 70


def _turn(a, b, c):
    u, v = math.atan2(b[1]-a[1], b[0]-a[0]), math.atan2(c[1]-b[1], c[0]-b[0])
    d = abs(u-v) % (2*math.pi)
    return math.degrees(min(d, 2*math.pi-d))


def _off(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    q = (a[0]+dx*t, a[1]+dz*t)
    return math.dist(p, q), q, t


def _open_years(at, houses):
    """Eras in which the place is a field, a meadow or a wood."""
    def near(ring):
        return min(_off(at, a, b)[0] for a, b in zip(ring, ring[1:]+ring[:1])) < CLEAR
    return [y for y in YEARS if not any(near(b['footprint']) for b in houses[y] if math.dist(at, b['footprint'][0]) < CLEAR+120)]


def _corners(towers, i, reach):
    """Offsets of the four feet: the cross-arms halve the turn of the line."""
    def unit(p, q):
        d = math.dist(p, q)
        return ((q[0]-p[0])/d, (q[1]-p[1])/d) if d else (0, 0)
    here = towers[i]['at']
    u, v = unit(towers[max(0, i-1)]['at'], here), unit(here, towers[min(len(towers)-1, i+1)]['at'])
    d = math.hypot(u[0]+v[0], u[1]+v[1]) or 1
    along = ((u[0]+v[0])/d, (u[1]+v[1])/d)
    across = (-along[1], along[0])
    return [(reach*(across[0]*s+along[0]*t), reach*(across[1]*s+along[1]*t)) for s in (-1, 1) for t in (-1, 1)]


def _beside_roads(at, feet, routes):
    """Both the tower and the walk are mapped to a metre or two; where the legs
    would stand on a walk, the tower steps aside by no more than 3.5 m."""
    p = tuple(at)
    for _ in range(8):
        worst = None
        for width, line in routes:
            for a, b in zip(line, line[1:]):
                if min(a[0], b[0])-12 > p[0] or max(a[0], b[0])+12 < p[0] or min(a[1], b[1])-12 > p[1] or max(a[1], b[1])+12 < p[1]:
                    continue
                d, q, _t = _off(p, a, b)
                if d < .05:
                    continue
                away = ((p[0]-q[0])/d, (p[1]-q[1])/d)
                # The foot that reaches furthest towards the road.
                lack = width/2+.75-(d+min(f[0]*away[0]+f[1]*away[1] for f in feet))
                if lack > .01 and lack < 3.6 and (worst is None or lack > worst[0]):
                    worst = (lack, away)
        if worst is None:
            break
        lack, away = worst
        p = (p[0]+away[0]*lack, p[1]+away[1]*lack)
    assert math.dist(p, at) <= 3.5, (at, p)
    return at if p == tuple(at) else [round(p[0], 2), round(p[1], 2)]


def _open_fences(fences, lines):
    """A fence that would run between the legs stops at the tower."""
    count = 0
    for line in lines:
        for t in line['towers']:
            if t['kind'] == 'none' or not t['years']:
                continue
            r = REACH[line['voltage']][t['kind']]*1.42
            for f in fences:
                for i, (a, b) in enumerate(zip(f['points'], f['points'][1:])):
                    d, _q, k = _off(t['at'], a, b)
                    if d < r and not (t.get('pole') and d > .5):
                        length, half = math.dist(a, b), math.sqrt(r*r-d*d)
                        gap = dict(segment=i, start=round(max(0, k*length-half), 2), end=round(min(length, k*length+half), 2))
                        if gap['end']-gap['start'] > .3:
                            f['gaps'] = (f.get('gaps') or [])+[gap]
                            count += 1
    return count


# Half the width between the legs, as in src/environment/power-lines.ts.
REACH = {110: {'suspension': 1.45, 'anchor': 2.6}, 35: {'suspension': 1.1, 'anchor': 1.9}}


def apply_power_lines(data, root):
    p = root/'data/overrides/power-lines-2026-12-23.json'
    if not p.exists():
        return
    spec, known = json.loads(p.read_text()), {e['id'] for e in data['evidence']}
    lines, moved = [], 0
    houses = {y: [b for b in data['buildings'] if stage_at(b, y) != 'absent'] for y in YEARS}
    routes = [(p.get('width') or r['width'], p.get('points') or r['points']) for r in data['roads']+data['environment']['paths'] for p in r.get('periods') or []]
    for row in spec['lines']:
        assert row['voltage'] in (35, 110) and not set(row['evidence'])-known, row['key']
        towers = []
        for i, t in enumerate(row['towers']):
            kind = t.get('kind')
            if kind is None:
                bend = _turn(*(row['towers'][k]['at'] for k in (i-1, i, i+1))) if 0 < i < len(row['towers'])-1 else 90
                kind = 'anchor' if bend > 5 else 'suspension'
            assert kind in ('anchor', 'suspension', 'none')
            at = t['at'] if kind == 'none' else _beside_roads(t['at'], _corners(row['towers'], i, REACH[row['voltage']][kind]), routes)
            moved += at != t['at']
            towers.append(dict(at=at, kind=kind, years=[] if kind == 'none' else _open_years(t['at'], houses), **({'pole': t['pole']} if t.get('pole') else {})))
        lines.append(dict(id='power-'+row['key'], name=row['name'], voltage=row['voltage'], towers=towers,
                          years=row.get('eras', list(YEARS)), confidence='inferred', evidence=row['evidence'], note=spec['note']))
    data['environment']['powerLines'] = lines
    gaps = _open_fences(data['environment']['fences'], lines)
    print('Power lines:', len(lines), 'towers:', {y: sum(y in t['years'] for l in lines for t in l['towers']) for y in YEARS}, 'moved off a path:', moved, 'fence gaps:', gaps)
