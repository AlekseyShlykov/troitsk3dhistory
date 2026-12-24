"""Территория между домами: Академическая площадь, В16–21, В37–42, Курочкина 15–19, Летохова;
затем остальной микрорайон В, Нагорная, Текстильщиков, Камвольная фабрика и Калужское шоссе.

Owner requests 2026-12-23: the ground between these houses as it was in 1985,
2005 and 2025. The specs are data/overrides/<layer>/*.json, one per part of a
quarter, for each layer in LAYERS; the format is docs/site-spec.md. Evidence:
data/processed/evidence/academic-quarter-2026-12-23.json for the first layer,
data/processed/evidence/<layer>/ for the others.

Planting zones and clearings of the same files are read by five_streets.py.
Everything here is `inferred`: lines were read off aerial images, plans and
panoramas (±2–5 m in 2025, ±5–15 m in 2005 and 1985), never surveyed.
"""
import copy
import json
import math

from five_streets import WALKING, YEARS, _cross, _inside, _runs
from network_backfill import DEFAULT_PEDESTRIAN, DEFAULT_ROAD, PEDESTRIAN_KINDS
from walks_1985 import buildings as standing

LAYERS = ('academic-2026-12-23', 'mkr-v-fabrika-2026-12-23', 'institutes-2026-12-24', 'gorodskaya-2026-12-24')
KERBS = {'road': DEFAULT_ROAD, 'walk': DEFAULT_PEDESTRIAN}


def _specs(root):
    specs = [dict(json.loads(p.read_text()), layer=layer) for layer in LAYERS for p in sorted((root/'data/overrides'/layer).glob('*.json'))]
    tags = [s['tag'] for s in specs]
    assert len(set(tags)) == len(tags), 'Two parts share a tag: %s' % tags
    return specs


def replaced_fences(root):
    return {key for spec in _specs(root) for row in spec.get('remove', []) if row['collection'] == 'fences' for key in row['ids']}


def _refs(spec, row, eras):
    if row.get('refs'):
        return list(row['refs'])
    return list(dict.fromkeys(ref for y in eras for ref in spec['refs'][str(y)]))


def _note(spec, row, eras):
    own = row.get('note')
    base = ' '.join(dict.fromkeys(spec['notes'][str(y)] for y in eras))
    return spec['street']+': '+(own+' ' if own else '')+base


def _dated(spec, row, eras):
    return {'from': eras[0], 'to': eras[-1], 'confidence': 'inferred',
            'evidence': _refs(spec, row, eras), 'note': _note(spec, row, eras)}


def _polygon(x, z, radius, sides):
    return [[round(x+radius*math.cos(k*math.tau/sides), 2), round(z+radius*math.sin(k*math.tau/sides), 2)] for k in range(sides)]


# Seen from the first point of the route: 1 is its left edge, -1 its right one.
SIDES = {1: 'left', -1: 'right'}


def _section(kind, sides=None):
    if kind == 'none':
        return dict(copy.deepcopy(DEFAULT_ROAD), kerbSides=[], vergeWidth=0, vergeBlend=0)
    section = copy.deepcopy(KERBS[kind])
    if sides is not None:
        section['kerbSides'] = [SIDES.get(side, side) for side in sides]
        assert set(section['kerbSides']) <= {'left', 'right'}, sides
    return section


