"""Средняя школа №1 (Школьная 10, OSM way 44104678) and its grounds by era.
Owner request 2026-12-15.

Sources (reference only, no pixels redistributed):
* PastVu 786729 (1965, under construction), 786687 (1968), 1458498 / 2516331 /
  2516332 (1975 porch, gate, inner walk), 1319502–1319504, 1323935–1323941 (1985),
  1596188 / 1598209 (1986), 1571365 / 1571366 (1999), 1594554 / 1647853 / 1647854 (2000).
* Yandex panoramas 2010, 2012, 2015, 2018, 2025 along Школьная and Юбилейная.
* OSM ways 44104678, 144308574 (school fence), 144308379, 692242098.
Bare silicate brick until the 2014–16 recladding (2012 panorama still brick);
2005 is bracketed by the 2000 photos and the 2010/2012 panoramas. Dimensions
are estimated from views; nothing is surveyed.
Writes data/overrides/school1.json.
"""
import json
import math
import random
from pathlib import Path

from era_parts import Frame, attr, box, column, pane, rect, reference_building, unit

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-44104678'
EV = ['pastvu-school1-1965-2000', 'school1-panoramas-2010-2025']
EV_PV = ['pastvu-school1-1965-2000']
EV_PANO = ['school1-panoramas-2010-2025']
LOWER = 7.0            # connector and SW annex, two storeys
WING_H = 10.8          # three-storey wings
# OSM 144308574, the school fence ring (shared with the stadium on the NW, with School 3 on the NE).
P = [(540.9, 578.1), (536.0, 582.2), (481.1, 628.0), (549.4, 706.7), (597.7, 667.2), (608.0, 659.8), (574.5, 619.0)]


