"""Спортивная, Пушковых, Школьная, Лесная и Пионерская by era (owner request 2026-12-18).

One spec per street: data/overrides/<layer>/<street>.json, with the matching
sources in data/processed/evidence/<layer>/<street>.json, for each layer in
LAYERS (the five streets of 2026-12-19; Курочкина–Б. Октябрьская, Текстильщиков
and the road to the Desna of 2026-12-22; planting of the quarters of 2026-12-23).
Photographs, panoramas and imagery were viewed as references only. Positions
are estimates (±5–15 m); anything without supporting evidence is skipped.
"""
import copy
import json
import math

from chronology import stage_at

YEARS = (1985, 2005, 2025)
LAYERS = ('streets-2026-12-19', 'kurochkina-2026-12-22', 'academic-2026-12-23', 'mkr-v-fabrika-2026-12-23',
          'institutes-2026-12-24', 'gorodskaya-2026-12-24')
FACADE = {'brick': 'brick', 'panel': 'panel', 'render': 'paint', 'paint': 'paint', 'siding': 'paint', 'stucco': 'paint'}


def _specs(root):
    return [json.loads(p.read_text()) for layer in LAYERS for p in sorted((root/'data/overrides'/layer).glob('*.json'))]


def _ok(item):
    return item.get('status') in ('verified', 'inferred') and item.get('evidence')


def _confidence(item):
    return 'verified' if item.get('status') == 'verified' else 'inferred'


def _span(eras):
    eras = sorted(int(y) for y in eras)
    return eras[0], eras[-1]


def _runs(eras):
    """Consecutive era runs: [1985, 2025] gives two runs, since 2005 is excluded."""
    runs = []
    for y in sorted(int(e) for e in eras):
        if runs and YEARS.index(y) == YEARS.index(runs[-1][-1])+1:
            runs[-1].append(y)
        else:
            runs.append([y])
    return runs


def _facade(material):
    material = (material or '').lower()
    return next((v for k, v in FACADE.items() if k in material), None)


def apply_street_evidence(data, root):
    for layer in LAYERS:
        for p in sorted((root/'data/processed/evidence'/layer).glob('*.json')):
            data['evidence'].extend(json.loads(p.read_text()))


def apply_street_buildings(data, root):
    """Before the chronology consumers: presence and look of each house by era."""
    apply_street_evidence(data, root)
    for spec in _specs(root):
        data['buildings'].extend(copy.deepcopy(spec.get('newBuildings', [])))
    by_id = {b['id']: b for b in data['buildings']}
    for spec in _specs(root):
        for row in spec.get('buildings', []):
            b = by_id.get(row['id'])
            if not b:
                continue
            note_base = spec['street']+': '
            for year in YEARS:
                era = row['eras'].get(str(year)) or {}
                if not _ok(era):
                    continue
                note = note_base+(era.get('note') or 'облик по снимкам; оттенок оценочный.')
                if (year != 2025 and era.get('stage') in ('complete', 'construction') and era.get('presence', True)
                        and stage_at(b, year) == 'absent'):
                    b['presencePeriods'] = [p for p in b.get('presencePeriods', []) if p['year'] != year] + [
                        dict(year=year, confidence=_confidence(era), evidence=era['evidence'], note=note)]
                    if 'observedPeriods' in b and year not in b['observedPeriods']:
                        b['observedPeriods'] = sorted(b['observedPeriods']+[year])
                if year != 2025 and era.get('stage') == 'absent' and era.get('remove'):
                    b['presencePeriods'] = [p for p in b.get('presencePeriods', []) if p['year'] != year]
                    b['observedPeriods'] = [y for y in b.get('observedPeriods', list(YEARS)) if y != year]
                look = era.get('look') or {}
                wall, facade = look.get('wall'), _facade(look.get('wallMaterial'))
                if wall and wall.startswith('#') and len(wall) == 7 and era.get('stage') != 'absent':
                    period = dict(year=year, observedYear=int(era.get('observedYear', year)), wallColor=wall.lower(),
                                  confidence=_confidence(era), evidence=era['evidence'], note=note)
                    if facade and era.get('setFacade', True):
                        period['facade'] = facade
                    b['finishPeriods'] = [p for p in b.get('finishPeriods', []) if p['year'] != year] + [period]
                if year == 2025:
                    roof = look.get('roofColor')
                    if roof and b.get('pitchedRoof'):
                        b['pitchedRoof']['value']['color'] = roof
                    if look.get('base') and b.get('appearance') and look['base'].startswith('#'):
                        b['appearance']['value']['plinthColor'] = look['base'].lower()
            for key, value in (row.get('patch') or {}).items():
                b[key] = copy.deepcopy(value)


