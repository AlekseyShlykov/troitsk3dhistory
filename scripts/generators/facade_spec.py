"""Facades described as data: one JSON row per house, drawn with the kit of quarter_kit.py.

Positions `s` are metres along footprint edge i from vertex i, `y` metres above
the building datum, `floors` a half-open range of storeys counted from 0.
A finish is ["paint", "#rrggbb"], or a dictionary era -> finish when the colour
changed. The reference for every field is docs/facade-spec.md.
"""
import json

from era_parts import attr, reference_building
from quarter_kit import House

YEARS = (1985, 2005, 2025)
NOTE = 'Ритм окон, балконов и входов прочитан по снимкам и панорамам. Размеры и закрытые деревьями участки оценочные, это не обмер.'
PORCHES = {
    'slab': dict(roof='canopy', thick=.2, posts='steel', post_r=.07),
    'metal': dict(roof='canopy', thick=.1, posts='steel', post_r=.05),
    'brick': dict(roof='canopy', thick=.25, posts='pier', post_r=.24),
    'hung': dict(roof='canopy', thick=.16, posts=None),
    'none': dict(roof='canopy', thick=.02, posts=None, roof_w=.4, roof_d=.05)}


class Facade(House):
    """House whose finishes are named after their recipe, so equal ones share a mesh."""

    def __init__(self, b, spec, refs):
        super().__init__(b, 'facade-spec-'+spec['id'], refs, spec.get('floors'), spec.get('height'), spec.get('note', '')+' '+NOTE if spec.get('note') else NOTE)
        self.dated = {'2005': {}, '1985': {}}

    def m(self, finish):
        if finish is None:
            return None
        if isinstance(finish, str):  # a named colour of the kit
            return finish
        if isinstance(finish, dict):
            key = 'era-'+'-'.join(y+finish[y][0][:2]+finish[y][1][1:] for y in sorted(finish))
            late = finish.get('2025') or finish.get('2005') or finish['1985']
            self.palette['2025'][key] = tuple(late)
            for y in ('2005', '1985'):
                near = finish.get(y) or (finish.get('2005') if y == '1985' else None) or late
                self.dated[y][key] = tuple(near)
            return key
        key = finish[0]+finish[1]
        self.palette['2025'][key] = tuple(finish)
        return key

    def tone(self, key, value):
        """Recolour one of the kit's own materials, for every era or per era."""
        if value is None:
            return
        if isinstance(value, dict):
            late = value.get('2025') or value.get('2005') or value['1985']
            self.palette['2025'][key] = tuple(late)
            for y in ('2005', '1985'):
                self.dated[y][key] = tuple(value.get(y) or (value.get('2005') if y == '1985' else None) or late)
        else:
            self.palette['2025'][key] = tuple(value)


def _axes(h, e, row):
    if 'at' in row:
        return list(row['at'])
    a, b = row.get('from', row.get('margin', 1.6)), row.get('to', h.L(e)-row.get('margin', 1.6))
    if b <= a:
        return [(a+b)/2]
    n = max(1, round((b-a)/row.get('pitch', 3.2)))
    return [round(a+(b-a)*i/n, 3) for i in range(n+1)]


def _spans(row):
    if 'at' in row:
        w = row.get('w', 3.0)
        return [(c-w/2, c+w/2) for c in row['at']]
    return [tuple(v) for v in (row['s'] if isinstance(row['s'][0], (list, tuple)) else [row['s']])]


