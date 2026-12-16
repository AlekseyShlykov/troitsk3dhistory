"""Взрослая поликлиника, Юбилейная 5 (OSM way 39621940), and its grounds by era.
Owner request 2026-12-16 («Больница»; the building is the adult polyclinic).

Sources (reference only, no pixels redistributed):
* PastVu 786684 (1974–75, construction), 1318450 / 664912 / 1323942 (1985),
  1564031–1564033 (1986), 1289801 (1988), 1572069 (1998), 1079408 (2000).
* Yandex panoramas 2010-05-12, 2012-05-17, 2015, 2018, 2021-10-06, 2024, 2025-07-14.
* OSM ways 39621940, 522080889 (fluorography cabin), 27945836, 138973013.
Four storeys (not five). Salmon brick SW block and stair tower, buff brick NE
block until the 2012–15 recladding; the one-storey glazed gallery along the
front is seen from 2021 only. Photo count is short of the owner's ten per era
for 1985 (2 building views) and 2005 (5); dimensions are estimated.
Writes data/overrides/polyclinic5.json.
"""
import json
from pathlib import Path

from era_parts import Frame, attr, box, column, era_presentations, legend, pane, sign

ROOT = Path(__file__).resolve().parents[2]
BID = 'osm-way-39621940'
CABIN = 'osm-way-522080889'
EV = ['pastvu-polyclinic5-1974-2000', 'polyclinic5-panoramas-2010-2025']
EV_PV = ['pastvu-polyclinic5-1974-2000']
EV_PANO = ['polyclinic5-panoramas-2010-2025']
PL = .9                 # plinth
FH = 3.3                # storey
H = 15.0                # SW block
OLD, NEW = [1985, 2005], [2025]
SW_FRONT = 49.0         # e0: SW block from 0 to the tower
TOWER = ([49.0, 58.1], [-8.0, 3.5], 16.0)
NE_REAR = 17.8          # e3 from the NE corner: NE block part


def rows(n=4):
    return [[round(PL+k*FH+.85, 2), round(PL+k*FH+2.45, 2)] for k in range(n)]


def ne_rows():
    g = [round(PL+.9, 2), round(PL+2.6, 2)]
    return [g]+[[round(PL+4.0+k*FH+.85, 2), round(PL+4.0+k*FH+2.45, 2)] for k in range(3)]


