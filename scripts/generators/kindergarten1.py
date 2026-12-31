"""Детский сад №6, Юбилейная улица 1 (OSM 44104667), and its plot by era.
Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 2516330 (1975), 1318440–1318445 (1985), 1591348–1591350 (1987), 1571793, 1571796 (1985),
  1641425 (1998).
* Yandex panoramas 2010-05 (7 positions), 2015-06 (pre-renovation), 2018-08, 2021-10, 2024, 2025-07
  (30 position/year views); OSM territory way 858723798; Esri aerial.
* GitHub issue #1 (2026-12-30): the fence always ran beside the White House with only trees between it and the path,
  and the white store stands inside the plot along the fence. Checked with PastVu 1066781 (about 1990: white posts
  beside the slab path), 1318444/1318445 (1985: store, fence and White House in one view), 1641425 (1998) and the
  panoramas of 2015, 2021, 2024 and 2025. The OSM territory polygon stops about 13 m short of that line.
* Registry and press: МАДОУ «ЦРР Детский сад №6» merged into «Успех» on 07.09.2015; trv-gorod.ru/?p=15878.
The kindergarten stood by 1975 (it was missing from our 1985 data). Buff brick until the re-cladding
between June 2015 and August 2018: white cassettes, beige wood-look panels and red portals.
Photo count: 1985 era 10 (+2 probable), 2005 era 8 views (fewer than ten exist), 2025 era 30.
Writes data/overrides/kindergarten1.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, era_presentations, pane, reference_building, veranda

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-44104667'
FENCE_ID = 'school-fence-osm-way-44104667-0'
EV_PV = ['pastvu-kg1-1975-1998']
EV_PANO = ['kg1-panoramas-2010-2025']
EV = EV_PV+EV_PANO
PL, FH = .5, 3.3
TOP = round(PL+2*FH+.25+.1, 2)
OLD, NEW = [1985, 2005], [2025]
BRICK, WHITE, BEIGE, RED = '#c9a372', '#e2e3df', '#c8b490', '#b3262a'
BEIGE_EDGES = [6, 7, 8, 14, 15, 16, 17, 18]
EV_WEST = ['kg1-west-fence-2026-12-31', 'github-issue-1-2026-12-30']
# Corners of the OSM territory polygon. A and D are not real corners: the plot goes on to the path by the White House.
A, B, C, D = [625.294, 479.921], [728.03, 393.103], [664.726, 322.693], [566.899, 413.752]
GATE_S = -6.6          # vehicle gate on the line A-B, measured from A (2010 and 2021 panoramas)
RING0 = -8.9           # the ring starts at the NW post of that gate
FENCE = [[618.497, 485.665], B, C, [555.4, 424.45], [563.0, 437.3], [610.9, 495.7], [616.6, 489.3], [618.497, 485.665]]
K, N = FENCE[4], FENCE[5]                                   # the side facing the White House
ALONG = ((N[0]-K[0])/math.dist(K, N), (N[1]-K[1])/math.dist(K, N))
AXIS = (.651, .759)                                         # walls of the kindergarten (footprint edge 0)


def look(color, plinth):
    return {'from': 1985, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
            'blankEdges': [], 'plinthHeight': PL, 'plinthColor': plinth}


def model(F):
    n = len(F.fp)
    L = [F.length(e) for e in range(n)]
    p = []
    low, up = [PL+.75, PL+2.45], [PL+FH+.75, PL+FH+2.3]
    for e in range(n):
        k = max(1, int((L[e]-1.8)//3.3))
        pitch = (L[e]-1.8)/k
        for j in range(k):
            c = .9+pitch*(j+.5)
            if e == 9 and c < 5.6:
                continue
            p.append(pane(e, [c-.8, c+.8], low, 2, eras=NEW))
            p.append(pane(e, [c-.8, c+.8], [PL+.6, PL+2.5], 3, eras=OLD))
            p.append(pane(e, [c-.8, c+.8], up, 2))
        p.append(box(e, [0, L[e]], [0, .04], [0, PL], 'plinth'))
        p.append(box(e, [0, L[e]], [-.05, .08], [TOP-.05, TOP+.1], 'coping'))
    # Entrance on the N cross (e9, by v9): 1985/2005 concrete stair; 2025 red portal with a grey door at grade.
    p += [box(9, [0, 5.0], [0, .12], [0, TOP], 'portal', NEW), pane(9, [2.5, 4.0], [0, 2.3], 2, d=.2, glass='greyDoor', eras=NEW),
          pane(9, [1.2, 2.4], up, 2, d=.2, eras=NEW), pane(9, [2.9, 4.1], up, 2, d=.2, eras=NEW),
          pane(9, [2.4, 4.1], [PL+.1, PL+2.4], 2, glass='door', eras=OLD),
          box(9, [1.75, 4.75], [0, 1.5], [0, PL+.3], 'stair', OLD, walk=True, solid=True),
          {'kind': 'stairs', 'edge': 9, 'axis': 'd', 'run': [3.0, 1.5], 'across': [1.75, 4.75], 'top': PL+.3, 'steps': 5, 'mat': 'stair', 'eras': OLD},
          box(9, [1.6, 4.9], [0, 1.6], [2.9, 3.1], 'canopy', OLD),
          box(15, [0, 4.5], [0, .12], [0, TOP], 'portal', NEW)]
    # N tip e7: blue address plate and a red-framed glazed vestibule (2025).
    p += [box(7, [6.6, 7.6], [0, .06], [3.0, 3.35], 'plate', NEW),
          box(7, [1.2, 5.6], [0, 2.0], [0, 2.9], 'vestGlass', NEW, solid=True), box(7, [1.0, 5.8], [-.1, 2.2], [2.9, 3.1], 'portal', NEW)]
    pal = {'glass': {'finish': 'glass', 'color': '#5f6e70'}, 'frame': {'finish': 'paint', 'color': '#ece8dc'},
           'door': {'finish': 'paint', 'color': '#6a4a32'}, 'plinth': {'finish': 'concrete', 'color': '#9a968c'},
           'coping': {'finish': 'metal', 'color': '#9a9b98'}, 'stair': {'finish': 'concrete', 'color': '#a3a098'},
           'canopy': {'finish': 'concrete', 'color': '#9a9b98'}}
    pal85 = {**pal, 'frame': {'finish': 'paint', 'color': '#d8d2c0'}}
    pal25 = {**pal, 'frame': {'finish': 'paint', 'color': '#f4f4f1'}, 'plinth': {'finish': 'stone', 'color': '#8a8c8a'},
             'coping': {'finish': 'metal', 'color': '#d5d7d6'}, 'portal': {'finish': 'paint', 'color': RED},
             'greyDoor': {'finish': 'metal', 'color': '#7d8284'}, 'plate': {'finish': 'paint', 'color': '#2f5fa8'},
             'vestGlass': {'finish': 'glass', 'color': '#5c7480'}}
    return {'basis': 'kindergarten1-1975-2025', 'note': 'Two-storey zigzag kindergarten: buff brick with concrete entrance stairs until 2015–18; '
            'white cassettes, beige wood-look panels and red portals after.', 'palettes': {'1985': pal85, '2005': pal, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Детский сад №6 (OSM old_name «№37», unverified); merged into «Успех» in 2015. Standing by 1975 (PastVu 2516330) and photographed '
            'inside its fence in 1985–87 (1318440–1318445, 1591348–1591350). Buff brick until the 2015–18 re-cladding (Yandex 2015-06 brick, 2018-08 panels).')
    n = len(F.fp)
    white = [e for e in range(n) if e not in BEIGE_EDGES]
    fin = [{'from': 2025, 'edges': white, 'finish': 'siding', 'color': WHITE}, {'from': 2025, 'edges': BEIGE_EDGES, 'finish': 'siding', 'color': BEIGE},
           {'from': 1985, 'edges': list(range(n)), 'finish': 'brick', 'color': BRICK}]
    return {'name': 'Детский сад №6', 'address': 'Юбилейная улица, 1',
            'completed': attr(None, EV_PV, 'Unknown; standing by 1975 (PastVu 2516330). Neighbours date from 1967–71.', confidence='unknown'),
            'facade': attr('brick', EV, 'Buff brick until 2015–18; ventilated cassettes and wood-look panels after.'),
            'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
            'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'PastVu 2516330 (1975) and 1318440–1318445 (1985) inside the plot.'},
                                {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'PastVu 1641425 (1998) and the 2010 panoramas.'}],
            'floors': attr(2, EV, 'Two storeys.'), 'height': attr(TOP, EV, 'About 7.3–7.6 m to the parapet (estimated).'),
            'verticalProfile': attr({'floorHeights': [FH, FH], 'plinth': PL, 'roofSlab': .25, 'technicalHeight': .1}, EV),
            'appearance': attr(look(WHITE, '#8a8c8a'), EV), 'architecture': attr({'facadeColor': WHITE, 'bayWidth': 3.3}, EV),
            'wallFinishes': attr(fin, EV, 'Newest first. Only e9, e13, e7 and e15 are observed in 2025; hidden faces follow them (inferred).'),
            'facadeWindows': attr([], EV, 'Openings authored in the era model.'),
            'entrances': attr([], EV, 'The observed entrance (e9 by v9) is part of the era model; other doors unknown.'),
            'eraModel': attr(model(F), EV),
            'presentationPeriods': era_presentations(fin, EV, 'Buff brick before the 2015–18 re-cladding (PastVu 1975–1998, panoramas 2010/2015).',
                                                     observed={1985: 1985, 2005: 2010},
                                                     extra={y: {'appearance': attr(look(BRICK, '#9a968c'), EV),
                                                                'architecture': attr({'facadeColor': BRICK, 'bayWidth': 3.3}, EV)} for y in (1985, 2005)})}


def outbuildings():
    out = {}
    # Front (door) corner S, then E, N, W; the long sides are parallel to the fence by the White House.
    S, L, W = (574.8, 437.3), 8.1, 4.4
    out_n = (ALONG[1], -ALONG[0])                           # from the fence into the plot

    def corner(s, d):
        return [round(S[0]+ALONG[0]*s-out_n[0]*d, 2), round(S[1]+ALONG[1]*s-out_n[1]*d, 2)]
    fp = [corner(0, 0), corner(L, 0), corner(L, W), corner(0, W)]
    note = ('Silicate-brick store inside the plot, long side parallel to the fence by the White House, single-slope roof falling to the fence. '
            'PastVu 1318444/1318445 (1985) show the door front with a boarded window; it still stands on the 2021, 2024 and 2025 panoramas. '
            'Position from the crossing of those views, about 2 m.')
    low, high = 2.5, 3.3
    parts = [{'kind': 'profile-wall', 'edge': 1, 'outline': [[0, low], [W, low], [0, high]], 'd': [-L, 0], 'mat': 'wall'},
             {'kind': 'profile-wall', 'edge': 1, 'outline': [[-.45, high+.02], [W+.35, low-.1], [W+.35, low+.03], [-.45, high+.15]], 'd': [-L-.4, .4], 'mat': 'roof'},
             box(0, [-.4, L+.4], [.4, .46], [high-.08, high+.14], 'fascia'),
             pane(0, [4.65, 5.65], [0, 2.75], 1, glass='door', eras=OLD), box(0, [6.45, 7.4], [0, .05], [2.05, 2.75], 'boards', OLD),
             box(0, [4.3, 7.75], [0, .04], [2.78, 3.0], 'lintel', OLD),
             box(0, [.9, 3.3], [0, .06], [0, 2.3], 'gate', NEW), pane(0, [4.7, 5.7], [0, 2.1], 1, glass='door', eras=NEW)]
    white, cream = '#d8d4c8', '#d9c48d'
    pal = {'wall': {'finish': 'brick', 'color': white}, 'roof': {'finish': 'concrete', 'color': '#8f8d88'}, 'fascia': {'finish': 'paint', 'color': '#6f6250'},
           'door': {'finish': 'paint', 'color': '#a39a86'}, 'frame': {'finish': 'paint', 'color': '#6f6250'},
           'boards': {'finish': 'paint', 'color': '#a39a86'}, 'lintel': {'finish': 'concrete', 'color': '#a9a59b'}, 'gate': {'finish': 'metal', 'color': '#2f5a45'}}
    pal25 = {**pal, 'wall': {'finish': 'brick', 'color': cream}, 'roof': {'finish': 'metal', 'color': '#8d8f8c'}, 'fascia': {'finish': 'metal', 'color': '#7a3b2e'},
             'door': {'finish': 'metal', 'color': '#ddd9cd'}, 'frame': {'finish': 'paint', 'color': '#c9c5b8'}}
    fin = [{'from': 2025, 'edges': [0], 'finish': 'brick', 'color': '#ebe9e2'}, {'from': 2025, 'edges': [1, 2, 3], 'finish': 'brick', 'color': cream},
           {'from': 1985, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': white}]
    ev = EV_PV+EV_WEST
    out['reference-kg1-shed'] = reference_building('reference-kg1-shed', 'Юбилейная улица, 1 · сарай', fp, 'utility', 1, low, [1985, 2005, 2025], note, ev, {
        'wallFinishes': attr(fin, ev, note),
        'presentationPeriods': era_presentations(fin, ev, 'Bare silicate brick (1985 photographs); the cream paint is seen only from 2021.', observed={1985: 1985, 2005: 1998}),
        'eraModel': attr({'basis': 'kindergarten1-shed', 'note': note, 'palettes': {'1985': pal, '2005': pal, '2025': pal25}, 'parts': parts}, ev)})
    # Verandas: positions from the 2025 aerial and panoramas; 2005 timber or tan brick, 1985 inferred at the same places.
    timber = {'back': {'finish': 'siding', 'color': '#8a6a4a'}, 'side': {'finish': 'siding', 'color': '#8a6a4a'},
              'post': {'finish': 'metal', 'color': '#5d605f'}, 'floor': {'finish': 'concrete', 'color': '#9a978f'},
              'roof': {'finish': 'concrete', 'color': '#8d8f8c'}}
    tan = {**timber, 'back': {'finish': 'brick', 'color': '#c9a372'}, 'side': {'finish': 'brick', 'color': '#c9a372'}}
    rainbow = ('#e8462a', '#f39a1e', '#f5d23a', '#3cb44a', '#2f6fd0', '#8e44ad')
    spec = [((647, 655, 440, 448), 'flat', timber, {'back': {'finish': 'paint', 'color': '#f2f2ee'}, 'side': {'finish': 'paint', 'color': '#f2f2ee'},
                                                    'roof': {'finish': 'metal', 'color': '#f4f4f1'}, **{f'stripe{k}': {'finish': 'paint', 'color': c} for k, c in enumerate(rainbow)}}, True),
            ((668, 678, 412, 420), 'gable', timber, {'back': {'finish': 'paint', 'color': '#3d7cc9'}, 'side': {'finish': 'paint', 'color': '#3d7cc9'},
                                                     'roof': {'finish': 'metal', 'color': '#f5d23a'}}, False),
            ((588, 600, 398, 406), 'gable', timber, {'back': {'finish': 'paint', 'color': '#3cb44a'}, 'side': {'finish': 'paint', 'color': '#3cb44a'},
                                                     'roof': {'finish': 'metal', 'color': '#2f5a3a'}}, False),
            ((612, 622, 460, 468), 'gable', timber, {'back': {'finish': 'paint', 'color': '#e08bb0'}, 'side': {'finish': 'paint', 'color': '#e08bb0'},
                                                     'roof': {'finish': 'metal', 'color': '#5a5d60'}}, False),
            ((655, 665, 340, 348), 'flat', tan, {'back': {'finish': 'paint', 'color': '#f5d23a'}, 'side': {'finish': 'paint', 'color': '#f5d23a'},
                                                 'roof': {'finish': 'metal', 'color': '#8d8f8c'}}, False)]
    note_v = ('Group veranda of Детский сад №6: colourful panel shelters on the 2018–2025 panoramas; timber plank and one tan-brick flat-roof veranda '
              'in 2010/2015; shed-roof verandas in 1987 (PastVu 1591348). Turned parallel to the building walls as on the 2024 aerial. '
              'Positions ±3 m; 1985 placement inferred.')
    for i, ((x0, x1, z0, z1), roof, old, new, striped) in enumerate(spec):
        cx, cz, hx, hz = (x0+x1)/2, (z0+z1)/2, (x1-x0)/2, (z1-z0)/2
        fp = [[round(cx+AXIS[1]*dx+AXIS[0]*dz, 2), round(cz-AXIS[0]*dx+AXIS[1]*dz, 2)] for dx, dz in ((-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz))]
        pal25 = {**old, 'post': {'finish': 'metal', 'color': '#e8e6df'}, **new}
        rid = f'reference-kg1-veranda-{i}'
        out[rid] = veranda(rid, 'Юбилейная улица, 1 · веранда', fp, {'1985': old, '2005': old, '2025': pal25}, note_v, EV,
                           [1985, 2005, 2025], roof=roof, stripes=(6, [2025]) if striped else None)
    return out


def along(a, b, s, d):
    L = math.dist(a, b)
    u = ((b[0]-a[0])/L, (b[1]-a[1])/L)
    n = (-u[1], u[0])      # left of a→b; for the NE side (A→B) this points into the plot
    return [round(a[0]+u[0]*s+n[0]*d, 2), round(a[1]+u[1]*s+n[1]*d, 2)]


def grounds():
    out = {'fences': [], 'paths': [], 'trees': [], 'spaces': [], 'objects': []}
    ne = math.dist(FENCE[0], B)
    inward = -1   # the fence ring runs clockwise, so the left normal of each side points out of the plot

    def gap(s, w):
        return {'segment': 0, 'start': round(max(0, s-RING0-w/2), 2), 'end': round(min(ne, s-RING0+w/2), 2)}
    g1, g2, g3 = gap(GATE_S, 4.4), gap(50.8, 1.6), gap(84.7, 1.3)
    out['fences'] += [
        {'id': 'kg1-fence-1985', 'points': FENCE, 'style': 'chain-link', 'height': 1.3, 'color': '#d9d6cc', 'from': 1985, 'to': 1985, 'gaps': [g1, g3],
         'confidence': 'inferred', 'evidence': EV_PV+EV_WEST,
         'note': 'White round concrete posts with chain-link in steel frames about 1.2–1.4 m (PastVu 1318443, 1591348–1591350); wicket G3 from Юбилейная open in 1985. '
                 'By the White House it runs beside the path (PastVu 1066781, 1318445).'},
        {'id': 'kg1-fence-2025', 'points': FENCE, 'style': 'picket', 'height': 1.6, 'color': '#2f4a3a', 'from': 2025, 'to': 2025, 'gaps': [g1, g2],
         'confidence': 'inferred', 'evidence': EV_PANO+EV_WEST,
         'note': 'Dark-green bar panels with a diamond ornament (2018–2025 panoramas); vehicle gate «ДЕТИ» by the N corner and a pedestrian double gate to the red door. '
                 'By the White House it runs beside the path (2021, 2024 and 2025 panoramas).'}]
    out['edit_fence'] = {'to': 2005, 'points': FENCE, 'color': '#2f9a3a', 'height': 1.6, 'gaps': [g1]}

    def path(id, name, pts, years, width, note, ev, kind='footway'):
        out['paths'].append({'id': id, 'name': name, 'kind': kind, 'width': width, 'points': pts,
                             'periods': [{'year': y, 'confidence': 'inferred', 'evidence': ev, 'note': note} for y in years]})
    path('kg1-drive', 'Детский сад №6 · проезд', [along(A, B, GATE_S, -6.5*inward), along(A, B, GATE_S, 4.0*inward), [606.0, 461.5], [593.5, 440.5],
                                                     [592.5, 432.0], [596.0, 421.0], [603.0, 406.0]],
         [1985, 2005, 2025], 4.0, 'Inner asphalt drive from the vehicle gate along the NW side to the service yard (PastVu 1318441, 2010 and 2021 panoramas, aerial).',
         EV+EV_WEST, kind='service')
    loop = [along(A, B, s, 5.5*inward) for s in (-5.0, 8.0, 30.0, 50.8, 70.0, 84.7, 100.0, 118.0)]
    path('kg1-loop', 'Детский сад №6 · дорожка вдоль ограды', loop, [1985, 2005, 2025], 2.5,
         'Asphalt loop path about 5 m inside the NE fence (PastVu 1318441, 2010 and 2025 panoramas).', EV)
    path('kg1-g2-walk', 'Детский сад №6 · к красной двери', [along(A, B, 50.8, -5.0*inward), along(A, B, 50.8, 5.5*inward), [641.6, 426.4]], [2025], 1.8,
         'Tiled path from the pedestrian gate to the red-portal door (2018–2025 panoramas).', EV_PANO)
    path('kg1-g3-walk', 'Детский сад №6 · калитка с Юбилейной', [along(A, B, 84.7, -5.5*inward), along(A, B, 84.7, 5.5*inward)], [1985], 1.6,
         'Asphalt approach to the 1985 wicket (PastVu 1318443); later closed and turfed.', EV_PV)
    out['spaces'] += [{'id': 'kg1-sports-2025', 'name': 'Детский сад №6 · спортплощадка', 'style': 'red-paving', 'lift': .04, 'from': 2025, 'to': 2025,
                       'points': [[688.0, 396.0], [700.0, 386.5], [708.0, 396.0], [696.0, 405.5]], 'confidence': 'inferred', 'evidence': EV_PANO,
                       'note': 'Red-brown rubber sports surface in the E corner (2018–2025 panoramas; position ±3 m).'},
                      {'id': 'kg1-service-yard', 'name': 'Детский сад №6 · хозяйственный двор', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 2025,
                       'points': [[598.0, 396.0], [610.0, 396.0], [612.0, 408.0], [600.0, 410.0]], 'confidence': 'inferred', 'evidence': EV,
                       'note': 'Light asphalt service yard west of the building (aerial; 1985 drive in PastVu 1318441).'},
                      {'id': 'kg1-shed-apron', 'name': 'Детский сад №6 · площадка у сарая', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 2025,
                       'points': [[574.9, 437.1], [580.6, 444.1], [592.5, 440.5], [592.0, 431.5], [581.0, 431.8]], 'confidence': 'inferred', 'evidence': EV_PV+EV_WEST,
                       'note': 'Asphalt in front of the store, joined to the drive (PastVu 1318444/1318445; cars park there on the 2021 panorama).'}]

    def tree(id, pt, h, r, f, t, note, sp, ev):
        out['trees'].append({'id': id, 'position': [round(pt[0], 2), round(pt[1], 2)], 'height': h, 'species': sp, 'crownRadius': r,
                             'from': f, 'to': t, 'confidence': 'inferred', 'evidence': list(ev), 'note': note})
    k = 0
    for s in [12.0+9.0*j for j in range(13)]:
        if any(abs(s-c) < 4.0 for c in (2.8, 50.8, 84.7)):
            continue
        pt = along(A, B, s, 2.0*inward)
        for f, h, r in ((1985, 8.0, 2.2), (2005, 15.0, 3.4), (2025, 19.0, 4.0)):
            tree(f'kg1-ne-row-{k}-{f}', pt, h, r, f, f, 'Norway maple / lime row inside the NE fence (PastVu 1318441 young trees 6–9 m; 2010–2025 panoramas).',
                 'broadleaf', EV)
        k += 1
    BC = math.dist(B, C)
    k = 0
    for s in [10.0+6.0*j for j in range(int((BC-14)//6))]:
        pt = along(B, C, s, 6.0*inward)
        if not (665 < pt[0] < 722):
            continue
        for f, h, r in ((1985, 5.0, 1.4), (2005, 14.0, 2.8), (2025, 19.0, 3.4)):
            tree(f'kg1-se-spruce-{k}-{f}', pt, h, r, f, f, 'Norway spruce row inside the fence along Центральная (PastVu 1571793 young spruces 1985; 2010 12–15 m; 2025 18–20 m).',
                 'spruce', EV)
        k += 1
    for i, pt in enumerate(((582.0, 418.0), (590.0, 426.0), (579.5, 431.0))):
        tree(f'kg1-w-{i}', pt, 19.0, 3.4, 2025, 2025, 'Spruces and birches on the W side (2024–2025 panoramas from the west).', 'spruce' if i % 2 == 0 else 'birch', EV_PANO)
        tree(f'kg1-w-{i}-2005', pt, 14.0, 2.8, 2005, 2005, 'The same W trees, younger (2010 panorama).', 'spruce' if i % 2 == 0 else 'birch', EV_PANO)
    # Trees by the White House: between the path and the fence in the earlier eras (PastVu 1066781, 1641425);
    # the present asphalt path lies at the fence and the row stands between it and the road (2015-2025 panoramas).

    def outside(s, d):
        return K[0]+ALONG[0]*s-ALONG[1]*d, K[1]+ALONG[1]*s+ALONG[0]*d
    note_w = 'Row by the White House (PastVu 1066781 and 1641425, 2015–2025 panoramas); trunks, species and heights estimated.'
    for i in range(12):
        s, thuja = 4.0+6.0*i, i % 3 != 1
        tree(f'kg1-nw-row-{i}-1985', outside(s, 1.7), 6.0+(i*5 % 4)*.5, 1.5, 1985, 1985, note_w, 'broadleaf', EV_WEST)
        tree(f'kg1-nw-row-{i}-2005', outside(s, 1.7), 6.0 if thuja else 11.0, 1.0 if thuja else 2.2, 2005, 2005, note_w, 'spruce' if thuja else 'broadleaf', EV_WEST)
        if s < 60:
            tree(f'kg1-nw-row-{i}-2025', outside(s, 4.8), 9.0 if thuja else 14.0, 1.2 if thuja else 2.6, 2025, 2025, note_w, 'spruce' if thuja else 'broadleaf', EV_WEST)
    tree('kg1-willow', (628.0, 444.0), 13.0, 4.0, 2025, 2025, 'Weeping willow near the N cross (2021–2025 panoramas).', 'broadleaf', EV_PANO)
    tree('kg1-young-spruce', (676.0, 425.5), 4.5, 1.3, 2025, 2025, 'Young spruce on the E lawn (2024).', 'spruce', EV_PANO)
    out['objects'].append({'id': 'kg1-garden-lantern', 'kind': 'lamp', 'position': [643.5, 428.8], 'from': 2025, 'to': 2025, 'confidence': 'inferred',
                           'evidence': EV_PANO, 'note': 'Three-globe garden lantern by the red door (2021–2025 panoramas).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    g = grounds()
    fence_fields = g.pop('edit_fence')
    edits = [{'collection': 'fences', 'id': FENCE_ID, 'action': 'set', 'fields': fence_fields,
              'note': 'Limited to the 2005 era: bright-green braced bar panels about 1.6 m (2010 and 2015 panoramas), vehicle gate by the N corner.',
              'evidence': EV_PANO+EV_WEST},
             {'collection': 'roads', 'id': 'osm-way-144324775', 'action': 'periodPoints', 'years': [1985, 2005],
              'points': [[552.189, 406.583], [551.849, 423.504], [559.84, 439.73], [608.15, 499.18], [612.553, 501.761], [617.197, 507.261], [633.093, 526.063],
                         [641.53, 527.487], [655.097, 529.792], [663.843, 533.543], [682.237, 536.694], [712.274, 528.189], [730.006, 525.829],
                         [756.799, 526.229], [791.656, 496.496]],
              'note': 'By the White House the older slab path ran about 1.7 m nearer to the building than the present one, leaving a strip with trees by the '
                      'kindergarten fence (PastVu 1066781, 1572067). Offset estimated.',
              'evidence': EV_WEST}]
    out = {'note': 'Детский сад №6 at Юбилейная улица 1 by era (scripts/generators/kindergarten1.py).',
           'buildings': {BID: building(F), **outbuildings()}, **g, 'eraEdits': edits}
    (ROOT/'data/overrides/kindergarten1.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'trees', len(g['trees']), 'paths', [p['id'] for p in g['paths']])


if __name__ == '__main__':
    main()