def model(F):
    parts = []
    # Main porch on the Школьная facade (edge 8): canopy on two round columns,
    # terracotta screens with white slats, four steps.
    c = F.local(8, (564.2, 625.6))[0]
    parts += [box(8, [c-3.6, c+3.6], [0, 2.4], [0, .6], 'stone', walk=True, solid=True),
              {'kind': 'stairs', 'edge': 8, 'axis': 'd', 'run': [round(2.4+4*.32, 3), 2.4], 'across': [round(c-3.6, 3), round(c+3.6, 3)], 'top': .6, 'steps': 4, 'mat': 'stone'},
              box(8, [c-5.5, c+5.5], [0, 4.6], [3.45, 3.72], 'canopy'),
              box(8, [c-5.55, c+5.55], [4.45, 4.65], [3.3, 3.8], 'fascia'),
              column(8, c-4.3, 4.0, 3.45, .2, 'column'), column(8, c+4.3, 4.0, 3.45, .2, 'column'),
              pane(8, [c-1.35, c+1.35], [.6, 3.1], 2, glass='door', frame='frame'),
              box(8, [c-1.5, c+1.5], [0, .12], [3.1, 3.3], 'frame')]
    for side in (-1, 1):
        s0 = c+side*5.15
        parts.append(box(8, [s0-.16, s0+.16], [0, 3.9], [0, 3.45], 'screen', solid=True))
        for y in (.75, 1.45, 2.15, 2.85):
            parts.append(box(8, [s0-.26, s0+.26], [.35, 3.75], [y, y+.08], 'slat'))
        q = c+side*3.4
        parts.append({'kind': 'rail', 'edge': 8, 'points': [[round(q, 3), round(2.4+4*.32+.2, 3), {'ground': 0}], [round(q, 3), 2.4, .6], [round(q, 3), .3, .6]],
                      'mat': 'rail', 'heights': [.9], 'post': 1.2})
    # Green glass-block stair strips at both ends of the connector's courtyard face.
    n11 = F.length(11)
    for s in (.35, n11-1.55):
        parts.append(box(11, [s, s+1.2], [0, .06], [.4, LOWER-.3], 'glassblock'))
    # Dark plinth (red-brown after the recladding).
    for e in range(12):
        parts.append(box(e, [0, F.length(e)], [0, .05], [0, .6], 'plinth'))
    # Two-storey SW annex of the NW wing rendered separately from the brick.
    n0 = F.length(0)
    parts += [box(2, [0, 12.0], [0, .03], [.6, LOWER], 'annex'), box(0, [n0-11.95, n0], [0, .03], [.6, LOWER], 'annex'),
              box(1, [0, F.length(1)], [0, .03], [.6, LOWER], 'annex')]
    # 2025 cassette accents: pink and ochre spandrels in the bays around the porch.
    bw = F.length(8)/26
    for k in range(-4, 5):
        s = c+k*bw
        if abs(k) < 1:
            continue
        for y in ((2.95, 4.15), (6.2, 7.3), (9.35, 10.1)):
            parts.append(box(8, [s-1.05, s+1.05], [0, .06], list(y), 'accentPink' if k % 2 else 'accentOchre', [2025]))
    pal = {'stone': {'finish': 'concrete', 'color': '#a9a69d'}, 'canopy': {'finish': 'concrete', 'color': '#e4e1d8'},
           'fascia': {'finish': 'concrete', 'color': '#e4e1d8'}, 'column': {'finish': 'paint', 'color': '#e4e1d8'},
           'door': {'finish': 'glass', 'color': '#3c4443'}, 'frame': {'finish': 'paint', 'color': '#e8e6df'},
           'screen': {'finish': 'brick', 'color': '#a8492f'}, 'slat': {'finish': 'paint', 'color': '#e6e2d6'},
           'rail': {'finish': 'paint', 'color': '#4a3c34'}, 'glassblock': {'finish': 'glass', 'color': '#5f7868'},
           'plinth': {'finish': 'concrete', 'color': '#4f4f4c'}, 'annex': {'finish': 'paint', 'color': '#e6e3da'}}
    pal05 = {**pal, 'annex': {'finish': 'paint', 'color': '#d8ccb4'}, 'rail': {'finish': 'paint', 'color': '#6a3a2c'},
             'stone': {'finish': 'concrete', 'color': '#a19d94'}}
    pal25 = {**pal05, 'fascia': {'finish': 'paint', 'color': '#cdbfa5'}, 'column': {'finish': 'paint', 'color': '#dcd8d0'},
             'screen': {'finish': 'paint', 'color': '#8c4a36'}, 'plinth': {'finish': 'paint', 'color': '#7a4636'},
             'annex': {'finish': 'paint', 'color': '#d9c4a0'}, 'frame': {'finish': 'paint', 'color': '#f1f1ee'},
             'stone': {'finish': 'stone', 'color': '#8e8c86'},
             'accentPink': {'finish': 'paint', 'color': '#c88e94'}, 'accentOchre': {'finish': 'paint', 'color': '#cca563'}}
    return {'basis': 'school1-1966-2025', 'note': 'Columned porch, glass-block stair strips, annex render and 2025 cassette accents.',
            'palettes': {'1985': pal, '2005': pal05, '2025': pal25}, 'parts': parts}


