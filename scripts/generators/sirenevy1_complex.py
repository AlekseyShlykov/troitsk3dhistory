"""Сиреневый бульвар 1, 1с1, 1В, 1Б and their surroundings by era. Owner request 2026-12-16.

Identities (Yandex geocoder, OSM, photographs; positions in local metres):
* osm-way-41902202 — Сиреневый 1, the former Дом учёных (buff silicate brick, standing by 1977–80,
  PastVu 665546 / 1236423); the through-passage and west terrace stay in central_square.py.
* osm-way-258625152 — Сиреневый 1, today «Перекрёсток» (OSM tags it 1А). In 1984–1999 a ONE-storey
  «ПРОДУКТЫ» / later ТЦ «Экотехнополис» (PastVu 605064 1984, 786933 1986, 1460880 1988, 625839 1989,
  1558104 1998, 1555353 1999). By May 2010 two storeys with a barrel roof («Самохвал», «Копейка»).
  The rebuild date between June 1999 and May 2010 is unknown; following the project rule the 2010
  panorama stands for 2005.
* osm-way-522931669 — 1с1: absent 1982 (665515) and 1999 (1066779), present 2010–2012.
* osm-way-41902204 — the north block of 1 (cream brick, 1982).
* reference-sirenevy1-south-annex — 1В: absent May 2010 (shed and HVAC rack in a walled yard), present
  June 2015 (central28.py carries the building itself).
* osm-way-1067987564 — 1Б: absent 2010 (a small red-roofed pavilion), present 2015.

Everything is estimated from photographs, panoramas and imagery (reference only, nothing
redistributed); nothing is surveyed. Writes data/overrides/sirenevy1-complex.json.
"""
import json
import math
import random
from pathlib import Path

from era_parts import Frame, attr, box, era_presentations, legend, reference_building, rect, sign

ROOT = Path(__file__).resolve().parents[2]
EV_PV = ['pastvu-sirenevy1-1977-2000']
EV_PANO = ['sirenevy1-panoramas-2010-2025']
EV = EV_PV+EV_PANO
SHOP = 'osm-way-258625152'
HALL = 'osm-way-41902202'
NORTH = 'osm-way-41902204'
C1 = 'osm-way-522931669'
B1 = 'osm-way-1067987564'


def fp(world, bid):
    return next(b for b in world['buildings'] if b['id'] == bid)['footprint']


def finishes(edges, colors):
    """wallFinishes newest first (the renderer takes the first entry with from <= year)."""
    out = [{'from': y, 'edges': edges, 'finish': 'brick', 'color': c} for y, c in colors.items()]
    return sorted(out, key=lambda f: -f['from'])


