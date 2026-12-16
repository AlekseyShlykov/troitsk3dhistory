"""Средняя школа №5, later Гимназия г. Троицка (Октябрьский пр. 6, OSM relation
2611805), its forecourt, fence and sports ground by era. Owner request 2026-12-15.

Sources (reference only, no pixels redistributed):
* PastVu 1085534 / 2264523 (1978–80 construction), 1170707 / 1170708 (1981: entrance,
  gallery colonnade), 1284555 (1984), 2490319 / 682844 (1990–91), 2695050, 1080660,
  1572480 / 1572481, 1547665, 2232577, 1623109 (1995–2000: dome, stair tower, spandrels).
* Yandex panoramas 2010–2025 around the school; Esri imagery.
* OSM relation 2611805, ways 144313730 (fence), 1123917258 (pitch), 144313738 (footway).
Opening 1 Sep 1981 is inferred (aggregator plus dated photos). Everything is
estimated from views; nothing is surveyed. Writes data/overrides/gymnasium5.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, column, pane

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-relation-2611805'
EV = ['pastvu-school5-1978-2000', 'school5-panoramas-2010-2025']
EV_PV = ['pastvu-school5-1978-2000']
EV_PANO = ['school5-panoramas-2010-2025']
U, V = (.573, .819), (-.819, .573)     # wing axes of the plan
LOWER = 7.5
FENCE = [[183.4, 624.0], [200.3, 597.9], [214.5, 521.7], [228.7, 446.9], [244.4, 360.8], [205.3, 352.6], [162.1, 381.8], [134.6, 342.2],
         [132.4, 339.3], [131.4, 340.0], [38.0, 402.5], [183.4, 624.0]]


def xz(u, v):
    return [round(u*U[0]+v*V[0], 2), round(u*U[1]+v*V[1], 2)]


def rect_uv(u0, u1, v0, v1):
    return [xz(u0, v0), xz(u1, v0), xz(u1, v1), xz(u0, v1)]


def local_box(F, e, uv, y, mat, eras=None, pad=.05):
    """Box covering a plan rectangle given in (u, v), in edge e's frame."""
    pts = [xz(u, v) for u in uv[:2] for v in uv[2:]]
    sd = [F.local(e, p) for p in pts]
    s = [min(q[0] for q in sd)-pad, max(q[0] for q in sd)+pad]
    d = [min(q[1] for q in sd)-pad, max(q[1] for q in sd)+pad]
    return box(e, s, d, y, mat, eras)


GALLERY_FLOOR = .45      # terrace under the gallery, three steps above the forecourt
GALLERY_TOP = 3.35       # soffit: about 2.9 m clear above the terrace
GALLERY_WIDTH = 17.4     # open span between the west wing and the sports hall (gallery is 18.2 m)


def gallery_passage(F):
    """Open ground floor of the link gallery (edges 24 forecourt side, 30 courtyard side)."""
    a, b = F.at(24, F.length(24)/2, 2.0), F.at(30, F.length(30)/2, 2.0)
    return {'from': a, 'to': b, 'width': GALLERY_WIDTH, 'height': GALLERY_TOP}


