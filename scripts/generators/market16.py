"""«Городской рынок», Октябрьский проспект 16, its pavilion row (way 144276426),
kiosks, yards and the former autobase on the Kvant site, by era.
Owner request 2026-12-15.

Sources (reference only, no pixels redistributed):
* PastVu 721133, 721134, 1681740 (1982–84: forest / autobase sheds, no market),
  1078313 (1988–89 autobase yard), 1613570/1613571 (Jan 1998: hall and red-brick row),
  1079976/1079977 (2000), 1647938 (boiler house 1997).
* Yandex panoramas 2010 (stands for 2005 by the owner rule), 2015, 2018, 2021, 2025
  around the hall, the row and the bus stop; Esri imagery (undated, post-2007).
* OSM ways 47943446, 144276426, 1123917267, 1123304537, 1123304536; platform node 538159077.
Every dimension is estimated from views; nothing is surveyed. The hall's build year
is only bracketed (after 1988–89, before Jan 1998).
Writes data/overrides/market16.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, column, legend, line_points, pane, rect, reference_building, segment_outline, sign, unit

ROOT = Path(__file__).resolve().parents[2]
HALL = 'osm-way-47943446'
ROW = 'osm-way-144276426'
EV = ['pastvu-market-1984-2000', 'market-panoramas-2010-2025']
EV_PANO = ['market-panoramas-2010-2025']
EV_OSM = ['market-panoramas-2010-2025', 'osm-versions-2025']


def world():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    return {b['id']: b for b in w['buildings']}


# ---------------------------------------------------------------- market hall
ARM_H = 3.3     # flat-roofed brick arm, also the base extrusion of the whole footprint
EAVE = 4.6      # hall eave
RISE = 4.4      # hipped roof, ridge about 9 m


def hall_model(fp):
    F = Frame(fp)
    L0, L1, L2, L10 = F.length(0), F.length(1), F.length(2), F.length(10)
    parts = []
    # Hall rectangle in edge-0 frame: s along the west wall (S→N), d inward (negative).
    W = L1
    ring = [box(0, [0, L0], [-.3, 0], [ARM_H, EAVE], 'upper'), box(0, [0, L0], [-W, -W+.3], [ARM_H, EAVE], 'upper'),
            box(0, [0, .3], [-W, 0], [ARM_H, EAVE], 'upper'), box(0, [L0-.3, L0], [-W, 0], [ARM_H, EAVE], 'upper')]
    parts += ring
    parts.append({'kind': 'hip', 'edge': 0, 's': [0, round(L0, 3)], 'd': [round(-W, 3), 0], 'y': EAVE, 'rise': RISE, 'overhang': 1.5, 'mat': 'roof'})
    # Soffit under the deep eave.
    parts += [box(0, [-1.5, L0+1.5], [0, 1.5], [EAVE-.12, EAVE], 'soffit'), box(1, [-1.5, L1+1.5], [0, 1.5], [EAVE-.12, EAVE], 'soffit')]
    # Brick plinth on the hall faces.
    for e, n in ((0, L0), (1, L1), (2, L2), (10, L10)):
        parts.append(box(e, [0, n], [0, .08], [0, .42], 'plinth'))
    # 2005: full-height dark aluminium curtain glazing, ~2.2 m bays, transom 2.3 m.
    for e, n in ((0, L0), (1, L1), (2, L2), (10, L10)):
        k = max(1, round(n/2.2))
        bw = n/k
        for j in range(k):
            s0, s1 = j*bw+.06, (j+1)*bw-.06
            if e == 0 and s1 > L0-7.0:     # NW vestibule
                continue
            if e == 1 and s0 < 1.0:
                continue
            parts += [pane(e, [s0, s1], [.42, 2.3], 2, glass='hallGlass', frame='mullion', eras=[2005]),
                      pane(e, [s0, s1], [2.36, ARM_H-.05], 2, glass='hallGlass', frame='mullion', eras=[2005])]
            if e in (0, 1):
                parts.append(pane(e, [s0, s1], [ARM_H+.05, EAVE-.18], 2, glass='hallGlass', frame='mullion', eras=[2005]))
        # 2025: white composite panels below a clerestory of paired white windows.
        parts.append(box(e, [0, n], [0, .07], [.42, ARM_H], 'panel', [2025]))
        if e in (0, 1):
            for j in range(k):
                c = (j+.5)*bw
                if e == 0 and c > L0-7.5:
                    continue
                parts.append(pane(e, [c-.95, c+.95], [ARM_H+.15, EAVE-.25], 2, glass='glass', frame='white', eras=[2025]))
    # NW corner vestibule (OSM entrance node): projecting red brick, sign board above.
    v0, v1 = L0-6.4, L0-.2
    parts += [box(0, [v0, v1], [0, 3.0], [0, 3.5], 'brick', solid=True),
              box(0, [v0-.15, v1+.15], [-.1, 3.15], [3.5, 3.7], 'coping'),
              pane(0, [v0+1.6, v1-1.6], [0, 2.45], 2, d=3.08, glass='door', frame='mullion'),
              sign(0, (v0+v1)/2, 6.0, 3.72, 'sign05Market', [2005], d=3.08),
              sign(0, (v0+v1)/2, 6.0, 3.72, 'sign25Market', [2025], d=3.08)]
    # 2025 NE glass entrance with a brick portal and small canopy; supermarket sign.
    parts += [box(1, [L1-6.0, L1-.2], [0, .45], [0, 3.35], 'brick', [2025]),
              pane(1, [L1-4.9, L1-1.3], [0, 2.5], 2, d=.5, glass='door', frame='white', eras=[2025]),
              box(1, [L1-5.4, L1-.8], [0, 1.6], [2.75, 2.9], 'canopy', [2025]),
              sign(1, L1/2, 8.0, ARM_H+.05, 'sign25Shop', [2025], d=.16)]
    # 2005 striped tent stalls along the west and north facades.
    for e, n in ((0, L0-8), (1, L1-2)):
        for j, s in enumerate(range(2, int(n)-2, 3)):
            mat = 'tentBlue' if j % 2 == 0 else 'tentWhite'
            parts += [box(e, [s, s+2.8], [.4, 3.2], [2.25, 2.4], mat, [2005]),
                      box(e, [s+.1, s+2.7], [.6, 1.4], [0, .9], 'stall', [2005], solid=True)]
            for q in (s+.1, s+2.7):
                parts.append(column(e, q, 3.1, 2.25, .03, 'mullion', [2005]))
    # Brick arm: dark horizontal bands on its long walls.
    for e in (3, 6, 8, 9):
        n = F.length(e)
        parts += [box(e, [0, n], [0, .05], [2.55, 2.85], 'band'), box(e, [0, n], [0, .05], [0, .45], 'band')]
    # 2025 mural on the NE end wall.
    parts.append(box(4, [.6, F.length(4)-.6], [0, .05], [.6, 2.9], 'mural', [2025]))
    pal25 = {'upper': {'finish': 'paint', 'color': '#d6d7d8'}, 'roof': {'finish': 'ribs', 'color': '#6e6e6a'},
             'soffit': {'finish': 'metal', 'color': '#9a9b98'}, 'plinth': {'finish': 'brick', 'color': '#6e3324'},
             'panel': {'finish': 'paint', 'color': '#d6d7d8'}, 'glass': {'finish': 'glass', 'color': '#4b585c'},
             'white': {'finish': 'paint', 'color': '#eeeeea'}, 'door': {'finish': 'glass', 'color': '#36403f'},
             'mullion': {'finish': 'metal', 'color': '#3d4047'}, 'brick': {'finish': 'brick', 'color': '#7a3a26'},
             'coping': {'finish': 'metal', 'color': '#8b8d8a'}, 'canopy': {'finish': 'metal', 'color': '#c9cbc8'},
             'band': {'finish': 'brick', 'color': '#3a2d28'}, 'mural': {'finish': 'paint', 'color': '#5f8fb0'},
             'sign25Market': legend('#1f2a33', 'ГОРОДСКОЙ РЫНОК', 6.0),
             'sign25Shop': legend('#c8102e', 'ПЯТЁРОЧКА', 8.0)}
    pal05 = {**pal25, 'upper': {'finish': 'glass', 'color': '#384046'}, 'hallGlass': {'finish': 'glass', 'color': '#46545a'},
             'brick': {'finish': 'brick', 'color': '#8c3f2a'}, 'tentBlue': {'finish': 'paint', 'color': '#2d58a6'},
             'tentWhite': {'finish': 'paint', 'color': '#e8e8e4'}, 'stall': {'finish': 'paint', 'color': '#8e8a80'},
             'sign05Market': legend('#1a1a1c', 'ГОРОДСКОЙ РЫНОК', 6.0)}
    return {'basis': 'market-hall-1990s-2025', 'note': 'Hip-roofed glazed market hall on a brick arm; dimensions estimated from photographs.',
            'palettes': {'2005': pal05, '2025': pal25}, 'parts': parts}


def hall(fp):
    note = ('Two volumes under one OSM outline: a one-storey glazed market hall (eave ~4.6 m, hipped grey steel roof to ~9 m, '
            'deep eaves) on the west and a flat-roofed buff-brick arm (~3.3 m) wrapping east and south. Hall present in Jan 1998 '
            '(PastVu 1613571), not on the autobase views of 1984 and 1988–89; build year unknown (about 1989–1997).')
    return {
        'name': 'Городской рынок', 'floors': attr(1, EV), 'facade': attr('brick', EV),
        'verticalProfile': attr({'floorHeights': [2.7], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, EV_PANO,
                                'Base extrusion is the brick arm; the hall above it is part of the era model.'),
        'wallFinishes': attr([{'from': 2005, 'edges': list(range(11)), 'finish': 'brick', 'color': '#b87c42'}], EV,
                             'Orange-buff brick with dark brown bands (2010, 2025 panoramas).'),
        'appearance': attr({'from': 2005, 'facadeColor': '#b87c42', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 2.1, 'balconyDepth': .7, 'blankEdges': []}, EV),
        'civic': attr({'kind': 'centre', 'from': 2005, 'glazedEdges': [], 'blankEdges': [0, 1, 2, 4, 5, 6, 7, 10],
                       'frameColor': '#3d4047', 'rows': [{'center': 1.75, 'height': 1.5}],
                       'faces': [{'edge': 3, 'bays': 6, 'windowWidth': 1.6}, {'edge': 9, 'bays': 4, 'windowWidth': 1.6}, {'edge': 8, 'bays': 2, 'windowWidth': 1.4}]},
                      EV, 'Shop windows only on the arm faces toward the yards; hidden elevations are not asserted.'),
        'eraModel': attr(hall_model(fp), EV, '2005 shows the 2010 state (dark curtain glazing, «ГОРОДСКОЙ РЫНОК» board, tent stalls); 2025 the re-clad hall with clerestory and supermarket sign.'),
        'completed': attr({'earliest': 1989, 'latest': 1997}, ['pastvu-market-1984-2000'], note),
        'presence': attr(note, EV),
        'entrances': attr([], EV, 'Doors are part of the era model.'),
    }


# ---------------------------------------------------------------- pavilion row
ROW_EAVE = 3.2


def row_model(fp):
    F = Frame(fp)
    e = 4                     # NW facade toward the prospekt, s from the SW corner
    n = F.length(e)
    depth = F.length(3)       # ~6.7 m
    parts = [box(e, [0, n], [0, .06], [0, .6], 'base')]
    # Shop windows with brick piers, about 2.2 m tall.
    bays = 12
    bw = n/bays
    for j in range(bays):
        c = (j+.5)*bw
        if j in (3, 8):
            parts.append(pane(e, [c-.8, c+.8], [0, 2.3], 2, glass='door', frame='frame'))
            parts.append(box(e, [c-1.1, c+1.1], [0, .9], [2.45, 2.55], 'frame'))
        else:
            parts.append(pane(e, [c-1.05, c+1.05], [.65, 2.6], 2, glass='glass', frame='frame'))
    # SW and NE ends: low hipped sheet roofs; middle: flat roof behind three white arched fascias.
    for s0, s1 in ((0, 12.0), (n-12.4, n)):
        parts.append({'kind': 'hip', 'edge': e, 's': [round(s0, 3), round(s1, 3)], 'd': [round(-depth, 3), 0], 'y': ROW_EAVE, 'rise': 1.3, 'overhang': .45, 'mat': 'roof'})
    m0, m1 = 12.0, n-12.4
    parts.append(box(e, [m0, m1], [0, .22], [ROW_EAVE-.55, ROW_EAVE+.35], 'fascia'))
    w = (m1-m0)/3
    for k in range(3):
        c = m0+(k+.5)*w
        outline = segment_outline(c, w/2-.15, ROW_EAVE+.35, 1.05)
        parts.append({'kind': 'profile-wall', 'edge': e, 'outline': outline, 'd': [0, .22], 'mat': 'fascia'})
        parts.append({'kind': 'profile-wall', 'edge': e, 'outline': segment_outline(c, w/2-.45, ROW_EAVE-.35, 1.05), 'd': [.22, .25], 'mat': 'archInner'})
    # Flat roof parapet behind the arches (sides and back).
    parts.append(box(e, [m0, m1], [-depth, -depth+.2], [ROW_EAVE, ROW_EAVE+.35], 'fascia'))
    # Signs. 2005 (2010 panorama): red board in the north arch, yellow boards on the NE roof.
    c_n = m0+2.5*w
    parts += [sign(e, c_n, 4.0, ROW_EAVE+.55, 'sign05Home', [2005], d=.3),
              sign(e, n-9.0, 3.6, ROW_EAVE+.25, 'sign05Swim', [2005], d=.5),
              sign(e, n-4.5, 3.6, ROW_EAVE+.25, 'sign05Linen', [2005], d=.5),
              sign(e, c_n, 4.0, ROW_EAVE+.55, 'sign25Home', [2025], d=.3),
              sign(e, 6.0, 3.2, ROW_EAVE-.48, 'sign25Flowers', [2025], d=.12)]
    # 2025 flower boxes under the SW kiosk windows.
    parts += [box(e, [1.2, 4.6], [0, .35], [.62, .85], 'flowerbox', [2025]), box(e, [1.3, 4.5], [.05, .3], [.85, 1.05], 'flowers', [2025])]
    pal05 = {'base': {'finish': 'brick', 'color': '#6c3027'}, 'glass': {'finish': 'glass', 'color': '#3f4a4c'},
             'door': {'finish': 'glass', 'color': '#333b3b'}, 'frame': {'finish': 'paint', 'color': '#2f2b29'},
             'roof': {'finish': 'ribs', 'color': '#7b5e51'}, 'fascia': {'finish': 'paint', 'color': '#e8eaec'},
             'archInner': {'finish': 'paint', 'color': '#dcdfe2'},
             'sign05Home': legend('#b3262a', 'ТОВАРЫ ДЛЯ ДОМА И ДАЧИ', 4.0),
             'sign05Swim': legend('#e7b928', 'КУПАЛЬНИКИ', 3.6, ink='#1d1d1d'),
             'sign05Linen': legend('#e7b928', 'ЖЕНСКОЕ БЕЛЬЁ', 3.6, ink='#1d1d1d')}
    pal25 = {**pal05, 'roof': {'finish': 'ribs', 'color': '#7c5c54'},
             'sign25Home': legend('#b3262a', 'ХОЗТОВАРЫ', 4.0),
             'sign25Flowers': legend('#ba7449', 'ЦВЕТЫ', 3.2, ink='#c4262e', plain=True),
             'flowerbox': {'finish': 'paint', 'color': '#5b4636'}, 'flowers': {'finish': 'paint', 'color': '#b8495c'}}
    return {'basis': 'market-row-1998-2025', 'note': 'One-storey red-brick pavilion row; white arched fascia in the middle, sheet roofs at both ends.',
            'palettes': {'2005': pal05, '2025': pal25}, 'parts': parts}


def row(fp):
    note = ('One-storey red-brick market pavilion row (OSM building:levels=1), present in Jan 1998 (PastVu 1613570/1613571). '
            'Not the bath: the bath is way 44104656. Eave about 3.2 m, arched white fascia about 4.6 m (estimated).')
    return {
        'name': None, 'kind': 'retail', 'floors': attr(1, EV), 'facade': attr('brick', EV),
        'verticalProfile': attr({'floorHeights': [2.6], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, EV, note),
        'architecture': attr({'bayWidth': 3.1, 'floorHeight': 2.6, 'facadeColor': '#9a4a32', 'balconyEvery': 0}, EV),
        'appearance': attr({'from': 2005, 'facadeColor': '#9a4a32', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 2.1, 'balconyDepth': .7, 'blankEdges': []}, EV),
        'wallFinishes': attr([{'from': 2005, 'edges': [0, 1, 2, 3, 4], 'finish': 'brick', 'color': '#8e4430'}], EV),
        # Shop windows are part of the era model; no generic civic window grid.
        'civic': attr({'kind': 'centre', 'from': 2005, 'glazedEdges': [], 'blankEdges': [0, 1, 2, 3, 4], 'rows': [], 'faces': [], 'frameColor': '#2f2b29'}, EV),
        'eraModel': attr(row_model(fp), EV, 'Signs follow the 2010 panorama (2005) and the 2025 «ЦВЕТЫ» kiosk end.'),
        'entrances': attr([], EV, 'Shop doors are part of the era model.'),
        'presence': attr(note, ['pastvu-market-1984-2000']),
    }


# ---------------------------------------------------------------- surroundings
ROAD = [(302, 833), (322, 864), (361, 921), (376, 943)]   # Октябрьский пр., OSM 48491564 centreline
WALK = ((339.0, 857.0), (370.0, 902.0))                    # east sidewalk 968854949


def along(poly, t, off):
    """Point at arc length t along a polyline, offset to its right by `off`."""
    for a, b in zip(poly, poly[1:]):
        n = math.dist(a, b)
        if t <= n:
            u = ((b[0]-a[0])/n, (b[1]-a[1])/n)
            return [round(a[0]+u[0]*t+u[1]*off, 2), round(a[1]+u[1]*t-u[0]*off, 2)]
        t -= n
    raise ValueError('beyond polyline')


def surroundings():
    out = {'buildings': {}, 'spaces': [], 'parkingAreas': [], 'hedges': [], 'trees': [], 'fences': [], 'landmarks': [], 'objects': [], 'busStops': []}
    B = out['buildings']
    # 2005 kiosk group between the row and the bath: brick kiosks with blue barrel canopies, grey ЦВЕТЫ kiosks.
    u = unit((357.44, 841.5), (378.2, 872.65))
    kiosk05 = 'Kiosks in the 2010 panorama from the prospekt (stands for 2005); positions estimated.'
    for i, c in enumerate(((343.2, 838.2), (348.6, 841.9))):
        B[f'reference-market-kiosk-2005-{i}'] = reference_building(
            f'reference-market-kiosk-2005-{i}', 'Октябрьский проспект, 14 · киоск у рынка', rect(c, u, 2.4, 1.6), 'kiosk', 1, 2.9, [2005], kiosk05, EV_PANO,
            {'lowRise': attr({'kind': 'pavilion', 'wallColor': '#94452f', 'roofColor': '#2a376e', 'roofHeight': .7, 'roofForm': 'gable'}, EV_PANO, kiosk05)})
    for i, c in enumerate(((343.5, 852.0), (348.0, 855.0))):
        B[f'reference-market-flowers-2005-{i}'] = reference_building(
            f'reference-market-flowers-2005-{i}', 'Октябрьский проспект, 14 · киоск «Цветы»', rect(c, u, 2.4, 1.45), 'kiosk', 1, 2.6, [2005], kiosk05, EV_PANO,
            {'lowRise': attr({'kind': 'pavilion', 'wallColor': '#8a9096', 'roofColor': '#6f767c', 'roofHeight': .25, 'roofForm': 'shed'}, EV_PANO, kiosk05)})
    beer = 'Brick «ПИВНАЯ» kiosk with a maroon barrel canopy, 2021/2025 panoramas; position estimated.'
    B['reference-market-beer-2025'] = reference_building(
        'reference-market-beer-2025', 'Октябрьский проспект, 14 · киоск «Пивная»', rect((349.5, 845.0), u, 2.6, 1.8), 'kiosk', 1, 3.0, [2025], beer, EV_PANO,
        {'lowRise': attr({'kind': 'pavilion', 'wallColor': '#a24e37', 'roofColor': '#ad675d', 'roofHeight': .7, 'roofForm': 'gable'}, EV_PANO, beer)})
    # Former autobase on the Kvant site (Kvant built 2006–07 "на месте автобазы").
    base_note = ('Autobase yard with long flat-roofed garage sheds and a concrete panel fence: PastVu 1078313 (1988–89) and '
                 'the 2000 caption that Kvant was built on the autobase site in 2006–07. Layout is an approximation; 1985 is not asserted.')
    ub = unit((448.9, 920.6), (493.4, 986.4))
    for i, (c, hu, hv) in enumerate((((474.0, 961.0), 26.0, 6.0), ((452.0, 990.0), 15.0, 5.5))):
        uu = ub if i == 0 else (ub[1], -ub[0])
        B[f'reference-autobase-shed-{i}'] = reference_building(
            f'reference-autobase-shed-{i}', 'Октябрьский проспект · автобаза (до 2006)', rect(c, uu, hu, hv), 'garage', 1, 4.0, [2005], base_note, ['pastvu-market-1984-2000'],
            {'lowRise': attr({'kind': 'garage', 'wallColor': '#b9b4a6', 'roofColor': '#5b5d5a', 'roofHeight': .2}, ['pastvu-market-1984-2000'], base_note)})
    out['fences'].append({'id': 'autobase-concrete-2005', 'points': [[417.0, 969.0], [455.5, 1013.5], [495.5, 987.0], [449.2, 918.3], [412.5, 943.0], [417.0, 962.0]],
                          'style': 'concrete', 'height': 2.0, 'color': '#a8a59b', 'from': 2005, 'to': 2005, 'confidence': 'inferred',
                          'evidence': ['pastvu-market-1984-2000'], 'note': base_note})
    out['spaces'].append({'id': 'autobase-yard-2005', 'name': 'Двор автобазы', 'style': 'asphalt', 'lift': .03, 'from': 2005, 'to': 2005,
                          'points': [[418.5, 967.5], [455.5, 1011.5], [493.5, 986.5], [448.9, 920.6], [414.5, 944.0]],
                          'confidence': 'inferred', 'evidence': ['pastvu-market-1984-2000'], 'note': base_note})
    # Plaza between the bath and the row: asphalt (2005), grey pavers (2025).
    plaza = [[315.1, 834.9], [324.9, 828.9], [334.0, 823.5], [341.0, 829.0], [356.6, 841.0], [345.5, 855.0], [341.0, 859.6], [329.5, 859.0]]
    out['spaces'] += [{'id': 'market-plaza-2005', 'name': 'Площадка у рынка', 'style': 'asphalt', 'lift': .04, 'from': 2005, 'to': 2005, 'points': plaza,
                       'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Asphalt forecourt with kiosks, 2010 panorama.'},
                      {'id': 'market-plaza-2025', 'name': 'Площадь у рынка', 'style': 'grey-pavers', 'lift': .06, 'from': 2025, 'to': 2025, 'points': plaza,
                       'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Grey concrete pavers by the bus stop, 2025 panorama.'}]
    # North yard: asphalt in 2005; OSM car park 1123917267 in 2025.
    north = [[390.0, 921.0], [384.0, 908.0], [439.0, 915.0], [442.0, 920.0], [423.0, 933.0], [396.0, 930.0]]
    out['spaces'].append({'id': 'market-north-yard-2005', 'name': 'Двор рынка', 'style': 'asphalt', 'lift': .035, 'from': 2005, 'to': 2005,
                          'points': [[390.0, 921.0], [384.0, 908.0], [414.0, 913.5], [413.0, 919.5]], 'confidence': 'inferred', 'evidence': EV_PANO,
                          'note': 'Asphalt north of the hall before the Kvant car park.'})
    out['parkingAreas'].append({'id': 'parking-osm-way-1123917267', 'name': 'Парковка у рынка и «Кванта»', 'style': 'asphalt', 'from': 2025, 'to': 2025, 'lift': .035,
                                'points': north, 'kerbs': [], 'rows': [{'start': [398.0, 926.0], 'end': [422.0, 929.5], 'inset': 0, 'count': 9}],
                                'confidence': 'inferred', 'evidence': EV_OSM, 'note': 'OSM parking 1123917267 with granite ball bollards on its edge (2025 panorama).'})
    south = [[383.0, 864.0], [363.0, 835.0], [383.0, 821.0], [401.0, 844.0], [391.0, 851.0], [389.0, 861.0]]
    out['parkingAreas'].append({'id': 'parking-osm-way-1123304537', 'name': 'Стоянка за рынком', 'style': 'asphalt', 'from': 2005, 'to': 2025, 'lift': .035,
                                'points': south, 'kerbs': [], 'rows': [{'start': [383.0, 821.0], 'end': [401.0, 844.0], 'inset': 2.6, 'count': 10}],
                                'confidence': 'inferred', 'evidence': EV_OSM, 'note': 'OSM parking 1123304537; 2005 continuity inferred.'})
    # Bus stop «Детская художественная школа»: shelter in 2025.
    out['busStops'].append({'id': 'bus-stop-538159077', 'name': 'Детская художественная школа', 'position': [330.1, 858.6], 'platformPoint': [327.45, 860.4],
                            'yaw': round(math.atan2(-.825, .565), 3), 'width': 4.6, 'depth': 1.7, 'height': 2.5, 'platformWidth': 8, 'platformDepth': 4.4, 'platformOffset': 1.2,
                            'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_OSM,
                            'note': 'OSM platform 538159077 (shelter=yes); glass shelter seen in the 2025 panorama. In 2010 only a pole sign is visible.'})
    # 2005 lawn edge: low railing and two clipped hedge rows east of the sidewalk.
    def walk_pt(t, off):
        (ax, az), (bx, bz) = WALK
        n = math.dist(WALK[0], WALK[1])
        ux, uz = (bx-ax)/n, (bz-az)/n
        return [round(ax+ux*t+uz*off, 2), round(az+uz*t-ux*off, 2)]
    out['fences'].append({'id': 'market-lawn-railing-2005', 'points': [walk_pt(6, 1.3), walk_pt(49, 1.3)], 'style': 'picket', 'height': .7, 'color': '#5f786b',
                          'from': 2005, 'to': 2005, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Low grey-green railing along the lawn, 2010 panorama; gone by 2025.'})
    for i, off in enumerate((2.9, 6.2)):
        out['hedges'].append({'id': f'market-lawn-hedge-2005-{i}', 'kind': 'hedge', 'points': [walk_pt(7, off), walk_pt(47, off)], 'width': 1.2, 'height': 1.5,
                              'from': 2005, 'to': 2005, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Two clipped hedge rows parallel to the prospekt, 2010 panorama.'})
    # Trees.
    def tree(id, p, h, r, f, t, note, sp='broadleaf'):
        out['trees'].append({'id': id, 'position': p, 'height': h, 'species': sp, 'crownRadius': r, 'from': f, 'to': t, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note})
    tree('market-lawn-oak', [366.0, 887.0], 14, 5.0, 2005, 2025, 'Large broadleaf tree on the lawn before the row (2010, 2025 panoramas).')
    for i, p in enumerate(([368.0, 828.5], [376.5, 823.0], [395.0, 836.5], [404.5, 849.0], [360.5, 831.0])):
        tree(f'market-south-tree-{i}', p, 13, 4.2, 2005, 2025, 'Broadleaf crowns around the south car park (Esri imagery).')
    for i, p in enumerate(([428.0, 862.0], [437.0, 869.0], [446.0, 877.0], [433.0, 852.0], [443.0, 860.0], [454.0, 868.0], [425.0, 872.0], [438.0, 846.0])):
        tree(f'market-east-tree-{i}', p, 15, 4.5, 2005, 2025, 'Dense trees east of the service road (Esri imagery).')
    for k in range(9):
        p = along(ROAD, 30+k*7.2, 11.6)
        if math.dist(p, (330.1, 858.6)) < 5:
            continue
        tree(f'market-columnar-tree-{k}', p, 8.5, 1.3, 2025, 2025, 'Young columnar trees along the east sidewalk (absent 2015, young 2021, 2025 panoramas).')
    # 2025 plaza furniture.
    out['landmarks'].append({'id': 'market-round-bench', 'kind': 'round-bench', 'position': [337.0, 846.5], 'yaw': 0, 'width': 3.4, 'from': 2025, 'to': 2025,
                             'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Round wooden bench around a tree (2025 panorama; position estimated).'})
    tree('market-bench-tree', [337.0, 846.5], 7, 1.6, 2025, 2025, 'Tree inside the round bench.')
    out['objects'].append({'id': 'market-info-stand', 'kind': 'sign-board', 'position': [339.5, 855.2], 'yaw': .6, 'width': 1.6, 'from': 2025, 'to': 2025,
                           'confidence': 'inferred', 'evidence': EV_PANO, 'note': '«ИНФОРМАЦИЯ район Троицк» stand (2025 panorama).'})
    out['fences'].append({'id': 'market-kiosk-wall-2025', 'points': [[341.5, 836.0], [351.0, 840.6]], 'style': 'concrete', 'height': 1.2, 'color': '#8f4636',
                          'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Graffitied low red-brick wall behind the kiosks (2025 panorama).'})
    return out


def edits():
    ev = ['pastvu-market-1984-2000']
    # The market footways 1135652233/1135652234/1123917266 are kept out of 1985 by
    # data/overrides/era-1985-paths.json (no market before about 1989).
    e = []
    e.append({'collection': 'roads', 'id': 'osm-way-521736544', 'action': 'periodPoints', 'years': [2005],
              'points': [[401.2, 979.3], [412.0, 970.4], [417.0, 969.0]], 'evidence': ev,
              'note': 'Before Kvant (2007) only the stub from the prospekt to the autobase gate is drawn.'})
    return e


def with_notes(b, note):
    # Earlier overrides keyed to these outlines carry notes that no longer apply.
    for v in b.values():
        if isinstance(v, dict) and 'confidence' in v and 'note' not in v:
            v['note'] = note
    return b


def main():
    bs = world()
    out = surroundings()
    out['buildings'][HALL] = with_notes(hall(bs[HALL]['footprint']), 'Market hall review 2026-12-15 (PastVu 1982–2000, panoramas 2010–2025); estimated, not surveyed.')
    out['buildings'][ROW] = with_notes(row(bs[ROW]['footprint']), 'Market pavilion row review 2026-12-15; replaces the earlier bath interpretation of this outline.')
    out['eraEdits'] = edits()
    out = {'note': 'Market, Октябрьский пр. 16, by era (scripts/generators/market16.py).', **out}
    (ROOT/'data/overrides/market16.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('hall parts', len(out['buildings'][HALL]['eraModel']['value']['parts']), 'row parts', len(out['buildings'][ROW]['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