def shop(F):
    """One-storey «Продукты» (1985) → two-storey barrel-roofed shopping hall (2005 ochre, 2025 Перекрёсток)."""
    n0, n1 = F.length(0), F.length(1)
    note85 = ('One-storey self-service food shop «ПРОДУКТЫ»: buff brick, flat roof with mushroom vents, full-height shop windows '
              'and a light sign band toward the square (PastVu 605064 1984, 786933 1986, 1460880 1988, 625839 1989). '
              'Still one storey as ТЦ «Экотехнополис» in 1997–99 (1594034, 1558104, 1555353). Height about 4.8 m, estimated.')
    vents = [box(0, [s-.35, s+.35], [d-.35, d+.35], [4.8, 5.3], 'vent') for s in (6.0, 16.0, 26.0) for d in (-9.0, -26.0)]
    vents += [box(0, [s-.55, s+.55], [d-.55, d+.55], [5.3, 5.45], 'vent') for s in (6.0, 16.0, 26.0) for d in (-9.0, -26.0)]
    model85 = {'basis': 'sirenevy1-produkty-1985', 'note': note85,
               'palettes': {'1985': {'sign': legend('#e4e6e2', 'ПРОДУКТЫ', 14.0, ink='#2c3f86'), 'vent': {'finish': 'metal', 'color': '#8b8d8a'},
                                     'band': {'finish': 'paint', 'color': '#dedfdb'}}},
               'parts': [box(0, [.3, n0-.3], [0, .12], [3.55, 4.75], 'band'), sign(0, n0/2, 14.0, 3.5, 'sign', d=.18)] + vents}
    civic85 = {'kind': 'centre', 'from': 1985, 'glazedEdges': [], 'frameColor': '#cfd0cb', 'blankEdges': [3],
               'rows': [{'center': 1.75, 'height': 2.7}],
               'faces': [{'edge': 0, 'bays': 7, 'windowWidth': 3.6}, {'edge': 1, 'bays': 9, 'windowWidth': 3.5},
                         {'edge': 2, 'bays': 4, 'windowWidth': 2.4, 'rows': [{'center': 1.6, 'height': 1.4}]}]}
    pres85 = {'floors': attr(1, EV_PV, note85), 'height': attr(4.8, EV_PV, note85), 'facade': attr('brick', EV_PV),
              'verticalProfile': attr({'floorHeights': [4.2], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, EV_PV, note85),
              'appearance': attr({'from': 1985, 'facadeColor': '#d9c99f', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV_PV),
              'civic': attr(civic85, EV_PV, note85), 'eraModel': attr(model85, EV_PV, note85)}
    fin = [{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'metal', 'color': '#e3d48f'},
           {'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'stucco', 'color': '#d9b26a'},
           {'from': 1985, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#d9c99f'}]
    # Bodies are built with the 2025 model year, so the 2005 form (no curved glazed bow toward the square,
    # which is only documented in 2019–25) is carried by the presentation as its own civic spec.
    modern = json.loads((ROOT/'data/overrides/yubileynaya.json').read_text())['buildings'][SHOP]['civic']['value']
    civic05 = {k: v for k, v in modern.items() if k != 'vault'}
    civic05.update({'from': 1985, 'blankEdges': [2], 'frameColor': '#b8452f',
                    'faces': modern['faces']+[{'edge': 0, 'bays': 8, 'windowWidth': 2.4, 'rows': [{'center': 2.0, 'height': 2.4}, {'center': 5.0, 'height': 1.5}]}]})
    note05 = 'Ochre render, red frames and fins in the May 2010 panorama (standing for 2005); no curved glazed bow before the 2019–25 views.'
    pres = era_presentations(fin, EV, 'Buff brick 1984–99; ochre render with red fins in the May 2010 panorama (standing for 2005).',
                             years=(1985, 2005), extra={1985: pres85, 2005: {'civic': attr(civic05, EV_PANO, note05)}}, observed={1985: 1986, 2005: 2010})
    # 2005 (May 2010 panorama): ochre render, green bands and tall red «Λ» fins on the east (parking) front.
    fins = []
    for k in range(7):
        s = 3.0+k*(n1-6.0)/6
        fins += [box(1, [s-.18, s+.18], [0, .55], [3.2, 9.2], 'fin', [2005]), box(1, [s-.6, s+.6], [0, .7], [0, 3.2], 'pier', [2005, 2025])]
    model = {'basis': 'sirenevy1-mall-2005-2025', 'note': 'Red fins (2010) and pale piers along the east front; green trim band from 2010.',
             'palettes': {'2005': {'fin': {'finish': 'paint', 'color': '#b8452f'}, 'pier': {'finish': 'stucco', 'color': '#e2c98a'},
                                   'trim': {'finish': 'paint', 'color': '#4d7a4c'}},
                          '2025': {'pier': {'finish': 'metal', 'color': '#e3d48f'}, 'trim': {'finish': 'paint', 'color': '#3f8a4c'}}},
             'parts': fins + [box(1, [0, n1], [0, .3], [7.1, 7.5], 'trim', [2005, 2025]), box(0, [0, n0], [0, .3], [7.1, 7.5], 'trim', [2005, 2025])]}
    return {'address': 'Сиреневый бульвар, 1', 'name': '«Продукты» / торговый корпус Сиреневого бульвара, 1',
            'facade': attr('brick', EV), 'wallFinishes': attr(fin, EV, 'Colours from 1984–99 photos (buff brick), the 2010 panorama (ochre render) and 2019–25 panoramas (pale-yellow panels).'),
            'presentationPeriods': pres, 'eraModel': attr(model, EV_PANO)}


def hall_finishes():
    note = ('Buff-yellow silicate brick with white deep window frames: paler in 1977–91 photos (PastVu 665546, 1236423, 1460880), '
            'warmer in 2012 and 2019–25 panoramas. Shade estimated.')
    fin = finishes(list(range(10)), {1985: '#d6c08c', 2005: '#cfa46a', 2025: '#c9964f'})
    return {'name': 'Дом учёных (до 2007) · Сиреневый бульвар, 1',
            'wallFinishes': attr(fin, EV, note), 'presentationPeriods': era_presentations(fin, EV, note, observed={1985: 1988, 2005: 2012}),
            'appearance': attr({'from': 1985, 'facadeColor': '#d6c08c', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV, note)}


def north_block(F):
    """North block: cream brick (1982); 2005/2025 raised east terrace with grey-brick retaining wall and steps."""
    n = F.length(1)
    note = ('East front toward the square: terrace about 0.8 m high behind a grey-brick retaining wall with a central flight of steps '
            'and a pipe railing (2012 and 2019–25 panoramas). Not seen in the 1980s photographs; length and position estimated.')
    e = [2005, 2025]
    parts = [box(1, [3.0, n-3.0], [0, 3.0], [0, .8], 'paving', e, walk=True),
             box(1, [3.0, 22.0], [3.0, 3.35], [-.2, .95], 'retaining', e, solid=True), box(1, [26.0, n-3.0], [3.0, 3.35], [-.2, .95], 'retaining', e, solid=True),
             box(1, [2.65, 3.0], [0, 3.35], [-.2, .95], 'retaining', e, solid=True), box(1, [n-3.0, n-2.65], [0, 3.35], [-.2, .95], 'retaining', e, solid=True),
             {'kind': 'stairs', 'edge': 1, 'axis': 'd', 'run': [round(3.0+5*.32, 3), 3.0], 'across': [22.0, 26.0], 'top': .8, 'steps': 5, 'mat': 'paving', 'eras': e},
             {'kind': 'rail', 'edge': 1, 'points': [[3.2, 3.15, .95], [21.8, 3.15, .95]], 'mat': 'rail', 'heights': [.85], 'post': 2.0, 'eras': e},
             {'kind': 'rail', 'edge': 1, 'points': [[26.2, 3.15, .95], [n-3.2, 3.15, .95]], 'mat': 'rail', 'heights': [.85], 'post': 2.0, 'eras': e}]
    pal = {'paving': {'finish': 'concrete', 'color': '#b7b2a7'}, 'retaining': {'finish': 'brick', 'color': '#8f8c86'}, 'rail': {'finish': 'paint', 'color': '#7d807c'}}
    fin_note = 'Cream-yellow brick in 1982 (PastVu 665515); 2005/2025 as in the 2012 and 2019–25 panoramas.'
    fin = finishes([0, 1, 2, 3], {1985: '#e2cf98', 2005: '#cdb07a', 2025: '#b28a60'})
    return {'wallFinishes': attr(fin, EV, fin_note), 'presentationPeriods': era_presentations(fin, EV, fin_note, observed={1985: 1982, 2005: 2012}),
            'eraModel': attr({'basis': 'sirenevy1-north-terrace', 'note': note, 'palettes': {'2005': pal, '2025': {**pal, 'rail': {'finish': 'paint', 'color': '#2f7d78'}}}, 'parts': parts}, EV_PANO, note)}


def one_c1(F):
    """1с1: yellow brick, brown band on the rounded corner; steel stair on the west gable (2019–25)."""
    n = F.length(0)
    note = 'Yellow facing brick with a brown band, rounded south-east corner (2012, 2019–25 panoramas). External brown steel stair on the west front seen 2019–25.'
    parts = [{'kind': 'stairs', 'edge': 0, 'axis': 's', 'run': [1.0, 7.4], 'across': [.2, 1.5], 'top': 3.6, 'steps': 18, 'mat': 'steel', 'eras': [2025]},
             box(0, [7.4, 10.4], [.2, 1.5], [3.45, 3.6], 'steel', [2025], walk=True),
             {'kind': 'rail', 'edge': 0, 'points': [[1.0, 1.45, 0], [7.4, 1.45, 3.6], [10.4, 1.45, 3.6], [10.4, .2, 3.6]], 'mat': 'steel', 'heights': [.95], 'post': 1.6, 'eras': [2025]}]
    pal = {'steel': {'finish': 'metal', 'color': '#5b3a2c'}}
    fin = finishes(list(range(17)), {2005: '#d9a75a', 2025: '#d4a057'})
    return {'wallFinishes': attr(fin, EV_PANO, note), 'presentationPeriods': era_presentations(fin, EV_PANO, note, years=(2005,), observed={2005: 2012}),
            'eraModel': attr({'basis': 'sirenevy1c1-stair', 'note': note, 'palettes': {'2025': pal}, 'parts': parts}, EV_PANO, note)}


def one_b(F):
    note = ('Сиреневый 1Б: three storeys of yellow facing brick with brown bands, rounded corner and overhanging roof, external steel stair '
            '(2015–2025 panoramas). Absent in May 2010 (a small red-roofed pavilion stood nearby).')
    return {'facade': attr('brick', EV_PANO, note), 'floors': attr(3, EV_PANO, note), 'height': attr(11.0, EV_PANO, note),
            'verticalProfile': attr({'floorHeights': [3.5, 3.3, 3.3], 'plinth': .3, 'roofSlab': .3, 'technicalHeight': .3}, EV_PANO, note),
            'wallFinishes': attr([{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#e0a656'}], EV_PANO, note),
            'appearance': attr({'from': 2025, 'facadeColor': '#e0a656', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV_PANO, note),
            'civic': attr({'kind': 'centre', 'from': 2025, 'glazedEdges': [], 'frameColor': '#6b4a35', 'bayWidth': 2.8,
                           'rows': [{'center': 1.8, 'height': 2.0}, {'center': 5.1, 'height': 1.6}, {'center': 8.4, 'height': 1.6}]}, EV_PANO, note),
            'eraModel': attr({'basis': 'sirenevy1b', 'note': note, 'palettes': {'2025': {'band': {'finish': 'brick', 'color': '#7a4632'}, 'steel': {'finish': 'metal', 'color': '#4b4f4c'}}},
                              'parts': [box(e, [0, F.length(e)], [0, .05], list(y), 'band') for e in range(4) for y in ((3.55, 3.85), (6.85, 7.15), (10.1, 11.0))]
                              + [{'kind': 'stairs', 'edge': 1, 'axis': 's', 'run': [2.0, 9.0], 'across': [.2, 1.4], 'top': 3.8, 'steps': 19, 'mat': 'steel'},
                                 box(1, [9.0, 11.5], [.2, 1.4], [3.65, 3.8], 'steel', walk=True)]}, EV_PANO, note)}


def references():
    u = (0.985, 0.172)   # long axis of the shop block
    hall_note = ('Two-storey orange-brick hall with a gabled roof and a red porch roof south-east of Дом учёных, in front of the shop '
                 '(May 2010 and June 2015 panoramas; red roof on current imagery). Not in OSM; outline approximate. 1985 state unknown: not shown.')
    pav_note = ('One-storey pavilion with a red pitched roof on the later site of Сиреневый 1Б (May 2010 panorama, standing for 2005). '
                'Outline approximate; the building was replaced by 1Б by June 2015.')
    hall = reference_building('reference-sirenevy1-south-hall', 'Сиреневый бульвар, 1 · южный корпус', rect((293.6, -73.8), u, 7.4, 4.6),
                              'commercial', 2, 7.6, [2005, 2025], hall_note, EV_PANO,
                              {'wallFinishes': attr([{'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#c47a4a'}], EV_PANO, hall_note),
                               'civic': attr({'kind': 'centre', 'from': 2005, 'glazedEdges': [], 'frameColor': '#e9e8e2', 'bayWidth': 3.0,
                                              'rows': [{'center': 1.7, 'height': 1.9}, {'center': 5.0, 'height': 1.6}]}, EV_PANO, hall_note),
                               'pitchedRoof': attr({'from': 2005, 'rise': 2.2, 'overhang': .4, 'color': '#9c3b2e'}, EV_PANO, hall_note)})
    pav = reference_building('reference-sirenevy1b-pavilion-2010', 'Сиреневый бульвар, 1Б · павильон (до 1Б)', rect((264.0, -118.0), (0.257, -0.966), 3.5, 2.6),
                             'kiosk', 1, 3.2, [2005], pav_note, EV_PANO,
                             {'lowRise': attr({'kind': 'pavilion', 'wallColor': '#d8d3c4', 'roofColor': '#a8362b', 'roofHeight': .9}, EV_PANO, pav_note)})
    return {hall['id']: hall, pav['id']: pav}


def row(a, b, inset, slot=2.6):
    """Perpendicular bays along a-b; cars sit `inset` metres to the left of the a→b direction."""
    return {'start': list(a), 'end': list(b), 'inset': inset, 'count': max(1, int(math.dist(a, b)/slot))}


def surroundings(world):
    out = {'parkingAreas': [], 'fences': [], 'trees': []}
    out['parkingAreas'].append({'id': 'sirenevy1-east-parking', 'name': 'Парковка у торгового корпуса Сиреневого бульвара, 1',
                                'points': [[311.5, -27.5], [328.6, -21.5], [331.0, -11.0], [352.0, -13.5], [360.0, -43.0], [337.5, -81.0], [322.0, -85.0], [318.5, -64.5]],
                                'rows': [row((314.5, -31.0), (319.5, -61.0), 2.5), row((333.0, -30.0), (340.5, -70.0), 2.5),
                                         row((350.0, -20.0), (355.5, -42.0), -2.6), row((332.0, -17.0), (350.0, -19.5), 2.5)],
                                'from': 2005, 'to': 2025, 'style': 'asphalt', 'lift': .035, 'confidence': 'inferred', 'evidence': EV_PANO,
                                'note': 'Surface car park east of the shop with red-and-white kerbs (May 2010 and 2012–2025 panoramas, current imagery). '
                                        'Outline traced from imagery, about ±3 m. In the 1986 photo (PastVu 786933) grass and young trees stood here.'})
    # 1В site before 1В: walled service yard (light brick, grey steel gates; PastVu 682846, 1991; May 2010 panorama).
    yard = [[249.5, -74.4], [253.6, -92.3], [268.9, -88.9], [266.8, -79.6]]
    out['fences'].append({'id': 'sirenevy1-service-yard-wall', 'points': yard, 'style': 'concrete', 'height': 2.3, 'color': '#cdbb94',
                          'from': 1985, 'to': 2005, 'gaps': [{'segment': 0, 'start': 7.0, 'end': 11.5}],
                          'confidence': 'inferred', 'evidence': EV,
                          'note': 'Brick-walled service yard on the later site of Сиреневый 1В (PastVu 682846, 1991; May 2010 panorama). '
                                  'Wall line follows the later building outline; 1985 shown from the 1991 photo.'})
    a, b = yard[0], yard[1]
    L = math.dist(a, b)
    g0, g1 = [a[0]+(b[0]-a[0])*7.0/L, a[1]+(b[1]-a[1])*7.0/L], [a[0]+(b[0]-a[0])*11.5/L, a[1]+(b[1]-a[1])*11.5/L]
    out['fences'].append({'id': 'sirenevy1-service-yard-gate', 'points': [[round(v, 2) for v in g0], [round(v, 2) for v in g1]], 'style': 'solid-metal', 'height': 2.2,
                          'color': '#8d918f', 'from': 1985, 'to': 2005, 'confidence': 'inferred', 'evidence': EV_PV,
                          'note': 'Grey steel yard gates (PastVu 682846, 1991). Position along the wall estimated.'})
    # Spruces along the west terrace of Дом учёных, small in the 1980s and about 15 m by 2025.
    F = Frame(fp(world, HALL))
    for era, h, r in ((1985, 3.5, 1.0), (2005, 9.0, 1.8), (2025, 15.0, 2.4)):
        for k, s in enumerate((8.0, 16.0, 24.0, 32.0)):
            out['trees'].append({'id': f'sirenevy1-west-spruce-{era}-{k}', 'position': F.at(1, s, 5.5), 'height': h, 'species': 'spruce', 'crownRadius': r,
                                 'from': era, 'to': era, 'confidence': 'inferred', 'evidence': EV,
                                 'note': 'Spruces along the west terrace: young in 1980–88 photos (PastVu 1236423), mature in 2019–25 panoramas. Positions approximate.'})
    # 1985: birches on the grass east and south of the one-storey shop (PastVu 786933, 1986), later the car park.
    rng = random.Random(198501)
    k = 0
    while k < 14:
        x, z = rng.uniform(320, 356), rng.uniform(-84, -24)
        # Keep at least 8 m north-west of Центральная (336.7,-84.2)–(362.8,-53.4).
        if (x-336.7)*-.763+(z+84.2)*.646 < 8.0:
            continue
        out['trees'].append({'id': f'sirenevy1-east-birch-1985-{k}', 'position': [round(x, 2), round(z, 2)], 'height': round(rng.uniform(6, 10), 1),
                             'species': 'birch', 'crownRadius': 1.6, 'from': 1985, 'to': 1985, 'confidence': 'inferred', 'evidence': EV_PV,
                             'note': 'Young birches on grass east of the shop (PastVu 786933, 1986). Count and positions are illustrative (seeded).'})
        k += 1
    return out


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    buildings = {SHOP: shop(Frame(fp(world, SHOP))), HALL: hall_finishes(), NORTH: north_block(Frame(fp(world, NORTH))),
                 C1: one_c1(Frame(fp(world, C1))), B1: one_b(Frame(fp(world, B1))), **references()}
    out = {'note': 'Сиреневый бульвар 1 / 1с1 / 1В / 1Б by era (scripts/generators/sirenevy1_complex.py).', 'buildings': buildings, **surroundings(world)}
    (ROOT/'data/overrides/sirenevy1-complex.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print({k: len(v) for k, v in out.items() if isinstance(v, (list, dict))})


if __name__ == '__main__':
    main()