# --- Roads and walks -------------------------------------------------------
def apply_quarter_routes(data, root):
    """After every earlier street pass: era geometry, width, surface and kerbs.

    Returns the (route, year) pairs whose edges were read from photographs, so that
    the rule that gives old carriageways their modern edges, which runs later, leaves
    them alone. Paved walks still follow the owner's rule of 2026-12-22: edged in every era.
    """
    env = data['environment']
    routes = {r['id']: r for r in data['roads']+env['paths']}
    counts = dict(edited=0, removed=0, added=0)
    reviewed = set()
    for spec in _specs(root):
        for row in spec.get('roads', []):
            for key in row['ids']:
                r = routes[key]
                if row.get('name'):  # the street that a regional road follows here
                    r['name'] = row['name']
                for year in row['eras']:
                    old = next((p for p in r['periods'] if p['year'] == year), None)
                    if row.get('remove'):
                        if old:
                            r['periods'].remove(old)
                            counts['removed'] += 1
                            reviewed.add((key, year))
                        continue
                    if old is None:
                        old = dict(year=year, confidence='inferred', evidence=[])
                        r['periods'].append(old)
                    for k in ('points', 'width', 'surface'):
                        if row.get(k) is not None:
                            old[k] = copy.deepcopy(row[k])
                    if row.get('kerbs'):
                        old['crossSection'] = _section(row['kerbs'], row.get('kerbSides'))
                        reviewed.add((key, year))
                    old['confidence'] = 'inferred'
                    old['evidence'] = list(dict.fromkeys(old.get('evidence', [])+_refs(spec, row, [year])))
                    old['note'] = (old.get('note', '')+' '+_note(spec, row, [year])).strip()
                    counts['edited'] += 1
                if row.get('points') and not row.get('remove') and all(p['year'] in row['eras'] for p in r['periods']):
                    # Every period now has this line: the base geometry (minimap, geojson) follows it.
                    r['points'] = copy.deepcopy(row['points'])
        for row in spec.get('routes', []):
            periods = []
            for year in row['eras']:
                p = dict(year=year, confidence='inferred', evidence=_refs(spec, row, [year]), note=_note(spec, row, [year]))
                kerbs = row.get('kerbs', 'walk' if row['kind'] in PEDESTRIAN_KINDS else 'road')
                if isinstance(kerbs, dict):  # per era; an era left out has none
                    kerbs = kerbs.get(str(year), 'none')
                if row.get('surface', 'asphalt') not in ('dirt', 'ground', 'grass'):
                    p['crossSection'] = _section(kerbs, row.get('kerbSides'))
                periods.append(p)
            path = dict(id='quarter-%s-%s' % (spec['tag'], row['key']), name=row.get('name', ''), kind=row['kind'],
                        width=row['width'], points=row['points'], surface=row.get('surface', 'asphalt'), sidewalk=None, periods=periods)
            assert path['id'] not in routes, path['id']
            reviewed |= {(path['id'], p['year']) for p in periods if p.get('crossSection')}
            env['paths'].append(path)
            routes[path['id']] = path
            counts['added'] += 1
    counts['joined'] = _join_ends(data, root)
    print('Quarter routes:', counts)
    return reviewed


def _join_ends(data, root, reach=7.5):
    """A walk of this layer that stops just short of a street or another walk runs up to it.

    Ends on a paved space, in a building's zone or behind a wall are left alone;
    a row's own `reach` lengthens the search where the photographs show the line going on.
    """
    env = data['environment']
    lines = {r['id']: r for r in data['roads']+env['paths']}
    rows = [(key, row) for spec in _specs(root) for row in spec.get('roads', []) if not row.get('remove') for key in row['ids']]
    rows += [('quarter-%s-%s' % (spec['tag'], row['key']), row) for spec in _specs(root) for row in spec.get('routes', [])]
    paved = [(_box(row['points']), row['points'], row['eras']) for spec in _specs(root) for k in ('spaces', 'lots') for row in spec.get(k, []) if row.get('points')]
    joined = 0
    for year in YEARS:
        net = {}
        for key, r in lines.items():
            p = next((p for p in r['periods'] if p['year'] == year), None)
            if p:
                net[key] = (r, p, p.get('points') or r['points'], p.get('width') or r['width'])
        boxes = {key: _box(v[2]) for key, v in net.items()}
        walls = [(_box(ring), ring) for _, ring in standing(data, year)]
        for key, row in rows:
            if year not in row['eras'] or key not in net or net[key][0]['kind'] not in PEDESTRIAN_KINDS:
                continue
            r, p, line, width = net[key]
            if math.dist(line[0], line[-1]) < .05:
                continue
            for end in (0, -1):
                q, far = line[end], row.get('reach', reach)
                if any(year in eras and _near_box(q, box, 1) and (_inside(q, ring) or _gap(q, ring+[ring[0]])[0] < 1) for box, ring, eras in paved):
                    continue
                gap, spot, half = min(((g-w/2, at, w/2) for other, (_, _, pts, w) in net.items()
                                       if other != key and _near_box(q, boxes[other], far+w/2)
                                       for g, at in [_gap(q, pts)]), key=lambda v: v[0], default=(math.inf, None, 0))
                if not .05 < gap <= far:
                    continue
                # Just inside the edge of a street, the axis of a walk.
                k = (gap+min(half, .35))/(gap+half)
                goal = [round(q[i]+(spot[i]-q[i])*k, 3) for i in (0, 1)]
                if any(_cross(q, goal, a, b) is not None for box, ring in walls if _near_box(q, box, far+2) for a, b in zip(ring, ring[1:]+ring[:1])):
                    continue
                line = [goal]+line if end == 0 else line+[goal]
                joined += 1
            if line is not net[key][2]:
                p['points'] = [list(q) for q in line]
                net[key] = (r, p, line, width)
                boxes[key] = _box(line)
    return joined


