"""Forest between микрорайон «В» and the older southern map (2026-12-22, evening).

Woodland comes from the OSM multipolygons of 2025 (data/raw/osm/gap-forest-2025.json),
outside woods that already exist in a given era. The houses, yards and trails of
the area enter the regular build from data/raw/osm/mkr-v-west-2025.json. Era decisions (openings, trail surfaces, added
trails and objects) are separate reviewed overrides with sources
(data/overrides/gap-forest-2026-12-22.json, evidence in
data/processed/evidence/gap-forest-2026-12-22.json). Forest tree positions stay
procedural; only the dated outline is data.

SPECS lists the areas in the order they are applied. The second one (2026-12-24)
is the woodland round the institutes, west of the older map, and the ski loops.
"""
import json
import math

import numpy as np

from walkable_area import Grid, _loops, _simplify, _area

LON0, LAT0 = 37.2921, 55.4686
CELL = 2.0
YEARS = (1985, 2005, 2025)
SPECS = (
    dict(name='gap-forest-2026-12-22', osm='gap-forest-2025.json', extract='mkr-v-west-2025.json', prefix='gf-', yards=True),
    dict(name='institutes-forest-2026-12-24', osm='institutes-forest-2025.json', extract='institutes-2025.json', prefix='if-', yards=False),
)


def _specs(root):
    """(settings, reviewed spec, woodland extract) of every area that has data."""
    for s in SPECS:
        path = root/'data/overrides'/(s['name']+'.json')
        if path.exists():
            yield s, json.loads(path.read_text()), json.loads((root/'data/raw/osm'/s['osm']).read_text())


def local(p):
    return [round((p[0]-LON0)*63080.3, 2), round((p[1]-LAT0)*111319.49, 2)]


def _rings(ways):
    """Join member ways end to end into closed rings."""
    pending = [list(w) for w in ways if len(w) > 1]
    rings = []
    while pending:
        ring = pending.pop(0)
        changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, w in enumerate(pending):
                if w[0] == ring[-1]:
                    ring += w[1:]
                elif w[-1] == ring[-1]:
                    ring += w[-2::-1]
                elif w[-1] == ring[0]:
                    ring = w[:-1]+ring
                elif w[0] == ring[0]:
                    ring = w[:0:-1]+ring
                else:
                    continue
                pending.pop(i)
                changed = True
                break
        if ring[0] == ring[-1] and len(ring) > 3:
            rings.append(ring[:-1])
    return rings


def woodland(osm):
    """Outer and inner rings in game metres."""
    ways = osm['ways']
    outer, inner = [], []
    for rel in osm['woods'].values():
        for role, target in (('outer', outer), ('inner', inner)):
            members = [ways[str(m['way'])]['lonLat'] for m in rel['members'] if m['role'] == role and str(m['way']) in ways]
            target += [[local(p) for p in r] for r in _rings(members)]
    for w in ways.values():
        t = w['tags']
        if (t.get('natural') == 'wood' or t.get('landuse') == 'forest') and w['lonLat'][0] == w['lonLat'][-1]:
            outer.append([local(p) for p in w['lonLat'][:-1]])
    return outer, inner


def _trace(grid, mask, simplify=1.5, minimum=600):
    out = []
    for loop in _loops(grid, mask):
        if _area(loop) <= 0:
            continue
        ring = _simplify(loop, simplify)
        if len(ring) >= 3 and _area(ring) > minimum:
            out.append(ring)
    return out


