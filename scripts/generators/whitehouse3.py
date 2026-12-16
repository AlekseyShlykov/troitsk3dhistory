"""«Белый дом», Юбилейная 3 (OSM way 27950159): исполком / administration and
Сквер Дружбы by era. Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 663307 (1977), 1227164 (1979), 660135 (1975–85), 1558184 (1981–82),
  664981 (1986–87), 1298724 (1988); 1066781/1066782 (1995–2000), 1613574,
  1572067, 1641425 (1998), 1560395 (1999), 1593946/1593962 (1998–99);
  territory 1318451, 616054/616055, 1318448, 1317495.
* Yandex panoramas 2010, 2012, 2015, 2018, 2021, 2024, 2025 (about 20 positions).
Only 6 photographs show the building in the 1985 era. Shallow gable roof,
5 + stair bay + 5 + stair bay + 5 windows on the long sides; rendered and
whitewashed until the 2012–15 tile recladding. Dimensions estimated.
Writes data/overrides/whitehouse3.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, column, era_presentations, pane, rect, reference_building, unit

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-27950159'
EV = ['pastvu-whitehouse-1975-2000', 'whitehouse-panoramas-2010-2025']
EV_PV = ['pastvu-whitehouse-1975-2000']
EV_PANO = ['whitehouse-panoramas-2010-2025']
PL, FH, H, RISE = .9, 3.3, 14.4, 1.8
OLD = [1985, 2005]
LATE = [2005, 2025]
BAYS = (18.45, 36.45)
SQUARE = (546.5, 525.5)


def columns():
    return [3.65+2.9*k for k in range(5)]+[21.65+2.9*k for k in range(5)]+[39.65+2.9*k for k in range(5)]


def rows():
    return [[round(PL+k*FH+.9, 2), round(PL+k*FH+2.5, 2)] for k in range(4)]


def flag(edge, s, d, y, eras, along='s', w=1.5, h=1.0):
    """Hanging flag: white/blue/red bands (red only for 1985)."""
    out = []
    span = lambda a, b: ([s, s+w], [d-.02, d+.02]) if along == 's' else ([s-.02, s+.02], [d, d+w])
    S, D = span(0, 0)
    if eras == [1985]:
        return [box(edge, S, D, [y-h, y], 'flagRed', eras)]
    for k, m in enumerate(('flagRed', 'flagBlue', 'flagWhite')):
        out.append(box(edge, S, D, [round(y-h+k*h/3, 3), round(y-h+(k+1)*h/3, 3)], m, eras))
    return out


def model(F):
    p = []
    L0, L2 = F.length(0), F.length(2)
    c2 = F.local(2, (585.0, 489.0))[0]
    # Long sides: e0 (NW) as observed, e2 (SE) mirrored (inferred).
    for k, y in enumerate(rows()):
        for c in columns():
            p.append(pane(0, [c-.82, c+.82], y, 2))
            s = L2-c
            if k == 0 and abs(s-c2) < 3.6:
                continue
            p.append(pane(2, [s-.82, s+.82], y, 2))
    # Stair bays on e0: shallow projection, landing windows half a storey up, doors under flat canopies.
    for c in BAYS:
        p += [box(0, [c-1.75, c+1.75], [0, .25], [0, H], 'bay'),
              pane(0, [c-.8, c+.8], [.2, 2.45], 2, d=.33, glass='door'),
              box(0, [c-1.2, c+1.2], [.25, 1.3], [0, .15], 'stone', walk=True),
              box(0, [c-1.6, c+1.6], [.25, 1.6], [2.7, 2.88], 'canopy', OLD),
              box(0, [c-1.8, c+1.8], [.25, 1.75], [3.0, 3.12], 'metalCanopy', [2025]),
              column(0, c+1.65, 1.6, 3.0, .06, 'post', [2025]),
              column(0, c-1.45, 1.45, 2.7, .05, 'post', [2005]), column(0, c+1.45, 1.45, 2.7, .05, 'post', [2005])]
        for k in range(3):
            y0 = PL+1.65+.6+k*FH
            p.append(pane(0, [c-.75, c+.75], [round(y0, 2), round(y0+1.9, 2)], 2, d=.33))
        p.append(box(0, [c-1.5, c+1.5], [-5.0, -1.5], [H-.3, H+2.0], 'roofBox'))
    # Ends: single – triple – single.
    for e in (1, 3):
        for k, y in enumerate(rows()):
            for c, w in ((2.8, 1.5), (7.7, 2.7), (12.6, 1.5)):
                if k == 0 and c == 7.7:
                    continue
                p.append(pane(e, [c-w/2, c+w/2], y, 3 if w > 2 else 2))
    p += [pane(3, [7.7-1.35, 7.7+1.35], rows()[0], 3, eras=LATE),
          pane(3, [7.0, 8.4], [.2, 2.45], 2, glass='door', eras=[1985]), box(3, [6.3, 9.1], [0, 1.4], [2.7, 2.88], 'canopy', [1985]),
          pane(1, [7.0, 8.4], [.2, 2.45], 2, glass='door'), box(1, [6.3, 9.1], [0, 1.4], [2.7, 2.88], 'canopy', OLD),
          box(1, [6.0, 9.4], [0, 1.45], [2.85, 2.97], 'metalCanopy', [2025]),
          # Basement stair box with a sloping metal cover on the NE end.
          box(3, [3.5, 9.5], [0, 1.5], [0, 1.0], 'metalCover', LATE),
          {'kind': 'beam', 'edge': 3, 'from': [3.5, 1.5, 1.0], 'to': [9.5, 1.5, 1.0], 'w': .08, 'h': .08, 'mat': 'metalCover', 'eras': LATE}]
    # 2025 flags on wall brackets at the NE end.
    for s, eras in ((2.2, [2025]),):
        p.append({'kind': 'beam', 'edge': 3, 'from': [s, 0, 4.0], 'to': [s, 1.9, 5.3], 'w': .05, 'h': .05, 'mat': 'pole', 'eras': eras})
        p += flag(3, s, .35, 5.2, eras, along='d', w=1.35, h=.9)
    p += [{'kind': 'beam', 'edge': 3, 'from': [3.6, 0, 4.0], 'to': [3.6, 1.9, 5.3], 'w': .05, 'h': .05, 'mat': 'pole', 'eras': [2025]},
          box(3, [3.58, 3.62], [.35, 1.7], [4.3, 5.2], 'flagMoscow', [2025])]
    # SE main entrance: granite steps, canopy on two round columns, glazed vestibule (1998–99 photos).
    p += [box(2, [c2-2.25, c2+2.25], [0, 3.2], [0, 1.2], 'granite', LATE, walk=True, solid=True),
          {'kind': 'stairs', 'edge': 2, 'axis': 'd', 'run': [round(3.2+7*.3, 2), 3.2], 'across': [round(c2-2.25, 2), round(c2+2.25, 2)], 'top': 1.2, 'steps': 7, 'mat': 'granite', 'eras': LATE},
          box(2, [c2-3.0, c2+3.0], [0, 3.0], [3.3, 3.5], 'canopyWhite', LATE),
          column(2, c2-2.6, 2.7, 3.3, .2, 'canopyWhite', LATE), column(2, c2+2.6, 2.7, 3.3, .2, 'canopyWhite', LATE),
          box(2, [c2-1.75, c2+1.75], [0, 1.6], [1.2, 3.3], 'vestibule', LATE, solid=True),
          pane(2, [c2-1.0, c2+1.0], [.2, 2.5], 2, glass='door', eras=[1985]), box(2, [c2-2.0, c2+2.0], [0, 1.8], [2.8, 2.98], 'canopy', [1985])]
    for q in (c2-2.05, c2+2.05, c2):
        p.append({'kind': 'rail', 'edge': 2, 'points': [[round(q, 2), 5.5, {'ground': 0}], [round(q, 2), 3.2, 1.2], [round(q, 2), 1.7, 1.2]], 'mat': 'rail', 'heights': [.9], 'post': 1.2, 'eras': LATE})
    # Plinth.
    for e in range(4):
        p.append(box(e, [0, F.length(e)], [0, .05], [0, PL], 'plinth'))
    # Shallow gable roof, ridge along the slab; gable infill at both ends.
    p.append({'kind': 'gable', 'edge': 0, 's': [0, round(L0, 3)], 'd': [-15.4, 0], 'y': H, 'rise': RISE, 'overhang': .35, 'mat': 'roof'})
    for e, mat in ((3, 'gableNE'), (1, 'gableSW')):
        L = F.length(e)
        p.append({'kind': 'profile-wall', 'edge': e, 'outline': [[0, H], [round(L, 3), H], [round(L/2, 3), H+RISE]], 'd': [-.3, 0], 'mat': mat})
    # Roof flag pole.
    s, d = F.local(0, (574.5, 488.5))
    p.append(column(0, round(s, 2), round(d, 2), H+RISE+4.5, .05, 'pole'))
    p += flag(0, round(s+.07, 2), round(d, 2), H+RISE+4.4, [1985])+flag(0, round(s+.07, 2), round(d, 2), H+RISE+4.4, LATE)
    base = {'bay': {'finish': 'paint', 'color': '#e4e2d9'}, 'gableNE': {'finish': 'brick', 'color': '#b07c5e'}, 'gableSW': {'finish': 'paint', 'color': '#e4e2d9'},
            'plinth': {'finish': 'concrete', 'color': '#6e6e68'}, 'roof': {'finish': 'metal', 'color': '#55595b'}, 'roofBox': {'finish': 'paint', 'color': '#d9d7ce'},
            'glass': {'finish': 'glass', 'color': '#3d474b'}, 'frame': {'finish': 'paint', 'color': '#e3e0d6'}, 'door': {'finish': 'paint', 'color': '#5b4636'},
            'stone': {'finish': 'concrete', 'color': '#a6a29a'}, 'canopy': {'finish': 'concrete', 'color': '#dcdad2'}, 'post': {'finish': 'metal', 'color': '#6f7375'},
            'pole': {'finish': 'metal', 'color': '#c9cbcc'}, 'flagRed': {'finish': 'paint', 'color': '#c32630'}}
    pal05 = {**base, 'bay': {'finish': 'paint', 'color': '#e8e7e0'}, 'gableNE': {'finish': 'paint', 'color': '#e8e7e0'}, 'gableSW': {'finish': 'paint', 'color': '#e8e7e0'},
             'plinth': {'finish': 'concrete', 'color': '#5c6163'}, 'roof': {'finish': 'metal', 'color': '#8d9294'}, 'frame': {'finish': 'paint', 'color': '#f4f4f1'},
             'door': {'finish': 'glass', 'color': '#4c585c'}, 'metalCover': {'finish': 'metal', 'color': '#7e8486'},
             'granite': {'finish': 'stone', 'color': '#8b8a87'}, 'canopyWhite': {'finish': 'paint', 'color': '#f0efea'},
             'vestibule': {'finish': 'glass', 'color': '#5f7179'}, 'rail': {'finish': 'metal', 'color': '#c3c6c7'},
             'flagBlue': {'finish': 'paint', 'color': '#2756a8'}, 'flagWhite': {'finish': 'paint', 'color': '#f4f4f2'}}
    pal25 = {**pal05, 'bay': {'finish': 'paint', 'color': '#d6d0c3'}, 'gableNE': {'finish': 'paint', 'color': '#d6d0c3'}, 'gableSW': {'finish': 'paint', 'color': '#d6d0c3'},
             'plinth': {'finish': 'stone', 'color': '#5e6366'}, 'metalCanopy': {'finish': 'metal', 'color': '#8a8f92'},
             'flagMoscow': {'finish': 'paint', 'color': '#b5262d'}}
    return {'basis': 'whitehouse-1975-2025', 'note': 'Shallow gable roof, two NW stair bays with canopies, SE granite porch (1998–99) and NE end details by era.',
            'palettes': {'1985': base, '2005': pal05, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Исполком (горисполком) by the 1977–88 photo captions, «Белый дом» in 1986–87; city administration and Дума from the 1990s. '
            'Standing by 1977 (PastVu 663307); build year unknown, probably early to mid 1970s. Re-clad in tiles between the 2012 and 2015 panoramas.')
    fin = [{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'paint', 'color': '#d6d0c3'},
           {'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'stucco', 'color': '#e8e7e0'},
           {'from': 1985, 'edges': [0, 1, 2, 3], 'finish': 'stucco', 'color': '#e4e2d9'}]
    return {
        'name': 'Администрация города Троицка («Белый дом»)', 'address': 'Юбилейная улица, 3',
        'completed': attr(None, EV_PV, 'Unknown; standing by 1977, probably early to mid 1970s.', 'unknown'),
        'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
        'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Six dated photographs 1977–1988 show the building.'},
                            {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'PastVu 1995–2000 and the 2010/2012 panoramas (owner rule: 2010 stands for 2005).'}],
        'floors': attr(4, EV, 'Four storeys over a low semi-basement plinth.'),
        'height': attr(H, EV, 'Eave about 14.4 m; ridge about 1.8 m higher. Estimated from tiles and storeys.'),
        'verticalProfile': attr({'floorHeights': [FH]*4, 'plinth': PL, 'roofSlab': .25, 'technicalHeight': 0}, EV),
        'facade': attr('paint', EV, 'Lime render / white paint until the 2012–15 tile recladding.'),
        'appearance': attr(look('#d6d0c3', '#5e6366'), EV),
        'architecture': attr({'facadeColor': '#d6d0c3', 'bayWidth': 2.9}, EV),
        'wallFinishes': attr(fin, EV, 'Newest first. Render #e4e2d9 (1985), white #e8e7e0 (1998–2012), tiles #d6d0c3 (2015–2025).'),
        'facadeWindows': attr([], EV, 'Openings authored in the era model: 5 + bay + 5 + bay + 5 on the long sides, single–triple–single on the ends.'),
        'entrances': attr([], EV, 'Doors, porches and canopies are part of the era model.'),
        'eraModel': attr(model(F), EV),
        'presentationPeriods': era_presentations(fin, EV, 'Render and white paint before the 2012–15 recladding (PastVu 1977–2000, panoramas 2010/2012).', observed={1985: 1986, 2005: 2010},
                                              extra={y: {'appearance': attr(look(c, pl), EV), 'architecture': attr({'facadeColor': c, 'bayWidth': 2.9}, EV)}
                                                     for y, c, pl in ((1985, '#e4e2d9', '#6e6e68'), (2005, '#e8e7e0', '#5c6163'))}),
    }


def square():
    out = {'buildings': {}, 'spaces': [], 'landmarks': [], 'objects': []}
    ring = lambda r, n: [[round(SQUARE[0]+r*math.cos(2*math.pi*k/n), 2), round(SQUARE[1]+r*math.sin(2*math.pi*k/n), 2)] for k in range(n)]
    out['spaces'].append({'id': 'druzhba-square-pavers', 'name': 'Сквер Дружбы · мощение', 'style': 'grey-pavers', 'lift': .04, 'from': 2005, 'to': 2025, 'points': ring(10.3, 20),
                          'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Paver plaza inside the ring path (2010–2025 panoramas); 1985 was lawn with slab paths.'})
    out['landmarks'].append({'id': 'druzhba-flowerbed', 'kind': 'planter', 'points': ring(4.0, 14), 'position': [SQUARE[0]+4.0, SQUARE[1]], 'height': .45, 'from': 2005, 'to': 2025,
                             'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Round flower bed about 8 m across in the centre of the square (2010–2025 panoramas).'})
    for k in range(6):
        a = 2*math.pi*(k+.5)/6
        out['objects'].append({'id': f'druzhba-bench-{k}', 'kind': 'bench', 'position': [round(SQUARE[0]+12.9*math.cos(a), 2), round(SQUARE[1]+12.9*math.sin(a), 2)],
                               'yaw': round(-a+math.pi/2, 3), 'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO,
                               'note': 'Benches with timber seats on concrete blocks round the ring (2015–2025 panoramas).'})
    # Arch monument on the west edge: white parabolic arch with a blue oval mosaic panel.
    u = unit(SQUARE, (534.0, 523.0))
    c = (SQUARE[0]+u[0]*14.0, SQUARE[1]+u[1]*14.0)
    fp = rect(c, u, .35, .35)
    F = Frame(fp)
    s0 = .35
    dc = F.local(0, c)[1]
    parts = []
    pts = [(dc+2.4*t, 5.5*(1-t*t)) for t in [k/5-1 for k in range(11)]]
    for (d0, y0), (d1, y1) in zip(pts, pts[1:]):
        parts.append({'kind': 'beam', 'edge': 0, 'from': [s0, round(d0, 3), round(y0, 3)], 'to': [s0, round(d1, 3), round(y1, 3)], 'w': .22, 'h': .22, 'mat': 'arch'})
    parts += [box(0, [s0-.06, s0+.06], [dc-1.5, dc+1.5], [2.6, 4.1], 'mosaic'), box(0, [s0-.2, s0+.2], [dc-.2, dc+.2], [5.45, 5.85], 'arch')]
    note = 'Arch monument on Сквер Дружбы (2010–2025 panoramas, position triangulated ±3 m); probably «Дружба без границ» (unverified).'
    out['buildings']['reference-druzhba-arch'] = reference_building(
        'reference-druzhba-arch', 'Сквер Дружбы · арка', fp, 'utility', 1, .3, [2005, 2025], note, EV_PANO,
        {'lowRise': attr({'kind': 'utility', 'wallColor': '#cfcfc8', 'roofColor': '#bdbdb6', 'roofHeight': .05}, EV_PANO, note),
         'eraModel': attr({'basis': 'druzhba-arch', 'note': note, 'palettes': {'2025': {'arch': {'finish': 'paint', 'color': '#f1f1ec'}, 'mosaic': {'finish': 'paint', 'color': '#2f63b0'}}},
                           'parts': parts}, EV_PANO)})
    return out


def grounds(F, roads):
    out = {'hedges': [], 'trees': [], 'parkingAreas': []}
    for i, pts in enumerate((((579.8, 510.1), (570.5, 498.9)), ((567.0, 494.7), (560.0, 486.2)), ((556.5, 481.9), (547.3, 470.8)))):
        out['hedges'].append({'id': f'whitehouse-hedge-{i}', 'points': [list(p) for p in pts], 'kind': 'hedge', 'width': 1.0, 'height': 1.3, 'from': 2005, 'to': 2025,
                              'confidence': 'inferred', 'evidence': EV, 'note': 'Clipped hedge about 2 m off the NW facade, broken at the stair bays (1995–2000 photo, 2010/2025 panoramas).'})

    def tree(id, pt, h, r, f, t, note, sp='spruce', ev=EV):
        out['trees'].append({'id': id, 'position': [round(pt[0], 2), round(pt[1], 2)], 'height': h, 'species': sp, 'crownRadius': r, 'from': f, 'to': t,
                             'confidence': 'inferred', 'evidence': list(ev), 'note': note})
    c2 = F.local(2, (585.0, 489.0))[0]
    L2 = F.length(2)
    k = 0
    for s in [2.5+3.84*j for j in range(14)]:
        if abs(s-c2) < 4.0 or s > L2-1:
            continue
        pt = F.at(2, s, 2.8)
        tree(f'whitehouse-thuja-young-{k}', pt, 2.5, .6, 1985, 1985, 'Young columnar conifers along the SE facade (1975–85 photo).', ev=EV_PV)
        tree(f'whitehouse-thuja-{k}', pt, 6.5, .9, 2005, 2005, 'Columnar thujas about 6–7 m by the entrance (1998 photos).', ev=EV_PV)
        tree(f'whitehouse-thuja-tall-{k}', pt, 12.0, 1.4, 2025, 2025, 'Thuja row 10–13 m hiding the SE facade (2025 panoramas).', ev=EV_PANO)
        k += 1
    for i, pt in enumerate(((533.0, 449.0), (539.0, 446.0), (545.0, 441.0))):
        tree(f'whitehouse-spruce-{i}', pt, 14.0, 2.6, 2005, 2005, 'Spruces SW of the building (inferred from the 2025 size).')
        tree(f'whitehouse-spruce-tall-{i}', pt, 20.0, 3.2, 2025, 2025, 'Mature Norway spruces SW of the building (2025 panoramas).', ev=EV_PANO)
    # Angled parking along the far kerb of the NW service road.
    road = next(r for r in roads if r['id'] == 'osm-way-27945836')
    d_road = F.local(0, road['points'][0])[1]
    a, b = 4.0, 44.0
    pts = [F.at(0, a, d_road+2.4), F.at(0, b, d_road+2.4), F.at(0, b, d_road+7.4), F.at(0, a, d_road+7.4)]
    out['parkingAreas'].append({'id': 'whitehouse-parking', 'name': 'Парковка у администрации', 'style': 'asphalt', 'from': 2005, 'to': 2025, 'lift': .035, 'points': pts,
                                'kerbs': [], 'rows': [{'start': F.at(0, a+1, d_road+2.6), 'end': F.at(0, b-1, d_road+2.6), 'inset': 0, 'count': 15}],
                                'confidence': 'inferred', 'evidence': EV, 'note': 'Angled bays along the NW kerb of the service road (1998 photos, 2010–2025 panoramas, aerial).'})
    return out


def look(color, plinth):
    return {'from': 1985, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
            'blankEdges': [], 'plinthHeight': PL, 'plinthColor': plinth}


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    sq = square()
    g = grounds(F, w['roads'])
    out = {'note': '«Белый дом» and Сквер Дружбы by era (scripts/generators/whitehouse3.py).',
           'buildings': {BID: building(F), **sq['buildings']}, 'spaces': sq['spaces'], 'landmarks': sq['landmarks'], 'objects': sq['objects'], **g}
    (ROOT/'data/overrides/whitehouse3.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'trees', len(g['trees']), 'road d', round(F.local(0, next(r for r in w['roads'] if r['id'] == 'osm-way-27945836')['points'][0])[1], 1))


if __name__ == '__main__':
    main()