def gallery(F):
    """Link gallery: two rows of square white piers under an open passage, red-brick bands and a
    ribbon window above; raised terrace with steps to the forecourt and, on the courtyard side, a
    ramp down between brick parapets (PastVu 682844 1991, 2232577 «Эстакада» 1999, 1547665)."""
    n24, n30 = F.length(24), F.length(30)
    s0, s1 = (n30-GALLERY_WIDTH)/2, (n30+GALLERY_WIDTH)/2
    deep = 3.76                       # gallery depth: edge 24 lies at d = -3.76 in edge 30's frame
    fl, top = GALLERY_FLOOR, GALLERY_TOP
    parts = []
    for e, n in ((24, n24), (30, n30)):
        parts += [box(e, [0, n], [0, .06], [top, 4.6], 'brickBand'), box(e, [0, n], [0, .06], [6.1, 7.5], 'brickBand')]
    # Square piers (about 0.45 m) under each face, about 4.6 m apart (estimated from 1547665 / 682844).
    for e, ss in ((24, (2.6, 7.2, 11.9, 16.5)), (30, (1.7, 6.3, 10.9, 15.5))):
        for s in ss:
            parts.append(box(e, [s-.225, s+.225], [-.5, -.05], [fl, top], 'column', solid=True))
    # Terrace slab through the passage plus a 1.2 m apron on the forecourt side and 1.5 m on the courtyard side.
    parts.append(box(30, [s0, s1], [-deep-1.2, 1.5], [0, fl], 'paving', walk=True))
    parts.append({'kind': 'stairs', 'edge': 30, 'axis': 'd', 'run': [round(-deep-1.2-3*.34, 3), round(-deep-1.2, 3)], 'across': [round(s0, 3), round(s1, 3)],
                  'top': fl, 'steps': 3, 'mat': 'paving'})
    # Courtyard ramp («эстакада»): asphalt deck about 2.8 m clear between red-brick parapets with
    # concrete copings, running NE beside the sports hall; pipe railing on the NW parapet only.
    r0, r1, c0, c1 = 1.5, 10.5, 12.6, 15.4
    parts.append({'kind': 'ramp', 'edge': 30, 'axis': 'd', 'run': [r0, r1], 'across': [c0, c1], 'top': fl, 'bottom': 0, 'filled': True, 'mat': 'asphalt'})
    for a, b in ((c0-.38, c0), (c1, c1+.38)):
        parts.append({'kind': 'ramp', 'edge': 30, 'axis': 'd', 'run': [r0, r1], 'across': [round(a, 3), round(b, 3)], 'top': fl+.45, 'bottom': .45, 'filled': True, 'mat': 'parapet'})
    parts.append({'kind': 'rail', 'edge': 30, 'points': [[c0-.19, r0, fl+.5], [c0-.19, r1, .5]], 'mat': 'rail', 'heights': [.45], 'post': 2.2, 'solid': True})
    # Platform edge: brick retaining wall with a pipe railing toward the yard (NW part), low sitting parapet by the hall (SE part).
    parts.append(box(30, [s0, c0-.38], [1.5, 1.88], [0, fl+.05], 'parapet', solid=True))
    parts.append({'kind': 'rail', 'edge': 30, 'points': [[s0, 1.69, fl+.05], [c0-.38, 1.69, fl+.05]], 'mat': 'rail', 'heights': [.95], 'post': 2.2, 'solid': True})
    parts.append(box(30, [c1+.38, s1], [1.5, 1.88], [0, fl+.45], 'parapet', solid=True))
    return parts


