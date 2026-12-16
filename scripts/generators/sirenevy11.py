"""Сиреневый бульвар 11А (pavilion), the ice-cream kiosk and 11Б («Троицктеплоэнерго») by era.
Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 617606, 664987 (1982–85), 1453694, 1319082, 616056 (1987), 1528921 (1988), 1057095 (1990):
  woodland and meadow on the 11А site, no building.
* PastVu 1940633 (1998 calendar), 1086400 («Троицкий вариант», 23.04.1999), 1594563, 1082051,
  1079399 (2000), 1095738: the new pavilion («ПЕЛИКАН продукты»).
* Yandex panoramas 2012-07, 2021-10, 2024-01/05, 2025-07; Yandex org cards and the geocode of
  «Сиреневый бульвар, 11Б»; OSM way histories 47463138, 694519272, 144327014; Esri and Google aerials.
11А was built about 1997–98 (absent in 1985). OSM 694519272 is a phantom outline of the
ice-cream kiosk, which stands about 11 m further west. 11Б is the «Троицктеплоэнерго» boiler
substation; no photograph before 2024 shows it. Outlines are corrected from the aerials (±1.5 m).
Writes data/overrides/sirenevy11.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, era_presentations, legend, pane, reference_building, sign

ROOT = Path(__file__).resolve().parents[2]
A = 'osm-way-47463138'
B = 'osm-way-144327014'
PHANTOM = 'osm-way-694519272'
EV_PV = ['pastvu-sirenevy11a-1982-2000']
EV_PANO = ['sirenevy11-panoramas-2012-2025']
EV_ORG = ['yandex-geocode-sirenevy11b']
EV = EV_PV+EV_PANO
A_FP = [[257.3, 247.0], [260.1, 233.0], [241.4, 229.3], [238.6, 243.3]]
B_FP = [[191.5, 220.0], [194.4, 206.5], [216.4, 211.2], [213.5, 225.0]]
OLD, NEW = [2005], [2025]


def look(color, plinth, h, frm):
    return {'from': frm, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
            'blankEdges': [], 'plinthHeight': h, 'plinthColor': plinth}


def pavilion_model(F):
    L = [F.length(e) for e in range(4)]     # e0 east 14.3, e1 south 19.1, e2 west, e3 north
    E = 3.3
    p = []
    for e in range(4):
        p.append(box(e, [0, L[e]], [0, .05], [0, .45], 'base'))
    # Glass corner blocks on the east front (5.5 m each), with the sill and band.
    for a in (0.0, L[0]-5.5):
        for k in range(3):
            s = a+.35+1.6*k
            p.append(pane(0, [s, s+1.5], [.7, 2.8], 1))
    for k in range(3):
        p.append(pane(3, [L[3]-5.2+1.6*k, L[3]-3.7+1.6*k], [.7, 2.8], 1))
        p.append(pane(1, [.3+1.6*k, 1.8+1.6*k], [.7, 2.8], 1))
    # Central projecting vestibule with a gable and the tenant sign.
    v0, v1 = 5.5, L[0]-5.5
    p += [box(0, [v0, v1], [0, 1.2], [0, E], 'wallV', solid=True),
          pane(0, [v0+.5, v1-.5], [.35, 2.5], 3, d=1.3, glass='door'),
          {'kind': 'gable', 'edge': 1, 's': [-1.2, 5.5], 'd': [-v1, -v0], 'y': E, 'rise': 1.9, 'overhang': .25, 'mat': 'roof'},
          sign(0, (v0+v1)/2, 2.8, E+.15, 'signOld', OLD, d=1.45), sign(0, (v0+v1)/2, 2.8, E+.15, 'signNew', NEW, d=1.45),
          box(0, [v0-.6, v1+.6], [1.2, 2.6], [0, .3], 'step', solid=True, walk=True),
          {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [3.2, 2.6], 'across': [v0-.6, v1+.6], 'top': .3, 'steps': 2, 'mat': 'step', 'eras': OLD}]
    p.append({'kind': 'rail', 'edge': 0, 'points': [[v0-.5, 2.6, .3], [v0-.5, 1.3, .3]], 'mat': 'rail', 'heights': [.9], 'post': 1.0, 'eras': NEW})
    p.append({'kind': 'rail', 'edge': 0, 'points': [[v1+.5, 2.6, .3], [v1+.5, 1.3, .3]], 'mat': 'rail', 'heights': [.9], 'post': 1.0, 'eras': NEW})
    # Hipped glass blocks and the low hipped west wing.
    p += [{'kind': 'hip', 'edge': 0, 's': [0, 5.5], 'd': [-5.5, 0], 'y': E, 'rise': 2.4, 'overhang': .4, 'mat': 'roof'},
          {'kind': 'hip', 'edge': 0, 's': [L[0]-5.5, L[0]], 'd': [-5.5, 0], 'y': E, 'rise': 2.4, 'overhang': .4, 'mat': 'roof'},
          {'kind': 'hip', 'edge': 1, 's': [5.5, L[1]], 'd': [-L[0], 0], 'y': E, 'rise': 1.0, 'overhang': .4, 'mat': 'wingRoof'}]
    # West wing windows; 2025 sushi shop panels and air conditioners.
    for c in (9.0, 12.5, 16.0):
        p.append(pane(1, [c-.45, c+.45], [1.0, 2.3], 1))
    p += [pane(3, [7.0, 7.9], [1.0, 2.3], 1, eras=OLD), pane(3, [5.5, 7.1], [1.1, 2.3], 2, eras=NEW),
          pane(3, [8.6, 9.4], [.9, 2.3], 1, eras=NEW), pane(3, [10.4, 11.2], [.9, 2.3], 1, eras=NEW),
          box(1, [8.6, 11.6], [0, .08], [2.35, 3.15], 'sushi', NEW), box(3, [L[3]-11.6, L[3]-8.6], [0, .08], [2.35, 3.15], 'sushi', NEW)]
    for s, y in ((3.0, 2.2), (4.6, 2.2), (12.5, 2.4), (14.0, 2.4)):
        p.append(box(3, [s-.4, s+.4], [0, .3], [y, y+.55], 'ac', NEW))
    p.append(box(3, [9.5, 10.3], [0, .3], [2.2, 2.75], 'ac', OLD))
    pal05 = {'base': {'finish': 'brick', 'color': '#9c3b32'}, 'wallV': {'finish': 'brick', 'color': '#c9967a'},
             'roof': {'finish': 'metal', 'color': '#7d2a2c'}, 'wingRoof': {'finish': 'metal', 'color': '#bcb0a4'},
             'glass': {'finish': 'glass', 'color': '#3f4b50'}, 'frame': {'finish': 'paint', 'color': '#f2f1ec'},
             'door': {'finish': 'glass', 'color': '#4a575b'}, 'step': {'finish': 'stone', 'color': '#a8988a'},
             'ac': {'finish': 'metal', 'color': '#e5e5e0'},
             'signOld': legend('#2d7a3e', 'АПТЕКА ДИАЛОГ', 2.8, ink='#ffffff')}
    pal25 = {**pal05, 'base': {'finish': 'brick', 'color': '#a04236'}, 'wallV': {'finish': 'brick', 'color': '#c38c6c'},
             'roof': {'finish': 'metal', 'color': '#b9463a'}, 'wingRoof': {'finish': 'metal', 'color': '#b9463a'},
             'step': {'finish': 'stone', 'color': '#8f8d88'}, 'rail': {'finish': 'metal', 'color': '#3b3d3c'},
             'sushi': legend('#d72f2a', 'СУШИ СЕТ', 3.0, ink='#f5d23a'),
             'signNew': legend('#1f8a4c', 'АПТЕКА ЗДОРОВ.ру', 2.8, ink='#ffffff')}
    return {'basis': 'sirenevy11a-1998-2025', 'note': 'One-storey pavilion: two hipped glass corner blocks, a gabled entrance vestibule and a low hipped wing. '
            'The 2005 sign follows the 2012 panorama («Аптека Диалог»); in 1998–99 it was «ПЕЛИКАН продукты».',
            'palettes': {'2005': pal05, '2025': pal25}, 'parts': p}


def pavilion(F):
    note = ('Shop/pharmacy pavilion built about 1997–98 (PastVu 1940633 calendar printed 1998; 1086400 published 23.04.1999). '
            'Absent in 1985 (woodland and meadow in PastVu 617606, 664987, 1453694, 1528921). Tenants: «ПЕЛИКАН продукты» 1998–99, '
            '«Аптека Диалог» 2012, «Аптека Здоров.ру» and «Суши Сет» 2021–2025; roof re-covered about 2021–24 (inferred).')
    fin = [{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#c38c6c'},
           {'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#c9967a'}]
    return {'name': 'Павильон: аптека и магазин', 'address': 'Сиреневый бульвар, 11А', 'civic': None, 'lowRise': None,
            'footprint': A_FP, 'geometryNote': 'Outline from Esri z18 / Google z20 checked against 2025 panorama bearings (±1.5 m); '
            'the OSM outline sits about 3 m east, 4 m south and is 17.4 m deep instead of 14.3 m.',
            'completed': attr(1998, EV_PV, 'About 1997–98: new in the 1998 calendar and the April 1999 newspaper photo.'),
            'facade': attr('brick', EV, 'Salmon facing brick, red-brown base course.'),
            'presence': attr(note, EV), 'observedPeriods': [2005, 2025],
            'presencePeriods': [{'year': 2005, 'confidence': 'inferred', 'evidence': EV,
                                 'note': 'PastVu 1998–2000 and the 2012 panoramas (owner rule: 2010–2012 stand for 2005).'}],
            'floors': attr(1, EV, 'One storey.'), 'height': attr(3.3, EV, 'Eaves about 3.3 m; hip apexes about 5.7 m, gable about 5.2 m (panorama angles, ±1 m).'),
            'verticalProfile': attr({'floorHeights': [2.75], 'plinth': .3, 'roofSlab': .25, 'technicalHeight': 0}, EV),
            'appearance': attr(look('#c38c6c', '#a04236', .45, 2005), EV),
            'architecture': attr({'facadeColor': '#c38c6c', 'bayWidth': 1.6}, EV),
            'wallFinishes': attr(fin, EV, 'Newest first. Colours estimated from photographs.'),
            'facadeWindows': attr([], EV, 'Openings authored in the era model.'),
            'entrances': attr([], EV, 'Entrance vestibule on the east front is part of the era model.'),
            'eraModel': attr(pavilion_model(F), EV),
            'presentationPeriods': era_presentations(fin, EV, 'Fresh salmon brick and burgundy roof (PastVu 1998–2000, panorama 2012).',
                                                     years=(2005,), observed={2005: 2012},
                                                     extra={2005: {'appearance': attr(look('#c9967a', '#9c3b32', .45, 2005), EV)}})}


def kiosk():
    fp = [[233.25, 252.75], [236.75, 252.75], [236.75, 255.25], [233.25, 255.25]]
    note = ('Ice-cream kiosk west of 11А (OSM node 6521449037 sits on the phantom outline 694519272, about 11 m east). '
            'Blue-and-white «МОРОЖЕНОЕ» kiosk with a small pyramidal roof in 2012 (position ±3 m), grey flat-roofed kiosk with a red logo in 2025.')
    parts = [{'kind': 'hip', 'edge': 0, 's': [0, 3.5], 'd': [-2.5, 0], 'y': 2.5, 'rise': .7, 'overhang': .25, 'mat': 'roof', 'eras': OLD},
             box(0, [-.5, 4.0], [-3.0, .3], [2.5, 2.8], 'roof', NEW),
             sign(0, 1.75, 2.6, 1.85, 'signOld', OLD, d=.06), box(0, [1.4, 2.1], [0, .06], [1.9, 2.4], 'logo', NEW),
             pane(0, [.4, 2.9], [.9, 1.8], 3)]
    pal = {'roof': {'finish': 'metal', 'color': '#2f63b0'}, 'glass': {'finish': 'glass', 'color': '#3f4b50'},
           'frame': {'finish': 'paint', 'color': '#f2f2ee'}, 'signOld': legend('#f2f2ee', 'МОРОЖЕНОЕ', 2.6, ink='#2f63b0')}
    pal25 = {**pal, 'roof': {'finish': 'metal', 'color': '#8d9196'}, 'logo': {'finish': 'paint', 'color': '#d72f2a'}}
    return {'reference-s11-kiosk': reference_building(
        'reference-s11-kiosk', 'Сиреневый бульвар · киоск «Мороженое»', fp, 'kiosk', 1, 2.8, [2005, 2025], note, EV_PANO,
        {'wallFinishes': attr([{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'metal', 'color': '#a9adb0'},
                               {'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'paint', 'color': '#e9eef5'}], EV_PANO, note),
         'appearance': attr(look('#a9adb0', '#6f6c68', .2, 2005), EV_PANO),
         'presentationPeriods': era_presentations([{'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'paint', 'color': '#e9eef5'}], EV_PANO,
                                                  'Blue-and-white kiosk (2012 panorama).', years=(2005,), observed={2005: 2012}),
         'eraModel': attr({'basis': 'sirenevy11-kiosk', 'note': note, 'palettes': {'2005': pal, '2025': pal25}, 'parts': parts}, EV_PANO)})}


def substation_model(F):
    L = [F.length(e) for e in range(4)]     # e0 west, e1 south, e2 east, e3 north
    H = 7.0
    p = []
    for e in range(4):
        p += [box(e, [0, L[e]], [0, .04], [0, 2.3], 'base'), box(e, [0, L[e]], [-.05, .1], [H-.05, H+.08], 'cap')]
    for s in [9.0+2.25*k for k in range(7)]:
        p.append(box(1, [s-.3, s+.3], [0, .07], [0, 2.3], 'pier'))
    for c in (12.5, 18.5):
        p.append(pane(1, [c-1.3, c+1.3], [0, 2.2], 2, d=.12, glass='gate', frame='gateFrame'))
    for a in (9.4, 14.0, 15.4, 20.0):
        p.append(pane(1, [a, a+1.0], [2.35, 2.8], 2, d=.08))
    p += [pane(1, [2.0, 3.4], [.9, 2.0], 2), pane(1, [5.2, 6.2], [0, 2.1], 1, glass='door', frame='gateFrame'), pane(1, [2.0, 3.4], [3.6, 4.8], 2),
          box(1, [6.8, 7.6], [0, .3], [3.8, 4.35], 'ac'), box(1, [7.8, 8.3], [0, .05], [2.6, 2.9], 'plate'),
          pane(0, [3.4, 4.6], [3.6, 4.8], 2), pane(0, [6.4, 7.6], [3.6, 4.8], 2), pane(0, [6.4, 7.6], [.9, 2.0], 2),
          box(0, [6.3, 7.7], [.05, .1], [.9, 2.0], 'grille'), pane(0, [9.5, 10.5], [0, 2.1], 1, glass='door', frame='gateFrame'),
          pane(0, [1.6, 2.6], [3.4, 5.5], 1, glass='door', frame='gateFrame'),
          {'kind': 'stairs', 'edge': 0, 'axis': 's', 'run': [3.0, 10.0], 'across': [.3, 1.4], 'top': 3.4, 'steps': 12, 'mat': 'steel'},
          box(0, [1.2, 3.0], [.3, 1.4], [3.28, 3.4], 'steel', walk=True, solid=True),
          {'kind': 'rail', 'edge': 0, 'points': [[10.0, 1.4, {'ground': 0}], [3.0, 1.4, 3.4], [1.2, 1.4, 3.4]], 'mat': 'redRail', 'heights': [1.0], 'post': 1.5},
          pane(2, [1.0, 2.0], [4.5, 5.3], 1), box(2, [.2, .9], [0, .05], [2.6, 2.9], 'plate')]
    pal = {'base': {'finish': 'brick', 'color': '#8a8a86'}, 'cap': {'finish': 'metal', 'color': '#8f9294'},
           'pier': {'finish': 'brick', 'color': '#b87539'}, 'gate': {'finish': 'metal', 'color': '#73433a'},
           'gateFrame': {'finish': 'metal', 'color': '#5e3530'}, 'glass': {'finish': 'glass', 'color': '#3f4a4d'},
           'frame': {'finish': 'paint', 'color': '#e8e6e0'}, 'door': {'finish': 'metal', 'color': '#73433a'},
           'ac': {'finish': 'metal', 'color': '#e5e5e0'}, 'plate': {'finish': 'paint', 'color': '#2f5fa8'},
           'grille': {'finish': 'grating', 'color': '#3b3d3c'}, 'steel': {'finish': 'metal', 'color': '#5b5f5e'},
           'redRail': {'finish': 'metal', 'color': '#b3262a'}}
    return {'basis': 'sirenevy11b-substation', 'note': 'Brick boiler substation: tall hall with two steel gates and a transom ribbon, '
            'a two-storey west office section with an external stair (2024–2025 panoramas).', 'palettes': {'2005': pal, '2025': pal}, 'parts': p}


def substation(F):
    note = ('«Троицктеплоэнерго» / «Бойлерная» at Сиреневый бульвар 11Б (Yandex geocode and org cards). Seen only on the 2024–2025 panoramas; '
            'OSM traced it from imagery in 2012. Earlier dates unknown; the 2005 presence keeps the owner low-rise rule.')
    return {'name': 'Троицктеплоэнерго · бойлерная', 'address': 'Сиреневый бульвар, 11Б', 'footprint': B_FP, 'civic': None, 'lowRise': None,
            'geometryNote': 'Outline from the aerials and a 6.5 m panorama distance (±1.5 m); the OSM outline sits about 5 m north and is about 20% larger.',
            'presence': attr(note, EV_ORG+EV_PANO),
            'facade': attr('brick', EV_PANO, 'Orange brick over a grey sand-lime brick base band.'),
            'floors': attr(1, EV_PANO, 'Tall one-storey hall; the west office part has two storeys.'),
            'height': attr(7.0, EV_PANO, 'About 7 m (panorama angles, ±1 m); the west section is about 6.3 m.'),
            'verticalProfile': attr({'floorHeights': [6.45], 'plinth': .3, 'roofSlab': .25, 'technicalHeight': 0}, EV_PANO),
            'appearance': attr(look('#b87539', '#8a8a86', 2.3, 2005), EV_PANO),
            'architecture': attr({'facadeColor': '#b87539', 'bayWidth': 2.25}, EV_PANO),
            'wallFinishes': attr([{'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#b87539'}], EV_PANO, 'Brick colour from the 2024–2025 panoramas.'),
            'facadeWindows': attr([], EV_PANO, 'Openings authored in the era model.'),
            'entrances': attr([], EV_PANO, 'Gates, doors and the external stair are part of the era model.'),
            'eraModel': attr(substation_model(F), EV_PANO)}


def utility():
    fp = [[175.0, 210.0], [191.5, 213.5], [190.0, 220.5], [173.5, 217.0]]
    note = ('Low brick utility building west of 11Б (2024 panoramas and the Google roof): orange brick on a grey base, concrete top band with '
            'perforated blocks, corrugated asbestos roof edge, blank sign panel and a metal door. Not in OSM; earlier eras unknown.')
    parts = [box(e, [0, Frame(fp).length(e)], [0, .04], [0, .6], 'base') for e in range(4)]
    parts += [box(e, [0, Frame(fp).length(e)], [0, .06], [2.8, 3.5], 'band') for e in range(4)]
    parts += [pane(0, [11.0, 12.1], [0, 2.1], 1, glass='door'), box(0, [3.0, 8.0], [0, .06], [1.3, 2.3], 'panel')]
    pal = {'base': {'finish': 'brick', 'color': '#8a8a86'}, 'band': {'finish': 'grating', 'color': '#b9b6ae'},
           'door': {'finish': 'metal', 'color': '#6d6f6c'}, 'frame': {'finish': 'metal', 'color': '#5c5f5c'},
           'glass': {'finish': 'metal', 'color': '#6d6f6c'}, 'panel': {'finish': 'metal', 'color': '#9a9c9a'}}
    return {'reference-s11b-utility': reference_building(
        'reference-s11b-utility', 'Сиреневый бульвар, 11Б · хозяйственный корпус', fp, 'utility', 1, 3.5, [2025], note, EV_PANO,
        {'wallFinishes': attr([{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': '#b87539'}], EV_PANO, note),
         'appearance': attr(look('#b87539', '#8a8a86', .6, 2025), EV_PANO),
         'eraModel': attr({'basis': 'sirenevy11b-utility', 'note': note, 'palettes': {'2025': pal}, 'parts': parts}, EV_PANO)})}


def dist_seg(p, a, b):
    L2 = (b[0]-a[0])**2+(b[1]-a[1])**2 or 1
    t = max(0, min(1, ((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/L2))
    return math.dist(p, (a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])))


def rand(seed):
    x = seed
    while True:
        x = (1103515245*x+12345) % 2**31
        yield x/2**31


def grounds(roads):
    out = {'trees': [], 'paths': [], 'fences': [], 'objects': [], 'hedges': [], 'spaces': []}

    def tree(id, pt, h, r, f, t, note, sp, ev):
        out['trees'].append({'id': id, 'position': [round(pt[0], 2), round(pt[1], 2)], 'height': h, 'species': sp, 'crownRadius': r,
                             'from': f, 'to': t, 'confidence': 'inferred', 'evidence': list(ev), 'note': note})

    def clear(pt, gap=3.0, extra=()):
        return all(min(dist_seg(pt, a, b) for a, b in zip(r['points'], r['points'][1:])) >= gap+r.get('width', 1.8)/2 for r in list(roads)+list(extra))
    # 1985: birch grove on the future pavilion site, saplings along the boulevard path.
    rnd = rand(1185)
    k = tries = 0
    while k < 13 and tries < 3000:
        tries += 1
        pt = (235+next(rnd)*23, 215+next(rnd)*45)
        if clear(pt) and all(math.dist(pt, t['position']) > 5.0 for t in out['trees']):
            tree(f's11a-grove-1985-{k}', pt, 15.0+3*next(rnd), 3.0, 1985, 1985,
                 'Birch grove on the site of the later pavilion (PastVu 617606, 664987, 1528921); positions illustrative.', 'birch', EV_PV)
            k += 1
    k = tries = 0
    while k < 5 and tries < 3000:
        tries += 1
        pt = (258+next(rnd)*6, 207+next(rnd)*42)
        if clear(pt, 1.5) and all(math.dist(pt, t['position']) > 6.0 for t in out['trees']):
            tree(f's11a-sapling-1985-{k}', pt, 3.0, .9, 1985, 1985, 'Planted saplings on the meadow by the boulevard path (PastVu 1453694, 1528921).', 'broadleaf', EV_PV)
            k += 1
    # 2005/2025 around the pavilion.
    note_w = 'Paved entry walk from the boulevard to the pavilion vestibule (1998–2000 photos, 2012–2025 panoramas).'
    entry = [[262.0, 240.2], [278.8, 240.6]]
    out['paths'].append({'id': 's11a-entry-walk', 'name': 'Сиреневый 11А · вход', 'kind': 'footway', 'width': 2.4, 'surface': 'paving_stones', 'points': entry,
                         'periods': [{'year': y, 'confidence': 'inferred', 'evidence': EV, 'note': note_w} for y in (2005, 2025)]})
    note_s = 'Paver sidewalk along the south facade to the west parking (2021–2025 panoramas).'
    out['paths'].append({'id': 's11a-south-walk', 'name': 'Сиреневый 11А · вдоль южного фасада', 'kind': 'footway', 'width': 1.8, 'surface': 'paving_stones',
                         'points': [[262.0, 240.2], [261.9, 231.4], [241.0, 227.6], [233.6, 224.0]],
                         'periods': [{'year': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note_s}]})
    note_n = 'Diagonal paver path across the north lawn (2021–2025 panoramas).'
    out['paths'].append({'id': 's11a-north-path', 'name': 'Сиреневый 11А · северная дорожка', 'kind': 'footway', 'width': 1.6, 'surface': 'paving_stones',
                         'points': [[262.0, 240.2], [261.5, 250.5], [254.0, 251.0], [243.0, 260.0], [240.0, 263.3]],
                         'periods': [{'year': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': note_n}]})
    rail = [[263.0, 226.5], [263.0, 238.8], [263.0, 241.8], [262.8, 249.5]]
    out['fences'].append({'id': 's11a-lawn-railing', 'points': rail, 'style': 'picket', 'height': .6, 'color': '#2a2b2b', 'from': 2005, 'to': 2025,
                          'gaps': [{'segment': 1, 'start': 0, 'end': 3.0}], 'confidence': 'inferred', 'evidence': EV,
                          'note': 'Low black railing on a white kerb round the east lawn, open at the entry walk (PastVu 1086400, 2021–2025 panoramas).'})
    for i, pt in enumerate(((239.0, 225.5), (237.5, 231.0))):
        tree(f's11a-spruce-{i}', pt, 13.0, 2.6, 2025, 2025, 'Norway spruces by the SW corner (2021–2025 panoramas).', 'spruce', EV_PANO)
    for i, pt in enumerate(((228.0, 248.0), (229.5, 258.5), (240.5, 264.5), (226.0, 262.0))):
        tree(f's11a-broadleaf-{i}', pt, 14.0, 3.6, 2025, 2025, 'Birch, maple and linden mass west of the pavilion (2021–2025 panoramas).', 'broadleaf', EV_PANO)
        tree(f's11a-broadleaf-2005-{i}', pt, 9.0, 2.6, 2005, 2005, 'The same group, younger (2012 panorama).', 'broadleaf', EV_PANO)
    for i, pt in enumerate(((270.0, 207.0), (273.5, 213.0))):
        tree(f's11a-chestnut-{i}', pt, 11.0, 3.4, 2025, 2025, 'Horse-chestnuts on the boulevard SE of the pavilion (2024 panorama).', 'broadleaf', EV_PANO)
    out['objects'].append({'id': 's11b-lamp', 'kind': 'lamp', 'position': [180.0, 206.0], 'from': 2025, 'to': 2025, 'confidence': 'inferred',
                           'evidence': EV_PANO, 'note': 'Cobra-head street lamp by the substation drive (2024–2025 panoramas).'})
    out['spaces'].append({'id': 's11b-yard', 'name': 'Сиреневый 11Б · асфальтированный двор', 'style': 'asphalt', 'lift': .03, 'from': 2025, 'to': 2025,
                          'points': [[193.8, 206.0], [216.0, 210.6], [223.0, 207.0], [224.5, 203.5], [196.0, 199.0]],
                          'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Asphalt yard south and east of the substation (2024–2025 panoramas).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    roads = [r for r in w['roads']+w['environment']['paths']]
    g = grounds(roads)
    hedge = next(h for h in w['environment']['hedges'] if h['id'] == 'hedge-osm-way-27950188-380-right-0')
    pts = hedge['points']
    north = [p for p in pts if p[1] > 243.0]
    south = [p for p in pts if p[1] < 237.5]
    g['hedges'].append({**{k: v for k, v in hedge.items() if k != 'points'}, 'id': 's11a-hedge-south', 'points': south,
                        'note': hedge['note']+' Split at the 11А entry walk (kindergarten/pavilion review 2026-12-16).'})
    edits = [{'collection': 'buildings', 'id': PHANTOM, 'action': 'remove',
              'note': 'Phantom outline: OSM 2019 trace of the ice-cream kiosk node; the kiosk stands about 11 m west (reference-s11-kiosk).'},
             {'collection': 'hedges', 'id': hedge['id'], 'action': 'set', 'fields': {'points': north},
              'note': 'Opened at the 11А entry walk; the southern part continues as s11a-hedge-south.'}]
    for pid in ('s11a-entry-walk',):
        edits.append({'collection': 'paths', 'id': pid, 'action': 'dropYears', 'years': [1985],
                      'note': 'No pavilion before about 1998; the 1985 continuity copy is withdrawn.'})
    out = {'note': 'Сиреневый 11А, the ice-cream kiosk and 11Б by era (scripts/generators/sirenevy11.py).',
           'buildings': {A: pavilion(Frame(A_FP)), B: substation(Frame(B_FP)), **kiosk(), **utility()}, **g, 'eraEdits': edits}
    (ROOT/'data/overrides/sirenevy11.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('pavilion parts', len(out['buildings'][A]['eraModel']['value']['parts']), 'trees', len(g['trees']), 'hedge', len(north), len(south))


if __name__ == '__main__':
    main()
