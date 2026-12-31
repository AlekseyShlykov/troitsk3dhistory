"""Центральная 5 (OSM way 92370796) by era. GitHub issue #2, 2026-12-30: the house was missing in 1985.

Sources (reference only, no pixels redistributed):
* PastVu 1092640 (1955, taken from this house), 1485837 (1960s: long side with its gable), 1092722 (1965, from this
  house towards No. 4), 662502 (1977: street gable, plaster, chimneys), 754108 (about 2000: asbestos-cement roof).
* Yandex panoramas 2010-05, 2012-05, 2015-06, 2024-05, 2025-07; Esri aerial for the roof planes.
The house is seen before and after 1985 (1977 and 2000), so its presence then is inferred, not photographed.
The construction year is unknown: standing by 1955. The wall colour of 1985 is a guess after house No. 4 (colour
photograph of about 2000). The SE end and most of the NE side are hidden by trees and follow the visible sides.
Writes data/overrides/central5.json.
"""
import json
from pathlib import Path

from era_parts import Frame, attr, box, era_presentations, pane

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-92370796'
EV_PV = ['pastvu-central5-1955-2000']
EV_PANO = ['central5-panoramas-2010-2025']
EV = EV_PV+EV_PANO
PL, FH = .5, 3.1
EAVE = round(PL+2*FH+.1, 2)
RISE = 4.0
SIDED = [2005, 2025]                     # siding, seen from 2010
OCHRE, CREAM, YELLOW = '#d3b06a', '#ddcfa0', '#dac689'
SLATE, METAL = '#94958f', '#8a9296'


def model(F):
    L = [F.length(e) for e in range(5)]
    low, up = [PL+.55, PL+2.1], [PL+FH+.6, PL+FH+2.15]
    p = [box(e, [0, L[e]], [0, .05], [0, PL], 'plinth') for e in range(5)]

    def column(edge, c, wide):
        w = 1.0 if wide else .58
        for y in (low, up):
            p.append(pane(edge, [c-w, c+w], y, 3 if wide else 2))
    for c in (3.4, 7.0, 10.5):            # street gable: three narrow columns at the S side, a blank N part (1977, 2012)
        column(0, c, False)
    k = 0
    while 2.9+3.25*k < L[4]-1.5:          # long side towards No. 7: narrow and wide windows alternate (1960s, 2010)
        column(4, L[4]-(2.9+3.25*k), k % 2 == 1)
        k += 1
    k = 0
    while 3.4+3.6*k < L[1]-1.5:           # yard side: the two columns by the street are wide (2012, 2025)
        column(1, 3.4+3.6*k, k < 2 or k % 2 == 0)
        k += 1
    for c in (3.4, 7.0, 10.5):
        column(2, c, False)
    G = 13.4                              # street gable: from the S corner, ridge inwards
    p += [{'kind': 'profile-wall', 'edge': 0, 'outline': [[.02, EAVE], [G, EAVE], [G/2, EAVE+RISE-.12]], 'd': [-.25, .02], 'mat': 'wall'},
          {'kind': 'gable', 'edge': 4, 's': [L[4]-9.2, L[4]], 'd': [-G, 0], 'y': EAVE, 'rise': RISE, 'overhang': .35, 'mat': 'roof'},
          {'kind': 'disc', 'edge': 0, 's': G/2, 'y': EAVE+1.9, 'r': .38, 'depth': .05, 'd0': .02, 'mat': 'relief', 'eras': [1985]}]
    c, h = 6.5, 3.0                       # gable of the long side, centred on its second column
    p += [{'kind': 'profile-wall', 'edge': 4, 'outline': [[L[4]-c-h, EAVE], [L[4]-c+h, EAVE], [L[4]-c, EAVE+2.55]], 'd': [-.25, .02], 'mat': 'wall'},
          {'kind': 'gable', 'edge': 0, 's': [0, 6.4], 'd': [-c-h, -c+h], 'y': EAVE, 'rise': 2.75, 'overhang': .35, 'mat': 'roof'}]
    W, d = L[0], 7.6                      # dormer over the yard side
    p += [box(1, [d-.7, d+.7], [-3.4, -1.3], [EAVE+.2, EAVE+2.1], 'dormer'), pane(1, [d-.35, d+.35], [EAVE+1.0, EAVE+1.8], 1, d=-1.27),
          {'kind': 'gable', 'edge': 0, 's': [W-4.2, W-1.3], 'd': [-d-.7, -d+.7], 'y': EAVE+2.1, 'rise': .55, 'overhang': .2, 'mat': 'roof'}]
    for s in (11.5, 16.0):                # brick chimneys on the yard slope (1977); none on the panoramas
        p.append(box(1, [s, s+.95], [-4.6, -4.0], [EAVE+1.2, EAVE+3.9], 'chimney', [1985]))
    base = {'glass': {'finish': 'glass', 'color': '#5f6e70'}, 'relief': {'finish': 'paint', 'color': '#e4dcc6'}, 'chimney': {'finish': 'brick', 'color': '#a9705a'}}

    def pal(wall, finish, roof, metal, plinth, frame, dormer):
        return {**base, 'wall': {'finish': finish, 'color': wall}, 'roof': {'finish': 'metal' if metal else 'concrete', 'color': roof},
                'plinth': {'finish': 'concrete' if not metal else 'metal', 'color': plinth}, 'frame': {'finish': 'paint', 'color': frame},
                'dormer': {'finish': 'paint', 'color': dormer}}
    return {'basis': 'central5-1955-2025', 'note': 'Two-storey plastered house with a hipped roof, a street gable and a second gable on the long side; siding by 2010.',
            'palettes': {'1985': pal(OCHRE, 'paint', SLATE, False, '#8d8a82', '#d9d2c0', '#c9c2ae'),
                         '2005': pal(CREAM, 'paint', SLATE, True, '#6b4540', '#f0eee6', '#d6d2c6'),
                         '2025': pal(YELLOW, 'paint', METAL, True, '#5d3a36', '#f4f4f1', '#d6d2c6')}, 'parts': p}


