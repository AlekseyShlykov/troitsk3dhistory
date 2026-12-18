"""Октябрьский проспект by era (owner request 2026-12-18).

Spec: data/overrides/oktyabrsky-2026-12-18.json; sources:
data/processed/evidence/oktyabrsky-2026-12-18.json. Photographs were viewed
as references only. Widths, sides between photographed points and positions
are inferred; nothing here is a survey.
"""
import copy
import json
import math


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
        evidence = (patch.get('presence1985') or patch.get('presence2005') or {}).get('evidence') or ['okt-pastvu-2000']
        for year in (1985, 2005):
            if 'presence%d' % year in patch:
                b['presencePeriods'] = [p for p in b.get('presencePeriods', []) if p['year'] != year] + [copy.deepcopy(patch['presence%d' % year])]
                if 'observedPeriods' in b and year not in b['observedPeriods']:
                    b['observedPeriods'] = sorted(b['observedPeriods'] + [year])
        if patch.get('construction2005'):
            ev = ['okt-ne-2005-aerial']
            b['states'] = [s for s in b['states'] if s['from'] != 2005] + [dict({'from': 2005, 'to': 2005}, stage='construction', confidence='inferred', evidence=ev,
                note='Коробка под крышей на аэрофото 2005-10-09; сдан в 2006 году. Стадия выведена.')]
            b['constructionFrame'] = _attr({'from': 2005, 'to': 2005, 'slabThickness': 0.22, 'columnWidth': 0.42, 'baySpacing': 3.6}, ev,
                'Стройка показана каркасом во всю высоту; кирпичные стены и леса не моделируются.')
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
    wood = spec['wood1985']
    data['land'].append(dict(id='okt-ne-wood-1985', kind='wood', points=wood['points'],
                             periods=[dict(year=1985, confidence='inferred', evidence=['okt-ne-1984'], note=wood['note'])]))
    garages = spec['ravineGarages']
    template = by_id['reference-autobase-shed-0']
    for i, footprint in enumerate(garages['rows']):
        b = copy.deepcopy(template)
        ev = ['okt-ne-1984', 'okt-ne-2005-aerial']
        b.update(id='reference-okt-ravine-garages-%d' % i, address='ГСК «на овраге» · металлические гаражи', footprint=footprint,
                 floors=_attr(1, ev, garages['note']), height=_attr(2.5, ev, garages['note']),
                 facade=_attr('utility', ev, garages['note']), observedPeriods=[1985, 2005],
                 presencePeriods=[dict(year=1985, confidence='verified', evidence=['okt-ne-1984'], note=garages['note']),
                                  dict(year=2005, confidence='inferred', evidence=['okt-ne-2005-aerial'], note=garages['note'])],
                 lowRise=_attr({'kind': 'garage', 'wallColor': '#85888a', 'roofColor': '#6e6860', 'roofHeight': 0.5, 'roofForm': 'gable'}, ev, garages['note']),
                 presence=_attr('Видны на аэрофото 1984 и 2005 годов и на снимке февраля 1985 года; к 2025 году снесены.', ev, garages['note']))
        data['buildings'].append(b)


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
    spec = _spec(root)
    side = spec['sadovaya']
    road = routes[side['way']]
    for year in (1985, 2005):
        road['periods'] = [p for p in road['periods'] if p['year'] != year] + [dict(year=year, width=side['width'], confidence='inferred',
                                                                                     evidence=side['evidence'][str(year)], note=side['note'])]
    exit = spec['northExit']
    road = routes[exit['way']]
    for year in (1985, 2005):
        road['periods'] = [p for p in road['periods'] if p['year'] != year] + [dict(year=year, width=exit['width'], confidence='inferred',
                                                                                     evidence=exit['evidence'][str(year)], note=exit['note'])]


def apply_oktyabrsky_network2005(data, root):
    """After apply_era_1985_paths: these courtyards were forest or field in 1985,
    so the owner's 1985 = 2005 walking rule must not copy them back."""
    spec = _spec(root)
    paths = {r['id']: r for r in data['roads'] + data['environment']['paths']}
    plaza = spec['plaza2005']
    net = spec['network2005']
    for id, evidence, note in [(plaza['way'], plaza['evidence'], plaza['note'])] + [(id, net['evidence'], net['note']) for id in net['ways']]:
        r = paths[id]
        assert r['kind'] != 'cycleway', id
        r['periods'] = [p for p in r['periods'] if p['year'] != 2005] + [dict(year=2005, confidence='inferred', evidence=evidence, note=note)]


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
    roads = {r['id']: r for r in data['roads']}
    for row in spec['stopsNe']:
        pts = roads[row['road']]['points']
        best = min(((math.dist(row['near'], a) + math.dist(row['near'], b), a, b) for a, b in zip(pts, pts[1:])))
        _, a, b = best
        L = math.dist(a, b); ux, uz = (b[0]-a[0])/L, (b[1]-a[1])/L
        t = max(0, min(L, (row['near'][0]-a[0])*ux + (row['near'][1]-a[1])*uz))
        axis = (a[0]+ux*t, a[1]+uz*t)
        normals = [(-uz, ux), (uz, -ux)]
        want = {'west': (-1, 0), 'east': (1, 0), 'north': (0, 1), 'south': (0, -1)}[row['side']]
        nx, nz = max(normals, key=lambda n: n[0]*want[0]+n[1]*want[1])
        for year, shelter in ((2005, 'metal'), (2025, 'glass')):
            pos = [round(axis[0]+nx*8.2, 2), round(axis[1]+nz*8.2, 2)]
            env['busStops'].append(dict(id='%s-%d' % (row['id'], year), name=row['name'], position=pos,
                platformPoint=[round(axis[0]+nx*5.6, 2), round(axis[1]+nz*5.6, 2)], yaw=round(math.atan2(-nx, -nz), 4),
                width=4.6, depth=1.7, height=2.5, platformWidth=7, platformDepth=3.6, platformOffset=0.6, shelter=shelter,
                **{'from': year, 'to': year}, confidence='inferred', evidence=['okt-ne-2025'] if year == 2025 else ['okt-ne-2000', 'okt-ne-2005-aerial'],
                note=spec['stopsNeNote']))
