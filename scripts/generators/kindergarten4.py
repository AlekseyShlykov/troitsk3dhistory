"""Детский сад №2 «Рябинка», Сиреневый бульвар 4 (OSM 44104644 and its hall block 44104645), by era.
Owner request 2026-12-16.

Sources (reference only, no pixels redistributed):
* PastVu 664993 (1976–79), 1247351 (1979–80), 533532, 1085522, 615716, 1315693, 1315694, 2241016 (1986, colour),
  790060, 660131, 693476, 2677858, 682845, 1773162, 1015078 (interior), 2572879 (1996), 664971 (1998).
* Yandex panoramas 2012 (west side), 2021-10 (west side), 2024 winter (east side, best facade views),
  2024/2025 summer (foliage); Google and Esri aerials (current, roof plan, verandas, drive).
* Registry: merged into the Pushkov gymnasium (постановление № 816 of 05.10.2017; entity closed 22.02.2018).
Photo count: 1985 era 15 (+1 uncertain), 2005 era 7 usable (only 2 show the wall; fewer than ten exist),
2025 era over 25 views (about 8 clear).
Writes data/overrides/kindergarten4.json.
"""
import json
import math
from pathlib import Path

from era_parts import Frame, attr, box, era_presentations, pane, reference_building

ROOT = Path(__file__).resolve().parents[2]
BID, HALL = 'osm-way-44104644', 'osm-way-44104645'
FENCE_ID = 'school-fence-osm-way-44104644-0'
EV_PV = ['pastvu-kg4-1976-1997']
EV_PANO = ['kg4-panoramas-2012-2025']
EV = EV_PV+EV_PANO
EV_REG = ['registry-kg4-ryabinka']
PL, FH = .35, 3.35
TOP = round(PL+2*FH+.25+.1, 2)
OLD, NEW = [1985, 2005], [2025]
C85, C05, BEIGE, WHITE = '#e2ddd2', '#cdbfae', '#d4cec3', '#eceae4'
ENDS = [0, 3, 7, 10, 13, 16]
HUES = [('#2f7fd0', '#69b4ea'), ('#e8622a', '#e7c21e'), ('#3c9a52', '#8fd3b4')]
WEST_ACCENT = ('#c8352e', '#3c9a52')
# Attached end verandas (aerial; edge 0 of each lies on the arm end).
VERANDAS = {0: [[390.3, 176.9], [383.5, 168.6], [386.9, 165.7], [393.8, 174.1]],
            3: [[365.2, 166.7], [357.1, 173.3], [354.3, 169.8], [362.4, 163.3]],
            7: [[348.6, 184.8], [341.0, 191.0], [338.1, 187.6], [345.8, 181.3]],
            10: [[340.3, 211.0], [346.8, 218.9], [343.3, 221.7], [336.9, 213.8]],
            13: [[392.8, 222.0], [399.3, 216.7], [402.2, 220.2], [395.7, 225.5]],
            16: [[403.8, 197.0], [397.5, 189.3], [400.9, 186.4], [407.2, 194.1]]}
LINK = [[365.9, 203.4], [371.7, 210.5], [377.9, 205.5], [372.1, 198.4]]
DRIVE = [[344.009, 165.243], [361.608, 152.04], [380.564, 148.322], [405.275, 156.103], [420.173, 169.985], [425.928, 187.918],
         [422.88, 204.505], [414.418, 221.437], [400.876, 237.344], [385.644, 247.163], [368.631, 248.109], [348.066, 244.113],
         [335.206, 232.602], [327.085, 217.04], [324.712, 202.813], [328.044, 182.453], [344.009, 165.243]]


def rand(seed):
    x = seed
    while True:
        x = (1103515245*x+12345) % 2**31
        yield x/2**31


def dist_seg(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)))
    return math.dist(p, (a[0]+t*dx, a[1]+t*dz))


def dist_line(p, pts):
    return min(dist_seg(p, pts[i], pts[i+1]) for i in range(len(pts)-1))


def inside(p, poly):
    x, z = p
    c = False
    n = len(poly)
    for i in range(n):
        (x1, z1), (x2, z2) = poly[i], poly[(i+1) % n]
        if (z1 > z) != (z2 > z) and x < x1+(z-z1)*(x2-x1)/(z2-z1):
            c = not c
    return c


def west(F, e):
    return F.axes(e)[2][0] < -.3


def look(color, plinth='#8a8680'):
    return {'from': 1985, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 0, 'balconyDepth': 0,
            'blankEdges': [], 'plinthHeight': PL, 'plinthColor': plinth}


