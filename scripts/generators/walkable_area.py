"""Walkable envelope derived from the finished world, after all edits.

The hand-drawn research scope follows the streets that were collected. Houses,
woods and trails reconstructed at its edge (and the forest between the
districts) used to stand partly outside it, so the player could see them but
not walk there. This pass rasterises everything the game draws — footprints
with a yard margin, roads and paths with verges, places, parking and land
cover except industrial/residential/retail/water parcels — closes small
gaps, fills enclosed holes and traces the outlines as extra playable areas.
The earlier areas are kept unchanged, so nothing that was reachable becomes
unreachable. Fences and buildings remain colliders: closed sites stay closed.

Deterministic: depends only on world geometry. Pure numpy.
"""
import sys

import numpy as np

sys.setrecursionlimit(20000)

CELL = 4.0
MARGIN = dict(building=25.0, road=10.0, path=8.0, place=8.0)
CLOSE = 8.0
SIMPLIFY = 2.5
OPEN_LAND = {'wood', 'forest', 'grass', 'park', 'playground', 'pitch', 'recreation_ground', 'garages',
             'fitness_station', 'dog_park', 'common', 'grassland', 'sports_centre', 'swimming_pool',
             'meadow', 'scrub', 'cemetery', 'allotments', 'orchard'}


class Grid:
    def __init__(self, bounds, cell=CELL):
        self.cell = cell
        self.x0, self.z0 = bounds[0], bounds[1]
        self.nx = int(np.ceil((bounds[2]-bounds[0])/cell))
        self.nz = int(np.ceil((bounds[3]-bounds[1])/cell))
        self.mask = np.zeros((self.nz, self.nx), bool)
        self.cx = self.x0+(np.arange(self.nx)+.5)*cell
        self.cz = self.z0+(np.arange(self.nz)+.5)*cell

    def window(self, xs, zs, pad):
        c = self.cell
        i0 = max(0, int((min(xs)-pad-self.x0)//c)); i1 = min(self.nx, int((max(xs)+pad-self.x0)//c)+2)
        j0 = max(0, int((min(zs)-pad-self.z0)//c)); j1 = min(self.nz, int((max(zs)+pad-self.z0)//c)+2)
        return i0, i1, j0, j1

    def polygon(self, points, pad=0.0):
        if len(points) < 3:
            return self.line(points, pad)
        xs = [p[0] for p in points]; zs = [p[1] for p in points]
        i0, i1, j0, j1 = self.window(xs, zs, pad)
        if i0 >= i1 or j0 >= j1:
            return
        X, Z = np.meshgrid(self.cx[i0:i1], self.cz[j0:j1])
        inside = np.zeros(X.shape, bool)
        n = len(points)
        for k in range(n):
            (ax, az), (bx, bz) = points[k], points[k-1]
            if az == bz:
                continue
            cross = ((az > Z) != (bz > Z)) & (X < (bx-ax)*(Z-az)/(bz-az)+ax)
            inside ^= cross
        self.mask[j0:j1, i0:i1] |= inside
        if pad:
            self.line(points+[points[0]], pad)

    def line(self, points, radius):
        for (ax, az), (bx, bz) in zip(points, points[1:]):
            i0, i1, j0, j1 = self.window([ax, bx], [az, bz], radius)
            if i0 >= i1 or j0 >= j1:
                continue
            X, Z = np.meshgrid(self.cx[i0:i1], self.cz[j0:j1])
            dx, dz = bx-ax, bz-az
            length = dx*dx+dz*dz
            t = np.clip(((X-ax)*dx+(Z-az)*dz)/length, 0, 1) if length else 0
            d = np.hypot(X-(ax+t*dx), Z-(az+t*dz))
            self.mask[j0:j1, i0:i1] |= d <= radius
        if len(points) == 1:
            self.line(points*2, radius)


def _shift_or(mask, offsets, erode=False):
    out = np.ones_like(mask) if erode else np.zeros_like(mask)
    nz, nx = mask.shape
    for dj, di in offsets:
        src = np.zeros_like(mask) if not erode else np.ones_like(mask)
        src[max(0, dj):nz+min(0, dj), max(0, di):nx+min(0, di)] = mask[max(0, -dj):nz+min(0, -dj), max(0, -di):nx+min(0, -di)]
        out = (out & src) if erode else (out | src)
    return out


def _disk(radius):
    r = int(np.ceil(radius/CELL))
    return [(j, i) for j in range(-r, r+1) for i in range(-r, r+1) if (i*i+j*j)*CELL*CELL <= radius*radius]


def _fill_holes(mask):
    nz, nx = mask.shape
    outside = np.zeros_like(mask)
    stack = [(j, i) for j in range(nz) for i in (0, nx-1)] + [(j, i) for i in range(nx) for j in (0, nz-1)]
    while stack:
        j, i = stack.pop()
        if outside[j, i] or mask[j, i]:
            continue
        outside[j, i] = True
        if j > 0: stack.append((j-1, i))
        if j < nz-1: stack.append((j+1, i))
        if i > 0: stack.append((j, i-1))
        if i < nx-1: stack.append((j, i+1))
    return ~outside


def _loops(grid, mask):
    """Directed cell-boundary edges with the filled side on the left, chained."""
    nz, nx = mask.shape
    m = np.pad(mask, 1)
    nxt = {}
    def add(a, b):
        nxt.setdefault(a, []).append(b)
    js, is_ = np.nonzero(m[1:-1, 1:-1])
    for j, i in zip(js.tolist(), is_.tolist()):
        J, I = j+1, i+1
        if not m[J-1, I]: add((i, j), (i+1, j))          # south edge, walk east
        if not m[J, I+1]: add((i+1, j), (i+1, j+1))      # east edge, walk north
        if not m[J+1, I]: add((i+1, j+1), (i, j+1))      # north edge, walk west
        if not m[J, I-1]: add((i, j+1), (i, j))          # west edge, walk south
    loops = []
    while nxt:
        start = min(nxt)
        loop = [start]; cur = start; prev_dir = None
        while True:
            outs = nxt[cur]
            if len(outs) > 1 and prev_dir is not None:
                # Diagonal touch: turn left first so outlines stay separate.
                def turn(o):
                    d = (o[0]-cur[0], o[1]-cur[1])
                    return (prev_dir[0]*d[1]-prev_dir[1]*d[0])
                outs.sort(key=turn, reverse=True)
            b = outs.pop(0)
            if not outs:
                del nxt[cur]
            prev_dir = (b[0]-cur[0], b[1]-cur[1])
            cur = b
            if cur == start:
                break
            loop.append(cur)
        loops.append([[round(grid.x0+i*grid.cell, 2), round(grid.z0+j*grid.cell, 2)] for i, j in loop])
    return loops


def _simplify(points, tol):
    def dp(pts):
        if len(pts) < 3:
            return pts
        a, b = np.array(pts[0]), np.array(pts[-1])
        d = b-a; L = np.hypot(*d)
        P = np.array(pts[1:-1])
        dist = np.abs(d[0]*(P[:, 1]-a[1])-d[1]*(P[:, 0]-a[0]))/L if L else np.hypot(*(P-a).T)
        k = int(np.argmax(dist))
        if dist[k] <= tol:
            return [pts[0], pts[-1]]
        return dp(pts[:k+2])[:-1]+dp(pts[k+1:])
    # Split the ring at its two mutually farthest-ish vertices.
    far = max(range(len(points)), key=lambda k: (points[k][0]-points[0][0])**2+(points[k][1]-points[0][1])**2)
    return dp(points[:far+1])[:-1]+dp(points[far:]+[points[0]])[:-1]


def _area(points):
    return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(points, points[1:]+points[:1]))/2


def walkable_envelope(data):
    grid = Grid(data['meta']['bounds'])
    for b in data['buildings']:
        grid.polygon(b['footprint'], MARGIN['building'])
    env = data.get('environment', {})
    for r in data['roads']:
        widths = [r.get('width') or 4]+[p.get('width') or 0 for p in r.get('periods', [])]
        lines = [r['points']]+[p['points'] for p in r.get('periods', []) if p.get('points')]
        for line in lines:
            grid.line(line, max(widths)/2+(MARGIN['road'] if r.get('kind') not in ('path', 'footway', 'track', 'steps') else MARGIN['path']))
    for p in env.get('paths', []):
        grid.line(p['points'], (p.get('width') or 2)/2+MARGIN['path'])
    for key in ('spaces', 'parkingAreas', 'courts', 'sports'):
        for s in env.get(key, []):
            if len(s.get('points', [])) >= 3:
                grid.polygon(s['points'], MARGIN['place'])
    for l in data['land']:
        if l.get('kind') in OPEN_LAND and len(l.get('points', [])) >= 3:
            grid.polygon(l['points'], 4.0)
    for area in data['meta'].get('playableAreas', []):
        grid.polygon(area)
    mask = grid.mask
    disk = _disk(CLOSE)
    mask = _shift_or(_shift_or(mask, disk), disk, erode=True) | grid.mask
    mask = _fill_holes(mask)
    # Keep one cell clear of the world edge; the bounds test already stops there.
    rings = []
    for loop in _loops(grid, mask):
        if _area(loop) <= 0:
            continue
        ring = _simplify(loop, SIMPLIFY)
        if len(ring) >= 3 and _area(ring) > 400:
            rings.append(ring)
    return rings


def apply_walkable_area(data):
    rings = walkable_envelope(data)
    data['meta']['playableAreas'].extend(rings)
    data['meta']['walkableEnvelope'] = dict(cell=CELL, margins=MARGIN, closing=CLOSE, simplify=SIMPLIFY,
        rings=len(rings), vertices=sum(len(r) for r in rings),
        note='Derived from the finished world (footprints, roads, paths, places and open land cover); the research scope is unchanged.')
    return rings


def apply_gates(data, root, replaced=()):
    """Inferred gates in fenced plots that otherwise could not be entered.

    Each gate is listed with its fence, segment and position along it in
    data/overrides/gates-2026-12-22.json. Positions are assumed (nearest to
    an existing path); widths are typical for a wicket or a checkpoint.
    A fence in `replaced` was redrawn by a later quarter with its own openings.
    """
    path = root/'data/overrides/gates-2026-12-22.json'
    if not path.exists():
        return
    import json
    spec = json.loads(path.read_text())
    fences = {f['id']: f for f in data['environment']['fences']}
    for g in spec['gates']:
        f = fences.get(g['fence'])
        if f is None:
            if g['fence'] in replaced:
                continue
            raise KeyError('Gate on a missing fence: '+g['fence'])
        a, b = f['points'][g['segment']], f['points'][g['segment']+1]
        length = ((b[0]-a[0])**2+(b[1]-a[1])**2)**.5
        half = g.get('width', 3.0)/2
        start, end = max(0.0, g['at']-half), min(length, g['at']+half)
        f.setdefault('gaps', []).append(dict(segment=g['segment'], start=round(start, 2), end=round(end, 2)))