def look(color, plinth):
    return {'from': 1985, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': [],
            'plinthHeight': PL, 'plinthColor': plinth}


def roof(color):
    return attr({'from': 1985, 'rise': RISE, 'overhang': .45, 'color': color, 'corners': [0, 1, 2, 4]}, EV,
                'Hipped main roof (aerial, 2012 and 2025 panoramas); the two gables are part of the era model. Rise estimated from the 2012 view.')


def building(F):
    edges = list(range(5))
    fin = [{'from': 2025, 'edges': edges, 'finish': 'cladding', 'color': YELLOW}, {'from': 2005, 'edges': edges, 'finish': 'cladding', 'color': CREAM},
           {'from': 1985, 'edges': edges, 'finish': 'paint', 'color': OCHRE}]
    paint = 'Plaster until the siding seen from 2010; the colour of 1985 follows house No. 4 on a photograph of about 2000 and is a guess.'

    def era(color, plinth, tiles):
        return {'appearance': attr(look(color, plinth), EV), 'architecture': attr({'facadeColor': color}, EV), 'pitchedRoof': roof(tiles)}
    return {'observedPeriods': [1985, 2005, 2025],
            'presence': attr('Standing by 1955 (PastVu 1092640 was taken from this house) and photographed in the 1960s and in 1977; still there on the panoramas of 2010–2025.', EV),
            'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV+['github-issue-2-2026-12-30'],
                                 'note': 'Seen in 1977 (PastVu 662502) and about 2000 (754108), so it stood in 1985; no photograph of 1985 itself is known.'},
                                {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'Seen about 2000 (PastVu 754108) and on the 2010 panorama.'}],
            'completed': attr(None, EV_PV, 'Unknown; standing by 1955 (PastVu 1092640).', confidence='unknown'),
            'floors': attr(2, EV, 'Two storeys (PastVu 1485837, 662502; panoramas).'),
            'verticalProfile': attr({'floorHeights': [FH, FH], 'plinth': PL, 'roofSlab': .1, 'technicalHeight': 0}, EV, 'Eaves about 6.6–6.8 m by the 2012 view.'),
            'height': attr(EAVE, EV, 'Eaves; ridge about 4 m higher (estimated).'),
            'facade': attr('paint', EV, paint), 'architecture': attr({'facadeColor': YELLOW}, EV), 'appearance': attr(look(YELLOW, '#5d3a36'), EV),
            'wallFinishes': attr(fin, EV, paint), 'facadeWindows': attr([], EV, 'Openings authored in the era model.'), 'pitchedRoof': roof(METAL),
            'eraModel': attr(model(F), EV),
            'presentationPeriods': era_presentations(fin, EV, paint, observed={1985: 1977, 2005: 2010},
                                                     extra={1985: era(OCHRE, '#8d8a82', SLATE), 2005: era(CREAM, '#6b4540', SLATE)})}


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    out = {'note': 'Центральная улица 5 by era (scripts/generators/central5.py).', 'buildings': {BID: building(Frame(b['footprint']))}}
    (ROOT/'data/overrides/central5.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
