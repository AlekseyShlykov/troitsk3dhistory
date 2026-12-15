"""Городская баня «Троицкие бани» (Октябрьский проспект, OSM way 44104656) and its
forecourt in 1985 / 2005 / 2025 (owner request 2026-12-15).

Sources (reference only, no pixels redistributed):
* PastVu 1458494 (1980, "Троицких бань еще нет": forest on the site), 762485
  (1987–88, the bath under construction; caption: opened 1 Aug 1988), 2695049
  (1995–99, open two-storey arcades), 1593067 (May 2000), 2232814 (rear, 1999–2000).
* Yandex panoramas 2010 (stand-in for 2005 by the owner rule), 2015, 2021 and
  2025 around the building; operator facade photo troitskiebani.ru/img/fasad.jpg.
* OSM POIs «Троицкие бани» and «Т-Клуб» inside this footprint.
The neighbouring one-storey pavilion row (way 144276426) is a market row, not
the bath; its name/bath model are removed here.
All dimensions are estimated from views; nothing is surveyed. The 1988–2000
open arcades are not shown because no era between 1985 and 2005 is displayed;
the glazed 2010 state stands for 2005.
Writes data/overrides/bathhouse.json.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-44104656'
ROW = 'osm-way-144276426'
EV = ['pastvu-bath-1980-2000', 'bath-panoramas-2010-2025']
EV_PANO = ['bath-panoramas-2010-2025']
FP = [[299.704, 790.658], [324.138, 827.716], [332.985, 821.883], [330.669, 818.365], [351.101, 804.896], [343.706, 793.686],
      [338.582, 797.059], [332.638, 788.042], [337.761, 784.658], [331.028, 774.45], [315.31, 784.802], [313.271, 781.719]]
H = 11.0           # parapet above the front pavement (±1 m)
FLOOR = .95        # ground floor level, 6 risers


def L(edge):
    a, b = FP[edge], FP[(edge+1) % len(FP)]
    return math.dist(a, b)


def r3(v):
    return [round(x, 3) for x in v]


def box(edge, s, d, y, mat, eras=None, **k):
    p = {'kind': 'box', 'edge': edge, 's': r3(s), 'd': r3(d), 'y': r3(y), 'mat': mat, **k}
    if eras:
        p['eras'] = eras
    return p


def pane(edge, s, y, divisions=3, d=.1, glass='glass', frame='frame', eras=None):
    p = {'kind': 'pane', 'edge': edge, 's': r3(s), 'y': r3(y), 'd': d, 'glass': glass, 'frame': frame, 'divisions': divisions}
    if eras:
        p['eras'] = eras
    return p


def segment(c, half, spring, rise, n=14):
    """Segmental lunette outline in the facade (s, y) plane."""
    R = (rise*rise + half*half) / (2*rise)
    cy = spring + rise - R
    phi = math.asin(half/R)
    pts = [[round(c+R*math.sin(-phi+2*phi*k/n), 3), round(cy+R*math.cos(-phi+2*phi*k/n), 3)] for k in range(n+1)]
    return pts, R, cy


def lunette(edge, c, half=2.2, spring=8.35, rise=1.0, open_=False):
    parts = []
    outline, R, cy = segment(c, half+.18, spring-.08, rise+.12)
    parts.append({'kind': 'profile-wall', 'edge': edge, 'outline': outline, 'd': [.0, .07], 'mat': 'frame' if not open_ else 'recess'})
    outline, R, cy = segment(c, half, spring, rise)
    parts.append({'kind': 'profile-wall', 'edge': edge, 'outline': outline, 'd': [.02, .1], 'mat': 'recess' if open_ else 'glass'})
    if not open_:
        for a in (-.42, 0, .42):
            parts.append({'kind': 'beam', 'edge': edge, 'from': [round(c, 3), .11, spring], 'to': [round(c+R*math.sin(a), 3), .11, round(cy+R*math.cos(a), 3)],
                          'w': .07, 'h': .06, 'mat': 'frame'})
    return parts


def sign(edge, c, width, y0, key, eras, d=.06):
    # 8:1 boxes so a 1024x128 legend texture maps once across the face.
    return box(edge, [c-width/2, c+width/2], [d-.04, d], [y0, y0+width/8], key, eras)


def facade(edge, bays, doors=(), loggia=None):
    n = L(edge)
    bw = n/bays
    parts = [box(edge, [0, n], [0, .08], [0, .9], 'plinth'),
             box(edge, [-.15, n+.15], [-.3, .42], [H-.12, H+.06], 'coping')]
    for k in range(bays+1):
        s = k*bw
        parts.append(box(edge, [max(0, s-.45), min(n, s+.45)], [0, .32], [0, H-.12], 'brick'))
        parts.append(box(edge, [max(0, s-.5), min(n, s+.5)], [0, .36], [0, .9], 'plinth'))
    for j in range(bays):
        c = (j+.5)*bw
        w = min(4.4, bw-1.15)
        if j == loggia:
            # The north-corner bay stays an open recessed loggia with an external stair.
            parts += [box(edge, [c-w/2-.1, c+w/2+.1], [.0, .03], [.9, 8.4], 'recess'),
                      {'kind': 'beam', 'edge': edge, 'from': [round(c+w/2-.3, 3), .45, .9], 'to': [round(c-w/2+.4, 3), .45, 5.05], 'w': 1.1, 'h': .22, 'mat': 'concrete'},
                      {'kind': 'rail', 'edge': edge, 'points': [[round(c+w/2-.3, 3), .95, .9], [round(c-w/2+.4, 3), .95, 5.05]], 'mat': 'rail', 'heights': [.95], 'post': 1.4},
                      box(edge, [c-w/2, c+w/2], [.0, .5], [5.05, 5.4], 'brick')]
            parts += lunette(edge, c, w/2, open_=True)
            continue
        low = FLOOR if j in doors else 1.35
        parts.append(pane(edge, [c-w/2, c+w/2], [low, 3.65], 4 if j in doors else 3))
        parts.append(pane(edge, [c-w/2, c+w/2], [5.25, 7.15], 3))
        parts += lunette(edge, c, w/2)
    return parts, bw


def model():
    e0, bw = facade(0, 8, doors=(3, 4), loggia=7)
    e11, _ = facade(11, 3)
    parts = e0 + e11
    n0 = L(0)
    # Main granite stair across bays 4–5 (t 0.38–0.63), 6 risers to the ground floor.
    s0, s1 = 3*bw+.2, 5*bw-.2
    parts += [box(0, [s0, s1], [0, 2.1], [0, FLOOR], 'landing', walk=True, solid=True),
              {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [2.1+6*.32, 2.1], 'across': r3([s0, s1]), 'top': FLOOR, 'steps': 6, 'mat': 'landing'}]
    # 2005: yellow flower tubs on the landing; 2025: steel handrails.
    for s in (s0+1.6, (s0+s1)/2, s1-1.6):
        parts += [box(0, [s-.4, s+.4], [1.2, 1.9], [FLOOR, FLOOR+.55], 'tub', [2005]),
                  box(0, [s-.33, s+.33], [1.27, 1.83], [FLOOR+.55, FLOOR+.85], 'flowers', [2005])]
    for s in (s0+.25, (s0+s1)/2-.9, (s0+s1)/2+.9, s1-.25):
        parts.append({'kind': 'rail', 'edge': 0, 'points': [[round(s, 3), 2.1+6*.32+.25, {'ground': 0}], [round(s, 3), 2.1, FLOOR], [round(s, 3), .6, FLOOR]],
                      'mat': 'rail', 'heights': [.95], 'post': 1.2, 'eras': [2025]})
    # 2005 pharmacy at bay 1: flat canopy, balcony above, front stair with rails.
    c = .5*bw
    parts += [box(0, [c-2.1, c+2.1], [0, 1.7], [3.72, 3.88], 'canopy', [2005]),
              box(0, [c-1.7, c+1.7], [0, 1.0], [5.0, 5.12], 'concrete', [2005]),
              {'kind': 'rail', 'edge': 0, 'points': [[round(c-1.7, 3), 1.0, 5.12], [round(c+1.7, 3), 1.0, 5.12]], 'mat': 'rail', 'heights': [1.0], 'post': 1.2, 'eras': [2005]},
              box(0, [c-1.5, c+1.5], [0, 1.4], [0, FLOOR], 'concrete', [2005], walk=True, solid=True),
              {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [1.4+6*.3, 1.4], 'across': r3([c-1.5, c+1.5]), 'top': FLOOR, 'steps': 6, 'mat': 'concrete', 'eras': [2005]},
              {'kind': 'rail', 'edge': 0, 'points': [[round(c-1.5, 3), 3.2, {'ground': 0}], [round(c-1.5, 3), 1.4, FLOOR], [round(c-1.5, 3), .2, FLOOR]], 'mat': 'rail', 'heights': [.9], 'post': 1.2, 'eras': [2005]}]
    # 2025 barber shop door at bay 3 with a short stair and rails.
    c = 2.5*bw
    parts += [box(0, [c-1.4, c+1.4], [0, 1.4], [0, FLOOR], 'landing', [2025], walk=True, solid=True),
              {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [1.4+6*.3, 1.4], 'across': r3([c-1.4, c+1.4]), 'top': FLOOR, 'steps': 6, 'mat': 'landing', 'eras': [2025]},
              {'kind': 'rail', 'edge': 0, 'points': [[round(c+1.4, 3), 3.2, {'ground': 0}], [round(c+1.4, 3), 1.4, FLOOR], [round(c+1.4, 3), .2, FLOOR]], 'mat': 'rail', 'heights': [.95], 'post': 1.2, 'eras': [2025]}]
    # Signage between the storeys. 2010: green lattice boards and banners; 2025: flat white letters.
    for j, key in ((7, 'sign05Bar'), (6, 'sign05Shtraf'), (5, 'sign05Kafe'), (4, 'sign05Bath'), (3, 'sign05Fit'), (2, 'sign05Blue'), (1, 'sign05Yellow')):
        parts.append(sign(0, (j+.5)*bw, 4.3, 3.98, key, [2005], d=.4))
    for j, key in ((5, 'sign25Bakery'), (4, 'sign25Bath'), (3, 'sign25Fit'), (2, 'sign25Barber')):
        parts.append(sign(0, (j+.5)*bw, 4.0, 4.2, key, [2025], d=.36))
    # SW service wall (edge 9): narrow two-tier windows, corner door, ramp with brick parapet.
    n9 = L(9)
    for t in (.61, .72, .84):
        for y in ((2.2, 3.8), (6.0, 7.6)):
            parts.append(pane(9, [t*n9-.45, t*n9+.45], y, 1))
    parts += [box(9, [.95*n9-.6, n9-.2], [0, 1.3], [FLOOR+2.5, FLOOR+2.7], 'brick'),
              pane(9, [.95*n9-.5, n9-.35], [FLOOR, FLOOR+2.2], 2, glass='door', frame='frame'),
              {'kind': 'ramp', 'edge': 9, 'axis': 's', 'run': r3([.53*n9, .93*n9]), 'across': [.2, 1.5], 'top': FLOOR, 'mat': 'concrete', 'filled': True,
               'rail': {'mat': 'rail', 'heights': [.5, .9], 'post': 1.5}},
              box(9, [.93*n9, n9-.2], [.2, 1.5], [0, FLOOR], 'concrete', walk=True, solid=True),
              box(9, [.53*n9, n9-.2], [1.5, 1.75], [0, FLOOR+.45], 'brick', solid=True)]
    pal25 = {
        'brick': {'finish': 'brick', 'color': '#b4553a'}, 'plinth': {'finish': 'brick', 'color': '#6a4a3c'},
        'coping': {'finish': 'metal', 'color': '#8f918d'}, 'glass': {'finish': 'glass', 'color': '#4a5658'},
        'door': {'finish': 'glass', 'color': '#39403f'}, 'frame': {'finish': 'paint', 'color': '#3b302b'},
        'recess': {'finish': 'brick', 'color': '#5a3428'}, 'concrete': {'finish': 'concrete', 'color': '#b2afa6'},
        'landing': {'finish': 'stone', 'color': '#8e8c86'}, 'rail': {'finish': 'metal', 'color': '#b9bcba'},
        'canopy': {'finish': 'metal', 'color': '#e3e1da'}, 'tub': {'finish': 'paint', 'color': '#e2b52e'},
        'flowers': {'finish': 'paint', 'color': '#5d8a3c'},
        'sign25Bakery': {'finish': 'sign', 'color': '#99482f', 'legend': [['ПЕКАРНЯ']], 'plain': True, 'tile': 4.0, 'flipU': True},
        'sign25Bath': {'finish': 'sign', 'color': '#99482f', 'legend': [['ТРОИЦКИЕ БАНИ']], 'plain': True, 'tile': 4.0, 'flipU': True},
        'sign25Fit': {'finish': 'sign', 'color': '#99482f', 'legend': [['ФИТНЕС-ЦЕНТР']], 'plain': True, 'tile': 4.0, 'flipU': True},
        'sign25Barber': {'finish': 'sign', 'color': '#99482f', 'legend': [['ЦИРЮЛЬНЯ']], 'plain': True, 'tile': 4.0, 'flipU': True},
    }
    pal05 = {**pal25, 'brick': {'finish': 'brick', 'color': '#a9503a'}, 'landing': {'finish': 'concrete', 'color': '#a19d94'},
             'rail': {'finish': 'paint', 'color': '#4a4d4c'},
             'sign05Bar': {'finish': 'sign', 'color': '#2f6a42', 'legend': [['БАР']], 'tile': 4.3, 'flipU': True},
             'sign05Shtraf': {'finish': 'sign', 'color': '#2f6a42', 'legend': [['«ШТРАФНАЯ»']], 'tile': 4.3, 'flipU': True},
             'sign05Kafe': {'finish': 'sign', 'color': '#2f6a42', 'legend': [['КАФЕ']], 'tile': 4.3, 'flipU': True},
             'sign05Bath': {'finish': 'sign', 'color': '#2d5d8c', 'legend': [['ТРОИЦКИЕ БАНИ']], 'tile': 4.3, 'flipU': True},
             'sign05Fit': {'finish': 'sign', 'color': '#3e74a8', 'legend': [['FITNESS CLUB']], 'tile': 4.3, 'flipU': True},
             'sign05Blue': {'finish': 'sign', 'color': '#3f86b8'},
             'sign05Yellow': {'finish': 'sign', 'color': '#d9b43a'}}
    return {'basis': 'bath-1988-2025', 'note': 'Arcaded red-brick bath, eight bays toward the prospekt; dimensions estimated from photographs.',
            'palettes': {'2005': pal05, '2025': pal25}, 'parts': parts}


def offset(edge, s, d):
    a, b = FP[edge], FP[(edge+1) % len(FP)]
    n = L(edge)
    ux, uz = (b[0]-a[0])/n, (b[1]-a[1])/n
    # Edge 0 runs SW→NE; the outward (prospekt) side is to its left.
    nx, nz = -uz, ux
    return [round(a[0]+ux*s+nx*d, 2), round(a[1]+uz*s+nz*d, 2)]


def surroundings():
    n0 = L(0)
    note = 'Forecourt by era from Yandex panoramas 2010/2025; positions approximate.'
    spaces = [{'id': 'bath-forecourt-2025', 'name': 'Троицкие бани · площадь', 'style': 'grey-pavers', 'lift': .06,
               'points': [offset(0, -1.5, 0), offset(0, n0+1, 0), offset(0, n0+1, 11.5), offset(0, -1.5, 11.5)],
               'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note}]
    parking = [{'id': 'bath-front-parking-2005', 'name': 'Стоянка у бани', 'from': 2005, 'to': 2005, 'lift': .035,
                'points': [offset(0, 3, 7.6), offset(0, n0-2, 7.6), offset(0, n0-2, 14.2), offset(0, 3, 14.2)],
                'kerbs': [[0, 1]], 'rows': [{'start': offset(0, 4, 9.6), 'end': offset(0, n0-4, 9.6), 'inset': 0, 'count': 11}],
                'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Asphalt car park in front of the bath, 2010 panorama.'},
               {'id': 'bath-kerb-parking-2025', 'name': 'Парковка у бани', 'from': 2025, 'to': 2025, 'lift': .035,
                'points': [offset(0, 2, 11.5), offset(0, n0-3, 11.5), offset(0, n0-3, 14.2), offset(0, 2, 14.2)],
                'kerbs': [], 'rows': [{'start': offset(0, 3, 12.9), 'end': offset(0, n0-4, 12.9), 'inset': 0, 'count': 6}],
                'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Kerbside parking bays along the 2025 forecourt.'}]
    hedges = [{'id': 'bath-front-shrubs-2005-'+str(i), 'kind': 'shrubs', 'points': [offset(0, a, 6.3), offset(0, b, 6.3)], 'width': .9, 'height': .95,
               'from': 2005, 'to': 2005, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Round clipped shrubs on the lawn strip, 2010 panorama.'}
              for i, (a, b) in enumerate(((1.5, 15.5), (30, n0-2)))]
    trees = []
    for k in (1, 2, 6, 7):
        trees.append({'id': f'bath-young-tree-{k}', 'position': offset(0, k*n0/8, 7.2), 'height': 7.5, 'species': 'broadleaf', 'crownRadius': 1.3,
                      'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Young columnar trees of the 2025 forecourt.'})
    benches = []
    for i, s in enumerate((4.5, n0-5)):
        p = offset(0, s, 9.0)
        benches.append({'id': f'bath-round-bench-{i}', 'kind': 'round-bench', 'position': p, 'yaw': 0, 'width': 3.6,
                         'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Round wooden bench around a young tree.'})
        trees.append({'id': f'bath-bench-tree-{i}', 'position': p, 'height': 6.5, 'species': 'broadleaf', 'crownRadius': 1.4,
                      'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Tree inside the round bench.'})
    return spaces, parking, hedges, trees, benches


def main():
    m = model()
    bath = {
        'name': 'Троицкие бани',
        'completed': {'value': 1988, 'confidence': 'inferred', 'evidence': ['pastvu-bath-1980-2000'],
                      'note': 'Under construction in 1987–88 (PastVu 762485); its caption cites the opening on 1 Aug 1988. Forest on the site in 1980 (PastVu 1458494).'},
        'height': {'value': H, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Parapet about 11 m above the front pavement, measured on 2025 panoramas (±1 m).'},
        'verticalProfile': {'value': {'floorHeights': [5.2, 5.2], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, 'confidence': 'inferred', 'evidence': EV_PANO},
        'wallFinishes': {'value': [{'from': 2005, 'edges': list(range(12)), 'finish': 'brick', 'color': '#b4553a'}], 'confidence': 'inferred', 'evidence': EV},
        'appearance': {'value': {'from': 2005, 'facadeColor': '#b4553a', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 2.1, 'balconyDepth': .7, 'blankEdges': []},
                       'confidence': 'inferred', 'evidence': EV},
        'civic': {'value': {'from': 2005, 'kind': 'bathhouse', 'glazedEdges': [], 'blankEdges': [0, 9, 10, 11], 'frameColor': '#3b302b',
                            'rows': [{'center': 2.6, 'height': 1.6}, {'center': 7.2, 'height': 1.7}],
                            'faces': [{'edge': e, 'bays': max(1, round(L(e)/4.5)), 'windowWidth': .9} for e in range(1, 9)]},
                  'confidence': 'inferred', 'evidence': EV,
                  'note': 'Eight arcaded bays with segmental lunettes face the prospekt (edge 0), three on the west end (edge 11); plain brick with narrow two-tier windows elsewhere.'},
        'entrances': {'value': [], 'confidence': 'inferred', 'evidence': EV, 'note': 'Stairs, doors and the ramp are part of the era model.'},
        'eraModel': {'value': m, 'confidence': 'inferred', 'evidence': EV,
                     'note': '2005 shows the 2010 panorama state (glazed bays, lattice boards, flower tubs, pharmacy canopy). 1988–2000 the bays were open arcades; the infill date is unknown.'},
        'presence': {'value': 'Absent in 1985 (forest on the site); present from 1988.', 'confidence': 'inferred', 'evidence': ['pastvu-bath-1980-2000']},
    }
    row = {'name': None,
           'presence': {'value': 'Market pavilion row, not the bath. Present by 1998 (PastVu 1613570/1613571).', 'confidence': 'inferred', 'evidence': ['pastvu-bath-1980-2000']}}
    spaces, parking, hedges, trees, benches = surroundings()
    out = {'note': 'City bath by era (scripts/generators/bathhouse.py).', 'buildings': {BID: bath, ROW: row},
           'spaces': spaces, 'parkingAreas': parking, 'hedges': hedges, 'trees': trees, 'landmarks': benches}
    (ROOT/'data/overrides/bathhouse.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(m['parts']))


if __name__ == '__main__':
    main()
