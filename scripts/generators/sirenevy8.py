"""Сиреневый бульвар 8 (OSM way 144271762): two-storey brick services and
shop block («Дом быта» in OSM v1) with one-storey wings, by era.
Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 663981 (1980–81), 2264522 (1981–82), 1246335 (1984, «ПАРИКМАХЕР…»),
  934369 (1990), 1312087 (1991), 1547528 (1992), 1057153 (1993), 1572066 (1998),
  1078854 (1999), 1079399 (2000).
* Yandex panoramas 2012-07 (6 positions), 2021-10, 2024-01, 2025-07 (15 positions).
1985: six frames (short of the owner's ten). Built about 1980–83 (photos; a
CIAN snippet says 1983, unverified). Dimensions are estimated.
Writes data/overrides/sirenevy8.json.
"""
import json
from pathlib import Path

from era_parts import Frame, attr, box, column, legend, pane, sign

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-144271762'
EV = ['pastvu-sirenevy8-1980-2000', 'sirenevy8-panoramas-2012-2025']
EV_PV = ['pastvu-sirenevy8-1980-2000']
EV_PANO = ['sirenevy8-panoramas-2012-2025']
WING = 4.9           # one-storey wings (body)
TOP = 8.0            # two-storey main block parapet
DEEP = 22.6          # main block depth from the north wall
OVER = 2.4           # upper storey over the north arcade


