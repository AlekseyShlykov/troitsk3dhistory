"""Центральная улица, 28 and its surroundings in 1985 / 2005 / 2025
(owner request 2026-12-15: rebuild the house, finishes and surroundings from
photographs).

Sources (reference only, no pixels redistributed):
* PastVu cards, all geotagged within 30 m of the house: 664963 (1984–85, tower
  standing in a view from Солнечная 10), 1037810 (1987, acceptance of the house
  "where the ZAGS will be"), 1070605 / 1057096 / 1306061 (1989–95, covered
  gallery on brick piers with a ribbed metal soffit and a brick parapet),
  1695583 (2000, glazed ZAGS entrance in white aluminium frames between brick
  piers), 1817226 / 682847 / 682846 (1991, brick enclosure walls, piers and the
  south brick stair; brick-walled yard with gates and forest east of the drive),
  2507825 (1999, kiosk and forest south-east of the house), 665555 (1978–80, the
  site still open beside a birch grove), 1236423 (1980–82, Сиреневый 1 west
  terrace with pipe railings, steps and ramp to the passage).
* Yandex panoramas 2010/2015/2018/2020/2024/2025 around the house (aggregate
  "marble crumb" end walls with a stair-window column, brick two-storey base with
  arched windows, west entrance canopy and ramp, north porch and stair, the
  two-storey annex south of Сиреневый 1 present by 2010).
* Esri World Imagery (outline of the annex south of Сиреневый 1, woodland edges).
All dimensions are estimated from views; nothing is surveyed.
Writes data/overrides/central28.json.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-44104629'
EV = ['pastvu-central28-1984-2000', 'central28-panoramas-2010-2025', 'operator-passport-58757']
EV_PANO = ['central28-panoramas-2010-2025']


def box(edge, s, d, y, mat, **k):
    return {'kind': 'box', 'edge': edge, 's': [round(v, 3) for v in s], 'd': [round(v, 3) for v in d], 'y': [round(v, 3) for v in y], 'mat': mat, **k}


def pane(edge, s, y, glass='glass', frame='frame', divisions=2, d=.12):
    return {'kind': 'pane', 'edge': edge, 's': [round(v, 3) for v in s], 'y': list(y), 'd': d, 'glass': glass, 'frame': frame, 'divisions': divisions}


def arch(edge, c, w, y0, spring, mat='glass', frame='frame', d=.12):
    """Arched window: rectangular lower pane plus a round head standing proud of the wall."""
    return [pane(edge, [c-w/2, c+w/2], [y0, spring], mat, frame, 2, d),
            {'kind': 'disc', 'edge': edge, 's': round(c, 3), 'y': spring, 'r': w/2, 'depth': .03, 'd0': d, 'mat': mat, 'rim': frame}]


PAL_2025 = {
    'brick': {'finish': 'brick', 'color': '#a8553b'}, 'base': {'finish': 'brick', 'color': '#c27a4c'},
    'pier': {'finish': 'stone', 'color': '#8b867d'}, 'stone': {'finish': 'stone', 'color': '#9b978d'},
    'paving': {'finish': 'concrete', 'color': '#a7a39a'}, 'trim': {'finish': 'concrete', 'color': '#d9d6cc'},
    'soffit': {'finish': 'ribs', 'color': '#c9cbc6'}, 'glass': {'finish': 'glass', 'color': '#56686a'},
    'entryGlass': {'finish': 'glass', 'color': '#3e4c4d'}, 'entryFrame': {'finish': 'paint', 'color': '#4b5052'},
    'frame': {'finish': 'paint', 'color': '#dcdcd6'}, 'metal': {'finish': 'metal', 'color': '#a9adab'},
    'door': {'finish': 'metal', 'color': '#7f8687'}, 'rail': {'finish': 'paint', 'color': '#7b8184'},
    'redPanel': {'finish': 'brick', 'color': '#b24a32'}, 'grass': {'finish': 'paint', 'color': '#557a3c'},
    'sign': {'finish': 'sign', 'color': '#24456e'}, 'column': {'finish': 'concrete', 'color': '#b8b5ad'},
}
# 1989–2000 photographs: bare brick piers, white aluminium ZAGS glazing, light pipe rails.
PAL_2005 = {**PAL_2025, 'brick': {'finish': 'brick', 'color': '#ad5a3e'}, 'pier': {'finish': 'brick', 'color': '#ad5a3e'},
            'entryGlass': {'finish': 'glass', 'color': '#6d8584'}, 'entryFrame': {'finish': 'paint', 'color': '#e9e9e3'},
            'rail': {'finish': 'paint', 'color': '#c9ccc8'}, 'door': {'finish': 'metal', 'color': '#8d7f6c'}}

FLOOR, PLINTH, BASE_TOP = 2.7, .65, 6.05  # two-storey brick base: plinth + 2 floors


def central28():
    parts = []
    lengths = {0: 33.48, 1: 5.37, 2: 2.78, 3: 11.87, 4: 32.92, 5: 5.0, 6: 3.35, 7: 12.26}
    # --- Brick base of two storeys on every face (photos 1989–2025), white cornice above it.
    for edge, L in lengths.items():
        parts += [box(edge, [-.06, L+.06], [0, .12], [-.35, BASE_TOP], 'brick'), box(edge, [-.06, L+.06], [0, .2], [BASE_TOP, BASE_TOP+.14], 'trim'),
                  box(edge, [-.06, L+.06], [.1, .16], [-.35, .55], 'base')]
    # Red-brick stair-window columns on the aggregate end walls (south and north), from the base to the roof.
    for edge, c in ((7, 6.13), (3, 5.94)):
        for k in range(2, 16):
            lv = PLINTH+k*FLOOR
            parts.append(box(edge, [c-.85, c+.85], [0, .05], [lv+2.15, lv+FLOOR+.65 if k < 15 else lv+FLOOR], 'redPanel'))
        parts.append(box(edge, [c-.85, c+.85], [0, .05], [BASE_TOP+.14, PLINTH+2*FLOOR+.65], 'redPanel'))

    # --- East (street) face, edge 0: s runs north from the south corner, d east.
    for a, b in ((1.4, 4.6), (5.4, 8.8), (21.6, 24.6), (25.4, 28.6), (29.4, 32.4)):
        parts.append(pane(0, [a, b], [.75, 2.9], divisions=3))
    for k in range(8):
        parts += arch(0, 2.55+k*4.05, 1.8, 4.0, 5.05)
    # Covered gallery of the former ZAGS (1989–2000 photos; stone-clad piers and dark doors in 2025).
    g0, g1, depth = 10.5, 20.5, 3.3
    parts += [box(0, [g0, g1], [.12, depth], [2.9, 3.02], 'soffit'), box(0, [g0-.1, g1+.1], [.12, depth+.12], [3.02, 3.8], 'brick'),
              box(0, [g0-.1, g1+.1], [.12, depth+.14], [3.8, 3.92], 'trim'),
              box(0, [g0, g1], [.12, depth-.45], [-.35, .12], 'paving', walk=True)]
    for s in (g0+.3, 13.95, 17.05, g1-.3):
        parts.append(box(0, [s-.28, s+.28], [depth-.55, depth], [-.35, 2.9], 'pier', solid=True))
    for a, b in ((g0+.58, 13.67), (17.33, g1-.58)):
        parts += [box(0, [a, b], [depth-.5, depth-.15], [-.35, 1.1], 'brick', solid=True), box(0, [a-.02, b+.02], [depth-.55, depth-.1], [1.1, 1.17], 'trim')]
    parts += [pane(0, [12.6, 18.4], [.12, 2.75], 'entryGlass', 'entryFrame', 5), box(0, [12.6, 18.4], [.12, .2], [2.75, 2.9], 'entryFrame')]

    # --- West face, edge 4: s runs south from the north corner, d west. Main (residential) entrance at s≈18.1.
    e0, e1, ed = 14.2, 22.2, 4.6
    parts += [box(4, [e0-.05, e1+.05], [.12, ed+.1], [2.95, 3.95], 'brick'), box(4, [e0, e1], [.12, ed], [2.85, 2.95], 'soffit'),
              box(4, [e0-.05, e1+.05], [.12, ed+.12], [3.95, 4.07], 'trim'),
              box(4, [e0-.05, e0+.4], [.12, ed], [-.35, 2.85], 'brick', solid=True),
              {'kind': 'column', 'edge': 4, 's': e1-.35, 'd': ed-.35, 'top': 2.85, 'r': .28, 'mat': 'column'},
              box(4, [e0+.4, e1], [.12, ed-.2], [-.35, .45], 'paving', walk=True),
              {'kind': 'stairs', 'edge': 4, 'axis': 'd', 'run': [ed+.9, ed-.2], 'across': [e0+.6, e1-.9], 'top': .45, 'steps': 3, 'mat': 'stone'},
              pane(4, [16.9, 19.5], [.45, 2.6], 'door', 'frame', 2), pane(4, [15.6, 20.8], [2.6, 2.84], 'glass', 'frame', 4)]
    for c in (3.2, 7.4, 11.4, 25.4, 29.6):
        parts += arch(4, c, 2.0, .9, 2.55)
    for k in range(10):
        c = 1.8+k*3.25
        if not (e0-.4 < c < e1+.4):
            parts.append(pane(4, [c-.75, c+.75], [3.95, 5.45], divisions=2))
    # 2025: ramp with steel rails along the facade south of the porch.
    parts += [{'kind': 'ramp', 'edge': 4, 'axis': 's', 'run': [e1, e1+6.4], 'across': [.4, 1.9], 'top': .45, 'filled': True, 'mat': 'stone',
               'rail': {'mat': 'rail', 'heights': [.5, .9], 'post': 1.6}, 'eras': [2025]}]

    # --- North end, edge 3 (s from the north-east step westward, d north): porch box and brick stair to a raised door.
    parts += [box(3, [4.6, 7.3], [.12, 1.7], [-.35, 1.2], 'brick', walk=True),
              box(3, [4.4, 7.5], [.12, 1.95], [3.3, 3.95], 'brick'), box(3, [4.4, 7.5], [.12, 1.97], [3.95, 4.05], 'trim'),
              pane(3, [5.35, 6.55], [1.2, 3.25], 'door', 'frame', 1),
              {'kind': 'stairs', 'edge': 3, 'axis': 's', 'run': [11.6, 7.3], 'across': [.15, 1.55], 'top': 1.2, 'steps': 8, 'mat': 'stone'},
              {'kind': 'beam', 'edge': 3, 'from': [11.7, 1.7, {'ground': .45}], 'to': [7.3, 1.7, 1.65], 'w': .3, 'h': .9, 'mat': 'brick'},
              {'kind': 'rail', 'edge': 3, 'points': [[11.7, 1.7, 'ground'], [7.3, 1.7, 1.2]], 'mat': 'brick', 'heights': [.95], 'post': 4.4, 'solid': True}]

    # --- South end (edges 5–7): brick stair tower, landing and flight; enclosures, double pier, raised bed (1991 and 2024/25 views).
    parts += [box(7, [.4, 4.4], [.12, 3.6], [-.35, 5.3], 'brick', solid=True), box(7, [.3, 4.5], [.05, 3.7], [5.3, 5.42], 'trim'),
              box(7, [4.4, 9.4], [1.2, 3.6], [-.35, 2.55], 'brick', walk=True),
              box(7, [4.4, 9.4], [3.3, 3.6], [2.55, 3.45], 'brick', solid=True),
              pane(7, [5.8, 7.0], [0, 2.05], 'door', 'metal', 1), box(7, [5.6, 7.2], [.12, .9], [2.1, 2.18], 'metal'),
              {'kind': 'stairs', 'edge': 7, 'axis': 's', 'run': [15.8, 9.4], 'across': [.15, 3.3], 'top': 2.55, 'steps': 16, 'mat': 'stone'},
              {'kind': 'beam', 'edge': 7, 'from': [15.8, 3.45, {'ground': .5}], 'to': [9.4, 3.45, 2.95], 'w': .3, 'h': 1.0, 'mat': 'brick'},
              {'kind': 'rail', 'edge': 7, 'points': [[15.8, 3.45, 'ground'], [9.4, 3.45, 2.55]], 'mat': 'brick', 'heights': [.95], 'post': 3.3, 'solid': True}]
    for s, d in (([10.0, 18.0], [5.0, 5.3]), ([10.0, 18.0], [8.2, 8.5]), ([10.0, 10.3], [5.0, 8.5]), ([17.7, 18.0], [5.0, 8.5])):
        parts += [box(7, s, d, [-.35, .95], 'brick', solid=True), box(7, [s[0]-.03, s[1]+.03], [d[0]-.03, d[1]+.03], [.95, 1.02], 'trim')]
    parts += [box(7, [9.5, 10.3], [8.55, 9.0], [-.35, 2.6], 'brick', solid=True), box(7, [9.4, 10.4], [8.5, 9.05], [2.6, 2.7], 'trim'),
              box(7, [-3.5, .3], [3.7, 6.6], [-.35, .45], 'brick', solid=True), box(7, [-3.3, .1], [3.9, 6.4], [.45, .47], 'grass')]

    # --- 2025 only: shop/clinic signage bands, terrace with parapet and steps north of the gallery (2025 owner panoramas).
    for a, b in ((1.4, 8.8), (21.6, 32.4)):
        parts.append({**box(0, [a, b], [.12, .2], [2.95, 3.3], 'sign'), 'eras': [2025]})
    parts += [{**box(0, [20.7, 31.5], [.12, 3.0], [-.35, .9], 'paving', walk=True), 'eras': [2025]},
              {**box(0, [20.7, 31.5], [3.0, 3.3], [-.35, 1.75], 'brick', solid=True), 'eras': [2025]},
              {'kind': 'stairs', 'edge': 0, 'axis': 's', 'run': [34.0, 31.5], 'across': [.3, 3.0], 'top': .9, 'steps': 6, 'mat': 'stone', 'eras': [2025]}]
    # 1989–2000: open lawn with shrubs in front of the walkway north of the gallery (PastVu 1057096) — no extra volume.

    note = ('Interpreted from PastVu photographs 1984–2000 and Yandex panoramas 2010–2025 (see scripts/generators/central28.py): '
            'brick two-storey base, arched first-floor windows, the former ZAGS gallery (brick piers, ribbed soffit, parapet; '
            'piers stone-clad and doors dark in 2025), west entrance canopy, north porch stair, south stair tower, red-brick '
            'stair-window columns on the aggregate end walls. Dimensions estimated from views, not surveyed.')
    model = {'basis': 'central28-1987-2025', 'palettes': {'2005': PAL_2005, '2025': PAL_2025}, 'parts': parts}
    aggregate = {'finish': 'aggregate', 'color': '#d3d6d1', 'windowWidth': 1.35, 'windowHeight': 1.5, 'brickBase': BASE_TOP, 'baseColor': '#a8553b'}
    return {
        'started': {'value': {'earliest': 1984, 'latest': 1985}, 'confidence': 'inferred', 'evidence': ['pastvu-central28-1984-2000', 'operator-passport-58757'],
                    'note': 'PastVu 664963 (dated 1984–85 by the uploader) shows the tower standing; the operator passport gives 1987 completion and PastVu 1037810 (1987) the acceptance. In 1985 the house is shown under construction.'},
        'constructionFrame': {'value': {'from': 1985, 'to': 1985, 'slabThickness': .22, 'columnWidth': .4, 'baySpacing': 3.2}, 'confidence': 'inferred',
                              'evidence': ['pastvu-central28-1984-2000'], 'note': 'Full-height structure in 1985 (tower already standing in 1984–85 view); cladding progress unknown. Procedural frame, not a structural drawing.'},
        'wallFinishes': {'value': [{'from': 1987, 'edges': [e], **aggregate, 'windowColumns': cols} for e, cols in ((1, [.5]), (2, []), (3, [.5]), (5, [.5]), (6, []), (7, [.5]))],
                         'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Pale "marble crumb" aggregate end walls with dark specks and floor grooves (2024/2025 panoramas); same finish assumed since completion.'},
        # Loggias start above the brick base; light ribbed parapets in 2024/25. The 2010 panorama shows more open
        # and timber-framed loggias with greyer parapets, used for 2005.
        # The authored arches and panes replace every generic ground-floor opening.
        'towerDetail': {'value': {'groundFloors': [], 'plinths': [], 'loggias': {'edgeFromFloor': {'0': 2, '4': 2}, 'claddingColor': '#cfd3d0',
                                              'periods': {'2005': {'openShare': .35, 'woodShare': .45, 'claddingColor': '#b9bcb7'}}}}},
        'siteModel': {'value': {'basis': 'central28-authored-entrances', 'palettes': {'2025': {'brick': PAL_2025['brick']}}, 'parts': []},
                      'confidence': 'inferred', 'evidence': EV,
                      'note': 'Empty site model: the house entrances are authored in eraModel (west canopy, ZAGS gallery, north and south stairs), so generic porches are not drawn.'},
        'eraModel': {'value': model, 'confidence': 'inferred', 'evidence': EV, 'note': note},
    }


def rect(c, u, hu, hv):
    v = (u[1], -u[0])
    return [[round(c[0]+sx*u[0]*hu+sy*v[0]*hv, 2), round(c[1]+sx*u[1]*hu+sy*v[1]*hv, 2)] for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def attr(value, evidence, note=None, confidence='inferred'):
    a = {'value': value, 'confidence': confidence, 'evidence': evidence}
    if note:
        a['note'] = note
    return a


def reference_building(id, address, footprint, kind, floors, height, observed, note, extra):
    return {'id': id, 'osmId': 0, 'address': address, 'footprint': footprint, 'kind': kind,
            'floors': attr(floors, EV_PANO), 'height': attr(height, EV_PANO, note),
            'completed': attr(None, [], confidence='unknown'), 'started': attr(None, [], confidence='unknown'),
            'demolished': attr(None, [], confidence='unknown'), 'series': attr(None, [], confidence='unknown'),
            'facade': attr('brick' if kind != 'kiosk' else 'utility', EV_PANO),
            'presence': attr(note, EV, confidence='unknown'), 'states': [], 'tags': {}, 'background': False,
            'observedPeriods': observed,
            'presencePeriods': [{'year': y, 'confidence': 'inferred', 'evidence': EV, 'note': note} for y in observed if y < 2025],
            **extra}


def main():
    u = (0.975, 0.221)  # long axis of Сиреневый 1 / the drive, east-ish
    annex = [[249.5, -74.4], [262.9, -77.0], [263.7, -80.3], [266.8, -79.6], [268.9, -88.9], [253.6, -92.3]]
    annex_note = ('Сиреневый бульвар, 1В: two storeys, brown-brick piers and parapet with yellow brick panels, rounded north-west corner '
                  '(Yandex geocoder; June 2015 and 2018–2025 panoramas from Центральная; current imagery); not mapped in OSM. '
                  'Absent in the May 2010 panorama (a shed and an HVAC rack behind the yard wall); in 1991 (PastVu 682846) a brick-walled '
                  'yard with gates, drawn in sirenevy1_complex.py. Outline traced approximately from imagery.')
    kiosk_note = ('Kiosk with siding walls and a brown metal roof across the drive south-east of Центральная 28 (PastVu 2507825, June 1999); '
                  'position estimated from the photo. Its place is later taken by Сиреневый 1Б.')
    buildings = {
        BID: central28(),
        'reference-sirenevy1-south-annex': reference_building(
            'reference-sirenevy1-south-annex', 'Сиреневый бульвар, 1В', annex, 'commercial', 2, 7.4, [2025], annex_note,
            {'civic': attr({'kind': 'centre', 'from': 2025, 'glazedEdges': [], 'frameColor': '#5b3a2c', 'bayWidth': 3.0,
                            'rows': [{'center': 1.7, 'height': 1.9}, {'center': 5.0, 'height': 1.6}]}, EV_PANO),
             'wallFinishes': attr([{'from': 2025, 'edges': list(range(6)), 'finish': 'brick', 'color': '#dca055'}], EV_PANO),
             'eraModel': attr({'basis': 'sirenevy1v', 'note': 'Brown-brick parapet band and corner piers over yellow panels (2015–2025 panoramas).',
                               'palettes': {'2025': {'brown': {'finish': 'brick', 'color': '#7a4632'}}},
                               'parts': [{'kind': 'box', 'edge': e, 's': [0, round(math.dist(annex[e], annex[(e+1) % 6]), 2)], 'd': [0, .06], 'y': [6.5, 7.6], 'mat': 'brown'} for e in range(6)]
                               + [{'kind': 'box', 'edge': e, 's': [0, .9], 'd': [0, .08], 'y': [0, 7.6], 'mat': 'brown'} for e in range(6)]}, EV_PANO),
             'verticalProfile': attr({'floorHeights': [3.4, 3.4], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': 0}, EV_PANO)}),
        'reference-kiosk-central28-1999': reference_building(
            'reference-kiosk-central28-1999', 'Центральная, 28 · киоск напротив (1990-е)', rect((248.6, -104.0), u, 3.1, 1.7), 'kiosk', 1, 3.1, [2005], kiosk_note,
            {'lowRise': attr({'kind': 'pavilion', 'wallColor': '#e4e2d8', 'roofColor': '#5b2b27', 'roofHeight': .7}, ['pastvu-central28-1984-2000'], kiosk_note)}),
    }
    wood_note = ('Mixed birch/pine woodland around the house seen in PastVu photographs 1978–1999 and on current imagery; '
                 'edges approximate. Buildings and routes keep their own clearings.')
    land = [
        {'id': 'central28-wood-south-east', 'kind': 'wood',
         'points': [[244, -97], [262, -97], [283, -92], [300, -100], [318, -104], [330, -122], [300, -178], [262, -186], [246, -150]],
         'periods': [{'year': y, 'confidence': 'inferred', 'evidence': ['pastvu-central28-1984-2000'] + ([] if y < 2025 else EV_PANO), 'note': wood_note} for y in (1985, 2005, 2025)]},
        {'id': 'central28-wood-south', 'kind': 'wood',
         'points': [[202, -112], [232, -112], [242, -128], [238, -150], [204, -152], [196, -130]],
         'periods': [{'year': y, 'confidence': 'inferred', 'evidence': ['pastvu-central28-1984-2000'] + ([] if y < 2025 else EV_PANO), 'note': wood_note} for y in (1985, 2005, 2025)]},
        {'id': 'central28-wood-west-early', 'kind': 'wood',
         'points': [[150, -40], [192, -42], [196, -62], [188, -104], [194, -112], [190, -150], [150, -150]],
         'periods': [{'year': y, 'confidence': 'inferred', 'evidence': ['pastvu-central28-1984-2000'], 'note': 'Birch grove west of the house in 1978–1999 photographs; the 2025 outline comes from the tree-cover review.'} for y in (1985, 2005)]},
    ]
    spaces = [{'id': 'sirenevy1-west-forecourt-1985', 'name': 'Асфальтовая площадка у Дома учёных', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 1985,
               'points': [[229, -84], [246, -84], [252, -40], [245.5, -6], [233, -8], [226, -60]],
               'confidence': 'inferred', 'evidence': ['pastvu-central28-1984-2000'],
               'note': 'Asphalt forecourt west of Сиреневый 1 in the 1980–82 photograph (PastVu 1236423) before the later service road; outline approximate.'}]
    # Connect the landing edges to the service lanes. Keep the 1985 site open.
    for side,points in (
        ('west', [[196.45,-84.14],[197.83,-90.93],[191.86,-91.58],[190.45,-84.95]]),
        ('ramp', [[197.47,-90.27],[199.06,-97.98],[202.66,-97.29],[204.11,-96.99],[204.48,-98.84],[197.59,-100.21],[195.68,-90.62]]),
        ('east', [[222.98,-90.39],[227.06,-89.5],[226.51,-86.85],[245.38,-82.99],
                  [244.44,-78.38],[225.55,-82.2],[224.95,-79.64],[220.86,-80.49]])):
        spaces.append({'id': 'central28-'+side+'-access', 'name': 'Центральная, 28 · подход', 'style': 'asphalt',
                       'approach': True, 'lift': .1, 'points': points, 'from': 2025 if side=='ramp' else 2005,
                       'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO,
                       'note': 'Соединение входа с проездом. Положение и ширина покрытия условны.'})
    out = {'note': 'Центральная 28 and its surroundings by era (scripts/generators/central28.py).', 'buildings': buildings, 'land': land, 'spaces': spaces}
    (ROOT/'data/overrides/central28.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(buildings[BID]['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
