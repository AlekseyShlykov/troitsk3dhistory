"""Owner-stated 2005 presence of the 2025 path network (2026-12-07).

Reuses each listed route's 2025 geometry as an inferred 2005 period. The
include/exclude lists live in data/overrides/era-2005-paths.json; nothing is
selected automatically here, and 1985 is never touched.
"""
import copy
import json

PAVED = {'paving_stones', 'sett', 'paved'}


def apply_era_2005_paths(data, root):
    path = root/'data/overrides/era-2005-paths.json'
    if not path.exists():
        return
    spec = json.loads(path.read_text())
    routes = {r['id']: r for r in data['roads']+data['environment']['paths']}
    for route_id in spec['include']:
        route = routes.get(route_id)
        if route is None:
            raise ValueError('Unknown 2005 path: '+route_id)
        if route['kind'] == 'cycleway':
            raise ValueError('Modern cycleways are not backdated: '+route_id)
        periods = route.setdefault('periods', [])
        if any(p['year'] == 2005 for p in periods):
            raise ValueError('Route already has a 2005 period: '+route_id)
        modern = next(p for p in periods if p['year'] == 2025)
        surface = modern.get('surface', route.get('surface'))
        period = dict(year=2005, confidence='inferred', evidence=list(spec['evidence']),
                      note='Owner statement: present in 2005 like the 2025 network. Geometry reused from 2025; '
                           'exact 2005 alignment, width and surface unverified.',
                      points=copy.deepcopy(modern.get('points', route['points'])),
                      width=modern.get('width', route['width']),
                      surface='concrete' if surface in PAVED else surface)
        # Raised kerbs are a 2025 observation; historical periods stay flush.
        period['crossSection'] = {**copy.deepcopy(modern.get('crossSection', route.get('crossSection', {}))), 'kerbSides': []}
        periods.append(period)