def apply_street_routes(data, root):
    """After the 1985/2005 path passes: date existing streets and add observed paths."""
    routes = {r['id']: r for r in data['roads']+data['environment']['paths']}
    # Date every existing street first, so new paths can join any route of their era.
    for spec in _specs(root):
        for row in spec.get('paths', []):
            if _ok(row) and row.get('road') and spec.get('openCrossings'):
                _date_road(routes[row['road']], row, spec['street']+': '+row.get('note', ''))
    for spec in _specs(root):
        tag = spec['id']
        for i, row in enumerate(spec.get('paths', [])):
            if not _ok(row):
                continue
            note = spec['street']+': '+row.get('note', '')
            if row.get('road') and spec.get('openCrossings'):
                continue
            if row.get('road'):
                r = routes[row['road']]
                for year in row['eras']:
                    if any(p['year'] == year for p in r['periods']):
                        continue
                    period = dict(year=year, confidence=_confidence(row), evidence=row['evidence'], note=note)
                    if row.get('width'):
                        period['width'] = row['width']
                    if row.get('surface'):
                        period['surface'] = row['surface']
                    r['periods'].append(period)
                continue
            path = dict(id='%s-path-%d' % (tag, i), name='', kind=row['kind'], width=row['width'], points=row['points'],
                        surface=row.get('surface', 'asphalt'), sidewalk=None,
                        periods=[dict(year=y, confidence=_confidence(row), evidence=row['evidence'], note=note) for y in row['eras']])
            data['environment']['paths'].append(path)
            routes[path['id']] = path
            _join_ends(path, row['eras'], data)
    for spec in _specs(root):
        if spec.get('openCrossings'):
            _join_dated_roads(spec, routes, data)


def _date_road(r, row, note):
    for year in row['eras']:
        if any(p['year'] == year for p in r['periods']):
            continue
        period = dict(year=year, confidence=_confidence(row), evidence=row['evidence'], note=note)
        if row.get('width'):
            period['width'] = row['width']
        if row.get('surface'):
            period['surface'] = row['surface']
        r['periods'].append(period)


PEDESTRIAN = {'footway', 'path', 'pedestrian', 'steps', 'track', 'bridleway'}


def _present(year, data, skip):
    removed = set(data['environment'].get('removed_ids', []))
    out = []
    for r in data['roads']+data['environment']['paths']:
        if r['id'] == skip or r['id'] in removed:
            continue
        p = next((p for p in r.get('periods') or [] if p['year'] == year and p.get('evidence')
                  and p.get('confidence') in ('verified', 'inferred')), None)
        if p:
            out.append((r['id'], p.get('points') or r['points'], p.get('width') or r['width']))
    return out


def _join_dated_roads(spec, routes, data, reach=30):
    """An OSM footway dated back to 1985/2005 may end at a route that only exists later. Join each loose
    end to the nearest route of that era with a short inferred stub (not an observed alignment)."""
    k = 0
    cache = {}
    for row in spec.get('paths', []):
        if not (_ok(row) and row.get('road')):
            continue
        r = routes[row['road']]
        if r['kind'] not in PEDESTRIAN:
            continue
        for year in row['eras']:
            if year == 2025:
                continue
            present = cache.setdefault(year, _present(year, data, None))
            for end in (r['points'][0], r['points'][-1]):
                near = [(d - w/2, q, rid) for rid, line, w in present if rid != r['id']
                        for a, b in zip(line, line[1:]) for d, q in [_nearest(end, a, b)]]
                best = min(near, default=(math.inf, None, None))
                if best[0] <= 0.05 or best[0] > reach:
                    continue
                stub = dict(id='%s-join-%d' % (spec['id'], k), name='', kind='footway', width=1.5,
                            points=[list(end), [round(best[1][0], 2), round(best[1][1], 2)]], surface='ground', sidewalk=None,
                            periods=[dict(year=year, confidence='inferred', evidence=row['evidence'],
                                          note=spec['street']+': стык дорожки с маршрутом той же эпохи оценочный.')])
                k += 1
                data['environment']['paths'].append(stub)
                routes[stub['id']] = stub
                cache[year].append((stub['id'], stub['points'], stub['width']))


