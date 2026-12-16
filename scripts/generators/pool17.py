"""Бассейн, Сиреневый бульвар 17 (OSM relation 2611806, «ДЮСШ»), and its grounds by era.
Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 1572068, 1572065 (1998), 1079400, 1079402 (2000, «Школа № 5 и бассейн»).
  1315689 (about 1986) and 2264523 (1978) were checked; neither shows the site.
* Yandex panoramas 2012 (226.0, 480.7) and (220.9, 508.1); 2021, 2024, 2025 from the
  boulevard (8 clear and 10 partial views, none of the NW or SW faces).
* MCHS fire-safety declaration 77-08-2025-003946: «бассейн», commissioned 1989
  (read through a search-engine extract; the PDF itself was not reachable).
No 1985 photograph exists, and with the 1989 commissioning date the pool is left
absent in 1985. Brick until 2012 or later, terracotta ventilated panels by 2021.
The NW (e4) and SW (e1) faces were never photographed: their windows are inferred.
Writes data/overrides/pool17.json.
"""
import json
from pathlib import Path

from era_parts import Frame, attr, box, era_presentations, pane

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-relation-2611806'
EV_PV = ['pastvu-pool17-1998-2000']
EV_PANO = ['pool17-panoramas-2012-2025']
EV = EV_PV+EV_PANO
EV_DATE = ['mchs-declaration-pool17-2025']
OLD, NEW = [2005], [2025]
PL = .35
FH = [3.4, 3.6]
TOP = round(PL+sum(FH)+.25, 2)      # parapet about 7.6 m


def rand(seed):
    """Deterministic LCG for the accent panel pattern."""
    x = seed
    while True:
        x = (1103515245*x+12345) % 2**31
        yield x/2**31


