"""Детский сад №3 «Светлячок», Сиреневый бульвар 9 (OSM 44104630, hall 44104631), and its plot by era.
Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 660332 (1980–1990, the only 1985-era view), 1078861, 1078863 (1999),
  1079608, 1079980, 1079607, 1079981 (2000).
* Yandex panoramas 2024 (winter) and 2025 (summer) from nine positions round the
  plot; no 2010–2012 panorama sees the building.
* Esri and Google aerials (current; offset from OSM by about (−2.3, −3.7) m).
* Gymnasium repair news 2018 (roof of the one-storey wing, halls, pool).
Buff brick until the ventilated re-cladding (between 2018 and early 2024) with
colour mosaics. One-storey annexes, the link and the hall block (44104631) belong
to the kindergarten. Photo count: 1985 era 1, 2005 era 6, 2025 era 18 views.
Writes data/overrides/kindergarten9.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, crossing_gaps, era_presentations, pane, reference_building

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-44104630'
HALL = 'osm-way-44104631'
EV_PV = ['pastvu-kg9-1980-2000']
EV_PANO = ['kg9-panoramas-2024-2025']
EV = EV_PV+EV_PANO
PL = .5
FH = 3.4
TOP = 7.8
OLD, NEW = [1985, 2005], [2025]
BRICK, PANEL = '#d6c296', '#cfc7b6'


def rand(seed):
    x = seed
    while True:
        x = (1103515245*x+12345) % 2**31
        yield x/2**31


def look(color):
    return {'from': 1985, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
            'blankEdges': [], 'plinthHeight': PL, 'plinthColor': '#77736b'}


def finishes(edges):
    return [{'from': 2025, 'edges': edges, 'finish': 'siding', 'color': PANEL},
            {'from': 1985, 'edges': edges, 'finish': 'brick', 'color': BRICK}]


def era_look(edges, note, ev=EV, observed=None, years=(1985, 2005)):
    fin = finishes(edges)
    return {'facade': attr('brick', ev, 'Buff facing brick until the ventilated re-cladding (2018–2024).'),
            'appearance': attr(look(PANEL), ev), 'architecture': attr({'facadeColor': PANEL, 'bayWidth': 3.2}, ev),
            'wallFinishes': attr(fin, ev, 'Newest first. Colours estimated from photographs.'),
            'presentationPeriods': era_presentations(fin, ev, note, years=years, observed=observed,
                                                     extra={y: {'appearance': attr(look(BRICK), ev),
                                                                'architecture': attr({'facadeColor': BRICK, 'bayWidth': 3.2}, ev)} for y in years})}


MOSAIC = {  # 2025 colour mosaics on the upper storey: edge -> (s0, s1 or None, colours)
    9: (0.0, None, ('#2f6fd0', '#53c3c8', '#e08bb0')),
    7: (0.0, 6.0, ('#e8462a', '#f39a1e', '#f5d23a')),
    6: (0.0, None, ('#f5d23a', '#f39a1e', '#e8462a')),
    2: (0.0, None, ('#3cb44a', '#9ad14b', '#1f9e6e')),
    12: (0.0, None, ('#3cb44a', '#1f9e6e', '#53c3c8')),
    11: (0.0, 9.0, ('#e8462a', '#f39a1e', '#f5d23a')),
}


def model(F):
    p = []
    n = len(F.fp)
    L = [F.length(e) for e in range(n)]
    low = [PL+.8, PL+2.7]
    up = [PL+FH+.9, PL+FH+2.5]
    for e in range(n):
        if L[e] < 5.0:
            continue
        k = max(1, int((L[e]-2.4)//3.2))
        pitch = (L[e]-2.4)/k
        for j in range(k):
            c = 1.2+pitch*(j+.5)
            p.append(pane(e, [c-1.15, c+1.15], low, 3))
            p.append(pane(e, [c-.85, c+.85], up, 2))
    # Mosaics (2025).
    rnd = rand(9)
    for e, (s0, s1, cols) in MOSAIC.items():
        s1 = L[e] if s1 is None else s1
        y = PL+FH+.1
        while y < TOP-.5:
            s = s0+.1
            while s < s1-.3:
                w = min(.9, s1-.1-s)
                p.append(box(e, [s, s+w], [0, .04], [y, y+.9], 'mosaic%d' % int(next(rnd)*3) + cols[0][1:], NEW))
                s += .95
            y += .95
    # Coping: light concrete, white flashings after the re-cladding.
    for e in range(n):
        p.append(box(e, [0, L[e]], [-.05, .08], [TOP-.05, TOP+.1], 'coping'))
    # Steel external stairs to the upper storey (1980s photo, 1999, 2024).
    for e, (s_near, s_far) in ((8, (5.0, 11.0)), (7, (9.0, 3.0))):
        lo, hi = sorted((s_near, s_far))
        land = [hi, hi+1.8] if s_far > s_near else [lo-1.8, lo]
        p += [{'kind': 'stairs', 'edge': e, 'axis': 's', 'run': [s_far, s_near], 'across': [.3, 1.4], 'top': PL+FH, 'steps': 13, 'mat': 'steel'},
              box(e, land, [.3, 1.4], [PL+FH-.12, PL+FH], 'steel', walk=True, solid=True),
              {'kind': 'rail', 'edge': e, 'points': [[s_near, 1.4, {'ground': 0}], [s_far, 1.4, PL+FH], [land[1] if s_far > s_near else land[0], 1.4, PL+FH]],
               'mat': 'steel', 'heights': [1.0], 'post': 1.5}]
        for s in land:
            p.append(box(e, [s-.06, s+.06], [1.3, 1.42], [0, PL+FH], 'steel'))
    pal = {'glass': {'finish': 'glass', 'color': '#3f4a4d'}, 'frame': {'finish': 'paint', 'color': '#efeee8'},
           'door': {'finish': 'paint', 'color': '#6a4a32'}, 'coping': {'finish': 'concrete', 'color': '#b8b8b0'},
           'steel': {'finish': 'metal', 'color': '#5b5f5e'}}
    pal25 = {**pal, 'coping': {'finish': 'metal', 'color': '#f0f0f0'}, 'steel': {'finish': 'metal', 'color': '#4f5a5f'}}
    for e, (_, _, cols) in MOSAIC.items():
        for i in range(3):
            pal25['mosaic%d' % i + cols[0][1:]] = {'finish': 'paint', 'color': cols[i]}
    return {'basis': 'kindergarten9-1980-2025', 'note': 'Two-storey pinwheel kindergarten: buff brick until about 2018–2024, greige ventilated panels with colour mosaics in 2025.',
            'palettes': {'1985': pal, '2005': pal, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Kindergarten №3 «Светлячок» (since 2018 Гимназия им. Пушкова, дошкольное отделение №3). Standing in PastVu 660332 (1980–1990); '
            'buff brick in 1999–2000; colour-mosaic ventilated facade on the 2024–2025 panoramas. Build year unknown (about 1975–80, inferred).')
    return {'address': 'Сиреневый бульвар, 9', 'name': 'Детский сад №3 «Светлячок»', 'civic': None,
            'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
            'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'PastVu 660332 (1980–1990) shows the building.'},
                                {'year': 2005, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'PastVu 1078861, 1078863 (1999), 1079608, 1079980 (2000).'}],
            'floors': attr(2, EV, 'Two storeys.'), 'height': attr(TOP, EV, 'About 7.6–8.0 m to the parapet (estimated).'),
            'verticalProfile': attr({'floorHeights': [FH, FH], 'plinth': PL, 'roofSlab': .25, 'technicalHeight': .25}, EV),
            'facadeWindows': attr([], EV, 'Openings authored in the era model.'),
            'entrances': attr([], EV, 'Entrances are in the one-storey heads (reference buildings).'),
            'eraModel': attr(model(F), EV),
            **era_look(list(range(len(F.fp))), 'Buff facing brick before the ventilated re-cladding (PastVu 1999–2000).', observed={1985: 1985, 2005: 1999})}


def hall(F):
    note = ('Tall one-storey hall block of the kindergarten (sports/music hall; the «одноэтажное крыло» of the 2018 repair news), '
            'joined by a one-storey link. Seen in PastVu 1078861 (1999) and the 2024 panoramas with the «Сиреневый 9» plate.')
    L = [F.length(e) for e in range(4)]
    H = 5.8
    p = [pane(1, [L[1]/2-1.5, L[1]/2+1.5], [1.0+1.2*k, 2.1+1.2*k], 4, eras=NEW) for k in range(3)]
    p += [pane(1, [L[1]/2-1.5, L[1]/2+1.5], [1.0, 4.4], 4, eras=OLD),
          box(1, [2.0, 3.2], [0, .05], [.9, 2.1], 'emblem', [2005]),
          box(1, [L[1]-1.0, L[1]], [0, .06], [0, H], 'stripe', NEW),
          box(1, [1.0, 1.8], [0, .06], [2.4, 2.8], 'plate', NEW)]
    for e in (0, 2):
        for c in [3.5+4.5*k for k in range(int((L[e]-3)//4.5))]:
            p.append(pane(e, [c-1.0, c+1.0], [3.4, 4.7], 2))
    for e in range(4):
        p.append(box(e, [0, L[e]], [-.05, .08], [H-.05, H+.1], 'coping'))
    pal = {'glass': {'finish': 'glass', 'color': '#3f4a4d'}, 'frame': {'finish': 'paint', 'color': '#efeee8'},
           'coping': {'finish': 'concrete', 'color': '#b8b8b0'}, 'emblem': {'finish': 'paint', 'color': '#c9a64a'}}
    pal25 = {**pal, 'coping': {'finish': 'metal', 'color': '#f0f0f0'}, 'stripe': {'finish': 'paint', 'color': '#f39a1e'},
             'plate': {'finish': 'paint', 'color': '#2f5fa8'}}
    return {'address': 'Сиреневый бульвар, 9 · зал', 'name': 'Детский сад №3 · зал', 'kind': 'kindergarten', 'civic': None, 'lowRise': None,
            'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
            'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Carried back with the kindergarten (PastVu 660332 shows one-storey parts); no direct 1985 view.'},
                                {'year': 2005, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Hall with a large window and a round emblem (PastVu 1078861, 1999).'}],
            'floors': attr(1, EV, 'One tall storey.'), 'height': attr(H, EV, 'About 5.5–6 m (2024 views).'),
            'verticalProfile': attr({'floorHeights': [5.2], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, EV),
            'facadeWindows': attr([], EV, 'Openings authored in the era model.'), 'entrances': attr([], EV, 'Entered through the link.'),
            'eraModel': attr({'basis': 'kindergarten9-hall', 'note': note, 'palettes': {'1985': pal, '2005': pal, '2025': pal25}, 'parts': p}, EV),
            **era_look([0, 1, 2, 3], 'Buff brick hall before the re-cladding (PastVu 1999).', observed={1985: 1985, 2005: 1999})}


ANNEX = {  # one-storey heads and link (observed in the 2024 panoramas and the aerial; dimensions ±1.5 m)
    'w': ([(126.9, 118.3), (123.8, 131.9), (119.5, 130.9), (122.6, 117.3)], 'западная пристройка', False),
    'sw': ([(133.4, 95.1), (130.4, 108.7), (126.5, 107.8), (129.5, 94.2)], 'юго-западная пристройка', False),
    's': ([(163.8, 89.3), (152.4, 86.7), (153.4, 82.3), (164.8, 84.9)], 'южная остеклённая пристройка', True),
    'e': ([(188.6, 127.3), (185.3, 141.9), (188.7, 142.7), (192.0, 128.1)], 'восточный вход', True),
    'nw': ([(135.6, 147.3), (144.4, 149.3), (142.4, 158.1), (133.6, 156.1)], 'северо-западная пристройка', False),
    'ne': ([(160.7, 146.8), (170.2, 149.0), (168.7, 155.6), (159.2, 153.4)], 'северо-восточная пристройка', False),
    'link': ([(155.7, 119.8), (160.3, 100.0), (171.6, 98.9), (168.0, 114.7), (190.2, 119.8), (188.6, 127.3)], 'переход к залу', False),
}


def dist_seg(p, a, b):
    ax, az, bx, bz = a[0], a[1], b[0], b[1]
    L2 = (bx-ax)**2+(bz-az)**2 or 1
    t = max(0, min(1, ((p[0]-ax)*(bx-ax)+(p[1]-az)*(bz-az))/L2))
    return math.dist(p, (ax+t*(bx-ax), az+t*(bz-az)))


def annexes(main_fp):
    out = {}
    for key, (fp, label, glazed) in ANNEX.items():
        fp = [list(q) for q in fp]
        F = Frame(fp)
        n = len(fp)
        H = 3.5 if key != 'link' else 3.8
        parts = []
        for e in range(n):
            mid = F.at(e, F.length(e)/2, 0)
            if min(dist_seg(mid, main_fp[i], main_fp[(i+1) % len(main_fp)]) for i in range(len(main_fp))) < 1.2 or F.length(e) < 2.5:
                continue   # wall against the main block
            L = F.length(e)
            if glazed:
                k = max(1, int(L//1.5))
                for j in range(k):
                    a = .3+(L-.6)*j/k
                    parts.append(pane(e, [a, a+(L-.6)/k-.05], [.6, 2.9], 1))
                parts.append(box(e, [-.2, L+.2], [0, 1.4], [3.0, 3.25], 'canopy'))
            else:
                for c in [1.6+2.6*j for j in range(int((L-1.0)//2.6))]:
                    parts.append(pane(e, [c-.8, c+.8], [1.0, 2.6], 2))
            parts.append(box(e, [0, L], [-.05, .08], [H-.05, H+.1], 'coping'))
        if key == 'e':
            outer = max(range(n), key=lambda e: F.length(e) if min(dist_seg(F.at(e, F.length(e)/2, 0), main_fp[i], main_fp[(i+1) % len(main_fp)]) for i in range(len(main_fp))) > 1.2 else 0)
            Lo = F.length(outer)
            parts += [pane(outer, [Lo/2-1.6, Lo/2-.1], [.45, 2.6], 1, d=.14, glass='doorOrange', eras=NEW),
                      pane(outer, [Lo/2+.1, Lo/2+1.6], [.45, 2.6], 1, d=.14, glass='doorGreen', eras=NEW),
                      box(outer, [Lo/2-3.0, Lo/2+3.0], [0, 1.6], [0, .45], 'slab', walk=True, solid=True),
                      {'kind': 'stairs', 'edge': outer, 'axis': 'd', 'run': [2.5, 1.6], 'across': [Lo/2-3.0, Lo/2+3.0], 'top': .45, 'steps': 3, 'mat': 'slab'}]
        pal = {'glass': {'finish': 'glass', 'color': '#44535a'}, 'frame': {'finish': 'paint', 'color': '#efeee8'},
               'canopy': {'finish': 'metal', 'color': '#8d9196'}, 'coping': {'finish': 'concrete', 'color': '#b8b8b0'},
               'slab': {'finish': 'concrete', 'color': '#a09d96'}}
        pal25 = {**pal, 'coping': {'finish': 'metal', 'color': '#f0f0f0'}, 'doorOrange': {'finish': 'paint', 'color': '#f08a24'},
                 'doorGreen': {'finish': 'paint', 'color': '#4caf50'}}
        note = ('One-storey %s of Детский сад №3 (2024 panoramas and aerial; the glazed E head is seen in PastVu 1078861, 1999). '
                'Original with the building (inferred); outline ±1.5 m.' % label)
        rid = 'reference-kg9-' + key
        out[rid] = reference_building(rid, 'Сиреневый бульвар, 9 · ' + label, fp, 'kindergarten', 1, H, [1985, 2005, 2025], note,
                                      EV_PV if key == 'e' else EV, {
                                          'verticalProfile': attr({'floorHeights': [H-.6], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, EV),
                                          'eraModel': attr({'basis': 'kindergarten9-annex', 'note': note, 'palettes': {'1985': pal, '2005': pal, '2025': pal25},
                                                            'parts': parts}, EV),
                                          **era_look(list(range(n)), 'Buff brick before the re-cladding.', observed={1985: 1985, 2005: 1999})})
    return out


def tech_block():
    fp = [[178.0, 63.0], [188.0, 65.0], [186.5, 72.0], [176.5, 70.0]]
    F = Frame(fp)
    note = ('Technical block south of the kindergarten (2024/2025 panoramas): profiled-sheet cladding, south door with a canopy and grille, '
            'two green ventilation shafts. Function and date unknown; shown in 2025 only. Not in OSM.')
    parts = [pane(0, [4.2, 5.6], [0, 2.2], 1, glass='door'), box(0, [3.6, 6.2], [0, 1.2], [2.5, 2.7], 'canopy')]
    for s in (1.5, 8.2):
        parts.append(box(0, [s-.5, s+.5], [.1, 1.1], [0, 7.4], 'vent', solid=True))
    pal = {'door': {'finish': 'metal', 'color': '#6d6f6c'}, 'canopy': {'finish': 'metal', 'color': '#8d9196'},
           'vent': {'finish': 'metal', 'color': '#3f8a55'}, 'glass': {'finish': 'metal', 'color': '#6d6f6c'},
           'frame': {'finish': 'metal', 'color': '#5c5f5c'}}
    return {'reference-kg9-tech': reference_building(
        'reference-kg9-tech', 'Сиреневый бульвар, 9 · техблок', fp, 'utility', 1, 6.5, [2025], note, EV_PANO,
        {'facade': attr('utility', EV_PANO),
         'wallFinishes': attr([{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'ribs', 'color': '#d9cfa8'}], EV_PANO, note),
         'appearance': attr({**look('#d9cfa8'), 'from': 2025}, EV_PANO),
         'eraModel': attr({'basis': 'kindergarten9-tech', 'note': note, 'palettes': {'2025': pal}, 'parts': parts}, EV_PANO)})}


VERANDAS = [((110, 120, 149, 158), '#7a2e2e'), ((104, 108, 141, 144), '#3d7cc9'), ((111, 116, 95, 99), '#6b4a32'),
            ((184, 188, 160, 163), '#e07a2a'), ((190, 196, 161, 167), '#8d9196'), ((194, 200, 151, 155), '#7a2e2e'),
            ((200, 206, 95, 101), '#6b4a32')]


def verandas():
    out = {}
    note = ('Group shade veranda (roof position from the aerial; 2024 panoramas show blue-walled shelters with coloured roofs, '
            'PastVu 1078863 (1999) brick back walls and light-grey asbestos pitched roofs). 1985 inferred.')
    for i, ((x0, x1, z0, z1), roof) in enumerate(VERANDAS):
        fp = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
        F = Frame(fp)
        L0, L1 = F.length(0), F.length(1)
        parts = [box(0, [0, L0], [-.25, 0], [0, 2.3], 'back', solid=True),
                 box(1, [0, L1*.6], [-.2, 0], [0, 2.3], 'side', solid=True), box(3, [L1*.4, L1], [-.2, 0], [0, 2.3], 'side', solid=True),
                 box(2, [.1, .3], [-.3, -.1], [0, 2.3], 'post'), box(2, [L0-.3, L0-.1], [-.3, -.1], [0, 2.3], 'post'),
                 box(2, [.2, L0-.2], [-L1+.4, -.2], [0, .12], 'floor', walk=True),
                 {'kind': 'gable', 'edge': 0, 's': [0, L0], 'd': [-L1, 0], 'y': 2.3, 'rise': .55, 'overhang': .3, 'mat': 'roof'}]
        old = {'back': {'finish': 'brick', 'color': '#a65a3e'}, 'side': {'finish': 'brick', 'color': '#a65a3e'},
               'post': {'finish': 'metal', 'color': '#5d605f'}, 'floor': {'finish': 'concrete', 'color': '#9a978f'},
               'roof': {'finish': 'concrete', 'color': '#b9bab5'}}
        new = {**old, 'back': {'finish': 'paint', 'color': '#3d7cc9'}, 'side': {'finish': 'paint', 'color': '#3d7cc9'},
               'roof': {'finish': 'metal', 'color': roof}, 'post': {'finish': 'metal', 'color': '#e8e6df'}}
        rid = f'reference-kg9-veranda-{i}'
        out[rid] = reference_building(rid, 'Сиреневый бульвар, 9 · веранда', fp, 'utility', 1, .3, [1985, 2005, 2025], note, EV, {
            'lowRise': attr({'kind': 'utility', 'wallColor': '#9a978f', 'roofColor': '#9a978f', 'roofHeight': .05}, EV, note),
            'eraModel': attr({'basis': 'kindergarten9-veranda', 'note': note, 'palettes': {'1985': old, '2005': old, '2025': new}, 'parts': parts}, EV)})
    return out


FENCE = [[100, 96], [99, 140], [112, 166], [140, 180], [172, 185], [196, 170], [213, 146], [213, 118], [214, 92], [214, 66], [205, 58],
         [192, 55], [172, 53], [163, 60], [150, 68], [128, 74], [108, 86], [100, 96]]
GATES = [((213.0, 124.0), 3.6), ((214.0, 65.5), 1.6), ((214.0, 91.0), 4.5)]
FOOTWAY = [[6, 143], [29, 147], [81, 157], [108, 171], [139, 185.5], [172, 190], [199, 174], [217, 148], [218, 135]]


def gate_gaps(points, gates):
    out = []
    for pt, w in gates:
        best = min(range(len(points)-1), key=lambda i: dist_seg(pt, points[i], points[i+1]))
        a, b = points[best], points[best+1]
        L = math.dist(a, b)
        t = ((pt[0]-a[0])*(b[0]-a[0])+(pt[1]-a[1])*(b[1]-a[1]))/(L*L)
        out.append({'segment': best, 'start': round(max(0, t*L-w/2), 2), 'end': round(min(L, t*L+w/2), 2)})
    return out


def inside(p, poly):
    c = False
    for a, b in zip(poly, poly[1:]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]):
            c = not c
    return c


def grounds(roads, blocked):
    out = {'fences': [], 'trees': [], 'paths': []}
    g25 = gate_gaps(FENCE, GATES)
    out['fences'].append({'id': 'kg9-rod-fence-2025', 'points': FENCE, 'style': 'picket', 'height': 1.7, 'color': '#2e7d64', 'from': 2025, 'to': 2025,
                          'gaps': g25+crossing_gaps(FENCE, roads, [2025], 2.4, skip={'osm-way-522931668', 'osm-way-539761838', 'kg9-service-drive', 'kg9-east-gate-walk'}),
                          'confidence': 'inferred', 'evidence': EV_PANO,
                          'note': 'Teal-green welded rod panels about 1.7 m (2024 panoramas). East and south lines observed (±2 m), north seen from afar (±4 m), '
                                  'west inferred from the verandas and the park outline. Gates: east double gate, SE pedestrian gate, vehicle gate at the lane.'})
    note_d = 'Service drive from the link south past the technical block to the Сиреневый 3 lane (aerial; 2005 inferred).'
    out['paths'].append({'id': 'kg9-service-drive', 'name': 'Детский сад №3 · хозяйственный проезд', 'kind': 'service', 'width': 3.5,
                         'points': [[171.0, 99.5], [172.0, 75.0], [174.0, 55.0], [175.0, 37.5]],
                         'periods': [{'year': y, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note_d} for y in (2005, 2025)]})
    note_e = 'Walk from the north footway and the east lane through the east double gate to the ring (2024 panoramas: gate facing the entrance steps).'
    out['paths'].append({'id': 'kg9-east-gate-walk', 'name': 'Детский сад №3 · к восточной калитке', 'kind': 'footway', 'width': 2.0,
                         'points': [[218.0, 135.0], [219.4, 126.0], [213.0, 124.0], [206.3, 124.0]],
                         'periods': [{'year': y, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note_e} for y in (1985, 2005, 2025)]})
    rnd = rand(91)

    def tree(id, pt, h, r, f, t, note, sp, ev):
        out['trees'].append({'id': id, 'position': [round(pt[0], 2), round(pt[1], 2)], 'height': h, 'species': sp, 'crownRadius': r,
                             'from': f, 'to': t, 'confidence': 'inferred', 'evidence': list(ev), 'note': note})
    k = 0
    tries = 0
    while k < 28 and tries < 4000:
        tries += 1
        pt = (100+next(rnd)*114, 53+next(rnd)*132)
        if not inside(pt, FENCE) or any(inside(pt, poly) for poly in blocked):
            continue
        if any(min(dist_seg(pt, a, b) for a, b in zip(r['points'], r['points'][1:])) < 3.5 for r in roads+out['paths']):
            continue
        if any(dist_seg(pt, a, b) < 2.5 for a, b in zip(FENCE, FENCE[1:])):
            continue
        if any(math.dist(pt, t['position']) < 6.0 for t in out['trees']):
            continue
        for f, t, h, r in ((1985, 1985, 13.0, 2.6), (2005, 2005, 17.0, 3.2), (2025, 2025, 19.0, 3.4)):
            tree(f'kg9-birch-{k}-{f}', pt, h, r, f, t, 'Birch forest kept inside the kindergarten plot (PastVu 660332, 1999–2000 photos, 2024 panoramas); positions illustrative.',
                 'birch', EV)
        k += 1
    for i, pt in enumerate(((200.5, 121.0), (201.5, 126.0), (200.0, 75.0), (166.0, 62.0))):
        tree(f'kg9-spruce-{i}', pt, 11.0, 2.4, 2025, 2025, 'Spruce inside the fence (2024 panoramas; positions ±3 m).', 'spruce', EV_PANO)
    for i, pt in enumerate(((222.0, 70.0), (220.5, 84.0), (218.5, 100.0), (217.6, 112.0))):
        tree(f'kg9-maple-{i}', pt, 16.0, 4.2, 2025, 2025, 'Large Norway maples along the east lane (2024–2025 panoramas).', 'broadleaf', EV_PANO)
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    get = {b['id']: b for b in w['buildings']}
    main_fp = get[BID]['footprint']
    F = Frame(main_fp)
    H = Frame(get[HALL]['footprint'])
    bld = {BID: building(F), HALL: hall(H), **annexes(main_fp), **tech_block(), **verandas()}
    blocked = [main_fp, get[HALL]['footprint']]+[[list(q) for q in v[0]]+[list(v[0][0])] for v in ANNEX.values()]
    blocked += [[[x0-1, z0-1], [x1+1, z0-1], [x1+1, z1+1], [x0-1, z1+1], [x0-1, z0-1]] for (x0, x1, z0, z1), _ in VERANDAS]
    blocked = [poly if poly[0] == poly[-1] else poly+[poly[0]] for poly in blocked]
    blocked.append([[175.5, 62.0], [189.0, 64.0], [187.5, 73.0], [175.5, 71.0], [175.5, 62.0]])
    roads = [r for r in w['roads']+w['environment']['paths'] if r['id'] != 'osm-way-1139282791']
    roads.append({'id': 'kg9-footway', 'kind': 'footway', 'width': 1.8, 'points': FOOTWAY, 'periods': [{'year': y} for y in (1985, 2005, 2025)]})
    g = grounds(roads, blocked)
    edits = [{'collection': 'roads', 'id': 'osm-way-1139282791', 'action': 'set', 'fields': {'points': FOOTWAY},
              'note': 'Rerouted outside the observed 2024 kindergarten fence (the OSM line runs through the yard; kindergarten review 2026-12-16).',
              'evidence': EV_PANO},
             {'collection': 'roads', 'id': 'osm-way-1139282791', 'action': 'periodPoints', 'years': [2005], 'points': FOOTWAY,
              'note': 'The 2005 period follows the same rerouted line.', 'evidence': EV_PANO},
             {'collection': 'roads', 'id': 'osm-way-1139282791', 'action': 'copyPeriod', 'from': 2005, 'years': [1985],
              'note': 'Owner path continuity (2026-12-11) restored on the rerouted line; the old line crossed the 1985 verandas.',
              'evidence': ['owner-1985-paths-2026', 'owner-path-continuity-2026-12-11', 'pastvu-kg9-1980-2000']},
             {'collection': 'fences', 'id': 'school-fence-osm-way-44104630-0', 'action': 'set',
              'fields': {'points': FENCE, 'to': 2005, 'gaps': gate_gaps(FENCE, GATES)+crossing_gaps(FENCE, roads, [1985, 2005], 2.4,
                                                                                                   skip={'osm-way-522931668', 'osm-way-539761838', 'kg9-service-drive', 'kg9-east-gate-walk'})},
              'note': 'Moved to the plot line of the 2024 fence (the old line ran on the internal ring); type before 2025 unknown.', 'evidence': EV_PANO}]
    out = {'note': 'Kindergarten №3 at Сиреневый бульвар 9 by era (scripts/generators/kindergarten9.py).', 'buildings': bld, **g, 'eraEdits': edits}
    (ROOT/'data/overrides/kindergarten9.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(bld[BID]['eraModel']['value']['parts']), 'buildings', len(bld), 'trees', len(g['trees']),
          'gaps', len(g['fences'][0]['gaps']), len(edits[-1]['fields']['gaps']))


if __name__ == '__main__':
    main()