def building(F):
    note = ('Under construction in 1965 (PastVu 786729), finished by 1968 (786687); first school of Troitsk, opened 1966 by secondary sources. '
            'Bare cream silicate brick with pilasters until the 2014–16 recladding; the SW 12 m of the NW wing is a two-storey rendered annex.')
    fin = []
    for year, color, finish, annex in ((1985, '#d3c9ad', 'brick', '#e6e3da'), (2005, '#c4bba1', 'brick', '#d8ccb4'), (2025, '#d0ccc4', 'paint', '#d9c4a0')):
        fin.append({'from': year, 'edges': [e for e in range(12) if e != 1], 'finish': finish, 'color': color})
        fin.append({'from': year, 'edges': [1], 'finish': 'paint', 'color': annex})
    fin.sort(key=lambda f: -f['from'])   # the renderer takes the first entry with from <= year
    nw = [[518.9, 642.0], [529.9, 633.0], [560.052, 670.132], [549.015, 679.105]]
    se = [[527.333, 603.919], [538.925, 594.491], [590.512, 657.887], [578.926, 667.305]]
    gable = F.at(9, F.length(9)/2, 0)
    return {
        'name': 'Школа №1', 'address': 'Школьная улица, 10 · бывшая школа №1',
        'completed': attr(1966, EV_PV, note), 'facade': attr('brick', EV, 'Silicate brick until about 2015, ventilated cassettes after.'),
        'presence': attr(note, EV),
        'floors': attr(3, EV), 'verticalProfile': attr({'floorHeights': [3.3, 3.3, 3.3], 'plinth': .35, 'roofSlab': .25, 'technicalHeight': .5}, EV, 'Wings about 10.8 m; connector and annex about 7 m.'),
        'architecture': attr({'bayWidth': 3.1, 'floorHeight': 3.3, 'facadeColor': '#d3c9ad', 'balconyEvery': 0}, EV),
        'appearance': attr({'from': 1985, 'facadeColor': '#d3c9ad', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 2.1, 'balconyDepth': .7, 'blankEdges': []}, EV),
        'wallFinishes': attr(fin, EV, 'Colours estimated from photographs (1985 B/W plus 1999–2000 colour, 2010–2025 panoramas).'),
        'civic': attr({'kind': 'school', 'from': 1985, 'glazedEdges': [], 'lowerHeight': LOWER, 'frameColor': '#e8e6df',
                       'trimColor': '#d0ccc4', 'historicTrimColor': '#cfc5a9', 'historicBefore': 2025,
                       'rows': [{'center': 1.95, 'height': 1.9}, {'center': 5.15, 'height': 1.8}],
                       'wings': [{'points': nw, 'height': WING_H, 'levels': 3}, {'points': se, 'height': WING_H, 'levels': 3}],
                       'faces': [{'edge': 11, 'bays': 4, 'windowWidth': 2.1}, {'edge': 1, 'bays': 3, 'windowWidth': 2.4},
                                 {'edge': 8, 'bays': 26, 'windowWidth': 2.1}, {'edge': 2, 'bays': 19, 'windowWidth': 2.1}]},
                      EV, 'Three-storey wings over a two-storey body (connector and the SW annex of the NW wing); 3-part windows about 2.1 m per 3.1 m bay.'),
        'entrances': attr([{'position': [543.201, 636.419], 'normal': [-0.631, -0.776], 'label': 'Вход со двора',
                            'design': {'kind': 'generic', 'observedFrom': 1985, 'width': 3.0, 'depth': .8, 'doorWidth': 1.6, 'landingHeight': .48, 'landingDepth': 1, 'steps': 3, 'tread': .3}},
                           {'position': gable, 'normal': [-0.631, -0.776], 'label': 'Боковой вход',
                            'design': {'kind': 'generic', 'observedFrom': 1985, 'width': 2.6, 'depth': .8, 'doorWidth': 1.4, 'landingHeight': .48, 'landingDepth': 1, 'steps': 3, 'tread': .3}}],
                          EV, 'Main porch on the Школьная facade is part of the era model; courtyard and gable doors are secondary.'),
        'eraModel': attr(model(F), EV),
    }


def project(a, b, p):
    dx, dz = b[0]-a[0], b[1]-a[1]
    L = math.hypot(dx, dz)
    return ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/L