def model(F):
    p = []
    L = [F.length(e) for e in range(6)]
    up = [3.6, 6.2]                     # upper window band, centre 4.9 m
    # SE face e2 (pool hall), E end at s = L[2].
    for k in range(4):                  # 2005: four wide window bands, light lower band
        a = 2.0+6.3*k
        p.append(pane(2, [a, a+5.5], up, 6, eras=OLD))
        for j in range(2):
            c = a+1.4+2.7*j
            p.append(pane(2, [c-.6, c+.6], [1.2, 2.2], 2, eras=OLD))
    p.append(box(2, [1.0, 27.4], [0, .04], [PL, 3.3], 'band', OLD))
    for k in range(8):                  # 2025: eight narrower bays with grey spandrels
        a = 1.2+3.3*k
        p += [pane(2, [a, a+2.1], up, 3, eras=NEW), box(2, [a, a+2.1], [0, .05], [2.9, 3.55], 'spandrel', NEW),
              pane(2, [a+.25, a+1.85], [1.0, 2.2], 2, eras=NEW) if k < 7 else pane(2, [a+.3, a+1.8], [PL, 2.5], 2, glass='door', eras=NEW)]
    # NE face e3 (from the E corner): canopy with doors, stair strip, tower.
    p += [box(3, [5.6, 15.6], [0, 2.5], [3.0, 3.25], 'canopy', solid=False), box(3, [5.6, 15.6], [2.35, 2.55], [2.75, 3.3], 'fascia'),
          box(3, [6.4, 14.8], [0, .04], [PL, 2.9], 'recess')]
    for s in (6.0, 15.2):
        p.append(box(3, [s-.1, s+.1], [2.2, 2.4], [0, 3.0], 'post', solid=True))
    p += [pane(3, [8.4, 10.4], [PL, 2.6], 2, glass='door'), pane(3, [11.2, 13.2], [PL, 2.6], 2, glass='door'),
          box(3, [5.6, 15.6], [0, 2.5], [0, PL], 'slab', walk=True, solid=True)]
    p.append({'kind': 'stack', 'edge': 3, 's': 11.0, 'd': .45, 'y': [0, TOP+.5], 'r': [.25, .25], 'mat': 'pipe', 'cap': 'open', 'eras': OLD})
    p += [box(3, [20.8, 23.5], [0, .05], [PL, TOP-.2], 'strip'), pane(3, [21.4, 22.9], [PL, 2.5], 1, d=.12, glass='door'),
          pane(3, [21.2, 23.1], [3.4, 4.9], 2, d=.12), pane(3, [21.2, 23.1], [5.3, 6.8], 2, d=.12)]
    p += [box(3, [23.9, 29.3], [-.2, 1.2], [0, TOP+.8], 'tower', OLD, solid=True),
          box(3, [23.9, 29.3], [-.2, 1.2], [0, TOP+1.8], 'tower', NEW, solid=True),
          box(3, [27.0, 29.3], [1.2, 1.5], [0, TOP+.8], 'tower', NEW, solid=True),
          box(3, [25.6, 26.6], [1.2, 1.25], [2.2, 2.8], 'plate', NEW),
          box(3, [0, 3.0], [-.3, .7], [0, TOP+1.6], 'pylon', NEW, solid=True),
          pane(3, [17.4, 18.6], [1.0, 2.2], 2, eras=NEW)]
    # Unphotographed faces: a few upper windows (inferred).
    for e, cs in ((4, (5.0, 11.0, 17.0, 23.0)), (1, (6.0, 13.0, 20.0))):
        for c in cs:
            p.append(pane(e, [c-.8, c+.8], [4.2, 5.8], 2))
    # Parapet coping on every edge.
    for e in range(6):
        p.append(box(e, [0, L[e]], [-.05, .08], [TOP-.05, TOP+.1], 'coping'))
    # 2025 accent panels (random pattern of light and dark terracotta) on e2 piers and the blank part of e3.
    rnd = rand(17)
    for e, a, b in ((3, 3.2, 5.4), (3, 15.8, 20.6), (3, 29.6, L[3]-.2), (2, 27.6, L[2]-.2)):
        y = .9
        while y < TOP-.9:
            s = a
            while s < b-.6:
                w = min(1.2, b-s)
                r = next(rnd)
                if r < .35:
                    p.append(box(e, [s, s+w], [0, .05], [y, y+.55], 'accentLight' if r < .2 else 'accentDark', NEW))
                s += 1.25
            y += .6
    brick = {'finish': 'brick', 'color': '#874a3d'}
    pal05 = {'band': {'finish': 'paint', 'color': '#dcdad3'}, 'canopy': {'finish': 'concrete', 'color': '#9c9a94'},
             'fascia': {'finish': 'metal', 'color': '#8b8f8e'}, 'recess': {'finish': 'paint', 'color': '#3a3633'},
             'post': {'finish': 'metal', 'color': '#5d605f'}, 'slab': {'finish': 'concrete', 'color': '#9f9d97'},
             'pipe': {'finish': 'metal', 'color': '#b8bcbd'}, 'strip': {'finish': 'paint', 'color': '#e8e6df'},
             'tower': brick, 'coping': {'finish': 'concrete', 'color': '#8f8c86'},
             'glass': {'finish': 'glass', 'color': '#3f4b50'}, 'frame': {'finish': 'paint', 'color': '#ecebe6'},
             'door': {'finish': 'paint', 'color': '#5a3a2a'}}
    terra = {'finish': 'siding', 'color': '#a4503e'}
    pal25 = {**pal05, 'tower': terra, 'pylon': terra, 'coping': {'finish': 'metal', 'color': '#a85543'},
             'spandrel': {'finish': 'ribs', 'color': '#a7abad'}, 'frame': {'finish': 'paint', 'color': '#c9cdcf'},
             'door': {'finish': 'glass', 'color': '#4b585c'}, 'plate': {'finish': 'paint', 'color': '#2f5fa8'},
             'accentLight': {'finish': 'siding', 'color': '#c98063'}, 'accentDark': {'finish': 'siding', 'color': '#8a3d31'},
             'strip': {'finish': 'paint', 'color': '#e1ddd5'}, 'slab': {'finish': 'stone', 'color': '#8f8d88'}}
    return {'basis': 'pool17-1989-2025', 'note': 'Flat two-level pool building: brick with four wide window bands until 2012, '
            'terracotta ventilated panels with re-divided bays, pylons and a «17» plate by 2021.',
            'palettes': {'2005': pal05, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Swimming pool of School №5 / sports school (MCHS declaration: «бассейн», commissioned 1989). Brick in PastVu 1998–2000 '
            'and the 2012 panorama; terracotta ventilated panels on 2021–2025 panoramas (re-clad 2012–2021, year unknown). '
            'No 1985 photograph; absent in 1985.')
    fin = [{'from': 2025, 'edges': [0, 1, 2, 3, 4, 5], 'finish': 'siding', 'color': '#a4503e'},
           {'from': 2005, 'edges': [0, 1, 2, 3, 4, 5], 'finish': 'brick', 'color': '#874a3d'}]
    return {
        'name': 'Бассейн (ДЮСШ)', 'address': 'Сиреневый бульвар, 17 · бассейн',
        'civic': None, 'completed': attr(1989, EV_DATE, 'Commissioning 01.01.1989 per the 2025 MCHS declaration (probably a year-only date).'),
        'facade': attr('brick', EV, 'Brick until 2012 or later; ventilated terracotta panels by 2021.'),
        'presence': attr(note, EV), 'observedPeriods': [2005, 2025],
        'presencePeriods': [{'year': 2005, 'confidence': 'inferred', 'evidence': EV,
                             'note': 'PastVu 1998–2000 and the 2012 panorama (owner rule: 2010–2012 stand for 2005).'}],
        'floors': attr(2, EV, 'Two levels behind a continuous parapet.'),
        'height': attr(TOP, EV, 'Parapet about 7.6 m; tower about 1–2 m higher. Estimated from views.'),
        'verticalProfile': attr({'floorHeights': FH, 'plinth': PL, 'roofSlab': .25, 'technicalHeight': 0}, EV),
        'appearance': attr({'from': 2005, 'facadeColor': '#a4503e', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
                            'blankEdges': [0, 5], 'plinthHeight': PL, 'plinthColor': '#6f6c68'}, EV),
        'wallFinishes': attr(fin, EV, 'Newest first. Colours estimated from photographs.'),
        'facadeWindows': attr([], EV, 'Openings authored in the era model.'),
        'entrances': attr([], EV, 'Doors and the canopy are part of the era model.'),
        'eraModel': attr(model(F), EV),
        'presentationPeriods': era_presentations(fin, EV, 'Red-brown brick before the re-cladding (PastVu 1998–2000, panorama 2012).',
                                                 years=(2005,), observed={2005: 2012},
                                                 extra={2005: {'appearance': attr({'from': 2005, 'facadeColor': '#874a3d', 'balconyEdges': [], 'balconyEvery': 0,
                                                                                    'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': [0, 5],
                                                                                    'plinthHeight': PL, 'plinthColor': '#6f6c68'}, EV)}}),
    }


def grounds():
    out = {'trees': [], 'objects': []}
    drive = [[207.0, 472.0], [200.0, 467.0], [208.0, 461.0], [214.0, 453.0], [217.0, 446.0], [218.0, 436.0], [218.0, 425.0], [216.0, 412.0]]
    note_d = 'Asphalt drive along the NE face and round the E corner (2012 and 2021–2025 panoramas).'
    note_g = 'Gate in the boulevard fence to the drive (2012, 2021–2025 panoramas).'
    out['paths'] = [{'id': 'pool17-drive', 'name': 'Бассейн · подъезд', 'kind': 'service', 'width': 4.0, 'surface': 'asphalt', 'points': drive,
                     'periods': [{'year': y, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note_d} for y in (2005, 2025)]},
                    {'id': 'pool17-gate-walk', 'name': 'Бассейн · от калитки', 'kind': 'footway', 'width': 2.2, 'surface': 'asphalt',
                     'points': [[224.2, 470.5], [207.0, 472.0]],
                     'periods': [{'year': y, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note_g} for y in (2005, 2025)]}]

    def tree(id, pt, h, r, f, t, note, sp, ev):
        out['trees'].append({'id': id, 'position': list(pt), 'height': h, 'species': sp, 'crownRadius': r,
                             'from': f, 'to': t, 'confidence': 'inferred', 'evidence': list(ev), 'note': note})
    for i, pt in enumerate(((226.6, 451.0), (227.4, 455.5))):
        tree(f'pool17-lilac-{i}', pt, 3.0, 1.6, 2025, 2025, 'Lilac bushes in bloom (2024 panorama).', 'broadleaf', EV_PANO)
    for i, pt in enumerate(((219.5, 441.0), (221.5, 447.0), (223.5, 452.5))):
        tree(f'pool17-small-{i}', pt, 3.8, 1.5, 2025, 2025, 'Small ornamental trees between the drive and the fence (2021–2025 panoramas).', 'broadleaf', EV_PANO)
    tree('pool17-birch-s', (195.0, 410.0), 18.0, 3.6, 2005, 2005, 'Tall birch by the S corner (PastVu 1079400, 2000).', 'birch', EV_PV)
    for i, pt in enumerate(((198.0, 414.0), (203.0, 421.0))):
        tree(f'pool17-young-{i}', pt, 6.0, 1.8, 2005, 2005, 'Young trees in front of the SE face (PastVu 1079402, 2000).', 'birch', EV_PV)
    out['objects'] += [{'id': 'pool17-wire-pole', 'kind': 'lamp', 'position': [214.0, 444.0], 'from': 2025, 'to': 2025, 'confidence': 'inferred',
                        'evidence': EV_PANO, 'note': 'Pole carrying the overhead cable to the building (2021–2025 panoramas); drawn as a lamp post.'},
                       {'id': 'pool17-gate-board', 'kind': 'sign-board', 'position': [222.6, 468.6], 'yaw': 2.2, 'from': 2025, 'to': 2025,
                        'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Information stand at the gate (2021–2025 panoramas).'}]
    for i, pt in enumerate(((212.0, 430.0), (204.0, 419.0))):
        out['objects'].append({'id': f'pool17-star-lamp-{i}', 'kind': 'lamp', 'position': list(pt), 'from': 2005, 'to': 2005,
                               'confidence': 'inferred', 'evidence': EV_PV,
                               'note': 'School lamps with four-pointed star lanterns on the inner path (PastVu 1572068, 1998); positions approximate.'})
    return out


def edits():
    out = [{'collection': 'paths', 'id': 'pool17-gate-walk', 'action': 'dropYears', 'years': [1985],
            'note': 'No pool before 1989; the 1985 continuity copy of the gate walk is withdrawn.'}]
    for i, h in ((12, 13.0), (13, 13.0), (14, 14.0), (15, 12.0)):
        out.append({'collection': 'trees', 'id': f'sirenevy-blv-p4-{i}', 'action': 'set',
                    'fields': {'species': 'broadleaf', 'height': h, 'crownRadius': 3.4},
                    'note': 'Linden, not birch: whitewashed trunks 2012, yellow autumn crowns 2021 (pool17 review 2026-12-16).', 'evidence': EV_PANO})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    g = grounds()
    out = {'note': 'Swimming pool at Сиреневый бульвар 17 by era (scripts/generators/pool17.py).',
           'buildings': {BID: building(F)}, **g, 'eraEdits': edits()}
    (ROOT/'data/overrides/pool17.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'trees', len(g['trees']))


if __name__ == '__main__':
    main()