def _edge(h, e, row):
    n = h.n
    for w in row.get('windows', []):
        at, ww, hh, sill = _axes(h, e, w), w.get('w', 1.5), w.get('h', 1.5), w.get('sill', .75)
        if 'floors' in w or 'eras' in w or 'frame' in w or 'glass' in w:
            k0, k1 = w.get('floors', [0, n])
            for s in at:
                h.pane(e, s-ww/2, s+ww/2, h.y(k0)+sill, h.y(k0)+sill+hh, w.get('div', 2), .04, h.m(w.get('glass')) or 'glass', h.m(w.get('frame')) or 'frame', w.get('eras'), h.storeys(k0, k1))
        else:
            h.windows(e, at, ww, hh, sill, w.get('skipGround', False))
    for r in row.get('stripes', []):
        k0, k1 = r.get('floors', [0, n])
        for a, c in _spans(r):
            # Free of the plain window columns of this edge.
            axes = [x['fraction']*h.L(e) for x in h.cols.get(e, []) if a < x['fraction']*h.L(e) < c]
            if axes and not r.get('eras'):
                col = h.cols[e][0]
                h.tint(e, a, c, axes, k0, k1, h.m(r['color']), col['width']/2+.02, col['offsets'][0], col['offsets'][0]+col['height'])
            else:
                h.box(e, a, c, 0, .03, h.y(k0), h.y(k1), h.m(r['color']), r.get('eras'))
    for r in row.get('balconies', []):
        k0, k1 = r.get('floors', [1, n])
        glazed = {int(y): v for y, v in (r.get('glazed') or {}).items()}
        if r.get('closed'):  # solid parapet in every era, glazed by share
            for y in YEARS:
                glazed.setdefault(y, 0)
        for a, c in _spans(r):
            h.balcony(e, a, c, k0, k1, h.m(r.get('screen', ['paint', '#c9c5ba'])), r.get('depth', 1.05), glazed, h.m(r.get('slab')) or 'trim')
    for r in row.get('loggias', []):
        k0, k1 = r.get('floors', [1, n])
        for a, c in _spans(r):
            h.loggia(e, a, c, k0, k1, h.m(r['color']), r.get('d', .1), r.get('low', -.3), r.get('sill', .98), r.get('div'), h.m(r.get('frame')) or 'frame', r.get('eras'))
    for r in row.get('galleries', []):  # open stair galleries: dark recess behind a parapet
        k0, k1 = r.get('floors', [1, n])
        for a, c in _spans(r):
            h.recess(e, a, c, k0, k1, h.m(r['color']), r.get('d', .12))
    for r in row.get('shops', []):
        a, c = r['s']
        count = max(1, round((c-a)/r.get('bay', 3.6)))
        w, top = (c-a)/count, r.get('top', 3.1)
        h.box(e, a, c, 0, .05, .3, top, h.m(r['color']), r.get('eras'))
        h.pane(e, a+.3, a+w-.3, r.get('sill', .5), top-.35, r.get('div', 3), .08, h.m(r.get('glass')) or 'glass', h.m(r.get('frame')) or 'frame', r.get('eras'), [{'count': count, 'ds': round(w, 4)}])
        if r.get('fascia'):
            h.box(e, a-.1, c+.1, 0, r.get('out', .4), top, top+r.get('fasciaH', .6), h.m(r['fascia']), r.get('eras'))
    for r in row.get('panes', []):
        for a, c in _spans(r):
            h.pane(e, a, c, r['y'][0], r['y'][1], r.get('div', 2), r.get('d', .06), h.m(r.get('glass')) or 'glass', h.m(r.get('frame')) or 'frame', r.get('eras'), r.get('repeat'))
    for r in row.get('boxes', []):
        extra = {k: True for k in ('solid', 'walk') if r.get(k)}
        for a, c in _spans(r):
            h.box(e, a, c, r['d'][0], r['d'][1], r['y'][0], r['y'][1], h.m(r['color']), r.get('eras'), r.get('repeat'), **extra)
    for r in row.get('gables', []):  # pitched roofs over a part of the house
        h.add(r.get('form', 'gable'), e, h.m(r['color']), r.get('eras'), s=list(map(float, r['s'])), d=list(map(float, r['d'])), y=float(r['y']), rise=float(r['rise']), overhang=float(r.get('overhang', .3)))
    for r in row.get('drums', []):
        h.drum(e, r['s'], r['d'], r['y'][0], r['y'][1], r['r'][0], r['r'][1], h.m(r['color']), r.get('eras'), None, r.get('segments', 20), r.get('solid', False))
    for r in row.get('porches', []):
        style = dict(PORCHES[r.get('canopy', 'slab')])
        for key, name in (('canopyWidth', 'roof_w'), ('canopyDepth', 'roof_d')):
            if key in r:
                style[name] = r[key]
        if r.get('canopyColor'):
            style['roof'] = h.m(r['canopyColor'])
        if r.get('postColor') and style['posts']:
            style['posts'] = h.m(r['postColor'])
        for s in r.get('at') or [r['s']]:
            h.porch(e, s, r.get('w', 3.2), r.get('depth', 1.9), r.get('top', .32), r.get('canopyY', 2.85), door=r.get('door', 1.5), leaf=h.m(r.get('doorColor')) or 'door',
                    ramp=r.get('ramp', 0), ramp_len=r.get('rampLength', 4.5), apron=r.get('path', 6), eras=r.get('eras'), **style)
    for r in row.get('doors', []):  # plain doors and gates without a porch
        for s in r.get('at') or [r['s']]:
            w = r.get('w', 1.0)
            h.box(e, s-w/2, s+w/2, .01, .07, r.get('y', .05), r.get('y', .05)+r.get('h', 2.1), h.m(r.get('color')) or 'door', r.get('eras'))
    for r in row.get('signs', []):
        w = r['w']
        h.sign(e, r['s'], w, r['y'], r['text'], r.get('bg', '#e9ebea'), r.get('ink', '#3c4347'), r.get('eras'), r.get('d', .14))