def _nearest(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    q = [a[0]+dx*t, a[1]+dz*t]
    return math.dist(p, q), q


def _join_ends(path, eras, data, reach=30):
    """Extend each loose end to the nearest route present in all the path's eras.
    The joining stub is an inferred connection, not an observed alignment."""
    removed = set(data['environment'].get('removed_ids', []))
    others = []
    for r in data['roads']+data['environment']['paths']:
        if r['id'] == path['id'] or r['id'] in removed:
            continue
        years = {p['year']: p for p in r.get('periods') or [] if p.get('confidence') in ('verified', 'inferred') and p.get('evidence')}
        if all(y in years for y in eras):
            pts = years[eras[0]].get('points') or r['points']
            others.append((r['width'], pts))
    pts = path['points'] = [list(p) for p in path['points']]
    for end in (0, -1):
        p = pts[end]
        best = min(((d-w/2, q) for w, line in others for a, b in zip(line, line[1:]) for d, q in [_nearest(p, a, b)]),
                   default=(math.inf, None))
        if 0.05 < best[0] <= reach:
            q = [round(best[1][0], 2), round(best[1][1], 2)]
            if end == 0:
                pts.insert(0, q)
            else:
                pts.append(q)
            path['periods'][0]['note'] += ' Стык с соседней дорожкой оценочный.'


WALKING = {'footway', 'path', 'pedestrian', 'steps', 'track', 'bridleway', 'service', 'residential', 'living_street', 'cycleway'}


def _cross(a, b, c, d):
    den = (b[0]-a[0])*(d[1]-c[1])-(b[1]-a[1])*(d[0]-c[0])
    if abs(den) < 1e-9:
        return None
    t = ((c[0]-a[0])*(d[1]-c[1])-(c[1]-a[1])*(d[0]-c[0]))/den
    u = ((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))/den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


def _open_crossings(fence, data):
    """A fence line drawn ±5–15 m from photographs must not wall off a route of the same era:
    leave a gate-sized opening where one crosses (inferred, not observed)."""
    if sum(math.dist(a, b) for a, b in zip(fence['points'], fence['points'][1:])) < 8:
        return  # a gate across a lane stays closed
    years = [y for y in YEARS if fence['from'] <= y <= fence['to']]
    removed = set(data['environment'].get('removed_ids', []))
    gaps = list(fence.get('gaps') or [])
    for r in data['roads']+data['environment']['paths']:
        if r['id'] in removed or r['kind'] not in WALKING:
            continue
        if not any(p['year'] in years for p in r.get('periods') or []):
            continue
        width = max(3.0, min(8.0, r.get('width', 2)+1.5))
        for k, (a, b) in enumerate(zip(fence['points'], fence['points'][1:])):
            length = math.dist(a, b)
            for c, d in zip(r['points'], r['points'][1:]):
                t = _cross(a, b, c, d)
                if t is None:
                    continue
                at = t*length
                if any(g['segment'] == k and g['start']-1 <= at <= g['end']+1 for g in gaps):
                    continue
                gaps.append(dict(segment=k, start=round(max(0, at-width/2), 2), end=round(min(length, at+width/2), 2)))
    if len(gaps) > len(fence.get('gaps') or []):
        fence['gaps'] = gaps
        fence['note'] += ' Проёмы там, где через линию проходят дорожки той же эпохи, оценочные.'


def _fence_edit(fence, edit):
    """Remove the given eras from a fence, or change its look in those eras.
    A fence may split into several era runs; the first keeps its id."""
    span = [y for y in YEARS if fence['from'] <= y <= fence['to']]
    eras = set(edit['eras'])
    out = []
    groups = [(run, False) for run in _runs([y for y in span if y not in eras])]
    if edit.get('set'):
        groups += [(run, True) for run in _runs([y for y in span if y in eras])]
    for k, (run, changed) in enumerate(sorted(groups)):
        f = copy.deepcopy(fence)
        f['from'], f['to'] = run[0], run[-1]
        if k:
            f['id'] += '-%d' % run[0]
        if changed:
            f.update(copy.deepcopy(edit['set']))
            f['evidence'] = list(dict.fromkeys(f['evidence'] + edit.get('evidence', [])))
        out.append(f)
    return out


def apply_street_environment(data, root):
    """After all fences, spaces and parking are assembled, before greenery."""
    env = data['environment']
    for spec in _specs(root):
        tag, street = spec['id'], spec['street']
        for edit in spec.get('fenceEdits', []):
            fences = []
            for f in env['fences']:
                if f['id'] == edit['id']:
                    trimmed = _fence_edit(f, edit)
                    for t in trimmed:
                        t['note'] += ' '+street+': '+edit['why']
                    fences.extend(trimmed)
                else:
                    fences.append(f)
            env['fences'] = fences
        for i, row in enumerate(spec.get('fences', [])):
            if not _ok(row):
                continue
            for run in _runs(row['eras']):
                f = dict(id='%s-fence-%d-%d' % (tag, i, run[0]), points=row['points'], style=row['style'],
                         height=row['height'], color=row['color'], **{'from': run[0], 'to': run[-1]},
                         confidence=_confidence(row), evidence=row['evidence'], note=street+': '+row.get('note', ''))
                if row.get('gaps'):
                    f['gaps'] = row['gaps']
                if spec.get('openCrossings'):
                    _open_crossings(f, data)
                env['fences'].append(f)
        for i, row in enumerate(spec.get('parking', [])):
            if not _ok(row):
                continue
            pts = row['points']
            edges = sorted(((math.dist(a, b), a, b) for a, b in zip(pts, pts[1:]+pts[:1])), reverse=True)
            length, a, b = edges[0]
            count = max(1, min(row.get('spaces') or 1, int(length/2.6)))
            for run in _runs(row['eras']):
                env['parkingAreas'].append(dict(
                    id='%s-parking-%d-%d' % (tag, i, run[0]), name=street+' · парковка', points=pts,
                    **{'from': run[0], 'to': run[-1]}, style=row.get('surface', 'asphalt'), lift=0.035,
                    confidence=_confidence(row), evidence=row['evidence'],
                    note=street+': '+row.get('note', '')+' Разметка мест условная.',
                    rows=[dict(start=a, end=b, inset=2.6, count=count)]))
        apply_street_objects(env, spec)
        for i, row in enumerate(spec.get('spaces', [])):
            if _ok(row):
                for run in _runs(row['eras']):
                    env['spaces'].append(dict(id='%s-space-%d-%d' % (tag, i, run[0]), name=street, points=row['points'],
                                              style=row['style'], lift=0.02, **{'from': run[0], 'to': run[-1]},
                                              confidence=_confidence(row), evidence=row['evidence'], note=street+': '+row.get('note', '')))
        for i, row in enumerate(spec.get('playgrounds', [])):
            if not _ok(row):
                continue
            (cx, cz), (w, d) = row['center'], row['size']
            yaw = row.get('yaw', 0)
            for run in _runs(row['eras']):
                dated = {'from': run[0], 'to': run[-1], 'confidence': _confidence(row), 'evidence': row['evidence'],
                         'note': street+': '+row.get('note', 'Состав оборудования упрощён, положения оценочные.')}
                key = '%s-play-%d-%d' % (tag, i, run[0])
                surface = row.get('surface')
                if surface == 'rubber':
                    env['objects'].append(dict(id=key+'-surface', kind='play-surface', position=[cx, cz], yaw=yaw,
                                               width=w, depth=d, **dated))
                elif surface in ('sand', 'asphalt', 'slabs'):
                    c, s_ = math.cos(yaw), math.sin(yaw)
                    corners = [(-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2)]
                    env['spaces'].append(dict(id=key+'-ground', name=street+' · детская площадка',
                                              points=[[round(cx+c*a+s_*b, 2), round(cz-s_*a+c*b, 2)] for a, b in corners],
                                              style=surface, lift=0.03, **dated))
                for j, item in enumerate(row.get('items', [])):
                    env['objects'].append(dict(id='%s-%d' % (key, j), kind=item['kind'], position=item['position'],
                                               yaw=item.get('yaw', yaw), **dated))


def apply_street_objects(env, spec):
    """Monuments and other single objects; a slab plaza under a monument when given."""
    for i, row in enumerate(spec.get('objects', [])):
        if not _ok(row):
            continue
        for run in _runs(row['eras']):
            dated = {'from': run[0], 'to': run[-1], 'confidence': _confidence(row), 'evidence': row['evidence'],
                     'note': spec['street']+': '+row.get('note', '')}
            key = '%s-object-%d-%d' % (spec['id'], i, run[0])
            env['objects'].append(dict(id=key, kind=row['kind'], position=row['position'], yaw=row.get('yaw', 0), **dated))
            if row.get('plaza'):
                (cx, cz), (w, d) = row['position'], row['plaza']
                c, s_ = math.cos(row.get('yaw', 0)), math.sin(row.get('yaw', 0))
                corners = [(-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2)]
                env['spaces'].append(dict(id=key+'-plaza', name=spec['street']+' · площадка у памятника',
                                          points=[[round(cx+c*a+s_*b, 2), round(cz-s_*a+c*b, 2)] for a, b in corners],
                                          style='slabs', lift=0.03, **dated))


def street_zones(root, year):
    """Greenery zones for greenery_1985.plant."""
    zones = []
    for spec in _specs(root):
        g = (spec.get('greenery') or {}).get(str(year)) or {}
        if not any(g.get(k) for k in ('groves', 'rows', 'shrubs', 'singles')):
            continue
        refs = g.get('refs') or spec.get('greeneryRefs', {}).get(str(year)) or (spec.get('refs') or {}).get(str(year))
        if not refs:
            raise ValueError('%s: planting of %d has no sources' % (spec['id'], year))
        # The walkable outline follows the finished map, so it cannot judge these places yet.
        zones.append(dict(id='%s-%d' % (spec['id'], year), street=spec['street'], refs=refs, anywhere=True, note=g.get('note', ''),
                          groves=g.get('groves', []), rows=g.get('rows', []), shrubs=g.get('shrubs', []),
                          singles=g.get('singles', [])))
    return zones


def _inside(p, poly):
    c = False
    for (x1, z1), (x2, z2) in zip(poly, poly[1:]+poly[:1]):
        if (z1 > p[1]) != (z2 > p[1]) and p[0] < (x2-x1)*(p[1]-z1)/(z2-z1)+x1:
            c = not c
    return c


def _samples(poly, n=12):
    xs, zs = [p[0] for p in poly], [p[1] for p in poly]
    pts = [[min(xs)+(max(xs)-min(xs))*(i+.5)/n, min(zs)+(max(zs)-min(zs))*(j+.5)/n] for i in range(n) for j in range(n)]
    return [p for p in pts if _inside(p, poly)]


def _apply_street_woods(data, root):
    """Dated woodland the photographs and imagery show (e.g. before later housing). An era whose
    area is already mostly wooded in the game is skipped, so forests are not planted twice."""
    for spec in _specs(root):
        for i, row in enumerate(spec.get('land', [])):
            if not _ok(row):
                continue
            pts = _samples(row['points'])
            eras = []
            for y in row['eras']:
                woods = [l for l in data['land'] if l['kind'] in ('wood', 'forest') and
                         (not l.get('periods') or any(p['year'] == y for p in l['periods']))]
                covered = sum(any(_inside(p, l['points']) for l in woods) for p in pts)
                if not pts or covered < .3*len(pts):
                    eras.append(y)
            if eras:
                data['land'].append(dict(id='%s-land-%d' % (spec['id'], i), kind=row['kind'], points=row['points'],
                                         periods=[dict(year=y, confidence=_confidence(row), evidence=row['evidence'],
                                                       note=spec['street']+': '+row.get('note', '')) for y in eras]))


def apply_street_clearings(data, root):
    """After planting: open lawns, fields and yards that photographs show treeless."""
    env = data['environment']
    _apply_street_woods(data, root)
    for spec in _specs(root):
        for clearing in spec.get('clearings', []):
            years = set(clearing['eras'])
            trees = []
            for t in env['trees']:
                span = [y for y in YEARS if t.get('from', 1985) <= y <= t.get('to', 2025)]
                hit = [y for y in span if y in years]
                if not hit or not _inside(t['position'], clearing['points']):
                    trees.append(t)
                    continue
                for k, run in enumerate(_runs([y for y in span if y not in years])):
                    c = copy.deepcopy(t)
                    c['from'], c['to'] = run[0], run[-1]
                    if k:
                        c['id'] += '-%d' % run[0]
                    trees.append(c)
            env['trees'] = trees
            hedges = []
            for h in env.get('hedges', []):
                if h['from'] in years and h['to'] in years and all(_inside(p, clearing['points']) for p in h['points']):
                    continue
                hedges.append(h)
            env['hedges'] = hedges