def model(F):
    parts = []
    n27 = F.length(27)
    # Red spandrels under the windows of floors 2 and 3 on the avenue (NW) facade.
    for j in range(21):
        s = (j+.5)*n27/21
        if 47.0 < s < 56.0:
            continue
        for y in ((3.4, 4.3), (7.55, 8.45)):
            parts.append(box(27, [s-1.0, s+1.0], [0, .05], list(y), 'spandrel'))
    n25 = F.length(25)
    for j in range(16):
        s = (j+.5)*n25/16
        for y in ((3.4, 4.3), (7.55, 8.45)):
            parts.append(box(25, [s-1.0, s+1.0], [0, .05], list(y), 'spandrel'))
    # Main entrance (NW facade): deep cantilevered canopy on two slim columns, cheek walls, planter drum.
    c = 51.4
    parts += [box(27, [c-2.5, c+2.5], [0, 2.5], [0, .75], 'stone', walk=True, solid=True),
              {'kind': 'stairs', 'edge': 27, 'axis': 'd', 'run': [round(2.5+5*.32, 3), 2.5], 'across': [round(c-2.5, 3), round(c+2.5, 3)], 'top': .75, 'steps': 5, 'mat': 'stone'},
              box(27, [c-2.8, c-2.5], [0, 4.1], [0, 1.0], 'concrete', solid=True), box(27, [c+2.5, c+2.8], [0, 4.1], [0, 1.0], 'concrete', solid=True),
              box(27, [c-4.2, c+4.2], [0, 6.2], [3.35, 3.65], 'concrete'),
              column(27, c-3.4, 5.6, 3.35, .12, 'metal'), column(27, c+3.4, 5.6, 3.35, .12, 'metal'),
              box(27, [c-2.4, c+2.4], [0, .03], [.75, 3.35], 'recess'),
              pane(27, [c-1.6, c+1.6], [.75, 3.05], 3, glass='door', frame='frame'),
              box(27, [c-7.4, c-5.6], [2.6, 4.4], [0, .75], 'concrete', solid=True)]
    # Orange-red brick stair tower projecting from the NW facade (seen 1995–99; 2025 aerial).
    parts += [box(27, [25.8, 30.0], [0, 2.0], [0, 12.2], 'brick', [2005, 2025], solid=True),
              pane(27, [27.3, 28.5], [1.2, 11.2], 1, d=2.05, glass='glass', frame='frame', eras=[2005, 2025])]
    # Observatory on the NE end of the west wing: brick drum and a silver ribbed dome (approximated as a ribbed cupola).
    parts += [local_box(F, 28, (436.4, 440.7, 154.2, 158.6), [11.5, 13.2], 'brick', [2005, 2025], pad=0),
              {'kind': 'hip', 'edge': 28, 's': [round(167.2-158.6, 3), round(167.2-154.2, 3)], 'd': [-4.4, -.1], 'y': 13.2, 'rise': 2.3, 'overhang': .1, 'mat': 'dome', 'eras': [2005, 2025]}]
    parts += gallery(F)
    # 2025: re-clad south block (beige cassettes) and the terracotta SW stair tower.
    parts.append(local_box(F, 16, (384.6, 400.7, 101.2, 122.4), [LOWER, 12.05], 'beige', [2025]))
    parts.append(local_box(F, 11, (376.0, 382.5, 102.9, 112.4), [LOWER, 14.5], 'terracotta', [2025], pad=0))
    pal85 = {'spandrel': {'finish': 'paint', 'color': '#9c4238'}, 'stone': {'finish': 'concrete', 'color': '#a8a59c'},
             'concrete': {'finish': 'concrete', 'color': '#c9c6bd'}, 'metal': {'finish': 'metal', 'color': '#8d908d'},
             'recess': {'finish': 'paint', 'color': '#6f6a60'}, 'door': {'finish': 'glass', 'color': '#3a4342'},
             'frame': {'finish': 'paint', 'color': '#7a5a3c'}, 'glass': {'finish': 'glass', 'color': '#4a5658'},
             'brickBand': {'finish': 'brick', 'color': '#7a3a2e'}, 'column': {'finish': 'paint', 'color': '#ecebe6'},
             'paving': {'finish': 'concrete', 'color': '#b4b1a8'}, 'asphalt': {'finish': 'concrete', 'color': '#5f605d'},
             'parapet': {'finish': 'brick', 'color': '#8f4434'}, 'rail': {'finish': 'paint', 'color': '#e9e9e4'}}
    pal05 = {**pal85, 'spandrel': {'finish': 'paint', 'color': '#a0443c'}, 'recess': {'finish': 'paint', 'color': '#d6b45c'},
             'brick': {'finish': 'brick', 'color': '#b0603f'}, 'dome': {'finish': 'ribs', 'color': '#c4c7c6'},
             'parapet': {'finish': 'brick', 'color': '#9a4a36'}, 'rail': {'finish': 'metal', 'color': '#9a9d9b'}}
    pal25 = {**pal05, 'spandrel': {'finish': 'paint', 'color': '#c0533f'}, 'recess': {'finish': 'paint', 'color': '#8a8479'},
             'frame': {'finish': 'paint', 'color': '#f0f0ec'}, 'beige': {'finish': 'paint', 'color': '#cfc6ae'},
             'terracotta': {'finish': 'brick', 'color': '#c4553f'}, 'stone': {'finish': 'stone', 'color': '#8e8c86'}}
    return {'basis': 'school5-1981-2025', 'note': 'Spandrels, entrance canopy, open gallery passage with piers, terrace and courtyard ramp, observatory dome, stair towers.',
            'palettes': {'1985': pal85, '2005': pal05, '2025': pal25}, 'parts': parts}