def forest_outlines(data, osm, spec):
    """Land rows per era. The OSM woodland (outer minus inner rings) is the old
    forest; existing woods of the era and the reviewed openings are removed.
    In 1985 and 2005 the row-planted strip is a separate young stand. Extra
    woods (later regrowth, copses) are separate young rows with their own eras."""
    outer, inner = woodland(osm)
    g = Grid(spec['box'], CELL)
    def raster(polygons, pad=0.0):
        g.mask[:] = False
        for r in polygons:
            if len(r) >= 3:
                g.polygon(r)
        for r in polygons:
            if pad and len(r) >= 2:
                g.line(r, pad)
        return g.mask.copy()
    def lines(items, pad):
        g.mask[:] = False
        for r in items:
            g.line(r, pad)
        return g.mask.copy()
    main = raster(outer) & ~raster(inner)
    strips = [(y, raster([y['points']])) for y in spec.get('youngStrips', [spec['youngStrip']] if spec.get('youngStrip') else [])]
    rows = []
    for year in YEARS:
        existing = raster([l['points'] for l in data['land'] if l['kind'] in ('wood', 'forest') and len(l['points']) >= 3
                           and any(p.get('year') == year for p in l.get('periods', []))])
        openings = raster([o['points'] for o in spec.get('openings', []) if year in o['eras']])
        free = ~existing & ~openings
        meta = spec['woods'][str(year)]
        if meta['present']:
            stand = main & free
            for y, young in strips:
                if year in y['eras']:
                    strip = stand & young
                    stand &= ~young
                    rows += [(year, y.get('key', 'young'), ring, dict(confidence=y['confidence'], evidence=y['evidence'], note=y['note']), False)
                             for ring in _trace(g, strip)]
            rows += [(year, 'main', ring, meta, spec.get('stand') == 'mature') for ring in _trace(g, stand)]
        taken = main if meta['present'] else np.zeros_like(main)
        for x in spec.get('extraWoods', []):
            if year not in x['eras']:
                continue
            shape = raster([x['points'] if x.get('points') else [local(p) for p in osm['ways'][str(x['osmWay'])]['lonLat']]])
            corridor = lines([c['points'] for c in x.get('corridors', [])], x.get('corridorHalfWidth', 20)) if x.get('corridors') else np.zeros_like(main)
            m = shape & free & ~taken & ~corridor
            taken = taken | m
            rows += [(year, x['key'], ring, x, x.get('stand') == 'mature') for ring in _trace(g, m)]
    return rows


SURFACE = {'dirt': 'dirt', 'asphalt': 'asphalt', 'paved': 'concrete', 'tiles': 'paving_stones', 'concrete': 'concrete',
           'gravel': 'fine_gravel'}
UNPAVED = {'dirt', 'fine_gravel'}


def _period(year, surface, width, points, confidence, evidence, note):
    p = dict(year=year, confidence=confidence, evidence=evidence, note=note, surface=surface, width=width, points=points)
    if surface in UNPAVED:
        p['crossSection'] = dict(lift=.022, kerbSides=[])
    return p


def _route(rid, name, points, eras, width, confidence, evidence, note, highway=None):
    periods = []
    for year in YEARS:
        state = eras.get(str(year), 'absent')
        if state == 'absent':
            continue
        surface = SURFACE[state]
        periods.append(_period(year, surface, width, points, confidence.get(str(year), 'inferred'), evidence, note))
    if not periods:
        return None
    paved = any(p['surface'] not in UNPAVED for p in periods)
    kind = highway if highway in ('steps', 'track', 'cycleway') else ('footway' if paved else 'path')
    return dict(id=rid, name=name, kind=kind, width=width, points=points, surface=periods[-1]['surface'],
                sidewalk=None, periods=periods)


def _near(points, footprint, radius):
    def seg(p, a, b):
        dx, dz = b[0]-a[0], b[1]-a[1]
        L = dx*dx+dz*dz
        t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L)) if L else 0
        return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dz)
    return any(seg(p, a, b) <= radius for p in footprint for a, b in zip(points, points[1:])) or \
        any(seg(q, a, b) <= radius for q in points for a, b in zip(footprint, footprint[1:]+footprint[:1]))