def model(F):
    p = []
    L = [F.length(e) for e in range(5)]
    # Front e0: 15 bays, five narrow two-leaf then wide three-leaf windows.
    bays = [(2.2+3.2*j, 1.2 if j < 5 else 2.0) for j in range(15)]
    for k, y in enumerate(rows()):
        for c, w in bays:
            if k == 0 and 35.5 < c < 41.5:
                continue
            p.append(pane(0, [c-w/2, c+w/2], y, 2 if w < 1.5 else 3, eras=OLD if k == 0 else None))
    for k, y in enumerate(rows()):
        p.append(box(0, [0, SW_FRONT], [0, .04], [y[1], y[1]+.22], 'lintel', OLD))
    # Rear e3 (from the NE corner): NE block five bays, SW block mirrored grid.
    for k, y in enumerate(ne_rows()):
        for j in range(5):
            c = 2.5+3.2*j
            p.append(pane(3, [c-.8, c+.8], y, 2))
    for k, y in enumerate(rows()):
        for c, w in bays:
            s = L[3]-c
            if k == 0 and abs(s-35.0) < 2.0:
                continue
            p.append(pane(3, [s-w/2, s+w/2], y, 2 if w < 1.5 else 3))
    p += [pane(3, [34.2, 35.8], [PL, PL+2.2], 2, glass='door'), box(3, [33.4, 36.6], [0, 1.4], [PL+2.5, PL+2.7], 'slab'),
          box(3, [33.4, 36.6], [0, 1.4], [0, PL], 'slab', walk=True, solid=True),
          {'kind': 'stairs', 'edge': 3, 'axis': 'd', 'run': [round(1.4+3*.3, 2), 1.4], 'across': [33.4, 36.6], 'top': PL, 'steps': 3, 'mat': 'slab'}]
    # NE block front e1 (collinear with e0) and NE end e2.
    for k, y in enumerate(ne_rows()):
        for c in (8.4, 11.4, 14.4, 17.4, 20.4):
            p.append(pane(1, [c-.8, c+.8], y, 2))
    for c, w in ((8.5, 2.0), (11.0, 1.2)):
        p.append(pane(2, [c-w/2, c+w/2], ne_rows()[3], 3 if w > 1.5 else 2))
    for c in (5.0, 8.0):
        p.append(pane(2, [c-.8, c+.8], ne_rows()[0], 2))
    p += [pane(2, [12.4, 13.6], [PL, PL+2.2], 1, glass='door'),
          box(2, [11.9, 14.1], [0, 1.4], [0, PL], 'slab', walk=True, solid=True),
          {'kind': 'stairs', 'edge': 2, 'axis': 'd', 'run': [round(1.4+3*.3, 2), 1.4], 'across': [11.9, 14.1], 'top': PL, 'steps': 3, 'mat': 'slab'},
          {'kind': 'rail', 'edge': 2, 'points': [[14.0, 2.3, {'ground': 0}], [14.0, 1.4, PL], [14.0, .2, PL]], 'mat': 'rail', 'heights': [.9], 'post': 1.2}]
    # SW end e4: two window columns by the S corner, a narrow stair column by the W corner.
    for k, y in enumerate(rows()):
        for c in (10.6, 12.9):
            p.append(pane(4, [c-.75, c+.75], y, 2, eras=OLD if k == 0 else None))
        sy = [round(y[0]-1.2, 2), round(y[1]-1.2, 2)]
        p.append(pane(4, [1.6, 2.6], sy if k else [y[0], y[1]], 1, eras=OLD if k == 0 else None))
    # Stair/lift tower at the junction, about 1 m above the SW cornice.
    (s0, s1), (d0, d1), th = TOWER
    p.append(box(0, [s0, s1], [d0, d1], [0, th], 'tower', solid=True))
    # NE block colour split on the rear wall; 2025 ochre ground floor with red bands.
    p.append(box(3, [0, NE_REAR], [0, .03], [PL, H], 'neWall'))
    for e, s in ((1, [5.9, L[1]]), (2, [0, L[2]]), (3, [0, NE_REAR])):
        p.append(box(e, s, [0, .05], [PL, PL+4.0], 'neGround', NEW))
        for y in (PL+3.0, PL+3.5):
            p.append(box(e, s, [0, .07], [y, y+.18], 'redBand', NEW))
    # Plinth: pebble panels, later grey tiles.
    for e in range(5):
        p.append(box(e, [0, L[e]], [0, .05], [0, PL], 'plinth'))
    # 2025 cornice: two ochre stripes on a pale band, metal cap.
    for e in range(5):
        p.append(box(e, [0, L[e]], [0, .05], [H-1.45, H-.35], 'cornice', NEW))
        for y in (H-1.35, H-.75):
            p.append(box(e, [0, L[e]], [0, .07], [y, y+.3], 'ochre', NEW))
        p.append(box(e, [0, L[e]], [-.05, .1], [H-.05, H+.08], 'cap', NEW))
    # 1985/2005: long canopy on round posts, entrance platform with two brown double doors.
    p += [box(0, [0, SW_FRONT], [0, 3.0], [3.55, 3.75], 'canopy', OLD), box(0, [0, SW_FRONT], [2.85, 3.0], [2.95, 3.95], 'fascia', OLD),
          box(0, [35.5, 41.5], [0, 2.2], [0, PL], 'slab', OLD, walk=True, solid=True),
          {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [round(2.2+5*.28, 2), 2.2], 'across': [35.5, 41.5], 'top': PL, 'steps': 5, 'mat': 'slab', 'eras': OLD},
          pane(0, [36.3, 38.3], [PL, PL+2.3], 2, glass='door', eras=OLD), pane(0, [38.7, 40.7], [PL, PL+2.3], 2, glass='door', eras=OLD)]
    for s in [3.0+6.0*k for k in range(8)]:
        if 35.0 < s < 42.0:
            continue
        p.append(column(0, s, 2.7, 3.55, .09, 'post', OLD))
    for q in (35.7, 41.3):
        p.append({'kind': 'rail', 'edge': 0, 'points': [[q, 3.6, {'ground': 0}], [q, 2.2, PL], [q, .3, PL]], 'mat': 'rail', 'heights': [.9], 'post': 1.2, 'eras': OLD})
    p.append(sign(0, 47.6, 2.4, PL+FH+.2, 'signTrauma', [2005]))
    # 2025: one-storey glazed gallery along the front and round the SW end.
    G = 3.0
    for e, (a, b) in ((0, (0, 48.6)), (4, (0, L[4]+G))):
        p += [box(e, [a, b], [0, G], [0, PL], 'galleryPlinth', NEW, solid=True),
              box(e, [a, b], [0, G], [PL, PL+3.1], 'galleryGlass', NEW, solid=True),
              box(e, [a, b], [G-.15, G+.12], [PL+2.8, PL+3.25], 'fasciaWhite', NEW),
              box(e, [a-.1, b+.1], [-.1, G+.2], [PL+3.25, PL+3.45], 'galleryRoof', NEW)]
        n = int((b-a)/1.5)
        for k in range(n+1):
            s = a+(b-a)*k/n
            p.append(box(e, [s-.05, s+.05], [G-.02, G+.06], [PL, PL+2.8], 'mullion', NEW))
    p += [box(0, [43.6, 48.4], [G, G+1.8], [0, PL], 'slab', NEW, walk=True, solid=True),
          {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [round(G+1.8+3*.3, 2), G+1.8], 'across': [43.6, 46.0], 'top': PL, 'steps': 3, 'mat': 'slab', 'eras': NEW},
          {'kind': 'ramp', 'edge': 0, 'axis': 's', 'run': [48.4, 58.4], 'across': [3.6, 4.8], 'top': PL, 'filled': True, 'mat': 'slab', 'eras': NEW,
           'rail': {'mat': 'steel', 'heights': [.9, .7], 'post': 1.5}},
          pane(0, [44.4, 47.6], [PL, PL+2.4], 2, d=G+.1, glass='door', eras=NEW),
          sign(0, 37.5, 9.0, 6.85, 'signClinic', NEW, d=.08)]
    old = {'tower': {'finish': 'brick', 'color': '#b8907c'}, 'neWall': {'finish': 'brick', 'color': '#c4b08a'},
           'lintel': {'finish': 'concrete', 'color': '#9d9a92'}, 'plinth': {'finish': 'concrete', 'color': '#7d8a86'},
           'slab': {'finish': 'concrete', 'color': '#a3a098'}, 'canopy': {'finish': 'concrete', 'color': '#9aa3a0'},
           'fascia': {'finish': 'metal', 'color': '#8b9b98'}, 'post': {'finish': 'metal', 'color': '#6e7472'},
           'rail': {'finish': 'metal', 'color': '#4b4d4b'}, 'glass': {'finish': 'glass', 'color': '#3e4a4f'},
           'frame': {'finish': 'paint', 'color': '#e9e6dd'}, 'door': {'finish': 'paint', 'color': '#4a2a1a'}}
    pal05 = {**old, 'signTrauma': legend('#f2f0ea', 'ТРАВМПУНКТ', 2.4, ink='#b3262a')}
    pal25 = {**old, 'tower': {'finish': 'paint', 'color': '#d79c55'}, 'neWall': {'finish': 'paint', 'color': '#ddd3c2'},
             'neGround': {'finish': 'paint', 'color': '#d6a456'}, 'redBand': {'finish': 'paint', 'color': '#a8322f'},
             'plinth': {'finish': 'stone', 'color': '#8e8c88'}, 'slab': {'finish': 'stone', 'color': '#8f8d88'},
             'cornice': {'finish': 'paint', 'color': '#e9dccb'}, 'ochre': {'finish': 'paint', 'color': '#d9a965'},
             'cap': {'finish': 'metal', 'color': '#b9b6ae'}, 'frame': {'finish': 'paint', 'color': '#f3f3f0'},
             'door': {'finish': 'glass', 'color': '#4b5a5e'}, 'rail': {'finish': 'metal', 'color': '#b9bcbd'},
             'steel': {'finish': 'metal', 'color': '#c3c6c7'}, 'galleryPlinth': {'finish': 'stone', 'color': '#8e8c88'},
             'galleryGlass': {'finish': 'glass', 'color': '#5c7480'}, 'fasciaWhite': {'finish': 'paint', 'color': '#efefea'},
             'galleryRoof': {'finish': 'metal', 'color': '#9c5a4a'}, 'mullion': {'finish': 'paint', 'color': '#efefea'},
             'signClinic': legend('#d5c6bf', 'ПОЛИКЛИНИКА', 9.0, ink='#b8902f', plain=True)}
    return {'basis': 'polyclinic5-1975-2025', 'note': 'Four-storey SW block, stair tower and NE block; brick with a long canopy until about 2012, '
            'cassettes with ochre stripes and a glazed gallery in 2025.', 'palettes': {'1985': old, '2005': pal05, '2025': pal25}, 'parts': p}