def fences(F):
    c = F.local(8, (564.2, 625.6))[0]
    gate_pt = F.at(8, c, 12.12)
    ring = P+[P[0]]
    segs = list(zip(ring, ring[1:]))

    def gap(seg_index, pt, width):
        a, b = segs[seg_index]
        t = project(a, b, pt)
        return {'segment': seg_index, 'start': round(max(0, t-width/2), 2), 'end': round(min(math.dist(a, b), t+width/2), 2)}
    main_seg = 6 if project(P[6], P[0], gate_pt) >= 0 else 5
    gaps = lambda w: [gap(main_seg, gate_pt, w), gap(1, (492.0, 619.5), 4.5), {'segment': 1, 'start': 0, 'end': 1.55}, gap(4, (602.8, 664.1), 1.6)]
    out = []
    # 1985 and 2005: chain-link in welded frames on whitewashed posts, the whole ring.
    for year in (1985, 2005):
        out.append({'id': f'school1-chainlink-{year}', 'points': [list(p) for p in ring], 'style': 'chain-link', 'height': 1.8, 'color': '#8a8f8c',
                    'from': year, 'to': year, 'gaps': gaps(4.0), 'confidence': 'inferred' if year == 2005 else 'inferred',
                    'evidence': EV_PV, 'note': 'Chain-link panels on whitewashed posts along the OSM school line (1975–1986, 2000 photos); 2005 is continuity.'})
    # 2025: green vertical-bar fence; the NW side is the stadium's own mesh (no double line).
    bars = [list(p) for p in P[3:]+P[:3]]
    seg_map = {3: 0, 4: 1, 5: 2, 6: 3, 0: 4, 1: 5}
    g = [dict(x, segment=seg_map[x['segment']]) for x in gaps(5.2)]
    out.append({'id': 'school1-bars-2025', 'points': bars, 'style': 'picket', 'height': 1.8, 'color': '#3a6444', 'from': 2025, 'to': 2025, 'gaps': g,
                'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Vertical-bar fence on both streets (2010–2025 panoramas); main gate with wicket opposite the porch, vehicle gate on Юбилейная.'})
    return out