def era_fields(F, note, observed):
    n = len(F.fp)
    w = [e for e in range(n) if west(F, e)]
    rest = [e for e in range(n) if e not in w]
    fin = ([{'from': 2025, 'edges': rest, 'finish': 'siding', 'color': BEIGE}] if rest else []) + \
          ([{'from': 2025, 'edges': w, 'finish': 'siding', 'color': WHITE}] if w else []) + \
          [{'from': 2005, 'edges': list(range(n)), 'finish': 'brick', 'color': C05},
           {'from': 1985, 'edges': list(range(n)), 'finish': 'brick', 'color': C85}]
    cols = {1985: C85, 2005: C05}
    return {'facade': attr('brick', EV, 'Cream sand-lime brick (1976–2012); ventilated cassette facade after a re-cladding between 2012 and 2021.'),
            'appearance': attr(look(BEIGE), EV), 'architecture': attr({'facadeColor': BEIGE, 'bayWidth': 3.6}, EV),
            'wallFinishes': attr(fin, EV, 'Newest first. 2025: west faces white with red and green accents, other faces beige with colour bands.'),
            'presentationPeriods': era_presentations(fin, EV, note, observed=observed,
                                                     extra={y: {'appearance': attr(look(cols[y]), EV),
                                                                'architecture': attr({'facadeColor': cols[y], 'bayWidth': 3.6}, EV)} for y in (1985, 2005)})}


PAL_OLD = {'glass': {'finish': 'glass', 'color': '#5d6b6e'}, 'frame': {'finish': 'paint', 'color': '#d9d3c4'},
           'door': {'finish': 'paint', 'color': '#6b5240'}, 'plinth': {'finish': 'concrete', 'color': '#8f8b84'},
           'coping': {'finish': 'concrete', 'color': '#a19d94'}, 'steel': {'finish': 'metal', 'color': '#4b4d4c'},
           'rail': {'finish': 'metal', 'color': '#4b4d4c'}, 'vent': {'finish': 'concrete', 'color': '#b9b4a8'}}
PAL_05 = {**PAL_OLD, 'frame': {'finish': 'paint', 'color': '#cfc6b4'}, 'vent': {'finish': 'concrete', 'color': '#aaa497'}}
PAL_25 = {**PAL_OLD, 'frame': {'finish': 'paint', 'color': '#f4f4f1'}, 'door': {'finish': 'metal', 'color': '#8b9194'},
          'plinth': {'finish': 'stone', 'color': '#8a8c8a'}, 'coping': {'finish': 'metal', 'color': '#eef0ef'},
          'steel': {'finish': 'metal', 'color': '#9ea3a5'}, 'rail': {'finish': 'metal', 'color': '#9ea3a5'},
          'vent': {'finish': 'metal', 'color': '#b7bbbd'},
          **{f'band{i}{j}': {'finish': 'paint', 'color': c} for i, h in enumerate(HUES) for j, c in enumerate(h)},
          **{f'west{j}': {'finish': 'paint', 'color': c} for j, c in enumerate(WEST_ACCENT)}}