def building(F):
    note = ('Adult polyclinic: under construction 1974–75 (PastVu 786684), working by 1985 (664912), «Взрослая поликлиника» with a trauma point in 1998 (1572069). '
            'Re-clad between the 2012 and 2015 panoramas; moved to Октябрьский 5а on 24.08.2026. The NE block build date is unknown and carried back as inferred.')
    sw, ne = [0, 4], [1, 2]
    fin = [{'from': 2025, 'edges': sw+[3], 'finish': 'paint', 'color': '#d5c6bf'}, {'from': 2025, 'edges': ne, 'finish': 'paint', 'color': '#ddd3c2'},
           {'from': 1985, 'edges': sw+[3], 'finish': 'brick', 'color': '#b8907c'}, {'from': 1985, 'edges': ne, 'finish': 'brick', 'color': '#c4b08a'}]
    pres = [{'year': y, 'confidence': 'inferred', 'evidence': EV_PV, 'note': note} for y in (1985, 2005)]
    return {
        'name': 'Поликлиника', 'address': 'Юбилейная улица, 5 · взрослая поликлиника',
        'completed': attr(1976, EV_PV, 'About 1975–77: construction photo dated 1974–75; operating by 1985. Exact year unknown.'),
        'facade': attr('brick', EV, 'Brick until the 2012–15 recladding, ventilated cassettes after.'),
        'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025], 'presencePeriods': pres,
        'floors': attr(4, EV, 'Four storeys in 1998 and 2021–2025 (not five).'),
        'height': attr(H, EV, '0.9 m plinth + 4 × 3.3 m + parapet; tower about 16 m. Estimated from views.'),
        'verticalProfile': attr({'floorHeights': [FH]*4, 'plinth': PL, 'roofSlab': .25, 'technicalHeight': .65}, EV),
        'appearance': attr({'from': 1985, 'facadeColor': '#b8907c', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
                            'blankEdges': [], 'plinthHeight': PL, 'plinthColor': '#7d8a86'}, EV),
        'architecture': attr({'facadeColor': '#b8907c', 'bayWidth': 3.2}, EV),
        'wallFinishes': attr(fin, EV, 'Newest first (the renderer takes the first entry with from <= year). Colours estimated from photographs.'),
        'facadeWindows': attr([], EV, 'Openings authored in the era model.'),
        'entrances': attr([], EV, 'Doors, steps and the 2025 ramp are part of the era model.'),
        'eraModel': attr(model(F), EV),
        'presentationPeriods': era_presentations(fin, EV, 'Brick walls before the 2012–15 recladding (PastVu 1998, panoramas 2010/2012).', observed={1985: 1998, 2005: 2010}),
    }