def grounds(F):
    out = {'spaces': [], 'trees': [], 'objects': [], 'landmarks': [], 'buildings': {}}
    yrs = (1985, 2025)
    court = [[522.3, 623.7], [536.8, 641.6], [549.6, 631.2], [527.3, 603.9]]
    out['spaces'].append({'id': 'school1-courtyard', 'name': 'Школа №1 · двор (линейка)', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 2025, 'points': court,
                          'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Asphalt assembly yard with painted lines between the wings (2000 photo).'})
    yard = [[486.5, 625.5], [498.0, 616.0], [505.5, 623.5], [510.4, 633.5], [523.0, 649.0], [512.0, 651.0], [498.7, 639.2]]
    out['spaces'].append({'id': 'school1-west-yard', 'name': 'Школа №1 · хозяйственный двор', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 2025, 'points': yard,
                          'confidence': 'inferred', 'evidence': EV, 'note': 'Asphalt yard west of the NW wing with the Юбилейная vehicle gate (1985 photo 1323941, panoramas, aerial).'})
    c = F.local(8, (564.2, 625.6))[0]
    apron = [F.at(8, c-2.4, 3.75), F.at(8, c+2.4, 3.75), F.at(8, c+2.4, 12.0), F.at(8, c-2.4, 12.0)]
    out['spaces'] += [{'id': 'school1-porch-walk', 'name': 'Школа №1 · дорожка к крыльцу', 'style': 'asphalt', 'lift': .03, 'from': 1985, 'to': 2005, 'points': apron,
                       'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Walk from the main gate to the porch (1975 photo).'},
                      {'id': 'school1-porch-pavers', 'name': 'Школа №1 · мощение у крыльца', 'style': 'grey-pavers', 'lift': .05, 'from': 2025, 'to': 2025, 'points': apron,
                       'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Paving-stone apron from the gate to the porch (OSM 692242098, 2025 panorama).'}]
    for side in (-1, 1):
        for d in (6.0, 10.5):
            out['landmarks'].append({'id': f'school1-globe-lamp-{side}-{int(d)}', 'kind': 'globe-lamp', 'variant': 'twin', 'position': F.at(8, c+side*3.1, d), 'height': 3.6,
                                     'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Twin-globe lamps flanking the porch walk (2012–2025 panoramas).'})
    # Outbuildings: silicate-brick shed by the SW fence; garages along the NW fence.
    shed = 'One-storey silicate-brick outbuilding by the Юбилейная fence (1985 photo, 2010 panorama with mural, aerial).'
    u = unit(P[1], P[2])
    out['buildings']['reference-school1-shed'] = reference_building('reference-school1-shed', 'Школьная, 10 · хозпостройка школы №1', rect((510.0, 613.5), u, 5.0, 3.0),
                                                                     'service', 1, 3.4, [1985, 2005, 2025], shed, EV,
                                                                     {'lowRise': attr({'kind': 'utility', 'wallColor': '#d2c9b0', 'roofColor': '#55524d', 'roofHeight': .25}, EV, shed)})
    gar = 'Garages and sheds along the NW fence: dark metal garage in 1985 (PastVu 1323941), sheds on the 2025 aerial; exact count unknown.'
    un = unit(P[2], P[3])
    out['buildings']['reference-school1-garages'] = reference_building('reference-school1-garages', 'Школьная, 10 · гаражи школы №1', rect((489.7, 633.75), un, 6.0, 1.75),
                                                                       'garage', 1, 2.6, [1985, 2005, 2025], gar, EV,
                                                                       {'lowRise': attr({'kind': 'garage', 'wallColor': '#4f5752', 'roofColor': '#3e3f3d', 'roofHeight': .15}, EV, gar)})
    # Trees: a row inside the Школьная fence, the NE grove, birches on Юбилейная.
    rnd = random.Random(19661)

    def tree(id, p, h, r, f, t, note, sp='broadleaf'):
        out['trees'].append({'id': id, 'position': p, 'height': h, 'species': sp, 'crownRadius': r, 'from': f, 'to': t,
                             'confidence': 'inferred', 'evidence': EV, 'note': note})
    for s in [x*7.0 for x in range(-1, 14)]:
        if abs(s-c) < 5:
            continue
        p = F.at(8, s, 9.1)
        tree(f'school1-row-young-{int(s)}', p, 8, 2.4, 1985, 1985, 'Young trees inside the Школьная fence (1975–86 photos).')
        tree(f'school1-row-{int(s)}', p, 16, 4.2, 2005, 2025, 'Mature ash/maple/oak row inside the Школьная fence (2012, 2025 panoramas).')
    k = 0
    while k < 14:
        p = (rnd.uniform(556, 606), rnd.uniform(664, 704))
        # Between the wings' NE ends and the fence line P3–P4–P5.
        if project(P[3], P[4], p) < 0 or F.local(3, p)[1] < 4 or F.local(7, p)[1] < 4:
            continue
        a, b = P[3], P[4]
        dn = ((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/math.dist(a, b)
        if dn > -2.5:
            continue
        sp = 'birch' if k % 3 == 0 else 'broadleaf'
        tree(f'school1-grove-{k}', [round(p[0], 2), round(p[1], 2)], rnd.uniform(14, 19), 3.6, 1985, 2025, 'Oak and birch grove NE of the school (1985 photos 1323935/1323937, aerial).', sp)
        k += 1
    for t in (8.0, 22.0, 36.0):
        a, b = P[1], P[2]
        n = math.dist(a, b)
        p = [round(a[0]+(b[0]-a[0])*t/n+.641*3.0, 2), round(a[1]+(b[1]-a[1])*t/n+.768*3.0, 2)]
        tree(f'school1-birch-{int(t)}', p, 15, 3.0, 1985, 2025, 'Birches along the Юбилейная fence (photos and panoramas).', 'birch')
    for i, (p, yaw) in enumerate((([583.0, 683.0], 0.0), ([589.0, 683.0], 0.0), ([586.0, 680.0], 1.57), ([586.0, 686.0], 1.57))):
        out['objects'].append({'id': f'school1-grove-bench-{i}', 'kind': 'bench', 'position': p, 'yaw': yaw, 'from': 1985, 'to': 1985,
                               'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Wooden benches set in a square in the grove (1985 photos).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    g = grounds(F)
    note = 'Former School No.1 by era (scripts/generators/school1.py).'
    edits = [{'collection': 'fences', 'id': i, 'action': 'remove', 'note': 'Replaced by the era fences of school1.json.'} for i in ('school1-street-pickets', 'school1-rear-wire')]
    out = {'note': note, 'buildings': {BID: building(F), **g['buildings']}, 'fences': fences(F), 'spaces': g['spaces'], 'trees': g['trees'],
           'objects': g['objects'], 'landmarks': g['landmarks'], 'eraEdits': edits}
    (ROOT/'data/overrides/school1.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'trees', len(g['trees']))


if __name__ == '__main__':
    main()