def _box(pts):
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(zs), max(xs), max(zs)


def _near_box(p, box, d):
    return box[0]-d <= p[0] <= box[2]+d and box[1]-d <= p[1] <= box[3]+d


def _gap(p, line):
    best = (math.inf, None)
    for a, b in zip(line, line[1:]):
        dx, dz = b[0]-a[0], b[1]-a[1]
        t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1e-9)))
        q = (a[0]+dx*t, a[1]+dz*t)
        best = min(best, (math.dist(p, q), q))
    return best


# --- Everything standing or lying between the routes -----------------------
def _trim(items, key, eras):
    """Take the given eras away from one dated item; keep the other eras."""
    out, hit = [], False
    for item in items:
        if item['id'] != key:
            out.append(item)
            continue
        hit = True
        left = [y for y in YEARS if item['from'] <= y <= item['to'] and y not in eras]
        for k, run in enumerate(_runs(left)):
            c = copy.deepcopy(item)
            c['from'], c['to'] = run[0], run[-1]
            if k:
                c['id'] += '-%d' % run[0]
            out.append(c)
    if not hit and key.startswith('g85-'):
        return out  # roadside trees of 1985 are laid out from the streets; a changed street may already have dropped one
    assert hit, 'Nothing to remove: '+key
    return out


def _parking(spec, row, key, eras):
    return dict(id=key, name=spec['street']+' · '+row.get('name', 'парковка'), points=row['points'], style=row.get('style', 'asphalt'),
                lift=.035, kerbs=row.get('kerbs', []),
                rows=[dict(start=r[0], end=r[1], inset=r[2], count=r[3], **({'parallel': True} if len(r) > 4 else {})) for r in row.get('rows', [])],
                **_dated(spec, row, eras))


def _grow(fp, d):
    """Offset ring of a footprint (mitred, clamped)."""
    area = sum(a[0]*b[1]-a[1]*b[0] for a, b in zip(fp, fp[1:]+fp[:1]))
    s = 1 if area > 0 else -1
    out = []
    for i, p in enumerate(fp):
        a, b = fp[i-1], fp[(i+1) % len(fp)]
        n = []
        for u, v in ((a, p), (p, b)):
            L = math.dist(u, v) or 1
            n.append((s*(v[1]-u[1])/L, -s*(v[0]-u[0])/L))
        mx, mz = n[0][0]+n[1][0], n[0][1]+n[1][1]
        k = d/max(.35, (mx*mx+mz*mz)/2)
        out.append([round(p[0]+mx*k, 2), round(p[1]+mz*k, 2)])
    return out


def _meets(a, b, pts, touch):
    """Metres along the fence segment a-b where the route `pts` goes through it. With
    `touch` also where a route ends at the line or passes right by one of its posts."""
    length = math.dist(a, b)
    at = [t*length for t in (_cross(a, b, c, d) for c, d in zip(pts, pts[1:])) if t is not None]
    if touch and length and not at:
        for end in (pts[0], pts[-1]):
            t = max(0, min(1, ((end[0]-a[0])*(b[0]-a[0])+(end[1]-a[1])*(b[1]-a[1]))/length**2))
            if math.dist(end, (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)) < touch:
                at.append(t*length)
        for post, here in ((a, 0), (b, length)):
            if min(_segment_gap(post, c, d) for c, d in zip(pts, pts[1:])) < touch:
                at.append(here)
    return at