def model(F):
    p = []
    L0 = F.length(0)
    # Two-storey main block over the west part, its upper storey carried over the north arcade.
    p.append(box(0, [0, L0], [-DEEP, OVER], [3.6, TOP], 'brick', solid=True))
    p.append(box(0, [-.1, L0+.1], [-DEEP-.1, OVER+.1], [TOP, TOP+.15], 'coping'))
    p.append(box(0, [0, L0], [OVER-.05, OVER+.12], [TOP-.55, TOP-.3], 'cornice'))
    # North arcade: square pillars every 6 m, shopfronts on the wall line, two-step platform.
    for s in (.35, 6.0, 12.0, 18.0, 24.0, L0-.35):
        p.append(box(0, [s-.35, s+.35], [OVER-.7, OVER], [0, 3.6], 'pillar', solid=True))
    p.append(box(0, [0, L0], [0, OVER], [0, .3], 'paving', walk=True))
    for a, b in ((.8, 5.6), (6.4, 11.6), (12.4, 17.6), (18.4, 23.6), (24.4, L0-.8)):
        p.append(pane(0, [a, b], [.45, 3.2], 4, d=.06))
    p.append(box(0, [0, 14.0], [OVER, OVER+2.6], [0, .4], 'deck', [2025], walk=True))
    for c in [2.5+4.6*k for k in range(6)]:
        p.append(pane(0, [c-.8, c+.8], [4.8, 6.3], 2, d=OVER+.08))
    # South face of the upper storey (collinear with e12) and its sign band.
    for c in (-17.5, -13.0, -8.5, -4.0, .5):
        p.append(pane(12, [c-.8, c+.8], [5.0, 6.4], 2))
    p += [sign(12, -10.0, 6.0, 6.6, 'signPharm', [2005]), sign(12, -15.5, 5.0, 6.75, 'signOzon', [2025]), sign(12, -9.5, 5.0, 6.75, 'signYm', [2025]),
          sign(12, -3.2, 5.0, 6.75, 'signDress', [2025])]
    # West porch (e13, s 0–9): landing, steps, two door groups, corner pier, slab of the upper storey.
    p += [box(13, [.5, 9.0], [0, 3.0], [0, .45], 'paving', walk=True, solid=True),
          {'kind': 'stairs', 'edge': 13, 'axis': 'd', 'run': [3.9, 3.0], 'across': [1.0, 8.5], 'top': .45, 'steps': 3, 'mat': 'paving'},
          box(13, [0, 9.0], [0, 3.0], [3.6, 3.9], 'brick'), column(13, .6, 2.6, 3.6, .3, 'brick'),
          pane(13, [1.8, 4.0], [.45, 2.7], 2, glass='door'), pane(13, [5.2, 7.4], [.45, 2.7], 2, glass='door'),
          box(13, [8.6, 9.0], [0, 3.0], [.45, 1.4], 'brick'),
          sign(13, 2.9, 2.8, 2.85, 'signVeg', [2005], d=.08), sign(13, 6.3, 2.8, 2.85, 'signCafe', [2005], d=.08),
          sign(13, 2.9, 2.8, 2.85, 'signShoes', [2025], d=.08), sign(13, 6.3, 2.8, 2.85, 'signMeat', [2025], d=.08),
          sign(13, 4.5, 6.4, 4.4, 'signKids', [2025], d=.08), pane(13, [19.0, 19.9], [4.3, 7.0], 1)]
    for c in (11.0, 14.5):
        p.append(pane(13, [c-.75, c+.75], [4.8, 6.3], 2))
    # Round stair towers: west (on e13) and NE (end of e0), about 1 m above the parapet.
    for centre, r in (((263.3, 339.5), 3.0), ((288.0, 353.5), 2.7)):
        s, d = F.local(0, centre)
        p += [{'kind': 'stack', 'edge': 0, 's': round(s, 2), 'd': round(d, 2), 'y': [0, TOP+1.0], 'r': [r, r], 'mat': 'brick', 'cap': 'flat', 'solid': True},
              {'kind': 'stack', 'edge': 0, 's': round(s, 2), 'd': round(d, 2), 'y': [TOP+1.0, TOP+1.15], 'r': [r+.12, r+.12], 'mat': 'coping', 'cap': 'flat'},
              {'kind': 'stack', 'edge': 0, 's': round(s, 2), 'd': round(d, 2), 'y': [0, 2.0], 'r': [r+.03, r+.03], 'mat': 'pinkPaint', 'eras': [2025]}]
    p += [sign(0, 7.0, 6.0, 3.65, 'signGastronom', [2005], d=OVER+.06), sign(0, 5.0, 8.0, 3.62, 'signCafe25', [2025], d=OVER+.06),
          sign(0, 23.0, 4.0, 3.7, 'signErm2', [2025], d=OVER+.06),
          sign(0, 19.0, 9.0, TOP+.15, 'signBarber', [1985], d=OVER-.2)]
    # SW wing («Авоська» / «Ермолино»): two windows, corner entrance, sign.
    p += [pane(10, [1.2, 2.6], [1.2, 2.6], 2), pane(10, [3.6, 5.0], [1.2, 2.6], 2), pane(10, [6.4, 7.8], [.3, 2.6], 2, glass='door'),
          box(10, [6.0, 8.2], [0, 1.6], [2.75, 2.9], 'canopy'),
          sign(10, 3.6, 5.2, 3.3, 'signAvoska', [2005]), sign(10, 3.6, 5.2, 3.3, 'signErm', [2025]), pane(11, [2.4, 3.6], [1.2, 2.6], 2)]
    # East side: loading doors (e3 s 17–21); NE annex rebuilt by 2024 with display windows and a hipped roof.
    L3 = F.length(3)
    p += [pane(3, [17.2, 19.2], [0, 2.5], 1, glass='steelDoor'), pane(3, [19.6, 21.4], [0, 2.5], 1, glass='steelDoor'),
          box(3, [0, 16.0], [0, .04], [0, WING], 'annexBrick', [2025]), box(2, [0, F.length(2)], [0, .04], [0, WING], 'annexBrick', [2025]),
          {'kind': 'hip', 'edge': 3, 's': [0, 16.0], 'd': [-12.4, 0], 'y': WING, 'rise': 1.3, 'overhang': .6, 'mat': 'annexRoof', 'eras': [2025]},
          {'kind': 'disc', 'edge': 3, 's': 14.6, 'y': 2.6, 'r': .45, 'depth': .08, 'd0': .04, 'mat': 'glass', 'rim': 'frame', 'eras': [2025]},
          pane(2, [9.0, 11.5], [.3, 2.5], 2, glass='door', eras=[2025])]
    for a in (2.0, 7.5):
        p.append(pane(3, [a, a+3.5], [1.0, 2.3], 4, eras=[2025]))
    p.append(pane(3, [3.0, 9.0], [3.2, 4.3], 5, eras=[1985, 2005]))
    for e in range(len(F.fp)):
        p.append(box(e, [0, F.length(e)], [0, .05], [0, .3], 'plinth'))
    brick = {'finish': 'brick', 'color': '#b4623f'}
    base = {'brick': brick, 'coping': {'finish': 'metal', 'color': '#5a5c5e'}, 'cornice': {'finish': 'brick', 'color': '#a65a3b'},
            'pillar': brick, 'paving': {'finish': 'concrete', 'color': '#a8a49c'}, 'glass': {'finish': 'glass', 'color': '#3a4548'},
            'frame': {'finish': 'paint', 'color': '#d9d4c6'}, 'door': {'finish': 'paint', 'color': '#6b4a35'}, 'steelDoor': {'finish': 'metal', 'color': '#8b9092'},
            'canopy': {'finish': 'concrete', 'color': '#c9c6bd'}, 'plinth': {'finish': 'concrete', 'color': '#6c6a64'},
            'signBarber': legend('#b4623f', 'ПАРИКМАХЕРСКАЯ', 9.0, ink='#efe8d8', plain=True)}
    pal05 = {**base, 'signPharm': legend('#2f7a3e', '36,6 АПТЕКА', 6.0, ink='#f4f2ea'), 'signVeg': legend('#f1efe6', 'ОВОЩИ-ФРУКТЫ', 2.8, ink='#2e6a35'),
             'signCafe': legend('#f1efe6', 'КАФЕ', 2.8, ink='#9a2a22'), 'signGastronom': legend('#1f4f8a', 'ГАСТРОНОМ', 6.0, ink='#f4f2ea'),
             'signAvoska': legend('#f0d23c', 'АВОСЬКА', 5.2, ink='#b3262a')}
    pal25 = {**base, 'frame': {'finish': 'paint', 'color': '#f4f4f1'}, 'pillar': {'finish': 'paint', 'color': '#eeeeea'},
             'deck': {'finish': 'siding', 'color': '#4a3a30'}, 'paving': {'finish': 'stone', 'color': '#9a978f'},
             'pinkPaint': {'finish': 'paint', 'color': '#d9a3a8'}, 'annexBrick': {'finish': 'brick', 'color': '#b04a30'},
             'annexRoof': {'finish': 'metal', 'color': '#9aa0a6'}, 'door': {'finish': 'glass', 'color': '#4c585c'},
             'signOzon': legend('#0b5cff', 'OZON', 5.0, ink='#ffffff'), 'signYm': legend('#ffd21e', 'Я.МАРКЕТ', 5.0, ink='#222222'),
             'signDress': legend('#f2f0ea', 'ОДЕВАЙС', 5.0, ink='#7a2e6e'), 'signShoes': legend('#f2f0ea', 'ОДЕЖДА ОБУВЬ', 2.8, ink='#2b2b2b'),
             'signMeat': legend('#f2f0ea', 'МЯСО-РЫБА', 2.8, ink='#9a2a22'), 'signKids': legend('#f6f3ea', 'ДЕТСКИЕ ТОВАРЫ', 6.4, ink='#2f63b0'),
             'signCafe25': legend('#3b2a22', 'КОФЕЙНЯ · КОНДИТЕРСКАЯ', 8.0, ink='#f2e6d0'), 'signErm': legend('#c8102e', 'ЕРМОЛИНО', 5.2, ink='#ffffff'),
             'signErm2': legend('#c8102e', 'ЕРМОЛИНО', 4.0, ink='#ffffff')}
    return {'basis': 'sirenevy8-1983-2025', 'note': 'Two-storey main block over a north arcade, round stair towers, west porch, wings, signs by era; 2024 NE annex.',
            'palettes': {'1985': base, '2005': pal05, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Brick services and shop block, about 1980–83: brick east side in 1980–81 (PastVu 663981), north block and south wing in 1981–82 (2264522), '
            '«ПАРИКМАХЕР…» parapet letters in 1984 (1246335). «Овощной магазин» and «Кафе на Сиреневом» in 1998; pharmacy, «Гастроном», «Авоська» in 2012; '
            'shops and pickup points in 2025. «Дом быта» only from an OSM mapper.')
    return {
        'name': 'Торговый дом на Сиреневом', 'address': 'Сиреневый бульвар, 8',
        'completed': attr(1983, EV_PV, 'About 1980–83 from dated photos; «1983» also in a CIAN listing snippet (unverified).'),
        'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
        'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Dated photos 1980–84 (663981, 2264522, 1246335).'},
                            {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'PastVu 1998–2000 and the 2012 panoramas.'}],
        'floors': attr(2, EV, 'Two storeys over the main block; one-storey wings. The wing roof is the body height; the main block is an era-model volume.'),
        'height': attr(WING, EV, 'Wings about 4.9–5.0 m; main block parapet about 8.0 m, towers about 9 m. Estimated from the 2025 south view.'),
        'verticalProfile': attr({'floorHeights': [2.3, 2.3], 'plinth': .3, 'roofSlab': 0, 'technicalHeight': 0}, EV, 'Body = the one-storey wing roof (4.9 m); the two-storey main block and towers are era-model volumes.'),
        'facade': attr('brick', EV), 'civic': None,
        'appearance': attr({'from': 1985, 'facadeColor': '#b4623f', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV),
        'architecture': attr({'facadeColor': '#b4623f', 'bayWidth': 4.6}, EV),
        'wallFinishes': attr([{'from': 1985, 'edges': list(range(len(F.fp))), 'finish': 'brick', 'color': '#b4623f'}], EV, 'Red facing brick in every era; NE annex re-faced in new brick by 2024.'),
        'facadeWindows': attr([], EV, 'Openings authored in the era model.'), 'entrances': attr([], EV, 'Porches and doors are part of the era model.'),
        'eraModel': attr(model(F), EV),
    }