def cabin():
    note = ('Fluorography cabin of the polyclinic (OSM node 5085721367 «Флюорография» inside way 522080889). '
            'A volleyball court stood here in 1986 (PastVu 1564031–1564033); the 2005 presence follows the owner low-rise rule.')
    return {'name': 'Флюорография поликлиники', 'address': 'Юбилейная улица, 5 · флюорография',
            'presence': attr(note, EV), 'facade': attr('paint', EV_PANO),
            'appearance': attr({'from': 2025, 'facadeColor': '#ddd3c2', 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0, 'blankEdges': []}, EV_PANO),
            'wallFinishes': attr([{'from': 2005, 'edges': [0, 1, 2, 3], 'finish': 'paint', 'color': '#ddd3c2'}], EV_PANO, note),
            'eraModel': attr({'basis': 'polyclinic5-fluorography', 'note': 'Ochre and red bands like the main cladding (2025 panoramas).',
                              'palettes': {'2025': {'ochre': {'finish': 'paint', 'color': '#d6a456'}, 'red': {'finish': 'paint', 'color': '#a8322f'}}},
                              'parts': [box(e, [0, 7.62], [0, .04], [0, .9], 'ochre') for e in range(4)] +
                                       [box(e, [0, 7.62], [0, .05], [1.9, 2.1], 'red') for e in range(4)]}, EV_PANO)}