def _segment_gap(p, a, b):
    span = (b[0]-a[0])**2+(b[1]-a[1])**2 or 1
    t = max(0, min(1, ((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/span))
    return math.dist(p, (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))


def _open_crossings(fence, data, every=False):
    """A gate-sized opening wherever a walk of the same era crosses the fence line
    (inferred, like in five_streets.py, but with the line the walk has in that era).
    `every` opens it for drives and streets too, and where a route only reaches the line."""
    years = [y for y in YEARS if fence['from'] <= y <= fence['to']]
    gaps = list(fence.get('gaps') or [])
    known = len(gaps)
    line = fence['points']
    lengths, ring = [math.dist(a, b) for a, b in zip(line, line[1:])], line[0] == line[-1]
    xs, zs = zip(*line)
    box = min(xs)-1, min(zs)-1, max(xs)+1, max(zs)+1
    for r in data['roads']+data['environment']['paths']:
        if r['kind'] not in WALKING and not every:
            continue
        for p in r.get('periods') or []:
            if p['year'] not in years:
                continue
            wide = p.get('width') or r['width']
            if every and wide < 1:  # a line that only carries lamps
                continue
            width = max(3.0, min(9.0, wide+1.5)) if r['kind'] in WALKING else wide+2
            pts = p.get('points') or r['points']
            if (max(q[0] for q in pts) < box[0] or min(q[0] for q in pts) > box[2]
                    or max(q[1] for q in pts) < box[1] or min(q[1] for q in pts) > box[3]):
                continue
            for k, (a, b) in enumerate(zip(line, line[1:])):
                for here in _meets(a, b, pts, .5 if every else 0):
                    if any(g['segment'] == k and g['start']-1 <= here <= g['end']+1 and (not every or (g['start'] == 0 or g['start']+.6 <= here) and (here <= g['end']-.6 or g['end'] >= lengths[k]-.05)) for g in gaps):
                        continue
                    half = width/2
                    gaps.append(dict(segment=k, start=round(max(0, here-half), 2), end=round(min(lengths[k], here+half), 2)))
                    if not every:
                        continue
                    # Near a corner the opening goes on round it.
                    before, after = (k-1) % len(lengths) if ring else k-1, (k+1) % len(lengths) if ring else k+1
                    if here < half and before >= 0:
                        gaps.append(dict(segment=before, start=round(max(0, lengths[before]-half+here), 2), end=round(lengths[before], 2)))
                    if here > lengths[k]-half and after < len(lengths):
                        gaps.append(dict(segment=after, start=0, end=round(min(lengths[after], here+half-lengths[k]), 2)))
    if len(gaps) > known:
        fence['gaps'] = gaps
        fence['note'] += ' Проёмы там, где через линию проходят дорожки%s той же эпохи, оценочные.' % (' и проезды' if every else '')


def _network(year, data):
    """Every segment and parking outline of an era, for the porch search."""
    lines = []
    for r in data['roads']+data['environment']['paths']:
        p = next((p for p in r.get('periods') or [] if p['year'] == year), None)
        if p:
            pts = p.get('points') or r['points']
            half = (p.get('width') or r['width'])/2
            lines += [(half, a, b) for a, b in zip(pts, pts[1:])]
    return lines, [p['points'] for p in data['environment']['parkingAreas'] if p['from'] <= year <= p['to']]


def _reach(point, normal, net, limit=17):
    """Distance from a porch to the nearest walk, drive or parking of the era."""
    x, z = point
    lines = [(half, a, b) for half, a, b in net[0]
             if min(a[0], b[0])-half-limit-1 <= x <= max(a[0], b[0])+half+limit+1 and min(a[1], b[1])-half-limit-1 <= z <= max(a[1], b[1])+half+limit+1]
    lots = [ring for ring in net[1] if math.dist(ring[0], point) < 200]
    d = .4
    while d < limit:
        q = (x+normal[0]*d, z+normal[1]*d)
        for half, a, b in lines:
            dx, dz = b[0]-a[0], b[1]-a[1]
            t = max(0, min(1, ((q[0]-a[0])*dx+(q[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
            if math.dist(q, (a[0]+dx*t, a[1]+dz*t)) < half:
                return d+.25
        if any(_inside(q, lot) for lot in lots):
            return d+.25
        d += .25
    return None


def _add_land(data, spec, late):
    """`late` woods join the outlines of five_streets.py, which skips an area that is already wooded."""
    for row in spec.get('land', []):
        if bool(row.get('late')) == late:
            data['land'].append(dict(id='quarter-%s-land-%s' % (spec['tag'], row['key']), kind=row['kind'], points=row['points'], holes=row.get('holes', []),
                                     periods=[dict(year=y, confidence='inferred', evidence=_refs(spec, row, [y]), note=_note(spec, row, [y])) for y in row['eras']]))


def _clear_land(data, key, eras):
    land = next((l for l in data['land'] if l['id'] == key), None)
    if land:
        land['periods'] = [p for p in land['periods'] if p['year'] not in eras]
    return land


def apply_quarter_woods(data, root):
    """After apply_street_clearings, which adds the dated woods: glades and new outlines."""
    for spec in _specs(root):
        for row in spec.get('remove', []):
            if row['collection'] == 'land':  # again: the greenery passes add areas of their own
                for key in row['ids']:
                    assert _clear_land(data, key, row['eras']), (spec['tag'], 'removes an unknown land area', key)
        _add_land(data, spec, late=True)
        for row in spec.get('landHoles', []):
            for key in row['ids']:
                land = next(l for l in data['land'] if l['id'] == key)
                if row.get('eras'):  # the other eras keep the outline without the hole
                    other = copy.deepcopy(land)
                    other['id'] += '-'+row['key']
                    other['periods'] = [p for p in land['periods'] if p['year'] in row['eras']]
                    land['periods'] = [p for p in land['periods'] if p['year'] not in row['eras']]
                    if not other['periods']:
                        continue
                    if land['periods']:
                        data['land'].append(other)
                        land = other
                    else:
                        land['periods'] = other['periods']
                if row.get('points'):
                    land['points'] = row['points']
                land.setdefault('holes', []).extend(copy.deepcopy(row.get('holes', [])))
                for p in land['periods']:
                    p['note'] = (p.get('note', '')+' '+spec['street']+': '+row['note']).strip()


def apply_quarter_environment(data, root, quarter):
    """After every other site pass, before the planting."""
    env = data['environment']
    for spec in _specs(root):
        tag = 'quarter-'+spec['tag']
        for row in spec.get('remove', []):
            for key in row['ids']:
                if row['collection'] == 'land':
                    _clear_land(data, key, row['eras'])
                else:
                    env[row['collection']] = _trim(env[row['collection']], key, row['eras'])
        _add_land(data, spec, late=False)
        for row in spec.get('lots', []):
            for run in _runs(row['eras']):
                env['parkingAreas'].append(_parking(spec, row, '%s-lot-%s-%d' % (tag, row['key'], run[0]), run))
        for row in spec.get('spaces', []):
            for run in _runs(row['eras']):
                env['spaces'].append(dict(id='%s-space-%s-%d' % (tag, row['key'], run[0]), name=spec['street']+' · '+row.get('name', 'площадка'),
                                          points=row['points'], style=row['style'], lift=row.get('lift', .035),
                                          **({'rubberColor': row['rubberColor']} if row.get('rubberColor') else {}), **_dated(spec, row, run)))
        for row in spec.get('fences', []):
            for run in _runs(row['eras']):
                f = dict(id='%s-fence-%s-%d' % (tag, row['key'], run[0]), points=row['points'], style=row['style'], height=row['height'],
                         color=row['color'], **_dated(spec, row, run))
                if row.get('gaps'):
                    f['gaps'] = [dict(segment=g[0], start=g[1], end=g[2]) for g in row['gaps']]
                f.update({k: row[k] for k in ('pillars', 'smooth') if row.get(k)})
                _open_crossings(f, data, spec.get('openDrives', False))
                env['fences'].append(f)
        for row in spec.get('hedges', []):
            for run in _runs(row['eras']):
                env['hedges'].append(dict(id='%s-hedge-%s-%d' % (tag, row['key'], run[0]), points=row['points'], kind=row.get('kind', 'hedge'),
                                          dense=True, width=row.get('width', 1.0), height=row['height'], **_dated(spec, row, run)))
        for row in spec.get('objects', []):
            extra = {k: row[k] for k in ('width', 'depth', 'height', 'color') if k in row}
            for run in _runs(row['eras']):
                for i, (x, z, *yaw) in enumerate(row['at']):
                    env['objects'].append(dict(id='%s-%s-%s-%d-%d' % (tag, row['kind'], row['key'], run[0], i), kind=row['kind'], position=[x, z],
                                               yaw=yaw[0] if yaw else row.get('yaw', 0), **extra, **_dated(spec, row, run)))
        for row in spec.get('landmarks', []):
            extra = {k: row[k] for k in ('width', 'depth', 'height', 'flowers', 'treeHeight', 'variant', 'points') if k in row}
            for run in _runs(row['eras']):
                for i, (x, z, *yaw) in enumerate(row['at']):
                    if row['kind'] == 'planter' and not row.get('points'):  # a round pot or a box of the given size
                        w, d = row.get('width', 0)/2, row.get('depth', 0)/2
                        extra['points'] = [[x-w, z-d], [x+w, z-d], [x+w, z+d], [x-w, z+d]] if w and d else _polygon(x, z, .5, 8)
                    env['landmarks'].append(dict(id='%s-%s-%s-%d-%d' % (tag, row['kind'], row['key'], run[0], i), kind=row['kind'], position=[x, z],
                                                 yaw=yaw[0] if yaw else 0, **extra, **_dated(spec, row, run)))
        for row in spec.get('beds', []):  # raised beds: regular polygon round each centre
            n, r = row.get('sides', 10), row['radius']
            for run in _runs(row['eras']):
                for i, (x, z) in enumerate(row['at']):
                    pts = _polygon(x, z, r, n)
                    env['landmarks'].append(dict(id='%s-bed-%s-%d-%d' % (tag, row['key'], run[0], i), kind='planter', position=[x, z], points=pts,
                                                 height=row.get('height', .3), **({'treeHeight': row['treeHeight']} if row.get('treeHeight') else {}), **_dated(spec, row, run)))
        for row in spec.get('stops', []):
            for run in _runs(row['eras']):
                env['busStops'].append(dict(id='%s-stop-%s-%d' % (tag, row['key'], run[0]), name=row['name'], position=row['position'], platformPoint=row['position'],
                                            yaw=row['yaw'], width=row.get('width', 4.8), depth=1.8, height=2.5, platformWidth=row.get('platformWidth', 12),
                                            platformDepth=row.get('platformDepth', 3.6), platformOffset=row.get('platformOffset', .6), shelter=row['shelter'],
                                            yellowBay=row.get('yellowBay', False), **_dated(spec, row, run)))
        for row in spec.get('sports', []):
            for run in _runs(row['eras']):
                env['sports'].append(dict(id='%s-sport-%s-%d' % (tag, row['key'], run[0]), name=spec['street']+' · '+row['name'], points=row['points'],
                                          kind=row['kind'], track=False, **({'historic': True} if row.get('historic') else {}), **_dated(spec, row, run)))
        for row in spec.get('blindAreas', []):
            homes = {b['id']: b for b in data['buildings']}
            for key in row['ids']:
                for run in _runs(row['eras']):
                    env['spaces'].append(dict(id='%s-blind-%s-%d' % (tag, key, run[0]), name=spec['street']+' · отмостка', points=_grow(homes[key]['footprint'], row.get('width', .95)),
                                              style=row.get('style', 'asphalt'), lift=.05, **_dated(spec, row, run)))
        for row in spec.get('ponds', []):
            for run in _runs(row['eras']):
                x, z = (sum(p[i] for p in row['points'])/len(row['points']) for i in (0, 1))
                dated = _dated(spec, row, run)
                env['landmarks'].append(dict(id='%s-pond-%s-%d' % (tag, row['key'], run[0]), kind='pond', position=[round(x, 1), round(z, 1)],
                                             points=row['points'], elevation=row.get('level', .15), **dated))
                env['terrainCuts'].append(dict(id='%s-pond-cut-%s-%d' % (tag, row['key'], run[0]), corridors=copy.deepcopy(row['corridors']), **dated))
        for row in spec.get('lights', []):
            env.setdefault('lightRuns', []).append(dict(route=row['route'], years=list(row['eras']), style=row['style'], sides=row['sides'], start=row.get('start', 8),
                                                        step=row['step'], offset=row.get('offset', 1.2), basis=_refs(spec, row, row['eras'])[0]))
    _porch_aprons(data, root, quarter)


def _porch_aprons(data, root, quarter):
    """Paved links from each authored porch to the drive or walk of its era."""
    env = data['environment']
    conf = json.loads((root/'data/overrides/academic-quarter-2026-12-23.json').read_text())['refs']
    ref = {y: conf['towers'][:1]+conf['square2025'][:1] for y in YEARS}
    n, nets = 0, {y: _network(y, data) for y in YEARS}
    benches = {home for spec in _specs(root) for home in spec.get('porchBenches', [])}
    for frame, home, (edge, s, width, depth, length, eras) in quarter[1]['aprons']:
        building = next(b for b in data['buildings'] if b['id'] == home)
        evidence = (building.get('eraModel') or {}).get('evidence') or ref[2025]
        done = building['completed']['value']
        done = done if isinstance(done, (int, float)) else 1900
        dates = building.get('observedPeriods', list(YEARS))
        for year in sorted(eras):
            if year not in dates or year < done:
                continue
            _, _, normal = frame.axes(edge)
            far = _reach(frame.at(edge, s, depth), normal, nets[year]) or length
            pts = [frame.at(edge, s-width/2, depth-.15), frame.at(edge, s+width/2, depth-.15),
                   frame.at(edge, s+width/2, depth+far), frame.at(edge, s-width/2, depth+far)]
            env['spaces'].append({'id': 'quarter-apron-%s-%d-%d-%d' % (home, edge, round(s*10), year), 'name': 'Подход к подъезду', 'points': pts,
                                  'style': 'asphalt', 'approach': True, 'lift': .06, 'from': year, 'to': year, 'confidence': 'inferred',
                                  'evidence': evidence, 'note': 'Дорожка от крыльца до ближайшего проезда или тротуара той же эпохи; длина оценочная.'})
            n += 1
            if home in benches and far > 2.2:  # one bench beside the walk, its long side along it
                x, z = frame.at(edge, s-width/2-.8, depth+min(1.7, far/2))
                env['objects'].append({'id': 'quarter-porch-bench-%s-%d-%d-%d' % (home, edge, round(s*10), year), 'kind': 'bench', 'position': [round(x, 3), round(z, 3)],
                                       'yaw': round(math.atan2(-normal[1], normal[0]), 3), 'from': year, 'to': year, 'confidence': 'inferred', 'evidence': evidence,
                                       'note': 'Скамейка у подъезда; сторона и точное место предполагаются.'})
    print('Quarter porch links:', n)


def apply_quarter_paint(data, root):
    """After road-markings.json: centre lines and zebras of the quarter.
    A crossing names its route and a point near it; the zebra takes the width and direction the route has there."""
    env = data['environment']
    routes = {r['id']: r for r in data['roads']+env['paths']}
    # A quarter that describes the paint of a street replaces the general reading of it in those years.
    own = {(row['route'], y) for spec in _specs(root) for row in spec.get('markings', []) for y in row['eras']}
    env['roadMarkings'] = _keep_years(env['roadMarkings'], lambda m, y: (m['route'], y) not in own)
    for spec in _specs(root):
        for row in spec.get('markings', []):
            if row['center'] == 'none' and not row.get('edges'):
                continue  # the photographs show a bare carriageway
            for run in _runs(row['eras']):
                env['roadMarkings'].append(dict(route=row['route'], center=row['center'], edges=row.get('edges', False), **({'lanes': row['lanes']} if row.get('lanes') else {}), **_dated(spec, row, run)))
        for row in spec.get('crossings', []):
            r = routes[row['route']]
            for run in _runs(row['eras']):
                p = next(p for p in r['periods'] if p['year'] == run[-1])
                pts, (x, z) = p.get('points') or r['points'], row['at']
                best = None
                for a, b in zip(pts, pts[1:]):
                    dx, dz = b[0]-a[0], b[1]-a[1]
                    t = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz) or 1)))
                    q = (a[0]+dx*t, a[1]+dz*t)
                    if best is None or math.dist(q, (x, z)) < best[0]:
                        best = (math.dist(q, (x, z)), q, math.atan2(dx, dz))
                assert best[0] < 6, row
                key = row['key'] if spec['layer'] == LAYERS[0] else spec['tag']+'-'+row['key']
                env['crossings'].append(dict(id='quarter-crossing-%s-%d' % (key, run[0]), position=[round(best[1][0], 2), round(best[1][1], 2)],
                                             yaw=round(best[2], 4), length=round((p.get('width') or r['width'])-.4, 1), **_dated(spec, row, run)))
    _clear_paint(env, routes)


def _years(row):
    return [y for y in (1985, 2005, 2025) if row['from'] <= y <= row['to']]


def _keep_years(rows, valid):
    out = []
    for row in rows:
        have = _years(row)
        good = [y for y in have if valid(row, y)]
        out += [row] if good == have else [dict(row, **{'from': run[0], 'to': run[-1]}) for run in _runs(good)]
    return out


CARRIAGEWAYS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'unclassified', 'living_street', 'trunk_link', 'secondary_link'}


def _clear_paint(env, routes):
    """Paint recorded before the quarters were redrawn: lines of a road that is gone in a
    year, and zebras that lost their carriageway or were redrawn beside it, leave that year."""
    lines = {}
    for r in routes.values():
        for p in r.get('periods') or []:
            lines.setdefault(p['year'], {})[r['id']] = (r['kind'], p.get('points') or r['points'], p.get('width') or r['width'])
    before = len(env['roadMarkings']), len(env['crossings'])
    env['roadMarkings'] = _keep_years(env['roadMarkings'], lambda m, y: m['route'] in lines[y])
    drawn = [c for c in env['crossings'] if c['id'].startswith('quarter-crossing-')]

    def stands(c, y):
        if c in drawn:
            return True
        if any(y in _years(d) and math.dist(d['position'], c['position']) < 8 for d in drawn):
            return False
        return any(_off_line(c['position'], a, b) < 2.5 for kind, pts, _ in lines[y].values() if kind in CARRIAGEWAYS for a, b in zip(pts, pts[1:])
                   if min(a[0], b[0])-3 < c['position'][0] < max(a[0], b[0])+3 and min(a[1], b[1])-3 < c['position'][1] < max(a[1], b[1])+3)
    env['crossings'] = _keep_years(env['crossings'], stands)
    # A zebra is as long as the carriageway is wide in the year it is drawn for.
    for c in env['crossings']:
        if c in drawn:
            continue
        near = [(_off_line(c['position'], a, b), w) for y in _years(c) for kind, pts, w in lines[y].values() if kind in CARRIAGEWAYS for a, b in zip(pts, pts[1:])
                if min(a[0], b[0])-3 < c['position'][0] < max(a[0], b[0])+3 and min(a[1], b[1])-3 < c['position'][1] < max(a[1], b[1])+3]
        if near and c['length'] > min(near)[1]:
            c['length'] = round(min(near)[1]-.4, 1)
    print('Paint without its road left out:', before[0]-len(env['roadMarkings']), 'line rows,', before[1]-len(env['crossings']), 'zebras')


def _off_line(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.dist(p, (a[0]+dx*t, a[1]+dz*t))
