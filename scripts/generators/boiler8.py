"""Городская котельная, Лесная 8а (Троицктеплоэнерго): boiler houses, the two
chimneys, tanks, pipes and the yard by era. Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 662500, 663306, 663307 (1977), 662524 (1978), 1681740 (1982–84),
  721135 (1984), 1319503 (1985), 1317495, 664980 (1986), 1078313 (1988–89);
  1615478, 1613571 (1998), 1083361, 1079984, 1079610, 1095716, 1095738,
  1095739, 2555162, 1558094, 1554985 (1999–2000); 1647938 (30 years, 1997).
* Yandex panoramas 2010, 2012, 2021, 2024, 2025 (about 25 positions).
* Investment programme of МУП «Троицктеплоэнерго» (Совет депутатов 209/28, 2010/2014).
Commissioned 1967 (ДКВР stage), ПТВМ stage 1976–85. Main stack height measured
from panorama angles (about 108 m ±6); diameters from width profiles. No
documented height was found. Everything here is inferred.
Writes data/overrides/boiler8.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, column, pane, reference_building

ROOT = Path(__file__).resolve().parents[2]
EV = ['pastvu-boiler-1977-2000', 'boiler-panoramas-2010-2025']
EV_PV = ['pastvu-boiler-1977-2000']
EV_PANO = ['boiler-panoramas-2010-2025']
EV_DOC = ['troitskteploenergo-programme-2010']
ALL = [1985, 2005, 2025]
LATE = [2005, 2025]
B1, B2, B3 = 'osm-way-520614845', 'osm-way-520614846', 'osm-way-520614847'
HOST = [[522.6, 918.6], [533.4, 918.6], [533.4, 929.4], [522.6, 929.4]]   # main stack apron (OSM ring about 10.8 m)
C1, C2 = (528.0, 924.0), (545.0, 917.0)
H1, H2 = 108.0, 50.0


def presence(note, years=(1985, 2005)):
    return [{'year': y, 'confidence': 'inferred', 'evidence': EV, 'note': note} for y in years]


def stacks(F):
    p = []
    s1, d1 = F.local(0, C1)
    s2, d2 = F.local(0, C2)
    r1 = lambda h: 3.75-(3.75-2.5)*h/H1
    r2 = lambda h: 1.8-(1.8-1.45)*h/H2
    st = lambda s, d, y0, y1, r0, rr, mat, eras=None, cap=None, solid=False: dict(
        {'kind': 'stack', 'edge': 0, 's': round(s, 2), 'd': round(d, 2), 'y': [round(y0, 2), round(y1, 2)], 'r': [round(r0, 3), round(rr, 3)], 'mat': mat},
        **({'eras': eras} if eras else {}), **({'cap': cap} if cap else {}), **({'solid': True} if solid else {}), segments=28)
    # Main stack: unpainted in 1985, seven red/white bands of about 15.4 m later (red at top and base).
    p.append(st(s1, d1, 0, H1, r1(0), r1(H1), 'shaft85', [1985], 'open', True))
    for k in range(7):
        y0, y1 = H1-(k+1)*H1/7, H1-k*H1/7
        p.append(st(s1, d1, y0, y1, r1(y0), r1(y1), 'red' if k % 2 == 0 else 'white', LATE, 'open' if k == 0 else None, k == 6))
    for h in (40, 56, 71, 86, 102):
        r = r1(h)+1.2
        p += [st(s1, d1, h, h+.25, r, r, 'grating', None, 'flat'), st(s1, d1, h+1.0, h+1.1, r, r, 'railing')]
    for a in (0.3, 2.4, 4.4):
        p.append(st(s1+math.cos(a)*(r1(102)+.9), d1+math.sin(a)*(r1(102)+.9), 102.25, 107.5, .09, .07, 'railing', LATE))
    # Second, older brick stack: bare brick in 1985, five bands later.
    p.append(st(s2, d2, 0, H2, r2(0), r2(H2), 'brick2', [1985], 'open', True))
    for k in range(5):
        y0, y1 = H2-(k+1)*10.0, H2-k*10.0
        p.append(st(s2, d2, y0, y1, r2(y0), r2(y1), 'red' if k % 2 == 0 else 'white', LATE, 'open' if k == 0 else None, k == 4))
    # Tanks: two silver accumulator tanks, three fuel-oil tanks with insulated walls.
    for c, r, h in (((506.0, 922.0), 5.0, 10.0), ((497.0, 909.0), 5.0, 10.0)):
        s, d = F.local(0, c)
        p += [st(s, d, 0, h, r, r, 'silver', None, 'flat', True), st(s, d, h, h+.8, r, r*.6, 'silver', None, 'flat')]
    for c in ((445.0, 845.0), (461.0, 833.0), (476.0, 821.0)):
        s, d = F.local(0, c)
        p += [st(s, d, 0, 11.5, 6.9, 6.9, 'oilWall', None, None, True), st(s, d, 11.5, 12.3, 6.9, 1.0, 'oilRoof', None, 'flat')]
    # Open concrete basins.
    for (x0, x1), (z0, z1) in (((488.5, 497.5), (925.5, 935.5)), ((480.5, 488.5), (921.5, 929.5))):
        a, b = F.local(0, (x0, z0)), F.local(0, (x1, z1))
        p.append(box(0, sorted([a[0], b[0]]), sorted([a[1], b[1]]), [0, 1.3], 'concrete', solid=True))
    # Pipe rack from the tank farm to B2 (about 3.5 m) and the 2025 pipe bridge over the service road.
    for (a, b), y, eras in ((((502.0, 828.0), (537.0, 880.0)), 3.5, None), (((575.0, 895.0), (590.0, 893.0)), 4.5, [2025])):
        sa, da = F.local(0, a)
        sb, db = F.local(0, b)
        for off in (-.35, .35):
            q = {'kind': 'beam', 'edge': 0, 'from': [round(sa+off, 2), round(da, 2), y], 'to': [round(sb+off, 2), round(db, 2), y], 'w': .45, 'h': .45, 'mat': 'pipe'}
            if eras:
                q['eras'] = eras
            p.append(q)
        n = max(1, int(math.dist(a, b)/8))
        for k in range(n+1):
            t = k/n
            p.append(column(0, sa+(sb-sa)*t, da+(db-da)*t, y-.25, .12, 'steel', eras))
    pal = {'shaft85': {'finish': 'concrete', 'color': '#8a7f78'}, 'brick2': {'finish': 'brick', 'color': '#8c4a38'},
           'grating': {'finish': 'grating', 'color': '#5f6466'}, 'railing': {'finish': 'metal', 'color': '#4f5456'},
           'silver': {'finish': 'metal', 'color': '#c8ccd0'}, 'oilWall': {'finish': 'metal', 'color': '#b9b8b2'}, 'oilRoof': {'finish': 'metal', 'color': '#8d8e8a'},
           'concrete': {'finish': 'concrete', 'color': '#9d9a92'}, 'pipe': {'finish': 'metal', 'color': '#b8bcbf'}, 'steel': {'finish': 'metal', 'color': '#5b6063'}}
    pal05 = {**pal, 'red': {'finish': 'paint', 'color': '#c8202c'}, 'white': {'finish': 'paint', 'color': '#f0f0ea'}}
    pal25 = {**pal05, 'red': {'finish': 'paint', 'color': '#c0603e'}, 'white': {'finish': 'paint', 'color': '#d9d5cc'}, 'oilRoof': {'finish': 'metal', 'color': '#7a4a36'}}
    return {'basis': 'boiler-plant-stacks-1967-2025', 'note': 'Main stack about 108 m (unpainted 1985, 7 red/white bands 2005–2025), 50 m brick stack, tanks, basins and pipe racks.',
            'palettes': {'1985': pal, '2005': pal05, '2025': pal25}, 'parts': p}


def stack_host():
    F = Frame(HOST)
    note = ('Main chimney of the city boiler plant (OSM way 40478059): about 108 m (panorama angle measurements, ±6 m), base about 7.5 m, top about 5 m, five platforms; '
            'unpainted until about 1988, red/white bands later (7 bands from the 2010 panoramas; 2005 follows the owner rule 2010 → 2005). '
            'Second brick stack about 50 m at (545, 917). Height undocumented.')
    return reference_building('reference-boiler-stacks', 'Лесная улица, 8а · дымовые трубы котельной', HOST, 'utility', 1, .6, ALL, note, EV,
                              {'lowRise': attr({'kind': 'utility', 'wallColor': '#9d9a92', 'roofColor': '#8f8c85', 'roofHeight': .05}, EV, note),
                               'eraModel': attr(stacks(F), EV)})


def boiler_house(fp):
    F = Frame(fp)
    p = []
    # NW end: higher block with a large ribbon window and a red-brick stair tower (2000 photo).
    p += [box(0, [0, F.length(0)], [-14.0, 0], [9.5, 12.8], 'white', solid=True), box(0, [-.1, F.length(0)+.1], [-14.1, .1], [12.8, 13.0], 'coping'),
          box(0, [18.5, 23.5], [0, 3.0], [0, 13.6], 'brick', solid=True), pane(0, [2.5, 16.5], [7.0, 11.5], 8, glass='glass', frame='frame')]
    for e in (1, 3):
        L = F.length(e)
        for a in range(4, int(L)-6, 12):
            p.append(pane(e, [a, a+9.0], [5.4, 7.8], 6))
        p.append({'kind': 'beam', 'edge': e, 'from': [1.0, .35, 6.0], 'to': [L-1.0, .35, 6.0], 'w': .22, 'h': .22, 'mat': 'gasPipe', 'eras': LATE})
    pal = {'white': {'finish': 'paint', 'color': '#e4e2da'}, 'coping': {'finish': 'metal', 'color': '#8f9294'}, 'brick': {'finish': 'brick', 'color': '#9a4a36'},
           'glass': {'finish': 'glass', 'color': '#4a5557'}, 'frame': {'finish': 'paint', 'color': '#9b3a30'}, 'gasPipe': {'finish': 'paint', 'color': '#e3c02a'}}
    return {'basis': 'boiler-house-1967-2025', 'note': 'Red-brick boiler house with white upper blocks, ribbon windows and yellow gas pipes (1998–2021 views).',
            'palettes': {'2025': pal}, 'parts': p}


def buildings(w):
    get = lambda i: next(x for x in w['buildings'] if x['id'] == i)
    out = {}
    n1 = 'Main boiler house of the plant (ДКВР and ПТВМ boilers); red brick below, white upper blocks, ribbon windows; present 1985–2025 (1988–89 and 1998–2000 photos).'
    fp1 = get(B1)['footprint']
    out[B1] = {'name': 'Котельная · главный корпус', 'address': 'Лесная улица, 8а · котельная', 'kind': 'industrial',
               'floors': attr(2, EV, 'Tall industrial storeys; about 9.5 m, NW block about 12.8 m.'), 'height': attr(9.5, EV),
               'verticalProfile': attr({'floorHeights': [4.6, 4.6], 'plinth': .3, 'roofSlab': 0, 'technicalHeight': 0}, EV),
               'facade': attr('brick', EV, n1), 'presence': attr(n1, EV), 'observedPeriods': ALL, 'presencePeriods': presence(n1),
               'completed': attr(1967, EV_DOC, 'Boiler plant commissioned 1967 (30th anniversary 16.10.1997, PastVu 1647938); later extensions to 1985.'),
               'architecture': attr({'facadeColor': '#e4e2da', 'bayWidth': 6.0}, EV),
               'wallFinishes': attr([{'from': 1985, 'edges': list(range(len(fp1))), 'finish': 'paint', 'color': '#e4e2da', 'brickBase': 4.6, 'baseColor': '#9a4a36'}], EV, n1),
               'facadeWindows': attr([], EV, 'Ribbon windows authored in the era model.'), 'civic': None,
               'eraModel': attr(boiler_house(fp1), EV)}
    n2 = 'Boiler-plant hall: white-painted brick, eave about 6.5 m, low grey roof, yellow gas pipe at 6 m, red-brick NE end (2021/2025 panoramas); a low white hall here in 1986.'
    fp2 = get(B2)['footprint']
    out[B2] = {'name': 'Котельная · корпус у ворот', 'address': 'Лесная улица, 8а · котельная', 'kind': 'industrial',
               'floors': attr(1, EV, n2), 'height': attr(6.5, EV),
               'verticalProfile': attr({'floorHeights': [6.2], 'plinth': .3, 'roofSlab': 0, 'technicalHeight': 0}, EV),
               'facade': attr('brick', EV, n2), 'presence': attr(n2, EV), 'observedPeriods': ALL, 'presencePeriods': presence(n2),
               'architecture': attr({'facadeColor': '#e7e5de', 'bayWidth': 6.0}, EV),
               'wallFinishes': attr([{'from': 1985, 'edges': [0], 'finish': 'brick', 'color': '#a2513b'},
                                     {'from': 1985, 'edges': [1, 2, 3, 4], 'finish': 'paint', 'color': '#e7e5de'}], EV, n2),
               'facadeWindows': attr([], EV, 'Windows authored in the era model.'),
               'pitchedRoof': attr({'from': 1985, 'rise': 1.2, 'overhang': .4, 'color': '#8a8a86', 'corners': [0, 1, 2, 3]}, EV_PANO, 'Low-pitch grey corrugated roof; the blue roof belongs to Лесная 4А.'),
               'eraModel': attr({'basis': 'boiler-gate-hall', 'note': n2, 'palettes': {'2025': {'glass': {'finish': 'glass', 'color': '#4a5557'}, 'frame': {'finish': 'paint', 'color': '#efefea'},
                                                                                              'gasPipe': {'finish': 'paint', 'color': '#e3c02a'}}},
                                 'parts': [pane(1, [a, a+4.0], [2.2, 5.4], 4) for a in range(4, 58, 8)] +
                                          [{'kind': 'beam', 'edge': 1, 'from': [1.0, .35, 6.0], 'to': [62.0, .35, 6.0], 'w': .22, 'h': .22, 'mat': 'gasPipe', 'eras': LATE}]}, EV)}
    n3 = 'White single-storey industrial hall with ribbon windows (1988 and 1998 photos); two flat-roof spans (aerial). Not a five-storey block.'
    fp3 = get(B3)['footprint']
    out[B3] = {'name': 'Котельная · цех', 'address': 'Лесная улица, 8а · котельная', 'kind': 'industrial',
               'floors': attr(1, EV, n3), 'height': attr(9.0, EV),
               'verticalProfile': attr({'floorHeights': [8.4], 'plinth': .3, 'roofSlab': .3, 'technicalHeight': 0}, EV),
               'facade': attr('paint', EV, n3), 'presence': attr(n3, EV), 'observedPeriods': ALL, 'presencePeriods': presence(n3),
               'architecture': attr({'facadeColor': '#e6e4dc', 'bayWidth': 6.0}, EV),
               'wallFinishes': attr([{'from': 1985, 'edges': [0, 1, 2, 3], 'finish': 'paint', 'color': '#e6e4dc'}], EV, n3),
               'facadeWindows': attr([], EV, 'Ribbon windows authored in the era model.'),
               'eraModel': attr({'basis': 'boiler-hall', 'note': n3, 'palettes': {'2025': {'glass': {'finish': 'glass', 'color': '#4a5557'}, 'frame': {'finish': 'paint', 'color': '#9b3a30'}}},
                                 'parts': [pane(e, [a, a+7.0], [5.0, 7.2], 5) for e in (1, 3) for a in range(3, 30, 9)]}, EV)}
    small = [('reference-boiler-west-block', 'Лесная, 8а · пристройка котельной', [[495.0, 946.0], [504.0, 958.5], [513.5, 951.0], [505.0, 938.0]], 'utility', 10.0, '#9a4a36', '#3e3f3d', [2025],
              'Dark-roof block on the west corner of the boiler house (2025 aerials); earlier eras unknown.'),
             ('reference-boiler-pump-house', 'Лесная, 8а · мазутная насосная', [[488.0, 831.0], [501.0, 831.0], [501.0, 844.0], [488.0, 844.0]], 'utility', 4.0, '#9a4a36', '#55524d', ALL,
              'Small red-brick fuel-oil pump house by the tanks (1998 photo; position from the aerial). 1985 is carried back with the fuel-oil tanks of the 1976–85 stage; no 1985 photo of it.'),
             ('reference-boiler-gatehouse', 'Лесная, 8а · проходная у западных ворот', [[440.0, 889.0], [447.0, 889.0], [447.0, 896.0], [440.0, 896.0]], 'utility', 2.8, '#d9d4c6', '#9c3b2e', [2025],
              'Small gatehouse with a red roof at the west gate (aerial).'),
             ('reference-boiler-shed-row', 'Лесная, 8а · сараи у забора', [[533.0, 837.0], [542.0, 837.0], [542.0, 858.0], [533.0, 858.0]], 'garage', 2.8, '#6d6f6c', '#4a4b49', [2025],
              'Long narrow shed row on the SE fence (aerial).')]
    for id, addr, pts, kind, h, wall, roof, obs, note in small:
        out[id] = reference_building(id, addr, pts, kind, 1, h, obs, note, EV,
                                     {'lowRise': attr({'kind': kind, 'wallColor': wall, 'roofColor': roof, 'roofHeight': .2}, EV, note)})
    out['reference-boiler-stacks'] = stack_host()
    return out


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    b = buildings(w)
    edits = [{'collection': 'fences', 'id': 'po2-fence-47028373', 'action': 'set', 'fields': {'gaps': [{'segment': 2, 'start': 40.5, 'end': 54.0}, {'segment': 4, 'start': 66.22, 'end': 72.62}]},
              'note': 'Лесная gate widened to cover the observed green gate at about (579, 881) and the OSM driveway crossing.', 'evidence': EV_PANO}]
    out = {'note': 'City boiler plant at Лесная 8а by era (scripts/generators/boiler8.py).', 'buildings': b, 'eraEdits': edits}
    (ROOT/'data/overrides/boiler8.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('stack parts', len(b['reference-boiler-stacks']['eraModel']['value']['parts']))


if __name__ == '__main__':
    main()