def building(F):
    note = ('Средняя школа №5: under construction 1978–80 (PastVu 1085534), opened 1 Sep 1981 (inferred: aggregator and dated «1 сентября» photos), '
            'gymnasium from the late 1990s. West wing three storeys (~11.5 m) to the avenue, two-storey gallery link over an open through-passage, '
            'south block three storeys (~12 m); east blocks keep the earlier simplified height (their use and height are unknown).')
    wings = [{'points': [F.fp[26], F.fp[27], F.fp[28], F.fp[29]], 'height': 11.5, 'levels': 3,
              'facade': {'rows': [{'center': 1.95, 'height': 1.8}], 'faces': [{'edge': 1, 'bays': 21, 'windowWidth': 2.0}, {'edge': 3, 'bays': 21, 'windowWidth': 2.0},
                                                                               {'edge': 0, 'bays': 4, 'windowWidth': 2.0}, {'edge': 2, 'bays': 4, 'windowWidth': 2.0}]}},
             {'points': rect_uv(384.6, 400.7, 101.2, 122.4), 'height': 12.0, 'levels': 3, 'facade': {'rows': [{'center': 2.2, 'height': 1.8}]}},
             {'points': rect_uv(426.9, 456.5, 120.6, 133.4), 'height': 11.1, 'levels': 3, 'facade': {'rows': [{'center': 1.9, 'height': 1.7}]}},
             {'points': rect_uv(417.5, 430.0, 82.2, 110.2), 'height': 11.1, 'levels': 3, 'facade': {'rows': [{'center': 1.9, 'height': 1.7}]}}]
    fin = []
    for year, white in ((1985, '#e8e8e4'), (2005, '#e9ecec'), (2025, '#e6e6e2')):
        fin.append({'from': year, 'edges': [e for e in range(37) if not (5 <= e <= 20)] if year == 2025 else list(range(37)), 'finish': 'paint', 'color': white})
    fin += [{'from': 2025, 'edges': [e for e in range(5, 21) if not 11 <= e <= 15], 'finish': 'paint', 'color': '#cfc6ae'},
            {'from': 2025, 'edges': list(range(11, 16)), 'finish': 'brick', 'color': '#c4553f'}]
    fin.sort(key=lambda f: -f['from'])   # the renderer takes the first entry with from <= year
    return {
        'name': 'Школа №5 · Гимназия г. Троицка', 'completed': attr(1981, EV_PV, note), 'started': attr(1978, EV_PV, 'Construction photos 1978–80 (PastVu 1085534, 2264523).'),
        'presence': attr(note, EV), 'floors': attr(3, EV, note), 'facade': attr('panel', EV, 'White panels with red spandrels; south block re-clad in beige cassettes by 2021 (start year unknown).'),
        'verticalProfile': attr({'floorHeights': [3.5, 3.5, 3.5], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': .4}, EV, 'West wing about 11.5 m (3 × 3.5 m plus parapet), estimated.'),
        'architecture': attr({'bayWidth': 3.2, 'floorHeight': 3.5, 'facadeColor': '#e8e8e4', 'balconyEvery': 0}, EV),
        'appearance': attr({'from': 1985, 'facadeColor': '#e8e8e4', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV),
        'wallFinishes': attr(fin, EV, 'Colours estimated: 1985 from B/W photos, 2005 from 1995–2000 colour photos, 2025 from panoramas.'),
        'civic': attr({'kind': 'school', 'from': 1985, 'glazedEdges': [], 'lowerHeight': LOWER, 'frameColor': '#efeee9', 'trimColor': '#e6e6e2',
                       'historicTrimColor': '#e8e8e4', 'historicBefore': 2025, 'rows': [{'center': 1.75, 'height': 1.8}, {'center': 5.25, 'height': 1.8}],
                       'blankEdges': list(range(11, 16)),
                       'faces': [{'edge': 27, 'bays': 21, 'windowWidth': 2.0}, {'edge': 25, 'bays': 16, 'windowWidth': 2.0},
                                 {'edge': 24, 'bays': 6, 'windowWidth': 2.6, 'rows': [{'center': 5.35, 'height': 1.5}]},
                                 {'edge': 30, 'bays': 6, 'windowWidth': 2.6, 'rows': [{'center': 5.35, 'height': 1.5}]}],
                       'wings': wings}, EV, 'Three-storey wings over a two-storey body; the gallery link keeps two storeys over an open through-passage.'),
        'passage': attr(gallery_passage(F), EV_PV, 'Open through-passage under the link gallery: forecourt and courtyard trees seen through the bays in 1981, 1984, 1991 '
                        'and 1999–2000 (PastVu 1170708, 1284553, 682844, 1547665). No ground photo after 2000; kept open for 2025 without verification.'),
        'entrances': attr([], EV, 'The main entrance on the avenue facade is part of the era model; courtyard doors are not modelled individually.'),
        'eraModel': attr(model(F), EV),
    }


def seg_gap(seg, pt, width):
    a, b = FENCE[seg], FENCE[seg+1]
    L = math.dist(a, b)
    t = ((pt[0]-a[0])*(b[0]-a[0])+(pt[1]-a[1])*(b[1]-a[1]))/L
    return {'segment': seg, 'start': round(max(0, t-width/2), 2), 'end': round(min(L, t+width/2), 2)}


def approach(F):
    """Straight walk from the main entrance to the avenue fence line, perpendicular to the facade."""
    a = F.at(27, 51.4, 4.3)
    _, _, (nx, nz) = F.axes(27)
    p, q = FENCE[10], FENCE[11]
    # Intersect a + t n with the fence segment p–q.
    dx, dz = q[0]-p[0], q[1]-p[1]
    den = nx*dz-nz*dx
    t = ((p[0]-a[0])*dz-(p[1]-a[1])*dx)/den
    end = [round(a[0]+nx*(t+4), 2), round(a[1]+nz*(t+4), 2)]
    hit = [a[0]+nx*t, a[1]+nz*t]
    return [a, end], hit


def grounds(F):
    out = {'fences': [], 'paths': [], 'spaces': [], 'sports': [], 'trees': [], 'eraEdits': []}
    walk, hit = approach(F)
    gaps = [{'segment': 2, 'start': 50.49, 'end': 53.89}, {'segment': 6, 'start': 46.51, 'end': 49.91}, {'segment': 9, 'start': 62.7, 'end': 79.3},
            seg_gap(10, (56.0, 430.0), 4.0), seg_gap(10, hit, 3.0), seg_gap(9, (117.0, 348.5), 4.0), seg_gap(3, (226.0, 470.0), 3.4)]
    out['fences'] += [{'id': 'school5-rod-fence-2005', 'points': FENCE, 'style': 'picket', 'height': 1.6, 'color': '#2b2e2c', 'from': 2005, 'to': 2005, 'gaps': gaps,
                       'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Near-black welded rod fence behind a low hedge (2010/2012 panoramas). OSM line, about ±5 m. Segment 9 gap is building 8А.'},
                      {'id': 'school5-panel-fence-2025', 'points': FENCE, 'style': 'picket', 'height': 2.0, 'color': '#a9adab', 'from': 2025, 'to': 2025, 'gaps': gaps,
                       'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Light-grey welded bar panels with square posts (2018–2025 panoramas). OSM line, about ±5 m.'}]
    # 1985 is unknown from photos (1981 avenue views show no fence in a limited view); the owner's
    # all-schools fence statement (2026-12-09) is kept for 1985 only.
    out['eraEdits'] += [{'collection': 'fences', 'id': 'school-fence-osm-relation-2611805-0', 'action': 'set', 'fields': {'to': 1985},
                         'note': '2005 and 2025 drawn from panoramas as school5-rod-fence-2005 / school5-panel-fence-2025.'},
                        {'collection': 'objects', 'id': 'october-school-fence-n', 'action': 'remove', 'note': 'Duplicate of the school fence 15–20 m in front of the OSM line.'}]
    out['paths'] += [{'id': 'school5-avenue-approach', 'name': 'Дорожка к главному входу школы №5', 'kind': 'footway', 'width': 2.8, 'points': walk,
                      'periods': [{'year': y, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Straight walk from the avenue to the main entrance, perpendicular to the facade (1981 photo 1170707).'} for y in (1985, 2005, 2025)]}]
    court = [[89.5, 391.8], [118.5, 433.7], [133.4, 423.3], [129.5, 398.7], [119.0, 383.7], [108.0, 370.0], [96.0, 378.0]]
    out['spaces'] += [{'id': 'school5-forecourt', 'name': 'Школа №5 · линейка', 'style': 'slabs', 'lift': .04, 'from': 1985, 'to': 2005, 'points': court,
                       'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Square concrete slabs between the wings (1981, 1984, 1999–2000 photos).'},
                      {'id': 'school5-forecourt-2025', 'name': 'Школа №5 · линейка', 'style': 'worn-slabs', 'lift': .04, 'from': 2025, 'to': 2025, 'points': court,
                       'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Beige paving on the 2025 aerial.'}]
    pitch = [[207.0, 398.0], [212.1, 370.1], [232.9, 373.9], [227.8, 401.9]]
    out['sports'] += [{'id': 'school5-gravel-field-2005', 'name': 'Спортплощадка гимназии', 'points': pitch, 'kind': 'football', 'historic': True, 'track': False,
                       'from': 2005, 'to': 2005, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Unpaved gravel/cinder field (2012 panorama stands for 2005).'},
                      {'id': 'school5-pitch-2025', 'name': 'Мини-футбольное поле гимназии', 'points': pitch, 'kind': 'football', 'track': False,
                       'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'OSM pitch 1123917258, synthetic surface with goals (2025 panoramas).'},
                      {'id': 'school5-court-2025', 'name': 'Площадка гимназии', 'points': [[190.0, 387.0], [200.8, 387.5], [203.6, 365.5], [194.0, 365.0]], 'kind': 'basketball',
                       'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Terracotta rubber court on the aerial.'}]
    # Spruces along the NW facade (1995–99).
    for k, s in enumerate((8.0, 18.0, 36.0, 62.0)):
        out['trees'].append({'id': f'school5-facade-spruce-{k}', 'position': F.at(27, s, 6.5), 'height': 13, 'species': 'spruce', 'crownRadius': 2.2,
                             'from': 2005, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Spruces along the avenue facade (1995–99 photos).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    g = grounds(F)
    out = {'note': 'School No.5 / Гимназия by era (scripts/generators/gymnasium5.py).', 'buildings': {BID: building(F)}, **g}
    (ROOT/'data/overrides/gymnasium5.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
