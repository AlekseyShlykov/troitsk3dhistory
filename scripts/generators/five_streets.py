"""Спортивная, Пушковых, Школьная, Лесная и Пионерская by era (owner request 2026-12-18).

One spec per street: data/overrides/streets-2026-12-19/<street>.json, with the
matching sources in data/processed/evidence/streets-2026-12-19/<street>.json.
Photographs, panoramas and imagery were viewed as references only. Positions
are estimates (±5–15 m); anything without supporting evidence is skipped.
"""
import copy
import json
import math

from chronology import stage_at

YEARS = (1985, 2005, 2025)
FACADE = {'brick': 'brick', 'panel': 'panel', 'render': 'paint', 'paint': 'paint', 'siding': 'paint', 'stucco': 'paint'}


def _specs(root):
    folder = root/'data/overrides/streets-2026-12-19'
    return [json.loads(p.read_text()) for p in sorted(folder.glob('*.json'))] if folder.exists() else []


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
    folder = root/'data/processed/evidence/streets-2026-12-19'
    if folder.exists():
        for p in sorted(folder.glob('*.json')):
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
    for spec in _specs(root):
        tag = spec['id']
        for i, row in enumerate(spec.get('paths', [])):
            if not _ok(row):
                continue
            note = spec['street']+': '+row.get('note', '')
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


def street_zones(root, year):
    """Greenery zones for greenery_1985.plant."""
    zones = []
    for spec in _specs(root):
        g = (spec.get('greenery') or {}).get(str(year)) or {}
        refs = g.get('refs') or spec.get('greeneryRefs', {}).get(str(year))
        if not refs or not any(g.get(k) for k in ('groves', 'rows', 'shrubs', 'singles')):
            continue
        zones.append(dict(id='%s-%d' % (spec['id'], year), street=spec['street'], refs=refs, note=g.get('note', ''),
                          groves=g.get('groves', []), rows=g.get('rows', []), shrubs=g.get('shrubs', []),
                          singles=g.get('singles', [])))
    return zones


def _inside(p, poly):
    c = False
    for (x1, z1), (x2, z2) in zip(poly, poly[1:]+poly[:1]):
        if (z1 > p[1]) != (z2 > p[1]) and p[0] < (x2-x1)*(p[1]-z1)/(z2-z1)+x1:
            c = not c
    return c


def apply_street_clearings(data, root):
    """After planting: open lawns, fields and yards that photographs show treeless."""
    env = data['environment']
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
