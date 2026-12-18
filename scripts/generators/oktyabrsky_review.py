"""Октябрьский проспект by era (owner request 2026-12-18).

Spec: data/overrides/oktyabrsky-2026-12-18.json; sources:
data/processed/evidence/oktyabrsky-2026-12-18.json. Photographs were viewed
as references only. Widths, sides between photographed points and positions
are inferred; nothing here is a survey.
"""
import copy
import json


def _spec(root):
    return json.loads((root/'data/overrides/oktyabrsky-2026-12-18.json').read_text())


def _attr(value, evidence, note):
    return dict(value=value, confidence='inferred', evidence=list(evidence), note=note)


def apply_oktyabrsky_buildings(data, root):
    """Before chronology consumers: presence, avenue widths and house looks."""
    spec = _spec(root)
    data['evidence'].extend(json.loads((root/'data/processed/evidence/oktyabrsky-2026-12-18.json').read_text()))
    by_id = {b['id']: b for b in data['buildings']}
    for id, patch in spec['buildings'].items():
        b = by_id[id]
        note = patch.get('note') or patch['presence1985']['note']
        evidence = patch.get('presence1985', {}).get('evidence') or ['okt-pastvu-2000']
        if 'presence1985' in patch:
            b['presencePeriods'] = [p for p in b.get('presencePeriods', []) if p['year'] != 1985] + [copy.deepcopy(patch['presence1985'])]
            if 'observedPeriods' in b and 1985 not in b['observedPeriods']:
                b['observedPeriods'] = sorted(b['observedPeriods'] + [1985])
        if 'floors' in patch:
            b['floors'] = _attr(patch['floors'], evidence, note)
            b['height'] = _attr(patch['height'], evidence, note+' Высота оценена.')
        if 'lowRise' in patch and 'presentation' not in patch:
            b['lowRise'] = _attr(patch['lowRise'], evidence, note)
        if 'presentation' in patch:
            for year, p in patch['presentation'].items():
                model = dict(lowRise=_attr(patch['lowRise'], p['evidence'], note))
                b['presentationPeriods'] = [q for q in b.get('presentationPeriods', []) if q['year'] != int(year)] + [
                    dict(year=int(year), observedYear=p['observedYear'], confidence='inferred', evidence=p['evidence'], note=note, model=model)]
        if 'color' in patch:
            color = patch['color']
            b['architecture'] = _attr({**(b.get('architecture') or {}).get('value', {}), 'facadeColor': color}, ['okt-pastvu-2000'], note)
            if b.get('appearance'):
                b['appearance']['value']['facadeColor'] = color
            for f in b.get('finishPeriods', []):
                f['wallColor'] = color
        if patch.get('facade'):
            b['facade'] = _attr(patch['facade'], ['okt-pastvu-2000'], note)
            b['appearance'] = _attr({'from': 2025, 'facadeColor': patch['color'], 'balconyEdges': patch['balconyEdges'],
                                     'balconyEvery': 1, 'balconyWidth': 3.0, 'balconyDepth': 0.9, 'roofRooms': True},
                                    ['okt-pastvu-2000'], note)
        if 'ends' in patch:
            finishes = [f for f in (b.get('wallFinishes') or {}).get('value', []) if not set(f['edges']) & set(patch['ends'])]
            for edge in patch['ends']:
                finishes.append({'from': 2025, 'edges': [edge], 'finish': 'paint', 'color': '#e6e7e2', 'windowColumns': [0.5],
                                 'windowWidth': 1.3, 'windowHeight': 1.45, 'brickBase': patch['brickBase'], 'baseColor': '#a5523a'})
            b['wallFinishes'] = _attr(finishes, ['okt-pastvu-2000'], note)
        if 'annex' in patch and b.get('towerDetail'):
            tower = b['towerDetail']['value']
            tower['annexes'] = [a for a in tower.get('annexes', []) if a['edge'] != patch['annex']['edge']] + [patch['annex']]
            b['towerDetail']['note'] += ' ' + note
        if 'pitchedRoof' in patch:
            b['pitchedRoof'] = _attr(patch['pitchedRoof'], ['okt-pastvu-2000'], note)


def apply_oktyabrsky_avenue(data, root):
    """After the 2005 route list, before the 1985 backfill: one width per era."""
    avenue = _spec(root)['avenue']
    routes = {r['id']: r for r in data['roads']}
    for id in avenue['ways']:
        road = routes[id]
        for year in (1985, 2005):
            period = next((p for p in road['periods'] if p['year'] == year), None)
            if period is None:
                period = dict(year=year)
                road['periods'].append(period)
            period.update(width=avenue['width'], confidence='inferred', note=avenue['note'][str(year)],
                          evidence=list(dict.fromkeys(period.get('evidence', []) + avenue['evidence'][str(year)])))


def apply_oktyabrsky_environment(data, root):
    """After the route passes, before 1985/2005 greenery planting."""
    spec = _spec(root)
    env = data['environment']
    env['fences'].extend(copy.deepcopy(spec['fences']))
    stops = {s['id']: s for s in env['busStops']}
    for row in spec['stops2005']:
        stop = copy.deepcopy(stops[row['copy']])
        stop.update(id=row['copy']+'-2005', shelter=row['shelter'], **{'from': 2005, 'to': 2005},
                    confidence='inferred', evidence=['okt-pastvu-2000'],
                    note=row['note']+' Положение перенесено с современной остановки.')
        env['busStops'].append(stop)