def grounds(F):
    out = {'spaces': [], 'trees': [], 'objects': [], 'parkingAreas': []}

    def tree(id, pt, h, r, f, t, note, sp='spruce', ev=EV):
        out['trees'].append({'id': id, 'position': [round(pt[0], 2), round(pt[1], 2)], 'height': h, 'species': sp, 'crownRadius': r,
                             'from': f, 'to': t, 'confidence': 'inferred', 'evidence': list(ev), 'note': note})
    spruce = [(507.0, 414.0), (514.0, 420.5), (521.0, 414.5), (528.5, 421.0), (519.0, 428.0), (531.0, 431.0), (537.5, 425.0), (526.0, 437.5), (512.0, 408.0)]
    for i, pt in enumerate(spruce):
        tree(f'polyclinic5-spruce-young-{i}', pt, 4.0, 1.3, 1985, 1985, 'Young spruces on the lawn in front (PastVu 664912, 1985).', ev=EV_PV)
        tree(f'polyclinic5-spruce-{i}', pt, 11.0, 2.6, 2005, 2005, 'Spruces about 10 m in 2000 (PastVu 1079408).', ev=EV_PV)
        tree(f'polyclinic5-spruce-tall-{i}', pt, 20.0, 3.4, 2025, 2025, 'Tall Norway spruces SE of the drive (2021–2025 panoramas).', ev=EV_PANO)
    for i, pt in enumerate(((526.9, 464.0), (530.3, 468.2), (533.7, 472.3), (537.1, 476.4))):
        if i == 0:
            continue    # inside the 2025 ramp; keep the three clear of it
        tree(f'polyclinic5-row-{i}', F.at(1, F.local(1, pt)[0], 6.5), 14.0, 3.0, 2005, 2025, 'Broadleaf row off the NE block front (2021–2025 panoramas; 2005 likely).', 'broadleaf', EV_PANO)
    for i, pt in enumerate(((471.0, 410.0), (477.5, 405.5))):
        tree(f'polyclinic5-sw-{i}', pt, 16.0, 4.0, 1985, 2025, 'Large broadleaves by the SW end (2024–2025 panoramas, 1985 approach photo).', 'broadleaf')
    out['spaces'].append({'id': 'polyclinic5-forecourt-1985', 'name': 'Поликлиника · плиты у входа', 'style': 'slabs', 'lift': .03, 'from': 1985, 'to': 2005,
                          'points': [F.at(0, 33.0, 3.7), F.at(0, 44.0, 3.7), F.at(0, 44.0, 8.0), F.at(0, 33.0, 8.0)],
                          'confidence': 'inferred', 'evidence': EV_PV, 'note': 'Square concrete slabs before the entrance (PastVu 664912, 1998 photo).'})
    out['parkingAreas'].append({'id': 'polyclinic5-bays-2025', 'name': 'Парковка у поликлиники', 'style': 'asphalt', 'from': 2025, 'to': 2025, 'lift': .035,
                                'points': [F.at(0, 1.5, 3.2), F.at(0, 43.2, 3.2), F.at(0, 43.2, 8.2), F.at(0, 1.5, 8.2)], 'kerbs': [],
                                'rows': [{'start': F.at(0, 2.0, 3.4), 'end': F.at(0, 43.0, 3.4), 'inset': 0, 'count': 15}],
                                'confidence': 'inferred', 'evidence': EV_PANO, 'note': 'Perpendicular bays nose-in to the gallery (2021–2025 panoramas).'})
    for i, (pt, f, t) in enumerate((((478.0, 407.0), 2025, 2025), (F.at(0, 16.0, 9.0), 2025, 2025), (F.at(0, 41.0, 9.0), 2025, 2025), (F.at(0, 30.0, 9.5), 1985, 2005))):
        out['objects'].append({'id': f'polyclinic5-lamp-{i}', 'kind': 'lamp', 'position': [round(pt[0], 2), round(pt[1], 2)], 'from': f, 'to': t,
                               'confidence': 'inferred', 'evidence': EV_PANO if f == 2025 else EV_PV,
                               'note': 'Street lamps along the drive (2025 panoramas); a lamp post on the forecourt in 1985 (PastVu 664912).'})
    out['objects'].append({'id': 'polyclinic5-bench', 'kind': 'bench', 'position': [539.5, 442.8], 'yaw': 0.88, 'from': 1985, 'to': 2025,
                           'confidence': 'inferred', 'evidence': EV, 'note': 'Bench by the drive (OSM 2025; a bench in the 1985 approach photo).'})
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = next(x for x in w['buildings'] if x['id'] == BID)
    F = Frame(b['footprint'])
    g = grounds(F)
    out = {'note': 'Adult polyclinic at Юбилейная 5 by era (scripts/generators/polyclinic5.py).',
           'buildings': {BID: building(F), CABIN: cabin()}, **g}
    (ROOT/'data/overrides/polyclinic5.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'trees', len(g['trees']))


if __name__ == '__main__':
    main()
