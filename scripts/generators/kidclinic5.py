"""Детская поликлиника, Октябрьский пр. 5 (OSM way 46597334), its grounds and
the 5А site by era. Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* USGS scene 3 Oct 1984 via etomesto (construction ground, no superstructure).
* PastVu 1080650 (1998–99), 1079979 and 754107 (2000), 1616182 (1997–99).
* Yandex panoramas 2010, 2012, 2015, 2018, 2021, 2024, 2025 along Октябрьский.
* pt.mos.ru (МСЧ‑158 children's polyclinic 1988), MSK1 31.10.2024 (5А felling
  and hoarding), Gazeta Metro 18.09.2025 (5А frame).
No ground photo of the building from the 1985 era was found; 1985 is shown as
a construction stage. Brick until the 2012–15 recladding. Dimensions estimated.
Writes data/overrides/kidclinic5.json.
"""
import json
from pathlib import Path

from era_parts import Frame, attr, box, column, crossing_gaps, era_presentations, legend, pane, reference_building, sign

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-46597334'
EV = ['pastvu-kidclinic5-1998-2000', 'kidclinic5-panoramas-2010-2025']
EV_PV = ['pastvu-kidclinic5-1998-2000']
EV_PANO = ['kidclinic5-panoramas-2010-2025']
EV_84 = ['usgs-1984-troitsk-etomesto']
PL, FH, H = .5, 3.3, 15.2
OLD, NEW = [1985, 2005], [2025]
FENCE = [[150.0, 668.0], [168.0, 676.0], [184.0, 690.0], [180.0, 705.0], [176.0, 725.0], [170.0, 745.0], [152.0, 752.0]]
YARD = [[152.0, 752.0], [140.0, 772.0], [100.0, 776.0], [86.0, 768.0], [75.0, 752.0]]
HOARD = [[-28.0, 724.0], [54.0, 724.0], [54.0, 817.0], [-28.0, 817.0], [-28.0, 724.0]]


def rows():
    return [[round(PL+k*FH+.9, 2), round(PL+k*FH+2.4, 2)] for k in range(4)]


