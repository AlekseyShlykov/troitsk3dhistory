"""Audit selected 1985 surfaces, including cross-street contacts away from nodes."""
import json
import math
from collections import Counter

from central_courts import nearest
from chronology import stage_at, state_at
from network_backfill import PEDESTRIAN_KINDS, _Grid, _inside, _period, _poly_dist, _seg_dist


def active(items, year=1985):
    return [s for s in items if s.get('from', 1985) <= year <= s.get('to', 2025)]


def buildings(data, year=1985):
    for b in data['buildings']:
        if stage_at(b, year) != 'absent':
            yield b['id'], (state_at(b, year) or {}).get('geometry', b['footprint'])


def network(data, year=1985):
    env = data['environment']
    return {r['id']: {**r, **_period(r, year)} for r in data['roads'] + env['paths']
            if r['id'] not in env['removed_ids'] and _period(r, year)}


def join_paths(data, review):
    """Extend the historical surface only. Retain the transferable base alignment."""
    env = data['environment']
    source = {r['id']: r for r in data['roads'] + env['paths']}
    for edit in review['openings']:
        fence = next(f for f in env['fences'] if f['id'] == edit['id'])
        assert fence['from'] == fence['to'] == 1985
        fence['gaps'].extend(edit['gaps'])
        fence['evidence'].extend(edit['refs'])
        fence['confidence'] = 'inferred'
        fence['note'] += ' Проёмы у дорожек школы оценены по положению подходов.'
    for key in review['withhold']:
        route = source[key]
        route['periods'].remove(_period(route, 1985))
    for key, edit in review['alignments'].items():
        period = _period(source[key], 1985)
        if period is None:
            continue  # a later review took the walk out of 1985
        period.pop('connector', None)
        period.update(points=edit['points'], confidence='inferred', note=edit['basis'],
                      evidence=list(dict.fromkeys(period['evidence'] + edit['refs'])))
    roads = network(data)
    for edit in review['joins']:
        key, end, target = edit['id'], edit['end'], edit['target']
        houses = dict(buildings(data))
        if key not in roads or target not in roads and target not in houses:
            print('1985 connection skipped, its walk is gone:', key, target)
            continue
        route = roads[key]
        first = end == 'start'
        p = route['points'][0 if first else -1]
        if target in roads:
            line = roads[target]['points']
        else:
            ring = houses[target]
            line = ring + [ring[0]]
        gap, q, _ = nearest(p, line)
        if gap > edit['limit'] or gap < .05:
            raise ValueError(f'Check 1985 connection {key} → {target} ({gap} m)')
        period = _period(source[key], 1985)
        route['points'] = ([q] + route['points'] if first else route['points'] + [q])
        period['points'] = route['points']
        prefix = 'route:' if target in roads else 'building:'
        period.setdefault('connector', []).append(dict(end=end, target=prefix+target))
        period.update(confidence='inferred', note=period['note']+' '+edit['basis'],
                      evidence=list(dict.fromkeys(period['evidence'] + edit['refs'])))
    return network(data)


def connected(a, b, c, d, radius):
    def cross(a, b, p):
        return (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0])
    if cross(a,b,c)*cross(a,b,d) < 0 and cross(c,d,a)*cross(c,d,b) < 0:
        return True
    return min(_seg_dist(a,c,d), _seg_dist(b,c,d), _seg_dist(c,a,b), _seg_dist(d,a,b)) <= radius


def audit(data, roads, review):
    """Network components describe surface contact, not collision-free navigation."""
    env = data['environment']
    areas = data['meta']['playableAreas']
    spaces = [(s['id'], s['points']) for k in ('spaces','parkingAreas','courts','sports') for s in active(env[k])]
    places = _Grid(list(buildings(data)) + spaces)
    segments = [(k, [a,b], r['width']/2) for k,r in roads.items() for a,b in zip(r['points'],r['points'][1:])]
    grid = _Grid(segments)
    widest = max(s[2] for s in segments)
    # Flood from every road. Long lines may intersect in their interiors.
    graph = {k:set() for k in roads}
    for key, (a,b), half in segments:
        mid = [(x+y)/2 for x,y in zip(a,b)]
        for other,(c,d),width in grid.near(mid, math.dist(a,b)/2 + half + widest):
            if key < other and other not in graph[key] and connected(a,b,c,d,half+width):
                graph[key].add(other)
                graph[other].add(key)
    remaining = set(roads)
    isolated = []
    while remaining:
        group = set()
        queue = [min(remaining)]
        while queue:
            k = queue.pop()
            if k in remaining:
                remaining.remove(k)
                group.add(k)
                queue.extend(graph[k])
        if all(roads[k]['kind'] in PEDESTRIAN_KINDS for k in group):
            # An arcade can terminate on a paved square instead of another line.
            if any(_inside(p, ring) and any(_inside(q, ring) for key,r in roads.items()
                       if key not in group for q in r['points'])
                   for _, ring in spaces for k in group for p in roads[k]['points']):
                continue
            isolated.append(sorted(group))

    def classify(k, end):
        line = roads[k]['points']
        p = line[0 if end == 'start' else -1]
        if not any(_inside(p,ring) and nearest(p,ring+[ring[0]])[0] > .5 for ring in areas):
            return 'boundary'
        other = min(((_seg_dist(p,a,b)-width,other) for other,(a,b),width in grid.near(p,widest+.08)
                     if other != k), default=(math.inf,None))
        if other[0] <= .08:
            return 'route:'+other[1]
        rest = line[2:] if end == 'start' else line[:-2]
        if len(rest)>1 and nearest(p,rest)[0] < .05:
            return 'loop'
        dist, name = min(((_poly_dist(p,ring),name) for name,ring in places.near(p,2)),default=(math.inf,None))
        if dist <= 1.55:
            return 'site:'+name
        return review['landings'].get(k,{}).get(end,'unresolved')

    result = {k: [classify(k,end) for end in ('start','end')]
              for k,r in roads.items() if r['kind'] in PEDESTRIAN_KINDS}
    return dict(year=1985, summary=dict(Counter(v.split(':')[0] for ends in result.values() for v in ends)),
                walkingOnlyComponents=isolated, endpoints=result)


def write_audit(data, roads, review, root):
    result = audit(data, roads, review)
    (root/'reports/walks-1985.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('1985 walk ends',result['summary'],'pedestrian-only groups',len(result['walkingOnlyComponents']))