def windows(F, e, L, top, floors, hue, p, pitch=3.6, w=2.4, skip=()):
    k = max(1, int((L-1.0)//pitch))
    pitch = (L-1.0)/k
    for j in range(k):
        c = .5+pitch*(j+.5)
        if any(a <= c <= b for a, b in skip):
            continue
        for f in range(floors):
            y0 = PL+f*FH
            p.append(pane(e, [c-w/2, c+w/2], [y0+.85, y0+2.6], 3))
        if hue is None:
            continue
        # 2025 colour piers between the windows (2021/2024 panoramas).
        s0, s1 = c+w/2+.05, c+pitch-w/2-.05
        if s1 > L-.2 or s1-s0 < .3:
            continue
        mat = (f'west{j % 2}' if j % 3 == 0 else None) if hue == 'west' else f'band{hue}{j % 2}'
        if mat:
            p.append(box(e, [s0, s1], [0, .06], [PL+.1, top-.2], mat, NEW))


def stair(e, L, p, top_y):
    """Open steel evacuation stair along a group facade to a 2nd-floor door near the arm end (PastVu 1315693)."""
    p += [box(e, [.3, 2.0], [.15, 1.4], [top_y-.15, top_y], 'steel'),
          {'kind': 'stairs', 'edge': e, 'axis': 's', 'run': [8.2, 2.0], 'across': [.15, 1.4], 'top': top_y, 'steps': 18, 'mat': 'steel'},
          pane(e, [.7, 1.7], [top_y, top_y+2.1], 1, glass='door'),
          {'kind': 'rail', 'edge': e, 'points': [[.3, 1.4, top_y], [2.0, 1.4, top_y], [8.2, 1.4, 0]], 'mat': 'rail', 'heights': [1.0], 'post': 1.5}]


def model(F):
    n = len(F.fp)
    L = [F.length(e) for e in range(n)]
    p = []
    long = [e for e in range(n) if e not in ENDS]
    for i, e in enumerate(long):
        hue = 'west' if west(F, e) else str(i % 3)
        skip = [(0, 9.0)] if (e-1) % n in ENDS and L[e] > 11 else []
        windows(F, e, L[e], TOP, 2, hue, p, skip=skip)
        if (e-1) % n in ENDS and L[e] > 11:
            stair(e, L[e], p, PL+FH)
            p.append(pane(e, [3.2, 5.6], [PL+.85, PL+2.6], 3))
    for i, e in enumerate(ENDS):
        # Arm ends: almost blank; 2025 vertical stripes in one hue family above the veranda roof.
        h = HUES[i % 3]
        for k in range(4):
            a, b = L[e]*(k+.5)/5, L[e]*(k+1.1)/5
            p.append(box(e, [a, b], [0, .06], [3.3, TOP-.2], f'band{i % 3}{k % 2}', NEW))
        p.append(pane(e, [L[e]/2-.9, L[e]/2+.9], [PL+FH+.9, PL+FH+2.4], 2))
    for e in range(n):
        p.append(box(e, [0, L[e]], [0, .04], [0, PL], 'plinth'))
        p.append(box(e, [0, L[e]], [-.05, .1], [TOP-.1, TOP+.12], 'coping'))
    # Roof vent boxes, 2–4 per arm (PastVu 1315693 roofscape).
    for e in ENDS:
        for s in (2.5, 6.5):
            p.append(box(e, [s, s+2.0], [-6.0, -5.4], [TOP, TOP+.5], 'vent'))
            p.append(box(e, [s, s+2.0], [-13.0, -12.4], [TOP, TOP+.5], 'vent'))
    return {'basis': 'kindergarten4-pinwheel', 'note': 'Six two-storey arms of cream brick with steel evacuation stairs and attached end verandas; '
            '2025 ventilated facade with colour piers (blue, orange-yellow, green) and white west faces with red accents.',
            'palettes': {'1985': PAL_OLD, '2005': PAL_05, '2025': PAL_25}, 'parts': p}


def hall_model(F):
    p = []
    n = len(F.fp)
    for e in range(n):
        L = F.length(e)
        if e != 0:
            k = max(1, int((L-1.0)//3.0))
            pitch = (L-1.0)/k
            for j in range(k):
                c = .5+pitch*(j+.5)
                p.append(pane(e, [c-.9, c+.9], [PL+1.0, PL+5.2], 4))
                if j % 2 == 0 and not west(F, e):
                    p.append(box(e, [c+1.0, min(L-.2, c+pitch-1.0)], [0, .06], [PL+.1, 6.7], f'band{e % 3}{j % 2}', NEW))
                elif j % 2 == 0:
                    p.append(box(e, [c+1.0, min(L-.2, c+pitch-1.0)], [0, .06], [PL+.1, 6.7], 'west0', NEW))
        p.append(box(e, [0, L], [0, .04], [0, PL], 'plinth'))
        p.append(box(e, [0, L], [-.05, .1], [6.9, 7.1], 'coping'))
    # Ribbed roof lights seen on PastVu 664993.
    for k in range(4):
        p.append(box(0, [3+k*4.6, 5+k*4.6], [-12.5, -3.5], [7.0, 7.45], 'roofLight', OLD))
    pal = {k: {**v, 'roofLight': {'finish': 'glass', 'color': '#8d9a9c'}} for k, v in (('1985', PAL_OLD), ('2005', PAL_05), ('2025', PAL_25))}
    return {'basis': 'kindergarten4-hall', 'note': 'Single tall storey (music and sports hall or pool, inferred) with tall windows and roof lights.',
            'palettes': pal, 'parts': p}


def main_building(F):
    note = ('Детский сад №2 «Рябинка» (ведомственный комбинат ТРИНИТИ, later ГОРОНО); since 2018 «Гимназия им. Н.В. Пушкова, дошкольное отделение № 2». '
            'Complete with fence and planted yard on PastVu 664993 (1976–79) and 1247351 (1979–80).')
    return {'name': 'Детский сад №2 «Рябинка»', 'civic': None,
            'completed': attr(None, EV_PV, 'Complete by 1979–80 (PastVu 1247351, 664993); year unknown. «Открыт с 1981» in one snippet is unverified.', confidence='unknown'),
            'presence': attr(note, EV+EV_REG), 'observedPeriods': [1985, 2005, 2025],
            'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': 'PastVu 664993, 1247351, 1315693, 2241016 (1976–1986).'},
                                {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'PastVu 2572879 (1996), 664971 (1998) and the 2012 panoramas.'}],
            'floors': attr(2, EV), 'height': attr(TOP, EV, 'About 7.3–7.8 m with the parapet (estimated from photographs).'),
            'verticalProfile': attr({'floorHeights': [FH, FH], 'plinth': PL, 'roofSlab': .25, 'technicalHeight': .1}, EV),
            'facadeWindows': attr([], EV, 'Openings authored in the era model.'),
            'entrances': attr([], EV, 'Group doors sit under the attached verandas; exact positions unknown.'),
            'eraModel': attr(model(F), EV),
            **era_fields(F, 'Cream brick before the re-cladding (PastVu 1976–1998; 2012 panoramas).', {1985: 1986, 2005: 2012})}


def hall_building(F):
    note = 'North hall block of the kindergarten, visible with a ribbed roof on PastVu 664993 (1976–79); joined to the main body by a low link.'
    return {'name': 'Детский сад №2 «Рябинка» · зал', 'address': 'Сиреневый бульвар, 4 · зал', 'civic': None, 'lowRise': None,
            'completed': attr(None, EV_PV, 'Built with the main body (by 1979–80).', confidence='unknown'),
            'presence': attr(note, EV), 'observedPeriods': [1985, 2005, 2025],
            'presencePeriods': [{'year': 1985, 'confidence': 'inferred', 'evidence': EV_PV, 'note': note},
                                {'year': 2005, 'confidence': 'inferred', 'evidence': EV, 'note': 'Unchanged massing (aerial; 2012 panoramas).'}],
            'floors': attr(1, EV), 'height': attr(7.1, EV, 'About as tall as the main body (aerial shadows; inferred).'),
            'verticalProfile': attr({'floorHeights': [6.4], 'plinth': PL, 'roofSlab': .25, 'technicalHeight': .1}, EV),
            'facadeWindows': attr([], EV), 'entrances': attr([], EV), 'eraModel': attr(hall_model(F), EV),
            **era_fields(F, 'Cream brick before the re-cladding (inferred from the main body).', {1985: 1979, 2005: 2012})}


def attached_veranda(i, edge, fp):
    F = Frame(fp)
    L0, L1 = F.length(0), F.length(1)
    h = 2.7
    parts = [box(2, [.1, L0/2-.6], [-.2, 0], [0, 1.0], 'parapet'), box(2, [L0/2+.6, L0-.1], [-.2, 0], [0, 1.0], 'parapet'),
             box(1, [.0, L1], [-.2, 0], [0, 1.0], 'parapet'), box(3, [0, L1], [-.2, 0], [0, 1.0], 'parapet'),
             box(2, [.2, L0-.2], [-L1+.2, -.2], [0, .1], 'floor', walk=True),
             box(0, [-.2, L0+.2], [-L1-.4, 0], [h, h+.45], 'fascia')]
    for s in (.1, L0/2-.75, L0/2+.6, L0-.25):
        parts.append(box(2, [s, s+.15], [-.2, -.05], [1.0, h], 'post'))
    for s in (.1, L0/2-.75, L0/2+.6, L0-.25):
        parts.append(box(2, [s-.15, s+.3], [-.06, 0], [0, h], f'panel', NEW))
    hue = HUES[i % 3][0]
    pal = {'1985': {'parapet': {'finish': 'brick', 'color': C85}, 'floor': {'finish': 'concrete', 'color': '#a09c94'},
                    'fascia': {'finish': 'paint', 'color': '#eeeeea'}, 'post': {'finish': 'metal', 'color': '#4a4a48'}},
           '2005': {'parapet': {'finish': 'paint', 'color': '#6e4a32'}, 'floor': {'finish': 'concrete', 'color': '#9a968e'},
                    'fascia': {'finish': 'metal', 'color': '#8a8f93'}, 'post': {'finish': 'paint', 'color': '#e0b52a'}},
           '2025': {'parapet': {'finish': 'metal', 'color': '#c7cacb'}, 'floor': {'finish': 'concrete', 'color': '#9a968e'},
                    'fascia': {'finish': 'metal', 'color': '#a7abae'}, 'post': {'finish': 'metal', 'color': '#9ea3a5'},
                    'panel': {'finish': 'paint', 'color': hue}}}
    note = ('Attached one-storey group veranda at an arm end: flat roof with a deep white fascia, thin posts and a low parapet in 1976–86 '
            '(PastVu 664993, 1315693); brown timber with yellow posts by 1996–2012; grey metal canopy with coloured posts in 2024.')
    rid = f'reference-kg4-veranda-{edge}'
    return rid, reference_building(rid, 'Сиреневый бульвар, 4 · веранда', fp, 'utility', 1, .3, [1985, 2005, 2025], note, EV, {
        'lowRise': attr({'kind': 'utility', 'wallColor': '#9a978f', 'roofColor': '#9a978f', 'roofHeight': .05}, EV, note),
        'eraModel': attr({'basis': 'kindergarten-veranda', 'note': note, 'palettes': pal, 'parts': parts}, EV)})


def rect(c, a, half_l, half_w):
    ux, uz = math.cos(a), math.sin(a)
    nx, nz = -uz, ux
    return [[round(c[0]+sx*ux*half_l+sy*nx*half_w, 2), round(c[1]+sx*uz*half_l+sy*nz*half_w, 2)]
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def outbuildings():
    out = {}
    for i, (e, fp) in enumerate(VERANDAS.items()):
        rid, b = attached_veranda(i, e, fp)
        out[rid] = b
    note = 'Low one-storey link between the main body and the hall block (aerial; inferred to date from construction).'
    pal = {y: {'plinth': {'finish': 'concrete', 'color': '#8f8b84'}, 'glass': {'finish': 'glass', 'color': '#5d6b6e'},
               'frame': {'finish': 'paint', 'color': '#d9d3c4'}} for y in ('1985', '2005', '2025')}
    lf = Frame(LINK)
    out['reference-kg4-link'] = reference_building('reference-kg4-link', 'Сиреневый бульвар, 4 · переход', LINK, 'utility', 1, 4.0, [1985, 2005, 2025], note, EV, {
        'wallFinishes': attr([{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'siding', 'color': BEIGE},
                              {'from': 1985, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': C85}], EV, note),
        'presentationPeriods': era_presentations([{'from': 1985, 'edges': [0, 1, 2, 3], 'finish': 'brick', 'color': C85}], EV, note, observed={1985: 1979, 2005: 2012}),
        'eraModel': attr({'basis': 'kindergarten4-link', 'note': note, 'palettes': pal,
                          'parts': [pane(e, [1.0, lf.length(e)-1.0], [1.0, 2.6], 3) for e in (1, 3)]}, EV)})
    # Detached 2025 structures seen in the 2021/2024 panoramas.
    poly = {'back': {'finish': 'glass', 'color': '#2f9e8a'}, 'side': {'finish': 'glass', 'color': '#2f9e8a'},
            'post': {'finish': 'metal', 'color': '#2b5a52'}, 'floor': {'finish': 'concrete', 'color': '#9a968e'},
            'roof': {'finish': 'metal', 'color': '#2e3438'}}
    orange = {'back': {'finish': 'paint', 'color': '#d9822b'}, 'side': {'finish': 'paint', 'color': '#d9822b'},
              'post': {'finish': 'paint', 'color': '#a35f22'}, 'floor': {'finish': 'concrete', 'color': '#9a968e'},
              'roof': {'finish': 'metal', 'color': '#7a4a2a'}}
    from era_parts import veranda
    out['reference-kg4-veranda-teal'] = veranda('reference-kg4-veranda-teal', 'Сиреневый бульвар, 4 · веранда', rect((322.0, 187.0), math.radians(80), 4.8, 2.4),
                                                {'2025': poly}, 'Teal polycarbonate veranda with a dark arched roof by the west fence (2021 panoramas, aerial; ±3 m).',
                                                EV_PANO, [2025], roof='gable', wall=2.3)
    out['reference-kg4-veranda-orange'] = veranda('reference-kg4-veranda-orange', 'Сиреневый бульвар, 4 · веранда', rect((325.0, 216.0), math.radians(60), 4.0, 2.2),
                                                  {'2025': orange}, 'Orange timber veranda by the west fence (2021–2024 panoramas; ±3 m).',
                                                  EV_PANO, [2025], roof='gable', wall=2.2)
    # Arched shade pavilions on a rubber surface inside a blue inner fence (2024 winter panoramas).
    for k in range(4):
        c = (421.5+k*3.6, 231.5+k*4.6)
        fp = rect(c, math.radians(-38), 3.0, 1.5)
        pf = Frame(fp)
        L0, L1 = pf.length(0), pf.length(1)
        parts = [box(0, [s, s+.12], [-.14, -.02], [0, 2.3], 'post') for s in (.1, L0-.25)] + \
                [box(2, [s, s+.12], [-.14, -.02], [0, 2.3], 'post') for s in (.1, L0-.25)] + \
                [{'kind': 'gable', 'edge': 0, 's': [0, L0], 'd': [-L1, 0], 'y': 2.3, 'rise': .55, 'overhang': .15, 'mat': 'roof'},
                 box(1, [0, L1], [-.1, 0], [1.9, 2.75], 'arch'), box(3, [0, L1], [-.1, 0], [1.9, 2.75], 'arch')]
        pal = {'2025': {'post': {'finish': 'metal', 'color': '#9ea3a5'}, 'roof': {'finish': 'metal', 'color': '#f2f2ef'},
                        'arch': {'finish': 'paint', 'color': '#2c5fc0'}}}
        rid = f'reference-kg4-pavilion-{k}'
        note_p = 'Arched shade pavilion with blue end arches in a row of four (2024 winter panoramas, aerial; ±3 m).'
        out[rid] = reference_building(rid, 'Сиреневый бульвар, 4 · теневой навес', fp, 'utility', 1, .3, [2025], note_p, EV_PANO, {
            'lowRise': attr({'kind': 'utility', 'wallColor': '#9a978f', 'roofColor': '#9a978f', 'roofHeight': .05}, EV_PANO, note_p),
            'eraModel': attr({'basis': 'kindergarten-pavilion', 'note': note_p, 'palettes': pal, 'parts': parts}, EV_PANO)})
    # Small brown-roofed shed by the service yard (aerial, 2024).
    fp = rect((432.0, 193.0), math.radians(-60), 2.4, 1.8)
    note_s = 'Small brown-roofed shed beside the paved utility yard (aerial; 2024 panorama glimpses). Earlier presence unknown.'
    out['reference-kg4-shed'] = reference_building('reference-kg4-shed', 'Сиреневый бульвар, 4 · сарай', fp, 'utility', 1, 2.6, [2025], note_s, EV_PANO, {
        'wallFinishes': attr([{'from': 2025, 'edges': [0, 1, 2, 3], 'finish': 'siding', 'color': '#c9b79a'}], EV_PANO, note_s),
        'eraModel': attr({'basis': 'kindergarten4-shed', 'note': note_s, 'palettes': {'2025': {'roof': {'finish': 'metal', 'color': '#6e4632'}}},
                          'parts': [box(0, [-.2, Frame(fp).length(0)+.2], [-Frame(fp).length(1)-.2, .2], [2.6, 2.75], 'roof')]}, EV_PANO)})
    return out


def grounds(blocked):
    out = {'fences': [], 'paths': [], 'trees': [], 'spaces': [], 'objects': []}
    sw_gate = {'segment': 17, 'start': 5.14, 'end': 10.74}
    s_gate = {'segment': 2, 'start': 23.5, 'end': 25.1}
    out['edit_fence'] = {'from': 2025, 'height': 1.8, 'color': '#2f6e4a', 'gaps': [sw_gate, s_gate]}

    def fence(id, style, h, color, year, note, ev):
        out['fences'].append({'id': id, 'points': '__FENCE__', 'style': style, 'height': h, 'color': color, 'from': year, 'to': year,
                              'gaps': [sw_gate, s_gate], 'confidence': 'inferred', 'evidence': ev, 'note': note})
    fence('kg4-fence-1985', 'mesh', 1.5, '#4a4a46', 1985, 'White-painted posts about 2.5–3 m apart with dark steel mesh panels about 1.5 m '
          '(PastVu 1247351, 693476, 2677858); dark steel frame panels with a hedge on the west side by about 1990 (1773162).', EV_PV)
    fence('kg4-fence-2005', 'picket', 1.6, '#2e5b3c', 2005, 'Welded vertical-bar panels about 1.6 m: maroon-brown in 1996–98 (PastVu 2572879, 664971), '
          'dark green by 2012 (panoramas); the 2012 green is shown.', EV)
    inner = [[418.5, 227.0], [431.5, 222.5], [438.5, 232.0], [435.0, 246.0], [424.5, 252.0], [418.5, 227.0]]
    out['fences'].append({'id': 'kg4-inner-fence-2025', 'points': inner, 'style': 'picket', 'height': 1.2, 'color': '#2a5fb0', 'from': 2025, 'to': 2025,
                          'gaps': [{'segment': 4, 'start': 10.0, 'end': 11.4}], 'confidence': 'inferred', 'evidence': EV_PANO,
                          'note': 'Blue bar fence around the shade pavilions and sports corner (2024 winter panoramas).'})
    out['spaces'].append({'id': 'kg4-pavilion-surface', 'name': 'Сиреневый бульвар, 4 · резиновое покрытие', 'style': 'red-paving', 'lift': .04,
                          'from': 2025, 'to': 2025, 'points': [p for p in inner[:-1]], 'confidence': 'inferred', 'evidence': EV_PANO,
                          'note': 'Rubber surface under the shade pavilions (aerial; colour estimated).'})
    out['spaces'].append({'id': 'kg4-utility-yard', 'name': 'Сиреневый бульвар, 4 · хозяйственная площадка', 'style': 'asphalt', 'lift': .03,
                          'from': 2005, 'to': 2025, 'points': [[428.5, 185.5], [437.0, 187.0], [437.5, 200.0], [429.0, 199.5]], 'confidence': 'inferred',
                          'evidence': EV_PANO, 'note': 'Paved utility yard east of the drive (aerial; shifted clear of the mapped drive). 2005 presence assumed.'})
    out['spaces'].append({'id': 'kg4-traffic-ground', 'name': 'Сиреневый бульвар, 4 · автогородок', 'style': 'asphalt', 'lift': .03,
                          'from': 2025, 'to': 2025, 'points': [[406.0, 196.0], [414.0, 192.0], [418.0, 206.0], [410.0, 212.0]], 'confidence': 'inferred',
                          'evidence': EV_PANO, 'note': 'Traffic-training ground with a mini fuel station «Автозаправочная станция» (2024 winter panorama g24e1).'})
    blocked.append([[406.0, 196.0], [414.0, 192.0], [418.0, 206.0], [410.0, 212.0]])
    blocked.append(inner[:-1])
    # 1985 round lawn with a low painted rail (PastVu 1315693, 2241016).
    c = (411.0, 206.5)
    r = min(8.0, dist_line(c, DRIVE)-3.0)
    ring = [[round(c[0]+r*math.cos(a), 2), round(c[1]+r*math.sin(a), 2)] for a in [2*math.pi*k/16 for k in range(17)]]
    out['fences'].append({'id': 'kg4-round-lawn-1985', 'points': ring, 'style': 'picket', 'height': .35, 'color': '#5c5a55', 'from': 1985, 'to': 1985,
                          'gaps': [{'segment': 8, 'start': 0, 'end': 1.2}], 'confidence': 'inferred', 'evidence': EV_PV,
                          'note': 'Round lawn bordered by a low painted rail east of the concave corner (PastVu 1315693 winter, 2241016 colour). Radius estimated.'})
    blocked.append([[c[0]-r, c[1]-r], [c[0]+r, c[1]-r], [c[0]+r, c[1]+r], [c[0]-r, c[1]+r]])

    def obj(id, kind, pos, years, note, ev, **k):
        for y in years:
            out['objects'].append({'id': f'{id}-{y}' if len(years) > 1 else id, 'kind': kind, 'position': [round(pos[0], 2), round(pos[1], 2)],
                                   'from': y, 'to': y, 'confidence': 'inferred', 'evidence': ev, 'note': note, **k})
    obj('kg4-globe-1', 'play-climber', (c[0]-r-3.0, c[1]+4.0), [1985], 'Spherical climbing globe (PastVu 1315693, 2241016); position estimated.', EV_PV, width=2.4)
    obj('kg4-globe-2', 'play-climber', (c[0]+r+2.5, c[1]-3.5), [1985], 'Second climbing globe (PastVu 1315693, 2241016); position estimated.', EV_PV, width=2.4)
    for i, pos in enumerate(((397.0, 180.0), (384.0, 228.0), (352.0, 225.0), (350.0, 178.0))):
        obj(f'kg4-lamp-{i}', 'lamp', pos, [1985], 'Low yard lamp on a pole with a conical head (PastVu 1315693).', EV_PV)
    obj('kg4-playhouse', 'play-tower', (431.0, 215.0), [2025], 'Yellow playhouse (2024 winter panorama g24e1).', EV_PANO, color='yellow')
    obj('kg4-red-tent', 'play-tower', (434.5, 206.0), [2025], 'Red play tent (2024 winter panorama g24e1).', EV_PANO, color='red')
    return out


def trees(blocked, out):
    rnd = rand(44)
    note = {1985: 'Retained forest birches 15–18 m around the yard ring and on the N and E edges (PastVu 664993, 1315693, 1247351).',
            2005: 'Birches with planted maples and limes 12–18 m; white-painted trunks along the west fence (2012 panoramas).',
            2025: 'Dense ring of mature maple, lime, birch and oak 15–22 m between the drive and the fence (2021–2025 panoramas, aerial).'}
    fence = None
    for f in out['fences']:
        if f['id'] == 'kg4-fence-2005':
            fence = f
    pts = fence['points']
    k = 0
    placed = {1985: [], 2005: [], 2025: []}
    for attempt in range(1400):
        x, z = 312+next(rnd)*136, 138+next(rnd)*138
        p = (x, z)
        if not inside(p, pts[:-1]) or dist_line(p, pts) < 1.8 or dist_line(p, DRIVE) < 3.5:
            continue
        if any(inside(p, b) for b in blocked) or any(min(math.dist(p, q) for q in b) < 2.5 for b in blocked):
            continue
        ring = dist_line(p, DRIVE) > 3.5 and not inside(p, DRIVE[:-1])
        for y, quota in ((1985, 26), (2005, 36), (2025, 46)):
            if len(placed[y]) >= quota or any(math.dist(p, q) < 4.5 for q in placed[y]):
                continue
            if not ring and y > 1985 and next(rnd) < .5:
                continue
            u = next(rnd)
            sp = 'birch' if (y == 1985 or u < {2005: .55, 2025: .35}[y]) else 'broadleaf'
            if y == 2025 and 315 <= x <= 330 and z >= 243:
                sp = 'spruce'
            h = round({1985: 15.0, 2005: 13.0, 2025: 16.0}[y]+next(rnd)*{1985: 3.0, 2005: 5.0, 2025: 6.0}[y], 1)
            placed[y].append(p)
            out['trees'].append({'id': f'kg4-tree-{y}-{len(placed[y])}', 'position': [round(x, 2), round(z, 2)], 'height': h, 'species': sp,
                                 'crownRadius': round(h*(.16 if sp == 'birch' else .2 if sp == 'broadleaf' else .14), 1), 'from': y, 'to': y,
                                 'confidence': 'inferred', 'evidence': EV_PV if y == 1985 else EV, 'note': note[y]+' Positions deterministic (seed 44).'})
    return placed


def main():
    w = json.loads((ROOT/'public/data/world.json').read_text())
    B = {b['id']: b for b in w['buildings']}
    F, H = Frame(B[BID]['footprint']), Frame(B[HALL]['footprint'])
    fence_pts = next(f for f in w['environment']['fences'] if f['id'] == FENCE_ID)['points']
    obs = outbuildings()
    blocked = [B[BID]['footprint'], B[HALL]['footprint'], LINK]+[b['footprint'] for b in obs.values()]
    g = grounds(blocked)
    for f in g['fences']:
        if f['points'] == '__FENCE__':
            f['points'] = fence_pts
    placed = trees(blocked, g)
    fence_fields = g.pop('edit_fence')
    edits = [{'collection': 'fences', 'id': FENCE_ID, 'action': 'set', 'fields': fence_fields,
              'note': 'Limited to 2025: green welded round-bar panels about 1.8 m (2021–2025 panoramas); S pedestrian gate inferred.', 'evidence': EV_PANO}]
    out = {'note': 'Детский сад №2 «Рябинка» at Сиреневый бульвар 4 by era (scripts/generators/kindergarten4.py).',
           'buildings': {BID: main_building(F), HALL: hall_building(H), **obs}, **g, 'eraEdits': edits}
    (ROOT/'data/overrides/kindergarten4.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print('parts', len(out['buildings'][BID]['eraModel']['value']['parts']), 'trees', {y: len(v) for y, v in placed.items()},
          'buildings', len(out['buildings']))


if __name__ == '__main__':
    main()