def build(b, spec, refs):
    """Apply one facade row to a building record and return the kit house."""
    h = Facade(b, spec, refs)
    for key in ('frame', 'glass', 'trim', 'door', 'step', 'steel', 'base'):
        h.tone(key, spec.get(key))
    h.palette['2025'].update(canopy=tuple(spec.get('canopy', ['concrete', '#c9c7c0'])), pier=tuple(spec.get('pier', ['brick', '#a8553d'])),
                             screen=('ribs', '#c3c9cd'), rail=tuple(spec.get('rail', ['metal', '#6b7479'])))
    walls = spec['wall']
    walls = walls if isinstance(walls, dict) else {'2025': walls}
    own = spec.get('wallEdges', {})
    last = None
    for y in YEARS[::-1]:
        if y != 2025 and str(y) not in walls and not any(isinstance(v, dict) and str(y) in v for v in own.values()):
            continue
        last = walls.get(str(y)) or last or next(iter(walls.values()))
        h.wall(h.edges, last[0], last[1], y)
        for e, v in own.items():
            w = v if isinstance(v, list) else v.get(str(y)) or v.get('2025') or next(iter(v.values()))
            h.wall([int(e)], w[0], w[1], y)
    n = h.n
    base = spec.get('base', ['concrete', '#8b8a84'])
    top = spec.get('baseHeight', .5)
    parapet = spec.get('parapet', {'h': .4, 'd': .1})
    for e in h.edges:
        L = h.L(e)
        if L < .3:
            continue
        if top:
            h.box(e, -.02, L+.02, 0, .06, -.6, top, h.m(base))
        if parapet and not spec.get('roof'):
            h.box(e, -.05, L+.05, -.2, parapet.get('d', .1), h.H-.06, h.H+parapet['h'], h.m(parapet.get('color')) or 'trim')
        if spec.get('joints') and L > 2:
            h.palette['2025']['joint'] = ('paint', spec['joints']['color'])
            h.joints(e, 'joint', spec['joints'].get('pitch', 3.2))
        if spec.get('belts') and L > 2:
            r = spec['belts']
            k0, k1 = r.get('floors', [1, n])
            h.box(e, -.02, L+.02, 0, r.get('d', .06), h.y(k0)-r.get('h', .2)/2, h.y(k0)+r.get('h', .2)/2, h.m(r['color']), None, h.storeys(k0, k1))
    for e, row in spec.get('edges', {}).items():
        for one in str(e).split(','):
            _edge(h, int(one), row)
    if spec.get('roof'):
        r = spec['roof']
        e = r.get('edge', max(h.edges, key=h.L))
        depth = r.get('depth') or max(-h.f.local(e, p)[1] for p in b['footprint'])
        s = r.get('s') or [min(h.f.local(e, p)[0] for p in b['footprint']), max(h.f.local(e, p)[0] for p in b['footprint'])]
        h.add(r.get('form', 'gable'), e, h.m(r['color']), r.get('eras'), s=[float(v) for v in s], d=[-float(depth), 0.0], y=float(h.H), rise=float(r['rise']), overhang=float(r.get('overhang', .4)))
        if r.get('form', 'gable') == 'gable':  # triangular ends under a ridge along s
            for edge in h.edges:
                a, c = (h.f.local(e, b['footprint'][i % len(b['footprint'])]) for i in (edge, edge+1))
                if abs(a[0]-c[0]) < .5 and abs(abs(a[1]-c[1])-depth) < .6:
                    L = h.L(edge)
                    h.parts.append({'kind': 'profile-wall', 'edge': edge, 'outline': [[0, round(h.H-.05, 3)], [round(L, 3), round(h.H-.05, 3)], [round(L/2, 3), round(h.H+r['rise']-.08, 3)]],
                                    'd': [-.12, 0], 'mat': h.m(r.get('gable') or walls.get('2025') or next(iter(walls.values())))})
    for r in spec.get('roofRooms', []):
        for a, c in _spans(r):
            h.box(r.get('edge', 0), a, c, r['d'][0], r['d'][1], h.H-.05, h.H+r.get('h', 2.6), h.m(r.get('color', ['paint', '#cfccc4'])))
    if spec.get('coolers'):
        for e, row in spec.get('edges', {}).items():
            for one in str(e).split(','):
                h.coolers(int(one), [c['fraction']*h.L(int(one)) for c in h.cols.get(int(one), [])], 1, n, spec['coolers'])
    late = walls.get('2025') or next(iter(walls.values()))
    tones = {y: v for y, v in h.dated.items() if v}
    if '1985' in tones and '2005' not in tones:
        tones['2005'] = {}
    h.finish(spec.get('facade', 'brick' if late[0] == 'brick' else 'panel'), late[1], base[1] if isinstance(base, list) else base.get('2025', ['', '#8b8a84'])[1], tones or None)
    return h


