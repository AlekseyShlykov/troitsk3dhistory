"""Explicit historical access interpretations, separate from collected geography.

The owner permits the 2025 entrance layout as a basis. This is NOT evidence that
each paving edge survived unchanged. Only listed paths belonging to dated houses
are reused; modern cross sections, equipment and cycleways are never inherited.
"""
import copy
import json
import math


def date_bounds(value):
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return value, value
    approximate = value.get('approximate')
    return (value.get('earliest', approximate-1 if approximate is not None else -float('inf')),
            value.get('latest', approximate+1 if approximate is not None else float('inf')))


def dated_complete(building, year):
    if year not in building.get('observedPeriods', [1985, 2005, 2025]):
        return False
    demolished = date_bounds(building['demolished']['value'])
    if demolished and year >= demolished[1]:
        return False
    state = next((s for s in building['states'] if s['from'] <= year and (s.get('to') is None or year <= s['to'])), None)
    if state and state.get('stage'):
        return state['stage'] == 'complete'
    completed = date_bounds(building['completed']['value'])
    # Unlike the baseline snapshot, unknown chronology cannot justify new paths.
    return bool(completed and completed[1] <= year)


def project_to_line(point, points):
    candidates = []
    for a, b in zip(points, points[1:]):
        dx, dz = b[0]-a[0], b[1]-a[1]
        length2 = dx*dx+dz*dz
        t = max(0, min(1, ((point[0]-a[0])*dx+(point[1]-a[1])*dz)/length2)) if length2 else 0
        q = [round(a[0]+dx*t, 3), round(a[1]+dz*t, 3)]
        candidates.append((math.dist(point, q), q))
    return min(candidates, key=lambda candidate: candidate[0])


def apply_historical_access(data, root):
    spec = json.loads((root/'data/overrides/historical-access.json').read_text())
    data['environment']['paths'].extend(copy.deepcopy(spec.get('additionalPaths', [])))
    routes = {r['id']: r for r in data['roads']+data['environment']['paths']}
    buildings = {b['id']: b for b in data['buildings']}
    audit = dict(interpretation=spec['interpretation'], approaches=[], corridors=[], withheld=[])
    connections = []
    for patch in spec['corridors']:
        route = routes[patch['id']]
        for period in patch['periods']:
            existing = next((p for p in route['periods'] if p['year'] == period['year']), None)
            if existing:
                existing.update(copy.deepcopy(period))
            else:
                route['periods'].append(copy.deepcopy(period))
            audit['corridors'].append(dict(id=route['id'], year=period['year'], evidence=period['evidence']))
    for group in spec['access']:
        building = buildings[group['buildingId']]
        for path_id in group['paths']:
            route = routes[path_id]
            modern = next(p for p in route['periods'] if p['year'] == 2025)
            if route['kind'] not in ('footway', 'service', 'pedestrian'):
                raise ValueError('Historical access cannot inherit cycling/unknown surfaces: '+path_id)
            for year in (1985, 2005):
                if not dated_complete(building, year):
                    audit['withheld'].append(dict(id=path_id, buildingId=building['id'], year=year,
                                                 reason='No dated complete building in this era'))
                    continue
                if any(p['year'] == year for p in route['periods']):
                    raise ValueError('Duplicate historical access period: '+path_id)
                period = dict(year=year, confidence='inferred', evidence=['owner-historical-access-2026']+
                              building['completed']['evidence'],
                              note='Owner-authorized reuse of surviving 2025 entrance/access layout at a dated house. '
                                   'Exact historical alignment, paving, width and height remain unverified.',
                              points=copy.deepcopy(modern.get('points', route['points'])),
                              width=modern.get('width', route['width']), surface='asphalt',
                              crossSection=dict(lift=.055 if route['kind'] != 'service' else .035, kerbSides=[]),
                              accessFor=building['id'])
                route['periods'].append(period)
                # These nine modern short stubs stop before their courtyard
                # drives. Explicitly reviewed connections only; never extend
                # an arbitrary path across lawns/buildings automatically.
                target_id = group.get('connectTo', {}).get(path_id)
                if target_id:
                    connections.append((period, target_id, path_id))
                audit['approaches'].append(dict(id=path_id, buildingId=building['id'], address=building['address'],
                                               year=year, role=group['role'], geometrySourceYear=2025,
                                               geometryEvidence=modern['evidence'], connectionTo=target_id,
                                               confidence='inferred'))
    # Frontage groups may follow entrance groups in the authored file.
    for period, target_id, path_id in connections:
        target = routes[target_id]
        target_period = next(p for p in target['periods'] if p['year'] == period['year'])
        distance, point = project_to_line(period['points'][-1], target_period.get('points', target['points']))
        if distance > 15:
            raise ValueError('Historical access connection exceeds reviewed limit: '+path_id)
        period['points'].append(point)
        period['note'] += ' Short missing end connection to the courtyard drive is inferred.'
    (root/'data/processed/historical/access-audit.json').write_text(json.dumps(audit, ensure_ascii=False, indent=2)+'\n')