def grounds():
    out = {'spaces': [], 'parkingAreas': [], 'fences': [], 'trees': [], 'objects': []}
    apron = [[266.0, 318.0], [276.0, 309.0], [318.0, 317.0], [316.0, 326.0], [300.4, 326.5], [291.2, 324.6], [281.5, 323.2], [273.3, 321.6]]
    out['spaces'].append({'id': 'sirenevy8-south-apron-1985', 'name': 'Сиреневый, 8 · южная площадка', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 1985,
                          'points': apron, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Service apron south of the wings (position from later views).'})
    out['parkingAreas'].append({'id': 'sirenevy8-south-parking', 'name': 'Парковка у Сиреневого, 8', 'style': 'asphalt', 'from': 2005, 'to': 2025, 'lift': .035,
                                'points': apron, 'kerbs': [], 'rows': [], 'confidence': 'inferred', 'evidence': EV_PANO,
                                'note': 'Asphalt apron with nose-in parking south of the wings (2012, 2021, 2025 panoramas).'})
    out['spaces'] += [
        {'id': 'sirenevy8-loading-apron', 'name': 'Сиреневый, 8 · разгрузка', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 2025,
         'points': [[306.6, 334.9], [313.0, 336.0], [311.0, 360.0], [301.7, 360.0]], 'confidence': 'inferred', 'evidence': EV,
         'note': 'East loading apron by the service road (aerial, 2021–2025 panoramas).'},
        {'id': 'sirenevy8-west-approach', 'name': 'Сиреневый, 8 · подход с бульвара', 'style': 'slabs', 'lift': .03, 'from': 1985, 'to': 2005,
         'points': [[251.0, 330.0], [262.6, 329.6], [261.6, 335.8], [251.0, 336.0]], 'confidence': 'inferred', 'evidence': EV,
         'note': 'Paved link from the boulevard alley to the west porch (1998 photo).'},
        {'id': 'sirenevy8-west-approach-2025', 'name': 'Сиреневый, 8 · подход с бульвара', 'style': 'grey-pavers', 'lift': .04, 'from': 2025, 'to': 2025,
         'points': [[251.0, 330.0], [262.6, 329.6], [261.6, 335.8], [251.0, 336.0]], 'confidence': 'inferred', 'evidence': EV_PANO,
         'note': 'Paver link from the boulevard to the west porch (2021–2025 panoramas).'}]
    out['fences'] += [
        {'id': 'sirenevy8-east-chainlink-1985', 'points': [[306.5, 327.0], [313.0, 328.0], [311.5, 356.0]], 'style': 'chain-link', 'height': 2.0, 'color': '#8a8f8c',
         'from': 1985, 'to': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Chain-link fence with grey posts round the east yard (1984 photo 1246335).'},
        {'id': 'sirenevy8-loading-gate-2005', 'points': [[281.5, 323.6], [290.9, 325.4]], 'style': 'solid-metal', 'height': 2.4, 'color': '#9c2f2a',
         'from': 2005, 'to': 2005, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Red steel gate across the loading recess (2012 panorama).'},
        {'id': 'sirenevy8-loading-enclosure-2025', 'points': [[281.5, 323.6], [290.9, 325.4]], 'style': 'solid-metal', 'height': 2.9, 'color': '#5f4f4e',
         'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Brown profiled-steel enclosure with gate and wicket (2021–2025 panoramas).'}]

    def tree(id, pt, h, r, f, t, note, ev=EV_PANO):
        out['trees'].append({'id': id, 'position': list(pt), 'height': h, 'species': 'broadleaf', 'crownRadius': r, 'from': f, 'to': t,
                             'confidence': 'inferred', 'evidence': list(ev), 'note': note})
    tree('sirenevy8-porch-tree', (262.5, 322.5), 7.0, 2.2, 2005, 2005, 'Lime/elm by the porch, about 7 m in 2012.')
    tree('sirenevy8-porch-tree-big', (262.5, 322.5), 11.0, 3.0, 2025, 2025, 'Lime/elm by the porch, about 11 m in 2025.')
    tree('sirenevy8-loading-tree', (310.0, 338.5), 12.0, 3.4, 2025, 2025, 'Broadleaf in front of the loading doors (2024–25 panoramas).')
    tree('sirenevy8-annex-tree', (304.5, 363.0), 6.5, 2.0, 2025, 2025, 'Small broadleaf at the NE annex (2025 panorama).')
    tree('sirenevy8-nw-sapling', (257.5, 353.0), 4.0, 1.3, 2025, 2025, 'Young tree at the NW corner (2021/2025 panoramas).')
    for i, pt in enumerate(((250.5, 363.5), (254.5, 368.5), (256.5, 362.5))):
        tree(f'sirenevy8-nw-group-{i}', pt, 8.0, 2.6, 2005, 2005, 'Broadleaf group on the NW lawn (2012 panorama).')
        tree(f'sirenevy8-nw-group-big-{i}', pt, 11.5, 3.3, 2025, 2025, 'Broadleaf group on the NW lawn, 10–12 m (2025 panoramas).')
    out['objects'].append({'id': 'sirenevy8-troitsk-stand', 'kind': 'sign-board', 'position': [254.0, 326.0], 'yaw': 1.38, 'from': 2025, 'to': 2025,
                           'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Tall «Троицк» information stand on the boulevard (2025 panorama).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    out = {'note': 'Сиреневый бульвар 8 by era (scripts/generators/sirenevy8.py).', 'buildings': {BID: building(F)}, **grounds()}
    (ROOT/'data/overrides/sirenevy8.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
