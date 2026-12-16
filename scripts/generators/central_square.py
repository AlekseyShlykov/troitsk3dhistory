"""Owner request 2026-12-09 (panoramas 2024/2025 sent by the owner, plus
reference-only Yandex panorama crops checked locally):

* the square between Сиреневый бульвар 1/1с1/2 as it looks in 2025 — stepped
  fountain, long brick benches, twin-globe lamps and the blue banner on the
  bridge of the round-window arch;
* the through-passage in Сиреневый бульвар 1 between the square and
  Центральная 28: steps up to a landing, a brick kiosk platform with teal rails
  and (2025) the side ramp along the facade;
* Центральная 28: brick lower storeys with arched first-floor windows, the
  street canopy on stone piers with the raised terrace and steps, and the
  south brick stair tower / landing / flight with brick enclosures — "the same
  in every era" per the owner (shown whenever the house stands).

Dimensions are estimated from panoramas (bearing intersections against the OSM
footprints) and are not surveyed. Writes data/overrides/central-square.json.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EV = ['owner-panoramas-2026-12-09', 'expansion-panorama-2025']


def footprint(bid):
    world = json.loads((ROOT/'public/data/world.json').read_text())
    return next(b for b in world['buildings'] if b['id'] == bid)['footprint']


def frame(fp, edge):
    a, q = fp[edge], fp[(edge+1) % len(fp)]
    L = math.dist(a, q); dx, dz = (q[0]-a[0])/L, (q[1]-a[1])/L
    area = sum(fp[i][0]*fp[(i+1) % len(fp)][1]-fp[(i+1) % len(fp)][0]*fp[i][1] for i in range(len(fp)))
    nx, nz = (dz, -dx) if area > 0 else (-dz, dx)
    return lambda s, d: [round(a[0]+dx*s+nx*d, 2), round(a[1]+dz*s+nz*d, 2)]


def box(edge, s, d, y, mat, **k):
    return {'kind': 'box', 'edge': edge, 's': s, 'd': d, 'y': y, 'mat': mat, **k}


PAL = {'brick': {'finish': 'brick', 'color': '#a8553b'}, 'yellowBrick': {'finish': 'brick', 'color': '#c08a4e'},
       'stone': {'finish': 'stone', 'color': '#9b978d'}, 'trim': {'finish': 'concrete', 'color': '#cfccc0'},
       'glass': {'finish': 'glass', 'color': '#56686a'}, 'door': {'finish': 'glass', 'color': '#3b4a4a'},
       'frame': {'finish': 'paint', 'color': '#dcdcd6'}, 'metal': {'finish': 'metal', 'color': '#a9adab'},
       'rail': {'finish': 'paint', 'color': '#2f7d78'}, 'grass': {'finish': 'paint', 'color': '#557a3c'}}


def sirenevy1():
    bid = 'osm-way-41902202'; fp = footprint(bid); P = frame(fp, 0)
    sc, half = 21.8, 2.2  # passage centre along the west facade (edge 0), from the 2025 view bearings
    parts = [
        # Grey steps (6) from the west sidewalk to the landing in front of the passage.
        {'kind': 'stairs', 'edge': 0, 'axis': 'd', 'run': [4.6, 2.2], 'across': [17.0, 26.6], 'top': .95, 'steps': 6, 'mat': 'stone'},
        box(0, [17.0, 26.6], [0, 2.2], [-.3, .95], 'stone', walk=True),
        # Passage floor: from the landing down to the square, which is ~0.9 m higher than the street.
        {'kind': 'ramp', 'edge': 0, 'axis': 'd', 'run': [0, -25.6], 'across': [sc-half, sc+half], 'top': .95, 'bottom': .04, 'filled': True, 'mat': 'stone'},
        # Raised brick kiosk platform north of the steps with teal rails.
        box(0, [10.5, 17.0], [0, 4.6], [-.3, .95], 'brick', solid=True),
        {'kind': 'rail', 'edge': 0, 'points': [[10.5, 4.45, .95], [17.0, 4.45, .95]], 'mat': 'rail', 'heights': [.5, 1.0], 'post': 1.6},
        {'kind': 'rail', 'edge': 0, 'points': [[10.6, .2, .95], [10.6, 4.45, .95]], 'mat': 'rail', 'heights': [.5, 1.0], 'post': 1.4},
        # South cheek wall of the steps.
        box(0, [26.6, 26.95], [2.2, 4.6], [-.3, 1.05], 'brick', solid=True),
        # Ramp along the facade with a low brick parapet: a railed ramp is already in the 1980–82 photo
        # (PastVu 1236423); pipe rails are light grey until the 2025 teal repaint.
        {'kind': 'ramp', 'edge': 0, 'axis': 's', 'run': [26.6, 38.0], 'across': [.25, 2.0], 'top': .95, 'filled': True, 'mat': 'stone',
         'rail': {'mat': 'rail', 'heights': [.5, .9], 'post': 1.6}},
        box(0, [26.95, 38.0], [2.05, 2.35], [-.3, .5], 'brick', solid=True),
    ]
    # 1985: open ground-floor arcade on the east front (edge 6, s from the shop junction northward): white square
    # columns, a soffit at first-floor level, a light back wall with doors and notice boards, rails toward the square
    # (PastVu 1460880, 1988; 1338212, 2000). The bay in front of the through-passage (s 3.6–8.0) stays open.
    # Shopfronts close it by 2012, so 2005/2025 show the plain front (2010 panorama stands for 2005).
    a = [1985]
    parts += [box(6, [s-.2, s+.2], [2.5, 2.9], [0, 3.4], 'column', eras=a, solid=True) for s in (1.2, 9.0, 12.6, 16.2, 19.6)]
    parts += [box(6, [.2, 20.0], [0, 2.95], [3.4, 3.78], 'slab', eras=a), box(6, [.2, 20.0], [0, 2.95], [0, .06], 'stone', eras=a, walk=True),
              box(6, [.2, 3.4], [0, .03], [.06, 3.4], 'recess', eras=a), box(6, [8.2, 20.0], [0, .03], [.06, 3.4], 'recess', eras=a)]
    parts += [box(6, [s, s+1.1], [.03, .07], [1.0, 2.1], 'board', eras=a) for s in (9.8, 11.3, 13.6, 15.1)]
    parts += [{'kind': 'rail', 'edge': 6, 'points': [[9.3, 3.2, 0], [19.9, 3.2, 0]], 'mat': 'rail', 'heights': [.5, .95], 'post': 1.8, 'eras': a}]
    passage = {'from': P(sc, 5.2), 'to': P(sc, -27.0), 'width': 2*half, 'height': 3.72}
    note = ('Through-passage of Сиреневый бульвар 1 between the street by Центральная 28 and the square (owner panoramas 2024/2025; '
            'position from 2025 view bearings, width/levels estimated). Steps, landing and kiosk platform shown in every era '
            '(PastVu 1236423, 1980–82, and 2327127, 1991, show the raised terrace, steps and a railed ramp); rails light grey pipe before the 2025 teal. '
            'In 1985 the terrace walls are faced with light stone slabs (1236423, 1460880), later red brick. 1985 east arcade: PastVu 1460880, 1338212.')
    return bid, {
        'passage': {'value': passage, 'confidence': 'inferred', 'evidence': EV+['pastvu-central28-1984-2000'], 'note': note},
        'eraModel': {'value': {'basis': 'sirenevy1-passage', 'palettes': {'2025': {**PAL, 'brick': {'finish': 'brick', 'color': '#a24f37'}},
                                         '2005': {**PAL, 'brick': {'finish': 'brick', 'color': '#a24f37'}, 'rail': {'finish': 'paint', 'color': '#c9ccc8'}},
                                         '1985': {**PAL, 'brick': {'finish': 'stone', 'color': '#b9b6ac'}, 'rail': {'finish': 'paint', 'color': '#c9ccc8'},
                                                  'column': {'finish': 'paint', 'color': '#ecebe4'}, 'slab': {'finish': 'concrete', 'color': '#dcd8cc'},
                                                  'recess': {'finish': 'paint', 'color': '#d9d3c3'}, 'board': {'finish': 'paint', 'color': '#4f6f8f'}}}, 'parts': parts},
                     'confidence': 'inferred', 'evidence': EV+['pastvu-central28-1984-2000'], 'note': note}}


def landmark(id, kind, position, **k):
    return {'id': id, 'kind': kind, 'position': [round(position[0], 2), round(position[1], 2)], **k, 'from': 2025, 'to': 2025,
            'confidence': 'inferred', 'evidence': EV}


def square():
    yaw = -.2
    def lp(o, s, d):  # same convention as landmarkPoint()
        return [o[0]+math.cos(yaw)*s+math.sin(yaw)*d, o[1]-math.sin(yaw)*s+math.cos(yaw)*d]
    fountain = (304.0, -6.0); arch = (310.0, 20.0)
    out = []
    for k, s in enumerate((2.6, 7.4)):
        out.append(landmark(f'square-bench-{k}', 'plaza-bench', lp(fountain, s, -6.2), yaw=yaw, width=4.4,
                            note='Long concrete-ended bench with brick body facing the fountain (2025 views); positions estimated.'))
    out.append(landmark('square-bench-2', 'plaza-bench', lp(fountain, -4.5, -6.2), yaw=yaw, width=4.4, note='As above.'))
    for k, (p, v) in enumerate(((lp(fountain, 9.5, -8.8), 'stack'), (lp(arch, -1.0, -9.0), 'twin'), (lp(fountain, -9.5, 7.5), 'twin'), (lp(arch, 9.0, -6.0), 'twin'))):
        out.append(landmark(f'square-globe-lamp-{k}', 'globe-lamp', p, yaw=yaw, variant=v, height=4.4,
                            note='Lamp post with two globe diffusers (2025 square views); number and positions approximate.'))
    for k, d in enumerate((.64, 2.96)):
        out.append(landmark(f'square-arch-banner-{k}', 'banner', lp(arch, 7.5, d), yaw=yaw, width=13.5, height=1.1, elevation=3.62,
                            note='Blue banner on the bridge parapet between the round-window arch and the culture centre (2025). Rendered plain: no lettering or emblem reproduced.'))
    return out


def main():
    buildings = dict([sirenevy1()])  # Центральная 28 moved to central28.py (2026-12-15)
    out = {'note': 'Square by Сиреневый бульвар 1/1с1/2 (2025), the passage through Сиреневый 1 and the Центральная 28 entrances (scripts/generators/central_square.py).',
           'landmarks': square(), 'buildings': buildings}
    (ROOT/'data/overrides/central-square.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print(len(out['landmarks']), 'landmarks;', {k: len(v['eraModel']['value']['parts']) for k, v in buildings.items()})


if __name__ == '__main__':
    main()
