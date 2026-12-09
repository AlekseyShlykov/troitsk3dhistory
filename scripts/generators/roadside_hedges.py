"""Roadside hedges and shrub rows from the 2025 panorama review.

Input: data/processed/evidence/roadside-hedge-review.json, one record per
reviewed crop: route id, distance along the route, look bearing and what is
seen on the left/right in the next ~40 m ('hedge', 'shrubs' or 'none').
A run on one side becomes a polyline offset beyond the kerb (roads) or the
path edge (footways), clipped away from other routes and buildings.
Positions/lengths are estimates from perspective, not a survey.
Writes data/overrides/roadside-hedges.json (environment.hedges); rebuild after.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REACH = 40.0
VEH = {'secondary', 'tertiary', 'residential', 'living_street', 'service', 'unclassified', 'pedestrian'}


def _per(r, y):
    return next((p for p in r.get('periods') or [] if p['year'] == y and p['confidence'] in ('verified', 'inferred') and p['evidence']), None)


def _along(pts, s0, s1, offset):
    """Sub-polyline between arc lengths s0..s1, shifted sideways (+left)."""
    out, acc = [], 0.0
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        if L < 1e-6:
            continue
        ux, uz = (b[0]-a[0])/L, (b[1]-a[1])/L
        nx, nz = -uz, ux
        for s in [x for x in (s0, s1) if acc <= x <= acc+L]+[acc+L]:
            if s0 <= s <= s1:
                t = (s-acc)/L
                out.append((a[0]+(b[0]-a[0])*t+nx*offset, a[1]+(b[1]-a[1])*t+nz*offset))
        acc += L
    clean = []
    for p in out:
        if not clean or math.dist(clean[-1], p) > .3:
            clean.append(p)
    return clean


def _seg_dist(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t)


def _inside(p, poly):
    r = False
    for i in range(len(poly)):
        a, c = poly[i], poly[i-1]
        if (a[1] > p[1]) != (c[1] > p[1]) and p[0] < (c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0]:
            r = not r
    return r


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    review = json.loads((ROOT/'data/processed/evidence/roadside-hedge-review.json').read_text())
    routes = {r['id']: r for r in world['roads']+world['environment']['paths']}
    live = [(r, (_per(r, 2025) or {}).get('points') or r['points']) for r in routes.values() if _per(r, 2025)]
    buildings = [b['footprint'] for b in world['buildings']]

    def blocked(p, own):
        for r, pts in live:
            xs, zs = [q[0] for q in pts], [q[1] for q in pts]
            if p[0] < min(xs)-15 or p[0] > max(xs)+15 or p[1] < min(zs)-15 or p[1] > max(zs)+15:
                continue
            # own route: only keep clear of the carriageway on bends
            clear = r['width']/2+(.6 if r['id'] == own else .7)
            if any(_seg_dist(p, a, b) < clear for a, b in zip(pts, pts[1:])):
                return True
        return any(_inside(p, f) for f in buildings if abs(f[0][0]-p[0]) < 120 and abs(f[0][1]-p[1]) < 120)

    hedges = []
    for rec in review['samples']:
        r = routes.get(rec['route'])
        if not r or not _per(r, 2025):
            continue
        pts = _per(r, 2025).get('points') or r['points']
        L = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
        road = r['kind'] in VEH
        for side, sign in (('left', 1), ('right', -1)):
            kind = rec.get(side, 'none')
            if kind not in ('hedge', 'shrubs'):
                continue
            offset = sign*(r['width']/2+(1.6 if road else .9))
            line = _along(pts, max(0, rec['at']-5), min(L, rec['at']+REACH), offset)
            # dense resample, then drop points that hit other routes/buildings
            dense = []
            for a, b in zip(line, line[1:]):
                n = max(1, int(math.dist(a, b)))
                dense += [(a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n) for k in range(n)]
            if line:
                dense.append(line[-1])
            runs, run = [], []
            for p in dense:
                if blocked(p, r['id']):
                    if len(run) > 2:
                        runs.append(run)
                    run = []
                else:
                    run.append(p)
            if len(run) > 2:
                runs.append(run)
            for k, run in enumerate(runs):
                simplified = [run[0]]+[p for i, p in enumerate(run[1:-1], 1) if i % 4 == 0]+[run[-1]]
                hedges.append({'id': f"hedge-{rec['route']}-{int(rec['at'])}-{side}-{k}", 'points': [[round(x, 2), round(z, 2)] for x, z in simplified],
                               'kind': kind, 'width': 1.0 if kind == 'hedge' else 1.3, 'height': 1.1 if kind == 'hedge' else 1.4,
                               'from': 2025, 'to': 2025, 'confidence': 'inferred', 'evidence': ['roadside-hedge-panoramas-2025'],
                               'note': f"{'Trimmed hedge' if kind == 'hedge' else 'Shrub row'} seen on the {side} in the 2025 panorama looking along the route; offset/length estimated."})
    (ROOT/'data/overrides/roadside-hedges.json').write_text(json.dumps({'note': 'Roadside hedges/shrubs from the 2025 panorama review (scripts/generators/roadside_hedges.py). 2025 only; positions estimated.', 'hedges': hedges}, ensure_ascii=False, indent=1)+'\n')
    print(len(hedges), 'hedge runs', round(sum(sum(math.dist(a, b) for a, b in zip(h['points'], h['points'][1:])) for h in hedges)), 'm')


if __name__ == '__main__':
    main()