def _date_yards(data, root, skip):
    """Yard driveways and footways of the мкр В houses west of Курочкина come
    from the 2025 map only. In 1985 and 2005 keep the ones that lead to a house
    already standing then (inferred, not observed)."""
    from chronology import stage_at
    extract = json.loads((root/'data/raw/osm/mkr-v-west-2025.json').read_text())['elements']
    ids = {'osm-way-%d' % e['id'] for e in extract if e['tags'].get('highway')} - skip
    houses = {y: [b for b in data['buildings'] if stage_at(b, y) == 'complete' and b['kind'] not in ('garages', 'garage')]
              for y in (1985, 2005)}
    dated = []
    for r in data['roads']:
        base = r['id'].split('-scope-')[0]
        if base not in ids or r['kind'] not in ('service', 'footway', 'residential', 'living_street', 'path'):
            continue
        p25 = next((p for p in r['periods'] if p['year'] == 2025), None)
        if p25 is None:
            continue
        for y in (1985, 2005):
            if any(p['year'] == y for p in r['periods']):
                continue
            near = [b for b in houses[y] if _near(r['points'], b['footprint'], 25)]
            if near:
                dated.append((r, y))
                r['periods'].append(dict(year=y, confidence='inferred', evidence=['osm-versions-2025', 'gf-yard-rule'],
                                         note='Проезд или дорожка к дому, стоявшему в этом году (%s); трасса по карте 2025 года, наличие предположительно.' % near[0]['address']))
    # A dated driveway must join a line of its own year at one end at least; a
    # dated footway at both ends (a line, or the wall of the house it serves).
    walking = {'footway', 'path', 'steps', 'pedestrian'}
    changed = True
    while changed:
        changed = False
        for r, y in dated:
            p = next((p for p in r['periods'] if p['year'] == y), None)
            if p is None:
                continue
            others = [o for o in data['roads']+data['environment'].get('paths', []) if o is not r and any(q['year'] == y for q in o.get('periods', []))]
            def line(o):
                return next(q for q in o['periods'] if q['year'] == y).get('points') or o['points']
            def on_line(end):
                return any(_near([end, end], line(o), 3+(o.get('width') or 2)/2) for o in others)
            def at_house(end):
                return any(_near([end, end], b['footprint'], 2) for b in houses[y])
            ends = [r['points'][0], r['points'][-1]]
            if r['kind'] in walking:
                ok = all(on_line(e) or at_house(e) for e in ends) and any(on_line(e) for e in ends)
            else:
                ok = any(on_line(e) for e in ends)
            if not ok:
                r['periods'].remove(p)
                changed = True


def apply_gap_buildings(data, root):
    """Era presence of the buildings in the forest and west of Курочкина that
    have no construction date in OSM, and the old ski lodge (2005)."""
    for _, spec, _ in _specs(root):
        _buildings(data, spec)


def _buildings(data, spec):
    by_id = {b['id']: b for b in data['buildings']}
    for row in spec.get('buildings', []):
        b = by_id.get(row['id'])
        if b is None:
            continue
        b['observedPeriods'] = sorted(row['eras'])
        b['presencePeriods'] = [dict(year=y, confidence=row['confidence'], evidence=row['evidence'], note=row['note']) for y in row['eras']]
        for key, value in row.get('patch', {}).items():
            b[key] = value
    import copy
    for row in spec.get('newBuildings', []):
        t = copy.deepcopy(by_id[row['template']])
        for k in ('pitchedRoof', 'lowRise', 'civic', 'finishPeriods', 'entrances', 'appearance', 'verticalProfile'):
            t.pop(k, None)
        note = row['note']
        attr = lambda v, c='inferred': dict(value=v, confidence=c, evidence=row['evidence'], note=note)
        t.update(id=row['id'], osmId=None, address=row['address'], name=None, footprint=row['footprint'], kind=row['kind'],
                 floors=attr(row['floors']), height=attr(row['height']), facade=attr(row['facade']),
                 presence=attr(note), observedPeriods=sorted(row['eras']), tags={'note': 'historic reconstruction'},
                 presencePeriods=[dict(year=y, confidence='inferred', evidence=row['evidence'], note=note) for y in row['eras']])
        if row.get('roof'):
            t['pitchedRoof'] = attr(row['roof'])
        data['buildings'].append(t)


def apply_gap_forest(data, root):
    for s, spec, osm in _specs(root):
        _forest(data, spec, osm, s['prefix'])


def _forest(data, spec, osm, prefix):
    counters = {}
    for year, key, ring, meta, mature in forest_outlines(data, osm, spec):
        n = counters[(year, key)] = counters.get((year, key), -1)+1
        row = dict(id='%swood-%s-%d-%d' % (prefix, key, year, n), kind='wood', points=ring,
                   periods=[dict(year=year, confidence=meta['confidence'], evidence=meta['evidence'], note=meta['note'])])
        if mature:
            row['stand'] = 'mature'
            if spec.get('canopy'):
                row['canopy'] = spec['canopy']
        data['land'].append(row)
    mixed = spec.get('mixed')
    if mixed:
        for row in data['land']:
            if row['id'] in mixed['land'] or row['id'].endswith('-2005') and row['id'][:-5] in mixed['land']:
                row.update(stand='mature', canopy=mixed['canopy'])


