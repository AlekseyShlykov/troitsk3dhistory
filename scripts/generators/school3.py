"""Средняя школа №3, now Лицей (Школьная 10А, OSM way 44104634), its yard and the
school stadium by era. Owner request 2026-12-15.

Sources (reference only, no pixels redistributed):
* PastVu 1650204 (1977 hall), 661321 / 661324 / 1458484 / 1091389 / 1458494 (1980:
  three storeys, entrance canopy, dirt field with pipe goals, low white-post fence),
  1596960/1 (1983), 1548035 (1993), 1547032 (stadium reconstruction note: fence first,
  turf and stand by 2003, small pitch a few years later), 1616186 / 2478479 (1999).
* Yandex panoramas 2010 / 2015 / 2025 from Юбилейная and 2012 / 2025 from Школьная.
* OSM ways 44104634, 447227601, 47450488, 47450492; gate nodes 5075475016, 1578559705.
Opening year 1976 comes from a secondary source. Everything is estimated from
views; nothing is surveyed. Writes data/overrides/school3.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, column, pane

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-44104634'
EV = ['pastvu-school3-1977-1999', 'school3-panoramas-2010-2025']
EV_PV = ['pastvu-school3-1977-1999']
EV_PANO = ['school3-panoramas-2010-2025']
LINK_H = 4.0
H = 12.6
WIN_Y = ((1.8, 3.6), (5.4, 7.2), (9.0, 10.8))
SE_BAYS, NW_BAYS = 22, 18


def model(F):
    parts = []
    # Main entrance on the SE facade of wing A (edge 13): flat ribbed canopy on round columns, glazed vestibule.
    c = F.local(13, (559.5, 747.0))[0]
    parts += [box(13, [c-3.0, c+3.0], [0, 3.0], [0, 2.9], 'vestibule', solid=True),
              pane(13, [c-2.9, c+2.9], [.3, 2.8], 4, d=3.05, glass='glass', frame='frame'),
              box(13, [c-4.5, c+4.5], [0, 6.0], [3.0, 3.3], 'canopy'),
              box(13, [c-4.55, c+4.55], [5.85, 6.05], [2.95, 3.5], 'ribs'),
              column(13, c-3.9, 5.4, 3.0, .18, 'canopy'), column(13, c+3.9, 5.4, 3.0, .18, 'canopy'),
              box(13, [c-3.0, c+3.0], [3.0, 4.4], [0, .3], 'stone', walk=True, solid=True),
              {'kind': 'stairs', 'edge': 13, 'axis': 'd', 'run': [5.0, 4.4], 'across': [round(c-3.0, 3), round(c+3.0, 3)], 'top': .3, 'steps': 2, 'mat': 'stone'}]
    # SW end of wing A (edge 14): three window columns in the NW half, blank SE half.
    n14 = F.length(14)
    cols = (8.6, 11.5, 14.4)
    for s in cols:
        for y in WIN_Y:
            parts.append(pane(14, [s-.75, s+.75], list(y), 2, glass='glass', frame='frame'))
            parts.append(box(14, [s-.8, s+.8], [0, .05], [y[0]-.85, y[0]-.05], 'spandrel', [1985, 2005]))
    # 2025: vertical panel bands framing the columns, terracotta / green / blue from NW to SE.
    for s, mat in zip(cols[::-1], ('bandTerracotta', 'bandGreen', 'bandBlue')):
        parts.append(box(14, [s-1.2, s+1.2], [0, .04], [.9, H-.1], mat, [2025]))
    # Red-brown spandrels under the windows of the long outer facades (until the recladding).
    for e, bays in ((13, SE_BAYS), (5, NW_BAYS)):
        n = F.length(e)
        for j in range(bays):
            s = (j+.5)*n/bays
            if e == 13 and abs(s-c) < 5:
                continue
            for y in WIN_Y:
                parts.append(box(e, [s-.8, s+.8], [0, .05], [y[0]-.85, y[0]-.05], 'spandrel', [1985, 2005]))
    # Wing B SW end: pinkish strip from the recladding.
    parts.append(box(4, [F.length(4)-2.2, F.length(4)-.4], [0, .04], [.9, H-.1], 'bandTerracotta', [2025]))
    # Plinth.
    for e in range(16):
        parts.append(box(e, [0, F.length(e)], [0, .04], [0, .9], 'plinth'))
    pal85 = {'vestibule': {'finish': 'concrete', 'color': '#d8d6cf'}, 'glass': {'finish': 'glass', 'color': '#4a5658'},
             'frame': {'finish': 'paint', 'color': '#eeeeea'}, 'canopy': {'finish': 'concrete', 'color': '#dcdad2'},
             'ribs': {'finish': 'ribs', 'color': '#cfcdc5'}, 'stone': {'finish': 'concrete', 'color': '#a5a29a'},
             'spandrel': {'finish': 'paint', 'color': '#a0645e'}, 'plinth': {'finish': 'concrete', 'color': '#8d8a84'}}
    pal05 = {**pal85, 'spandrel': {'finish': 'paint', 'color': '#9b4f4a'}}
    pal25 = {**pal05, 'bandTerracotta': {'finish': 'paint', 'color': '#cc9583'}, 'bandGreen': {'finish': 'paint', 'color': '#68901d'},
             'bandBlue': {'finish': 'paint', 'color': '#3c99dd'}, 'plinth': {'finish': 'paint', 'color': '#9a9892'},
             'stone': {'finish': 'stone', 'color': '#8e8c86'}}
    return {'basis': 'school3-1976-2025', 'note': 'Entrance canopy, red-brown spandrels (until about 2012) and the 2015+ coloured panel bands.',
            'palettes': {'1985': pal85, '2005': pal05, '2025': pal25}, 'parts': parts}


def building(F):
    note = ('Средняя школа №3, opened 1976 (secondary source; 1977 and 1980 photos). Three storeys on both wings (1980, 1993, 1999 photos; '
            '2010–2025 panoramas), a one-storey glazed link between them. Re-clad in light tiles between the 2010 and 2015 panoramas.')
    wa = [[534.2, 722.9], [577.0, 775.1], [564.6, 785.3], [521.8, 733.2]]
    wb = [[501.9, 759.1], [511.8, 751.0], [545.9, 792.4], [536.0, 800.6]]
    rows_up = [{'center': 2.3, 'height': 1.8}, {'center': 5.9, 'height': 1.8}]
    wing_face = {'rows': rows_up, 'faces': [{'edge': 0, 'bays': SE_BAYS, 'windowWidth': 1.6}, {'edge': 2, 'bays': SE_BAYS, 'windowWidth': 1.6},
                                            {'edge': 1, 'bays': 4, 'windowWidth': 1.5}], 'blankEdges': [3]}
    # Wing B: edge 0 is its blank SW end, 1 the inner SE facade, 2 the NE end, 3 the NW facade.
    wing_face_b = {'rows': rows_up, 'faces': [{'edge': 2, 'bays': 4, 'windowWidth': 1.5}, {'edge': 1, 'bays': NW_BAYS, 'windowWidth': 1.6},
                                              {'edge': 3, 'bays': NW_BAYS, 'windowWidth': 1.6}], 'blankEdges': [0]}
    fin = [{'from': 1985, 'edges': list(range(16)), 'finish': 'paint', 'color': '#dcdcd6'},
           {'from': 2005, 'edges': list(range(16)), 'finish': 'paint', 'color': '#d8d0c4'},
           {'from': 2025, 'edges': list(range(16)), 'finish': 'paint', 'color': '#e1dcd6'}]
    fin.sort(key=lambda f: -f['from'])   # the renderer takes the first entry with from <= year
    pres = [{'year': y, 'confidence': 'inferred', 'evidence': EV_PV, 'note': note} for y in (1985, 2005)]
    return {
        'name': 'Школа №3 (Лицей)', 'completed': attr(1976, EV_PV, note), 'presence': attr(note, EV),
        'floors': attr(3, EV, note), 'verticalProfile': attr({'floorHeights': [3.6, 3.6, 3.6], 'plinth': .9, 'roofSlab': .25, 'technicalHeight': .65}, EV,
                                                             'About 12.6 m from the 2025 panorama angle (±1 m); window rows about 3.6 m apart.'),
        'observedPeriods': [1985, 2005, 2025], 'presencePeriods': pres,
        'facade': attr('panel', EV, 'Light panels or tiles with red-brown spandrels; light warm-grey tiles after about 2012.'),
        'architecture': attr({'bayWidth': 3.06, 'floorHeight': 3.6, 'facadeColor': '#dcdcd6', 'balconyEvery': 0}, EV),
        'appearance': attr({'from': 1985, 'facadeColor': '#dcdcd6', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 2.1, 'balconyDepth': .7, 'blankEdges': []}, EV),
        'wallFinishes': attr(fin, EV, 'Colours estimated from 1999 colour photos and panoramas.'),
        'civic': attr({'kind': 'school', 'from': 1985, 'glazedEdges': [], 'lowerHeight': LINK_H, 'frameColor': '#eeeeea',
                       'trimColor': '#e1dcd6', 'historicTrimColor': '#dad5cb', 'historicBefore': 2025,
                       'blankEdges': [4, 14], 'rows': [{'center': 2.7, 'height': 1.8}],
                       'faces': [{'edge': 13, 'bays': SE_BAYS, 'windowWidth': 1.6}, {'edge': 5, 'bays': NW_BAYS, 'windowWidth': 1.6},
                                 {'edge': 0, 'bays': 4, 'windowWidth': 2.6, 'rows': [{'center': 2.0, 'height': 2.6}]},
                                 {'edge': 10, 'bays': 4, 'windowWidth': 2.6, 'rows': [{'center': 2.0, 'height': 2.6}]}],
                       'wings': [{'points': wa, 'height': H, 'levels': 3, 'facade': wing_face}, {'points': wb, 'height': H, 'levels': 3, 'facade': wing_face_b}]},
                      EV, 'Two three-storey wings and a one-storey glazed link; the SW end of wing A has three window columns, the SW end of wing B is blank.'),
        'entrances': attr([], EV, 'The main entrance is part of the era model.'),
        'eraModel': attr(model(F), EV),
    }


def offset_line(a, b, t0, t1, off):
    n = math.dist(a, b)
    ux, uz = (b[0]-a[0])/n, (b[1]-a[1])/n
    nx, nz = -uz, ux
    return [[round(a[0]+ux*t+nx*off, 2), round(a[1]+uz*t+nz*off, 2)] for t in (t0, t1)]


def stand():
    """Open stand between the street fence and the big field, 2005–2025."""
    a, b = (339.042, 752.676), (480.777, 630.224)     # stadium-street-pickets, Юбилейная side
    n = math.dist(a, b)
    ux, uz = (b[0]-a[0])/n, (b[1]-a[1])/n
    nx, nz = -uz, ux                                    # toward the field
    p = lambda t, o: [round(a[0]+ux*t+nx*o, 2), round(a[1]+uz*t+nz*o, 2)]
    # Its back stands about 4.5 m inside the fence: the photo-surveyed street trees (yub-photo-tree-*) are behind it.
    t0, t1, back, front = 8.0, 108.0, 4.6, 10.0
    fp = [p(t0, back), p(t1, back), p(t1, front), p(t0, front)]
    F = Frame(fp)
    L = F.length(2)
    note = ('Open stand without a roof along the SW side of the big field, about 100 m and six rows; built with the artificial turf by 2003 '
            '(PastVu 1547032 note). Red seats in the 2010 panorama, mixed blue/red seats and a banner wall in 2025.')
    parts = [{'kind': 'stairs', 'edge': 2, 'axis': 'd', 'run': [-.2, -5.4], 'across': [.3, round(L-.3, 3)], 'bottom': .6, 'top': 2.7, 'steps': 6, 'mat': 'concrete'},
             box(2, [0, L], [-5.5, -5.25], [0, 3.6], 'wall')]
    for k in range(6):
        d0 = -.2-k*(5.2/6)
        y = .6+(k+1)*(2.1/6)
        for j in range(int(L/4)):
            s = .6+j*4
            mat = 'seatRed' if (j+k) % 3 else 'seatBlue'
            parts.append(box(2, [s, s+3.6], [d0-.55, d0-.2], [y, y+.38], mat))
    for s in [x*10.0+5 for x in range(int(L/10))]:
        parts.append({'kind': 'rail', 'edge': 2, 'points': [[round(s, 3), -.05, .6], [round(s+9.6, 3), -.05, .6]], 'mat': 'rail', 'heights': [1.0], 'post': 2.4})
    pal05 = {'concrete': {'finish': 'concrete', 'color': '#a6a49c'}, 'wall': {'finish': 'concrete', 'color': '#b9b6ad'},
             'seatRed': {'finish': 'paint', 'color': '#b3262a'}, 'seatBlue': {'finish': 'paint', 'color': '#b3262a'}, 'rail': {'finish': 'metal', 'color': '#b9bcba'}}
    pal25 = {**pal05, 'seatBlue': {'finish': 'paint', 'color': '#2c5ea8'}, 'wall': {'finish': 'paint', 'color': '#c9473d'}}
    return {'id': 'reference-stadium-stand', 'osmId': 0, 'address': 'Стадион у школ №1 и №3 · трибуна', 'footprint': fp, 'kind': 'grandstand',
            'floors': attr(1, EV), 'height': attr(.6, EV, note), 'verticalProfile': attr({'floorHeights': [.1], 'plinth': .25, 'roofSlab': .25, 'technicalHeight': 0}, EV, note),
            'completed': attr({'earliest': 2000, 'latest': 2003}, EV_PV, note), 'started': attr(None, [], confidence='unknown'),
            'demolished': attr(None, [], confidence='unknown'), 'series': attr(None, [], confidence='unknown'),
            'facade': attr('concrete', EV), 'presence': attr(note, EV), 'states': [], 'tags': {}, 'background': False,
            'observedPeriods': [2005, 2025], 'presencePeriods': [{'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': note}],
            'civic': attr({'kind': 'centre', 'from': 2005, 'glazedEdges': [], 'blankEdges': [0, 1, 2, 3], 'rows': [], 'faces': []}, EV),
            'wallFinishes': attr([{'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'concrete', 'color': '#a6a49c'}], EV),
            'entrances': attr([], EV),
            'eraModel': attr({'basis': 'stadium-stand-2003', 'note': note, 'palettes': {'2005': pal05, '2025': pal25}, 'parts': parts}, EV)}


def path(id, name, points, years, width, note, ev, kind='footway'):
    return {'id': id, 'name': name, 'kind': kind, 'width': width, 'points': points,
            'periods': [{'year': y, 'confidence': 'inferred', 'evidence': ev, 'note': note} for y in years]}


def grounds(F):
    out = {'fences': [], 'paths': [], 'trees': [], 'sports': [], 'eraEdits': []}
    # Yard edge toward the field: low white concrete posts (1985), green board fence (1999 → 2005).
    line = [[547.9, 707.9], [479.3, 764.0]]
    out['fences'] += [{'id': 'school3-white-posts-1985', 'points': line, 'style': 'mesh', 'height': 1.2, 'color': '#d9d9d2', 'from': 1985, 'to': 1985,
                       'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Low fence of white concrete posts toward the field (1980 photo 661321).'},
                      {'id': 'school3-board-fence-2005', 'points': line, 'style': 'solid-metal', 'height': 1.6, 'color': '#5d7a55', 'from': 2005, 'to': 2005,
                       'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Solid green board fence on the court side of the school yard (1999 photos 1616186, 2478479); 2005 continuity.'}]
    # Школьная frontage: dark-green bars with a pedestrian gate, a vehicle gate and the Лесная gate.
    out['fences'].append({'id': 'school3-street-bars-2025', 'points': [[666.4, 751.1], [597.7, 667.2]], 'style': 'picket', 'height': 2.0, 'color': '#2f5f45',
                          'from': 2025, 'to': 2025, 'gaps': [{'segment': 0, 'start': 70.8, 'end': 73.9}, {'segment': 0, 'start': 74.6, 'end': 78.6}],
                          'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Vertical-bar fence on Школьная (2012, 2025 panoramas); gate positions from OSM node 5075475016 and the panorama.'})
    out['eraEdits'].append({'collection': 'fences', 'id': 'lyceum-campus-wire', 'action': 'set', 'note': 'Школьная segment drawn as school3-street-bars-2025.',
                            'fields': {'gaps': [{'segment': 4, 'start': 0, 'end': 108.5}, {'segment': 2, 'start': 54.0, 'end': 57.2}]}})
    # Spruces flanking the entrance (planted by 1993).
    for side in (-1, 1):
        c = F.local(13, (559.5, 747.0))[0]
        out['trees'].append({'id': f'school3-entrance-spruce-{side}', 'position': F.at(13, c+side*6.5, 4.0), 'height': 11, 'species': 'spruce', 'crownRadius': 2.0,
                             'from': 2005, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Spruces either side of the entrance (1993 photo 1548035).'})
    # Paths: across the old field (1985), the alley outside the stadium fence (2005+), the passage between the fields (2025).
    out['paths'] += [path('school3-field-path-1985', 'Тропа через школьное поле', [[352.0, 732.0], [366.0, 746.0], [409.0, 797.0], [430.0, 822.0], [486.0, 775.0], [512.0, 742.0]],
                          [1985], 1.5, 'Path from Юбилейная across the school field toward the school (PastVu 1547032 note: the way from мкр Б to мкр В ran across the pitch before the fence); line inferred.', EV_PV),
                     path('school3-stadium-alley', 'Аллея между стадионом и лицеем', [[397.6, 814.4], [478.0, 747.0], [521.0, 712.8]], [2005, 2025], 3.0,
                          'Paved alley outside the stadium fence (Esri imagery, not in OSM); 2005 inferred from the 2000–2003 fence.', EV_PANO),
                     path('school3-fields-passage', 'Проход между полями', [[430.0, 666.0], [433.0, 681.0], [478.0, 742.0]], [2025], 2.5,
                          'Public passage from the Юбилейная gate between the two fields (2025 panorama, aerial).', EV_PANO)]
    # Stadium by era.
    big = [[354.1, 756.0], [397.1, 806.6], [475.2, 740.2], [432.2, 689.6]]
    out['sports'].append({'id': 'school3-field-1985', 'name': 'Футбольное поле школы №3', 'points': big, 'kind': 'football', 'track': False, 'historic': True,
                          'from': 1985, 'to': 1985, 'confidence': 'inferred', 'evidence': EV_PV,
                          'note': 'Bare dirt and grass field with steel-pipe goals (1980 photos 661321, 1458494; 1983 «школьный стадион»).'})
    out['eraEdits'] += [{'collection': 'sports', 'id': 'stadium-historic-field', 'action': 'remove',
                         'note': 'The small SE pitch did not exist before about 2005–07; the historic field was the big pitch.'},
                        {'collection': 'sports', 'id': 'sport-447227601', 'action': 'set', 'fields': {'from': 2005}, 'evidence': EV_PV,
                         'note': 'Artificial turf by 2003 (PastVu 1547032 note).'},
                        {'collection': 'fences', 'id': 'stadium-street-pickets', 'action': 'set', 'fields': {'from': 2005}, 'evidence': EV_PV,
                         'note': 'Stadium fence first in the 2000–2003 reconstruction (PastVu 1547032 note).'},
                        {'collection': 'fences', 'id': 'stadium-campus-mesh', 'action': 'set', 'fields': {'from': 2005}, 'evidence': EV_PV,
                         'note': 'Stadium fence first in the 2000–2003 reconstruction (PastVu 1547032 note).'}]
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    g = grounds(F)
    out = {'note': 'School No.3 (Лицей) and the school stadium by era (scripts/generators/school3.py).',
           'buildings': {BID: building(F), 'reference-stadium-stand': stand()}, **g}
    (ROOT/'data/overrides/school3.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