def apply_facades(data, rows, refs_of):
    """`refs_of(row)` resolves the evidence ids of a row. Returns porch aprons for quarter_site.py."""
    by = {b['id']: b for b in data['buildings']}
    aprons = []
    for row in rows:
        refs, eras = refs_of(row), row.get('eras', [2025])
        note = row.get('note', '')
        if row['id'] not in by:
            b = reference_building(row['id'], row['address'], row['footprint'], row.get('kind', 'house'), row['floors'], row['height'], eras, note, refs, {})
            data['buildings'].append(b)
            by[b['id']] = b
        b = by[row['id']]
        if row.get('address'):
            b['address'] = row['address']
        if row.get('footprint'):
            b['footprint'] = row['footprint']
        b['background'] = False
        if 'completed' in row:
            b['completed'] = attr(row['completed'], refs, note or None)
        # A dated building site keeps its frame in the year before the finished house.
        sites = {s['from'] for s in b.get('states', []) if s['stage'] == 'construction'}
        b['observedPeriods'] = sorted(set(eras) | sites)
        b['presence'] = attr(note or 'Дом виден на снимках перечисленных лет.', refs)
        b['presencePeriods'] = [{'year': y, 'confidence': 'inferred', 'evidence': refs, 'note': note} for y in sorted(eras) if y < 2025]
        b.pop('finishPeriods', None)
        b.pop('lowRise', None)
        if row.get('wall'):
            h = build(b, row, refs)
            aprons += [(h.f, b['id'], a) for a in h.aprons]
    return aprons


def load(folder):
    rows = []
    for p in sorted(folder.glob('*.json')):
        rows += json.loads(p.read_text())['houses']
    seen = set()
    for r in rows:
        assert r['id'] not in seen, 'House described twice: '+r['id']
        seen.add(r['id'])
    return rows