def model(F):
    p = []
    n = len(F.fp)
    front = {3, 4}
    for e in range(n):
        L = F.length(e)
        if L < 6:
            continue
        bays = max(1, int((L-1.6)/3.3))
        pitch = (L-1.6)/bays
        for k, y in enumerate(rows()):
            for j in range(bays):
                c = .8+pitch*(j+.5)
                if e == 3 and c < 7:          # stair column of narrow windows at the south end
                    if j == 0:
                        p.append(pane(e, [c-.45, c+.45], [round(y[0]+1.6, 2), round(y[1]+1.6, 2)] if k < 3 else y, 1))
                    continue
                if e in front and k == 0 and e == 3 and 9 < c < 16:
                    continue
                p.append(pane(e, [c-.75, c+.75], y, 2))
        # Plinth all round.
        p.append(box(e, [0, L], [0, .05], [0, PL], 'plinth'))
        # 2025: striped ground floor and dark cornice band.
        p.append(box(e, [0, L], [0, .04], [PL, PL+3.1], 'stripeLight', NEW))
        for y in (PL+.6, PL+1.4, PL+2.2):
            p.append(box(e, [0, L], [0, .06], [y, y+.35], 'stripeDark', NEW))
        p += [box(e, [0, L], [0, .07], [H-.75, H], 'cornice', NEW), box(e, [0, L], [0, .07], [H-1.15, H-1.0], 'cornice', NEW),
              box(e, [0, L], [-.05, .08], [H-.05, H+.06], 'coping', OLD)]
    # Ground-floor colonnade canopy along the ESE front (e3 + e4), running 5 m past the NE corner.
    L3, L4 = F.length(3), F.length(4)
    for e, (a, b) in ((3, (0, L3)), (4, (0, L4+5.0))):
        p += [box(e, [a, b], [0, 3.0], [3.45, 3.7], 'canopy'), box(e, [a, b], [2.85, 3.05], [3.0, 3.85], 'fascia')]
        for s in [a+2.5+6.0*k for k in range(int((b-a-2.5)/6.0)+1)]:
            p.append(column(e, s, 2.6, 3.45, .14, 'column'))
    p += [sign(3, 20.0, 12.0, 3.05, 'signOld', [2005], d=3.1), sign(3, 20.0, 12.0, 3.05, 'signNew', NEW, d=3.1)]
    # Entrance in the canopy at e3 s≈10–16: doors, steps; 2025 glazed vestibule and a ramp along the wall.
    p += [pane(3, [11.0, 14.0], [PL, PL+2.3], 2, glass='door', eras=[2005]),
          box(3, [9.5, 15.5], [0, 2.4], [0, PL], 'stone', walk=True, solid=True),
          {'kind': 'stairs', 'edge': 3, 'axis': 'd', 'run': [round(2.4+2*.3, 2), 2.4], 'across': [9.5, 13.0], 'top': PL, 'steps': 2, 'mat': 'stone'},
          box(3, [10.2, 14.4], [0, 2.3], [PL, PL+2.9], 'vestibule', NEW, solid=True), box(3, [10.1, 14.5], [-.05, 2.4], [PL+2.9, PL+3.05], 'fascia', NEW),
          {'kind': 'ramp', 'edge': 3, 'axis': 's', 'run': [15.5, 23.5], 'across': [.7, 2.0], 'top': PL, 'filled': True, 'mat': 'stone', 'eras': NEW,
           'rail': {'mat': 'rail', 'heights': [.9, .7], 'post': 1.5}}]
    # Porch with side steps in the inner corner of the south wing (e1 near vertex 2).
    L1 = F.length(1)
    p += [box(1, [L1-5.0, L1-.2], [0, 2.0], [0, PL], 'stone', walk=True, solid=True),
          {'kind': 'stairs', 'edge': 1, 'axis': 's', 'run': [round(L1-5.0-2*.3, 2), L1-5.0], 'across': [.2, 2.0], 'top': PL, 'steps': 2, 'mat': 'stone'},
          pane(1, [L1-3.6, L1-1.8], [PL, PL+2.2], 2, glass='door')]
    pal = {'plinth': {'finish': 'concrete', 'color': '#6f6b63'}, 'coping': {'finish': 'metal', 'color': '#a9aaa6'},
           'canopy': {'finish': 'concrete', 'color': '#e6e4dc'}, 'fascia': {'finish': 'paint', 'color': '#eeece6'},
           'column': {'finish': 'paint', 'color': '#e9e7e0'}, 'stone': {'finish': 'concrete', 'color': '#a5a199'},
           'glass': {'finish': 'glass', 'color': '#3f4a4d'}, 'frame': {'finish': 'paint', 'color': '#e7e3d8'},
           'door': {'finish': 'paint', 'color': '#5a4030'}, 'rail': {'finish': 'metal', 'color': '#55585a'},
           'signOld': legend('#2f6b45', 'ДЕТСКАЯ ПОЛИКЛИНИКА', 12.0, ink='#f2f1ec')}
    pal25 = {**pal, 'stripeLight': {'finish': 'paint', 'color': '#d4b483'}, 'stripeDark': {'finish': 'paint', 'color': '#7b5238'},
             'cornice': {'finish': 'paint', 'color': '#4f3f3c'}, 'canopy': {'finish': 'paint', 'color': '#d4b483'},
             'fascia': {'finish': 'paint', 'color': '#d4b483'}, 'column': {'finish': 'paint', 'color': '#7b5238'},
             'frame': {'finish': 'paint', 'color': '#f4f4f1'}, 'stone': {'finish': 'stone', 'color': '#8f8c86'},
             'vestibule': {'finish': 'glass', 'color': '#5d6f78'}, 'rail': {'finish': 'metal', 'color': '#c3c6c7'},
             'signNew': legend('#d4b483', 'ДЕТСКАЯ ПОЛИКЛИНИКА', 12.0, ink='#c0262c', plain=True)}
    # Read from the pavement, following the outward normal of edge 3.
    for palette, key in ((pal, 'signOld'), (pal25, 'signNew')):
        palette[key]['flipU'] = not F.ccw
    return {'basis': 'kidclinic5-1980s-2025', 'note': 'Brick clinic with a ground-floor colonnade canopy; 2012–15 recladding with striped ground floor, dark cornice, vestibule and ramp.',
            'palettes': {'1985': pal, '2005': pal, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Construction ground without superstructure on the 3 Oct 1984 satellite scene; «Детская поликлиника» captioned in 1998–99 (PastVu 1080650). '
            'МСЧ‑158 listed a children\'s polyclinic in 1988. Brick on the 2010/2012 panoramas, ventilated cladding from 2015. Build year unknown.')
    n = len(F.fp)
    fin = [{'from': 2025, 'edges': list(range(n)), 'finish': 'paint', 'color': '#cfccc4'},
           {'from': 1985, 'edges': list(range(n)), 'finish': 'brick', 'color': '#c99467'}]
    return {
        'name': 'Детская поликлиника', 'address': 'Октябрьский проспект, 5 · детская поликлиника', 'kind': 'clinic',
        'started': attr(1984, EV_84, 'Construction ground on the 3 Oct 1984 satellite scene; start year itself unknown (≤1984).'),
        'completed': attr(None, EV, 'Unknown; between 1985 and 1998, likely 1986–88 (МСЧ‑158 1988).', 'unknown'),
        'states': [{'from': 1985, 'to': 1985, 'stage': 'construction', 'confidence': 'inferred', 'evidence': EV_84}],
        'facade': attr('brick', EV, 'Facing brick until the 2012–15 recladding, ventilated cladding after.'),
        'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
        'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_84, 'note': 'Construction stage only (1984 satellite).'},
                            {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'PastVu 1998–2000 and the 2010/2012 panoramas (owner rule: 2010 stands for 2005).'}],
        'floors': attr(4, EV), 'height': attr(H, EV, '0.5 m plinth + 4 × 3.3 m + technical attic about 1.5 m; estimated.'),
        'verticalProfile': attr({'floorHeights': [FH]*4, 'plinth': PL, 'roofSlab': .25, 'technicalHeight': 1.25}, EV),
        'civic': None,
        'appearance': attr({'from': 1985, 'facadeColor': '#c99467', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV),
        'architecture': attr({'facadeColor': '#c99467', 'bayWidth': 3.3}, EV),
        'wallFinishes': attr(fin, EV, 'Newest first. Brick #c99467 from the 1998–2012 views; panels #cfccc4 from 2015.'),
        'facadeWindows': attr([], EV, 'Openings authored in the era model; rear windows follow the front rhythm (inferred).'),
        'entrances': attr([], EV, 'Doors, steps, vestibule and ramp are part of the era model.'),
        'eraModel': attr(model(F), EV),
        'presentationPeriods': era_presentations(fin, EV, 'Facing brick before the 2012–15 recladding (1998–2012 views).', years=(2005,), observed={2005: 2010}),
    }


def outbuildings():
    out = {}
    yard = ('North service yard of the clinic (2010 and 2024–25 panoramas, aerial); sizes estimated.')
    for id, addr, pts, kind, h, wall, roof, obs in (
            ('reference-kidclinic5-hut', 'Октябрьский, 5 · хозпостройка', [[96.0, 753.0], [107.0, 753.0], [107.0, 761.0], [96.0, 761.0]], 'utility', 3.0, '#b8683f', '#55524d', [2005, 2025]),
            ('reference-kidclinic5-shed', 'Октябрьский, 5 · навес', [[114.0, 761.0], [123.0, 761.0], [123.0, 767.0], [114.0, 767.0]], 'utility', 2.8, '#c9c3b6', '#8d9092', [2005, 2025]),
            ('reference-kidclinic5-container', 'Октябрьский, 5 · контейнер', [[107.5, 750.5], [114.5, 750.5], [114.5, 755.5], [107.5, 755.5]], 'garage', 2.5, '#3f6a4a', '#3a4a3e', [2025]),
            ('reference-kidclinic5-corner-hut', 'Октябрьский, 5 · будка у торца', [[148.0, 738.0], [152.0, 738.0], [152.0, 742.0], [148.0, 742.0]], 'utility', 2.6, '#b8683f', '#55524d', [2005, 2025])):
        out[id] = reference_building(id, addr, pts, kind, 1, h, obs, yard, EV_PANO,
                                    {'lowRise': attr({'kind': kind, 'wallColor': wall, 'roofColor': roof, 'roofHeight': .2}, EV_PANO, yard)})
    return out


def grounds(F, roads):
    out = {'fences': [], 'spaces': [], 'parkingAreas': [], 'trees': [], 'objects': []}
    g05 = crossing_gaps(FENCE, roads, [2005], 1.8)
    g25 = crossing_gaps(FENCE, roads, [2025], 1.8)
    gate = {'segment': 2, 'start': 0.0, 'end': 6.0}
    out['fences'] += [
        {'id': 'kidclinic5-rod-fence-2005', 'points': FENCE, 'style': 'picket', 'height': 1.6, 'color': '#2f463a', 'from': 2005, 'to': 2005, 'gaps': g05,
         'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Dark green rod fence with a pedestrian gate (2010 panoramas).'},
        {'id': 'kidclinic5-rod-fence-2025', 'points': FENCE, 'style': 'picket', 'height': 1.7, 'color': '#7d8790', 'from': 2025, 'to': 2025, 'gaps': g25+[gate],
         'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Blue-grey rod panels, vehicle gate by the guard booth and a pedestrian gate (2018–2025 panoramas).'},
        {'id': 'kidclinic5-yard-fence-2025', 'points': YARD, 'style': 'picket', 'height': 1.9, 'color': '#222222', 'from': 2025, 'to': 2025,
         'gaps': crossing_gaps(YARD, roads, [2025], 4.0), 'confidence': 'inferred', 'evidence': EV_PANO,
         'note': 'Black rod fence of the north service yard (January 2024 panoramas).'},
        {'id': 'kidclinic5-site-hoarding-1985', 'points': [[66.0, 726.0], [96.0, 664.0], [162.0, 708.0], [164.0, 731.0], [134.0, 764.0], [88.0, 765.0], [66.0, 726.0]],
         'style': 'solid-metal', 'height': 2.0, 'color': '#6f6553', 'from': 1985, 'to': 1985, 'gaps': [{'segment': 2, 'start': 6.0, 'end': 11.0}],
         'confidence': 'inferred', 'evidence': EV_84, 'note': 'Construction site of the clinic (1984 satellite: cleared ground and a fence/haul line); hoarding type assumed.'},
        {'id': 'clinic5a-hoarding-2025', 'points': HOARD, 'style': 'solid-metal', 'height': 2.0, 'color': '#2f62a8', 'from': 2025, 'to': 2025,
         'gaps': [{'segment': 0, 'start': 46.0, 'end': 52.0}], 'confidence': 'inferred', 'evidence': ['kidclinic5-panoramas-2010-2025', 'clinic-stage-2025'],
         'note': 'Blue profiled-sheet hoarding round the 5А site (MSK1 29.10.2024, July 2025 panorama); line simplified to a rectangle.'}]
    # Forecourt: 2005 lawn and a slab walk from the gate; 2025 asphalt parking inside the fence.
    walk = [F.at(3, 17.0, 3.0), F.at(3, 19.5, 3.0), [183.0, 693.5], [181.5, 691.0]]
    out['spaces'].append({'id': 'kidclinic5-walk-2005', 'name': 'Детская поликлиника · дорожка от калитки', 'style': 'slabs', 'lift': .03, 'from': 2005, 'to': 2005,
                          'points': walk, 'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Lawn, flowerbeds and a path from the gate to the canopy (2010 panorama).'})
    out['parkingAreas'].append({'id': 'kidclinic5-forecourt-2025', 'name': 'Двор детской поликлиники', 'style': 'asphalt', 'from': 2025, 'to': 2025, 'lift': .035,
                                'points': [F.at(3, 4.0, 4.0), [165.0, 680.0], [181.0, 692.0], [177.5, 706.0], [173.5, 725.0], [168.0, 742.0], F.at(4, L4 := F.length(4), 4.0)],
                                'kerbs': [], 'rows': [], 'confidence': 'inferred', 'evidence': EV_PANO,
                                'note': 'Front garden paved as parking between the 2012 and 2015 panoramas.'})
    out['spaces'].append({'id': 'kidclinic5-yard-2025', 'name': 'Детская поликлиника · хоздвор', 'style': 'asphalt', 'lift': .03, 'from': 2005, 'to': 2025,
                          'points': [[95.0, 757.0], [113.0, 745.5], [141.0, 757.0], [139.0, 771.0], [100.0, 775.0], [92.0, 768.0]],
                          'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Paved service yard behind the clinic (aerial, 2024 panoramas).'})

    def tree(id, pt, h, r, f, t, note, sp='broadleaf'):
        out['trees'].append({'id': id, 'position': [round(pt[0], 2), round(pt[1], 2)], 'height': h, 'species': sp, 'crownRadius': r, 'from': f, 'to': t,
                             'confidence': 'inferred', 'evidence': EV, 'note': note})
    tree('kidclinic5-pine-2005', (170.5, 684.5), 24.0, 3.2, 2005, 2005, 'Tall Scots pine in the front lawn (1998–99 photo).', 'spruce')
    for i, pt in enumerate(((165.0, 690.0), (172.0, 705.0), (162.0, 731.0))):
        tree(f'kidclinic5-lawn-{i}', pt, 10.0, 3.0, 2005, 2005, 'Young maples and limes in the front garden (2010 panoramas).')
        tree(f'kidclinic5-lawn-big-{i}', pt, 15.0, 4.0, 2025, 2025, 'Large maples and limes in the forecourt (2021–2025 panoramas).')
    for i, s in enumerate((14.0, 18.0)):
        tree(f'kidclinic5-spruce-{i}', F.at(2, s, 4.5), 9.0, 2.2, 2025, 2025, 'Two blue spruces south of the canopy (2024 panorama).', 'spruce')
    for i, pt in enumerate(((176.0, 712.0), (173.0, 735.0))):
        tree(f'kidclinic5-birch-{i}', pt, 16.0, 3.0, 2005, 2025, 'Birches along the fence (2010–2025 panoramas).', 'birch')
    for i, s in enumerate((9.0, 25.0)):
        out['objects'].append({'id': f'kidclinic5-lamp-{i}', 'kind': 'lamp', 'position': F.at(3, s, 7.0), 'from': 2025, 'to': 2025,
                               'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Single-lantern park lamps in the forecourt (2025 panoramas).'})
    out['objects'].append({'id': 'kidclinic5-info-board', 'kind': 'sign-board', 'position': [187.0, 735.0], 'yaw': -2.14, 'from': 2025, 'to': 2025,
                           'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Information board outside the fence (2025 panorama).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    roads = w['roads']
    g = grounds(F, roads)
    edits = [{'collection': 'roads', 'id': 'osm-way-691704719', 'action': 'dropYears', 'years': [1985], 'note': 'Clinic was a construction site in 1985 (1984 satellite).'},
             {'collection': 'roads', 'id': 'osm-way-691704721', 'action': 'dropYears', 'years': [1985], 'note': 'Clinic was a construction site in 1985 (1984 satellite).'}]
    out = {'note': 'Children\'s polyclinic at Октябрьский 5 by era (scripts/generators/kidclinic5.py).',
           'buildings': {BID: building(F), **outbuildings()}, **g, 'eraEdits': edits}
    (ROOT/'data/overrides/kidclinic5.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'gaps', [len(f['gaps']) for f in g['fences']])


if __name__ == '__main__':
    main()
