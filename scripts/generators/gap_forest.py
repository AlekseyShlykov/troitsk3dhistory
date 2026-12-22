"""Forest between микрорайон «В» and the older southern map (2026-12-22, evening).

Woodland comes from the OSM multipolygons of 2025 (data/raw/osm/gap-forest-2025.json),
limited to the area outside the research scope of мкр В and outside woods that
already exist in a given era. Era decisions (openings, trail surfaces, added
trails and objects) are separate reviewed overrides with sources
(data/overrides/gap-forest-2026-12-22.json, evidence in
data/processed/evidence/gap-forest-2026-12-22.json). Forest tree positions stay
procedural; only the dated outline is data.
"""
import json
import math

import numpy as np

from walkable_area import Grid, _loops, _simplify, _area

LON0, LAT0 = 37.2921, 55.4686
CELL = 2.0
YEARS = (1985, 2005, 2025)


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


def forest_outlines(data, osm, spec, scope_local):
    """Per era: OSM woodland inside the box, minus the мкр В scope, existing
    woods of that era and the reviewed openings of that era."""
    box = spec['box']
    outer, inner = woodland(osm)
    result = {}
    g = Grid(box, CELL)
    def raster(polygons):
        g.mask[:] = False
        for r in polygons:
            g.polygon(r)
        return g.mask.copy()
    wood = raster(outer) & ~raster(inner) & ~raster([scope_local])
    wood |= raster([e['points'] for e in spec.get('extraWoods', [])])
    for year in YEARS:
        existing = [l['points'] for l in data['land'] if l['kind'] in ('wood', 'forest') and len(l['points']) >= 3
                    and any(p.get('year') == year for p in l.get('periods', []))]
        openings = [o['points'] for o in spec.get('openings', []) if year in o['eras']]
        result[year] = _trace(g, wood & ~raster(existing) & ~raster(openings))
    return result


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


def apply_gap_forest(data, root):
    path = root/'data/overrides/gap-forest-2026-12-22.json'
    if not path.exists():
        return
    spec = json.loads(path.read_text())
    osm = json.loads((root/'data/raw/osm/gap-forest-2025.json').read_text())
    data['evidence'].extend(json.loads((root/'data/processed/evidence/gap-forest-2026-12-22.json').read_text()))
    scope = [local(p) for p in json.loads((root/'data/project.json').read_text())['expansion']['polygonWgs84']]
    outlines = forest_outlines(data, osm, spec, scope)
    for year in YEARS:
        meta = spec['woods'][str(year)]
        if not meta['present']:
            continue
        for k, ring in enumerate(outlines[year]):
            row = dict(id='gf-wood-%d-%d' % (year, k), kind='wood', points=ring,
                       periods=[dict(year=year, confidence=meta['confidence'], evidence=meta['evidence'], note=meta['note'])])
            if spec.get('stand'):
                row['stand'] = spec['stand']
            data['land'].append(row)
    known = {r['id'] for r in data['roads']}
    for t in spec['trails']:
        rid = 'osm-way-%d' % t['osmId']
        if rid in known:
            continue
        way = osm['ways'][str(t['osmId'])]
        r = _route(rid, way['tags'].get('name', ''), [local(p) for p in way['lonLat']], t['eras'], t['width'],
                   t['confidence'], ['osm-versions-2025']+t['evidence'], t['note'], way['tags'].get('highway'))
        if r:
            data['roads'].append(r)
    for t in spec.get('newTrails', []):
        r = _route('gf-trail-'+t['key'], '', t['points'], t['eras'], t['width'], t['confidence'], t['evidence'], t['note'])
        if r:
            data['roads'].append(r)
    objects = data['environment'].setdefault('objects', [])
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
            objects.append(dict(id='gf-%s-%d' % (o['key'], run[0]), kind=o['kind'], position=o['position'], yaw=o.get('yaw', 0),
                                **{'from': run[0], 'to': run[-1]}, confidence=o.get('confidence', 'inferred'),
                                evidence=o['evidence'], note=o['note']))
