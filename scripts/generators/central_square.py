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
        # 2025: accessible ramp along the facade with teal rails and a low brick parapet.
        {'kind': 'ramp', 'edge': 0, 'axis': 's', 'run': [26.6, 38.0], 'across': [.25, 2.0], 'top': .95, 'filled': True, 'mat': 'stone',
         'rail': {'mat': 'rail', 'heights': [.5, .9], 'post': 1.6}, 'eras': [2025]},
        {**box(0, [26.95, 38.0], [2.05, 2.35], [-.3, .5], 'brick', solid=True), 'eras': [2025]},
    ]
    passage = {'from': P(sc, 5.2), 'to': P(sc, -27.0), 'width': 2*half, 'height': 3.72}
    note = ('Through-passage of Сиреневый бульвар 1 between the street by Центральная 28 and the square (owner panoramas 2024/2025; '
            'position from 2025 view bearings, width/levels estimated). Steps, landing and kiosk platform shown in every era '
            '(assumed original); the side ramp with teal rails only in 2025.')
    return bid, {
        'passage': {'value': passage, 'confidence': 'inferred', 'evidence': EV, 'note': note},
        'eraModel': {'value': {'basis': 'sirenevy1-passage', 'palettes': {'2025': {**PAL, 'brick': {'finish': 'brick', 'color': '#a24f37'}}}, 'parts': parts},
                     'confidence': 'inferred', 'evidence': EV, 'note': note}}


def central28():
    bid = 'osm-way-44104629'; parts = []
    # Brick lower two storeys on the street (east, edge 0) and south (edges 5-7) faces.
    for edge, L in ((0, 33.48), (5, 5.0), (6, 3.35), (7, 12.26)):
        parts.append(box(edge, [0, L], [0, .12], [-.3, 6.05], 'brick'))
    # Ground-floor shop windows and the clinic door; arched first-floor windows.
    for a, c in ((1.5, 4.6), (5.6, 8.7), (11.6, 13.8), (17.2, 19.4), (21.5, 24.5), (25.5, 28.5), (29.5, 32.4)):
        parts.append({'kind': 'pane', 'edge': 0, 's': [a, c], 'y': [.8, 2.9], 'd': .12, 'glass': 'glass', 'frame': 'frame', 'divisions': 2})
    parts.append({'kind': 'pane', 'edge': 0, 's': [14.4, 16.4], 'y': [.05, 2.55], 'd': .12, 'glass': 'door', 'frame': 'frame', 'divisions': 2})
    for k in range(8):
        c = 2.6+k*4.05
        parts.append({'kind': 'pane', 'edge': 0, 's': [c-1.2, c+1.2], 'y': [3.55, 4.85], 'd': .12, 'glass': 'glass', 'frame': 'frame', 'divisions': 3})
        parts.append({'kind': 'disc', 'edge': 0, 's': round(c, 2), 'y': 4.85, 'r': 1.2, 'depth': .03, 'd0': .12, 'mat': 'glass', 'rim': 'frame'})
    # Street canopy: thick brick slab with a light cornice on two stone piers.
    parts += [box(0, [10.5, 20.5], [.12, 3.3], [3.0, 3.8], 'brick'), box(0, [10.4, 20.6], [.12, 3.42], [3.8, 3.92], 'trim'),
              box(0, [10.7, 11.3], [2.6, 3.2], [-.3, 3.0], 'stone', solid=True), box(0, [19.7, 20.3], [2.6, 3.2], [-.3, 3.0], 'stone', solid=True)]
    # Raised terrace north of the canopy behind a brick parapet, steps at its north end.
    parts += [box(0, [20.6, 31.5], [.12, 3.0], [-.3, .9], 'stone', walk=True),
              box(0, [20.6, 31.5], [3.0, 3.3], [-.3, 1.75], 'brick', solid=True),
              box(0, [20.3, 20.6], [.12, 3.3], [-.3, 1.75], 'brick', solid=True),
              {'kind': 'stairs', 'edge': 0, 'axis': 's', 'run': [34.0, 31.5], 'across': [.3, 3.0], 'top': .9, 'steps': 6, 'mat': 'stone'}]
    # South end: brick stair tower, landing block, flight down to the east with a brick parapet.
    parts += [box(7, [.4, 4.4], [.12, 3.6], [-.3, 5.3], 'brick', solid=True), box(7, [.3, 4.5], [.05, 3.7], [5.3, 5.42], 'trim'),
              box(7, [4.4, 9.4], [1.2, 3.6], [-.3, 2.55], 'brick', walk=True, solid=True),
              box(7, [4.4, 9.4], [3.3, 3.6], [2.55, 3.45], 'brick', solid=True),
              {'kind': 'pane', 'edge': 7, 's': [5.8, 7.0], 'y': [0, 2.05], 'd': .12, 'glass': 'door', 'frame': 'metal', 'divisions': 1},
              box(7, [5.6, 7.2], [.12, .9], [2.1, 2.18], 'metal'),
              {'kind': 'stairs', 'edge': 7, 'axis': 's', 'run': [15.8, 9.4], 'across': [.15, 3.3], 'top': 2.55, 'steps': 16, 'mat': 'stone'},
              {'kind': 'beam', 'edge': 7, 'from': [15.8, 3.45, {'ground': .5}], 'to': [9.4, 3.45, 2.95], 'w': .3, 'h': 1.0, 'mat': 'brick'},
              {'kind': 'rail', 'edge': 7, 'points': [[15.8, 3.45, 'ground'], [9.4, 3.45, 2.55]], 'mat': 'brick', 'heights': [.95], 'post': 3.3, 'solid': True}]
    # Low brick enclosures, a double brick pier and a brick-edged raised bed in front of the south end.
    for s, d in (([10.0, 18.0], [5.0, 5.3]), ([10.0, 18.0], [8.2, 8.5]), ([10.0, 10.3], [5.0, 8.5]), ([17.7, 18.0], [5.0, 8.5])):
        parts.append(box(7, s, d, [-.3, .85], 'brick', solid=True))
    parts += [box(7, [9.5, 10.3], [8.55, 9.0], [-.3, 2.6], 'brick', solid=True), box(7, [9.4, 10.4], [8.5, 9.05], [2.6, 2.7], 'trim'),
              box(7, [-3.5, .3], [3.7, 6.6], [-.3, .45], 'brick', solid=True), box(7, [-3.3, .1], [3.9, 6.4], [.45, .47], 'grass')]
    note = ('Owner: the street entrance and the south stair platform look like this in every era (owner panoramas 2024/2025; '
            'reference crops 2020/2024/2025). Brick lower storeys, arched first-floor windows, canopy on stone piers, terrace '
            'and the south stair tower/landing/flight are interpreted volumes; sizes and positions estimated from views.')
    return bid, {'towerDetail': {'value': {'loggias': {'edgeFromFloor': {'0': 2}}}},
                 'eraModel': {'value': {'basis': 'central28-brick-base', 'palettes': {'2025': PAL}, 'parts': parts},
                              'confidence': 'inferred', 'evidence': EV, 'note': note}}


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
    buildings = dict([sirenevy1(), central28()])
    out = {'note': 'Square by Сиреневый бульвар 1/1с1/2 (2025), the passage through Сиреневый 1 and the Центральная 28 entrances (scripts/generators/central_square.py).',
           'landmarks': square(), 'buildings': buildings}
    (ROOT/'data/overrides/central-square.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')
    print(len(out['landmarks']), 'landmarks;', {k: len(v['eraModel']['value']['parts']) for k, v in buildings.items()})


if __name__ == '__main__':
    main()