def apply_gap_routes(data, root):
    """Trails, yard driveways and furniture: with the other reviewed routes,
    before the 1985 walk audit and the 2005 woodland carry-back."""
    for s, spec, osm in _specs(root):
        _routes(data, root, s, spec, osm)


def _routes(data, root, s, spec, osm):
    prefix = s['prefix']
    known = {e['id'] for e in data['evidence']}
    data['evidence'].extend(e for e in json.loads((root/'data/processed/evidence'/(s['name']+'.json')).read_text()) if e['id'] not in known)
    extract = {'osm-way-%d' % e['id'] for e in json.loads((root/'data/raw/osm'/s['extract']).read_text())['elements']}
    trail_ids = set()
    for t in spec['trails']:
        rid = 'osm-way-%d' % t['osmId']
        trail_ids.add(rid)
        # A clipped remnant that touches no other trail is not worth a dead end in the wood.
        if t.get('drop'):
            data['roads'] = [r for r in data['roads'] if r['id'] not in t['drop']]
        pieces = [r for r in data['roads'] if r['id'] == rid or r['id'].startswith(rid+'-scope-')]
        way = osm['ways'].get(str(t['osmId']))
        evidence = ['osm-versions-2025']+t['evidence']
        if not pieces:
            if way is None:
                print('gap forest: trail', rid, 'not mapped in the area; skipped')
                continue
            r = _route(rid, way['tags'].get('name', ''), [local(p) for p in way['lonLat']], t['eras'], t['width'],
                       t['confidence'], evidence, t['note'], way['tags'].get('highway'))
            if r:
                data['roads'].append(r)
            continue
        for old in pieces:
            r = _route(old['id'], old['name'], old['points'], t['eras'], t['width'], t['confidence'], evidence, t['note'], old['kind'])
            new_periods = r['periods'] if r else []
            if rid in extract:
                # Only the 2025 map supplied this line: the review decides its eras.
                old.update(periods=new_periods, width=t['width'], kind=r['kind'] if r else old['kind'],
                           surface=r['surface'] if r else old['surface'])
            else:
                # Reviewed earlier: add missing eras, never drop one.
                have = {p['year'] for p in old['periods']}
                old['periods'] += [p for p in new_periods if p['year'] not in have]
    if s['yards']:
        _date_yards(data, root, trail_ids)
    for t in spec.get('newTrails', []):
        r = _route(prefix+'trail-'+t['key'], '', t['points'], t['eras'], t['width'], t['confidence'], t['evidence'], t['note'])
        if r:
            data['roads'].append(r)
    objects = data['environment'].setdefault('objects', [])
    for f in spec.get('furniture', []):
        line = next(r for r in data['roads'] if r['id'] == f['road'])['points']
        total, along = 0.0, []
        for a, b in zip(line, line[1:]):
            L = math.dist(a, b)
            d = f['first']
            while d < L:
                if not along or total+d-along[-1][0] >= f['step']-1e-6:
                    t = d/L
                    nx, nz = -(b[1]-a[1])/L, (b[0]-a[0])/L
                    along.append((total+d, [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t], (nx, nz), math.atan2(b[0]-a[0], b[1]-a[1])))
                d += 1.0
            total += L
        for i, (_, (x, z), (nx, nz), yaw) in enumerate(along):
            for kind, side, shift in f['items']:
                objects.append(dict(id='%s%s-%s-%d' % (prefix, f['key'], kind, i), kind=kind,
                                    position=[round(x+nx*side+(math.sin(yaw)*shift), 2), round(z+nz*side+(math.cos(yaw)*shift), 2)],
                                    yaw=round(yaw+(math.pi/2 if side > 0 else -math.pi/2), 3), **{'from': f['from'], 'to': f['to']},
                                    confidence='inferred', evidence=f['evidence'], note=f['note']))
    for o in spec.get('objects', []):
        runs, run = [], []
        for year in YEARS:
            if year in o['eras']:
                run.append(year)
            elif run:
                runs.append(run); run = []
        if run:
            runs.append(run)
        for run in runs:
            objects.append(dict(id='%s%s-%d' % (prefix, o['key'], run[0]), kind=o['kind'], position=o['position'], yaw=o.get('yaw', 0),
                                **{'from': run[0], 'to': run[-1]}, confidence=o.get('confidence', 'inferred'),
                                evidence=o['evidence'], note=o['note']))
