"""Shared helpers for per-address era generators (market, schools).

Parts use the era-model frame of src/buildings/era-model.ts: `s` runs along
footprint edge i from vertex i, `d` is the outward distance from that wall.
"""
import math


def r3(v):
    return [round(x, 3) for x in v]


def attr(value, evidence, note=None, confidence='inferred'):
    a = {'value': value, 'confidence': confidence, 'evidence': list(evidence)}
    if note:
        a['note'] = note
    return a


def signed_area(fp):
    return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(fp, fp[1:]+fp[:1]))/2


class Frame:
    """Edge frames of one footprint, matching outwardNormal() at runtime."""

    def __init__(self, fp):
        self.fp = fp
        self.ccw = signed_area(fp) > 0

    def length(self, e):
        a, b = self.fp[e], self.fp[(e+1) % len(self.fp)]
        return math.dist(a, b)

    def axes(self, e):
        a, b = self.fp[e], self.fp[(e+1) % len(self.fp)]
        n = math.dist(a, b)
        ux, uz = (b[0]-a[0])/n, (b[1]-a[1])/n
        # Counter-clockwise rings (x east, z north) have their exterior on the right.
        nx, nz = (uz, -ux) if self.ccw else (-uz, ux)
        return a, (ux, uz), (nx, nz)

    def at(self, e, s, d):
        a, (ux, uz), (nx, nz) = self.axes(e)
        return [round(a[0]+ux*s+nx*d, 2), round(a[1]+uz*s+nz*d, 2)]

    def local(self, e, p):
        """(s, d) of a world point in edge e's frame."""
        a, (ux, uz), (nx, nz) = self.axes(e)
        dx, dz = p[0]-a[0], p[1]-a[1]
        return dx*ux+dz*uz, dx*nx+dz*nz


def box(edge, s, d, y, mat, eras=None, **k):
    p = {'kind': 'box', 'edge': edge, 's': r3(s), 'd': r3(d), 'y': r3(y), 'mat': mat, **k}
    if eras:
        p['eras'] = list(eras)
    return p


def pane(edge, s, y, divisions=2, d=.1, glass='glass', frame='frame', eras=None):
    p = {'kind': 'pane', 'edge': edge, 's': r3(s), 'y': r3(y), 'd': d, 'glass': glass, 'frame': frame, 'divisions': divisions}
    if eras:
        p['eras'] = list(eras)
    return p


def column(edge, s, d, top, r, mat, eras=None):
    p = {'kind': 'column', 'edge': edge, 's': round(s, 3), 'd': round(d, 3), 'top': round(top, 3), 'r': r, 'mat': mat}
    if eras:
        p['eras'] = list(eras)
    return p


def sign(edge, c, width, y0, key, eras=None, d=.06):
    """8:1 legend board; `tile` of the palette entry must equal `width`."""
    return box(edge, [c-width/2, c+width/2], [d-.04, d], [y0, y0+width/8], key, eras)


def legend(color, text, width, ink=None, plain=False):
    f = {'finish': 'sign', 'color': color, 'legend': [[text]], 'tile': width, 'flipU': True}
    if ink:
        f['ink'] = ink
    if plain:
        f['plain'] = True
    return f


def face_signs(data):
    """Lettering reads left to right from the street for either winding of a footprint.

    Returns the ids whose authored `flipU` disagreed with their own footprint.
    """
    turned = []
    for b in data['buildings']:
        flip = signed_area(b['footprint']) < 0

        def visit(node):
            if isinstance(node, list):
                return sum(visit(v) for v in node)
            if not isinstance(node, dict):
                return 0
            if node.get('finish') == 'sign' and node.get('legend') and bool(node.get('flipU')) != flip:
                node['flipU'] = flip
                return 1
            return sum(visit(v) for v in node.values())
        if any([visit((b.get(k) or {}).get('value')) for k in ('eraModel', 'siteModel')]):
            turned.append(b['id'])
    return turned


def segment_outline(c, half, spring, rise, n=14):
    """Segmental arch outline in the facade (s, y) plane."""
    R = (rise*rise+half*half)/(2*rise)
    cy = spring+rise-R
    phi = math.asin(half/R)
    return [[round(c+R*math.sin(-phi+2*phi*k/n), 3), round(cy+R*math.cos(-phi+2*phi*k/n), 3)] for k in range(n+1)]


def rect(c, u, hu, hv):
    """Rectangle centred at c with half sizes hu along unit u and hv across."""
    v = (u[1], -u[0])
    return [[round(c[0]+sx*u[0]*hu+sy*v[0]*hv, 2), round(c[1]+sx*u[1]*hu+sy*v[1]*hv, 2)] for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


def unit(a, b):
    n = math.dist(a, b)
    return ((b[0]-a[0])/n, (b[1]-a[1])/n)


def reference_building(id, address, footprint, kind, floors, height, observed, note, evidence, extra):
    """A structure absent from OSM, reconstructed from photographs."""
    return {'id': id, 'osmId': 0, 'address': address, 'footprint': footprint, 'kind': kind,
            'floors': attr(floors, evidence), 'height': attr(height, evidence, note),
            'completed': attr(None, [], confidence='unknown'), 'started': attr(None, [], confidence='unknown'),
            'demolished': attr(None, [], confidence='unknown'), 'series': attr(None, [], confidence='unknown'),
            'facade': attr('brick' if kind not in ('kiosk', 'garage') else 'utility', evidence),
            'presence': attr(note, evidence, confidence='unknown'), 'states': [], 'tags': {}, 'background': False,
            'observedPeriods': list(observed),
            'presencePeriods': [{'year': y, 'confidence': 'inferred', 'evidence': list(evidence), 'note': note} for y in observed if y < 2025],
            **extra}


def line_points(a, b, step):
    n = max(1, round(math.dist(a, b)/step))
    return [[round(a[0]+(b[0]-a[0])*k/n, 2), round(a[1]+(b[1]-a[1])*k/n, 2)] for k in range(n+1)]


def parking_rows(points, edge=0, inset=2.5, slot=2.6):
    """One row of bays along an edge of a parking polygon."""
    a, b = points[edge], points[(edge+1) % len(points)]
    n = max(1, int(math.dist(a, b)/slot)-1)
    return [{'start': a, 'end': b, 'inset': inset, 'count': n}]


def _cross(p, q, a, b):
    """Parameter t along p→q where it crosses a→b, or None."""
    rx, rz, sx, sz = q[0]-p[0], q[1]-p[1], b[0]-a[0], b[1]-a[1]
    den = rx*sz-rz*sx
    if abs(den) < 1e-9:
        return None
    t = ((a[0]-p[0])*sz-(a[1]-p[1])*sx)/den
    u = ((a[0]-p[0])*rz-(a[1]-p[1])*rx)/den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


def crossing_gaps(points, roads, years, width=2.4, skip=()):
    """Gaps wherever a fence polyline crosses a road or path drawn in any of `years`."""
    gaps = []
    for i, (p, q) in enumerate(zip(points, points[1:])):
        L = math.dist(p, q)
        for r in roads:
            if r['id'] in skip or not any(pr.get('year') in years for pr in r.get('periods', [])):
                continue
            pts = r['points']
            for a, b in zip(pts, pts[1:]):
                t = _cross(p, q, a, b)
                if t is not None:
                    w = max(width, r.get('width', 0)+1.0) if r.get('kind') != 'footway' else width
                    gaps.append({'segment': i, 'start': round(max(0, t*L-w/2), 2), 'end': round(min(L, t*L+w/2), 2)})
    return gaps


def era_presentations(finishes, evidence, note, years=(1985, 2005), extra=None, observed=None):
    """presentationPeriods carrying the wall finishes of each earlier era.

    Non-civic bodies are built with the 2025 model year, so the historic wall
    colours only reach the renderer through a presentation period. `observed`
    maps each era to the capture year of the reference photographs."""
    out = []
    for y in years:
        fin = [f for f in finishes if f['from'] <= y]
        if not fin:
            continue
        top = max(f['from'] for f in fin)
        model = {'wallFinishes': attr([dict(f, **{'from': 1985}) for f in fin if f['from'] == top], evidence, note)}
        model.update((extra or {}).get(y, {}))
        out.append({'year': y, 'observedYear': (observed or {}).get(y, y), 'confidence': 'inferred', 'evidence': list(evidence), 'note': note, 'model': model})
    return out


def veranda(rid, address, fp, palettes, note, evidence, observed, roof='gable', wall=2.3, stripes=None):
    """Open group veranda of a kindergarten: back wall on edge 0, half side walls, front posts,
    a low floor and a gable or flat roof. The host body is a 0.3 m utility plinth.
    `palettes` maps era -> {back, side, post, floor, roof[, stripeN]}; `stripes` paints the
    back wall in N vertical colour strips (keys stripe0..stripeN-1) for the eras listed."""
    F = Frame(fp)
    L0, L1 = F.length(0), F.length(1)
    parts = [box(0, [0, L0], [-.25, 0], [0, wall], 'back', solid=True),
             box(1, [0, L1*.6], [-.2, 0], [0, wall], 'side', solid=True), box(3, [L1*.4, L1], [-.2, 0], [0, wall], 'side', solid=True),
             box(2, [.1, .3], [-.3, -.1], [0, wall], 'post'), box(2, [L0-.3, L0-.1], [-.3, -.1], [0, wall], 'post'),
             box(2, [.2, L0-.2], [-L1+.4, -.2], [0, .12], 'floor', walk=True)]
    if stripes:
        n, eras = stripes
        for k in range(n):
            parts.append(box(0, [L0*k/n, L0*(k+1)/n], [.0, .04], [0, wall], 'stripe%d' % k, eras))
    if roof == 'gable':
        parts.append({'kind': 'gable', 'edge': 0, 's': [0, L0], 'd': [-L1, 0], 'y': wall, 'rise': .55, 'overhang': .3, 'mat': 'roof'})
    else:
        parts.append(box(0, [-.3, L0+.3], [-L1-.3, .3], [wall, wall+.15], 'roof'))
    return reference_building(rid, address, fp, 'utility', 1, .3, observed, note, evidence, {
        'lowRise': attr({'kind': 'utility', 'wallColor': '#9a978f', 'roofColor': '#9a978f', 'roofHeight': .05}, evidence, note),
        'eraModel': attr({'basis': 'kindergarten-veranda', 'note': note, 'palettes': palettes, 'parts': parts}, evidence)})
