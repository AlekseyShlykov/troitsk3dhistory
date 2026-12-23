"""Facade kit for the Академическая площадь quarter (owner request 2026-12-23).

A House collects wall finishes, window columns and era parts of one footprint.
Heights are metres above the building datum and match buildingProfile() of the
runtime: plinth .36, equal storeys, roof slab .24.
"""
import copy
import random

from era_parts import Frame, attr, legend

NOTE = 'Ритм окон, лоджий и входов прочитан по снимкам. Размеры и закрытые деревьями участки оценочные, это не обмер.'
BASE = dict(glass=('glass', '#58707a'), frame=('metal', '#e4e6e3'), sash=('paint', '#6d4a35'), trim=('paint', '#e6e4dc'),
            step=('concrete', '#a6a49c'), steel=('metal', '#8d9498'), door=('metal', '#6f777a'), dark=('paint', '#4b4f50'),
            ac=('paint', '#e9eae6'), base=('concrete', '#8b8a84'))


class House:
    def __init__(self, b, basis, ev, floors=None, height=None, note=NOTE):
        self.b, self.basis, self.ev, self.note = b, basis, ev, note
        if floors:
            b['floors'] = attr(floors, ev, 'Этажность сосчитана по фасаду на снимках.')
        if height:
            b['height'] = attr(height, ev, 'Высота оценена по числу и ритму этажей.')
        b.pop('verticalProfile', None)
        self.f = Frame(b['footprint'])
        self.n, self.H = b['floors']['value'], b['height']['value']
        self.step = (self.H-.6)/self.n
        self.parts, self.cols, self.walls, self.aprons = [], {}, {}, []
        self.palette = {'2025': dict(BASE)}
        self.rng = random.Random(basis+b['id'])
        self.edges = range(len(b['footprint']))

    def L(self, e):
        return self.f.length(e)

    def y(self, k):
        return .36+k*self.step

    def storeys(self, k0, k1):
        return [{'count': k1-k0, 'dy': round(self.step, 4)}]

    # --- primitives -----------------------------------------------------
    def add(self, kind, e, mat=None, eras=None, rep=None, **k):
        p = {'kind': kind, 'edge': e}
        for key, v in k.items():
            p[key] = [round(x, 3) for x in v] if isinstance(v, (list, tuple)) and v and isinstance(v[0], (int, float)) else (round(v, 3) if isinstance(v, float) else v)
        if mat:
            p['mat'] = mat
        if eras:
            p['eras'] = list(eras)
        if rep and any(r['count'] > 1 for r in rep):
            p['repeat'] = rep
        self.parts.append(p)

    def box(self, e, s0, s1, d0, d1, y0, y1, mat, eras=None, rep=None, **k):
        self.add('box', e, mat, eras, rep, s=[s0, s1], d=[d0, d1], y=[y0, y1], **k)

    def pane(self, e, s0, s1, y0, y1, div=2, d=.05, glass='glass', frame='frame', eras=None, rep=None):
        self.add('pane', e, None, eras, rep, s=[s0, s1], y=[y0, y1], d=d, glass=glass, frame=frame, divisions=div)

    def drum(self, e, s, d, y0, y1, r0, r1, mat, eras=None, rep=None, seg=20, solid=False):
        self.add('stack', e, mat, eras, rep, s=s, d=d, y=[y0, y1], r=[r0, r1], cap='flat', segments=seg, solid=solid)

    def sign(self, e, c, width, y0, text, color, ink='#fffef5', eras=None, d=.12):
        # Seen from the street an edge of a counter-clockwise footprint runs left to right.
        key = 'sign-'+text
        self.palette['2025'][key] = dict(legend(color, text, width, ink, True), flipU=not self.f.ccw, letterHeight=74)
        self.box(e, c-width/2, c+width/2, d-.04, d, y0, y0+width/8, key, eras)

    # --- walls ----------------------------------------------------------
    def wall(self, edges, finish, color, year=2025, **k):
        for e in edges:
            self.walls.setdefault(year, {})[e] = dict(edges=[e], finish=finish, color=color, windowColumns=[], **k)

    def windows(self, e, at, width=1.5, height=1.5, offset=.75, skip_ground=False):
        for s in at:
            self.cols.setdefault(e, []).append(dict(fraction=round(s/self.L(e), 5), width=width, height=height, offsets=[offset], skipGroundLow=skip_ground))

    def spread(self, e, pitch=3.1, margin=1.6):
        """Evenly spaced window axes between equal margins."""
        L = self.L(e)-2*margin
        n = max(1, round(L/pitch))
        return [margin+L*i/n for i in range(n+1)]

    def joints(self, e, mat='joint', pitch=3.2, eras=None):
        L = self.L(e)
        self.box(e, 0, L, 0, .014, self.y(1)-.02, self.y(1)+.02, mat, eras, self.storeys(1, self.n))
        n = max(1, round(L/pitch))
        self.box(e, L/n-.018, L/n+.018, 0, .013, .4, self.H-.3, mat, eras, [{'count': max(1, n-1), 'ds': round(L/n, 4)}])

    def belts(self, edges, k0=1, k1=None, mat='trim', h=.2, d=.06):
        for e in edges:
            self.box(e, -.03, self.L(e)+.03, 0, d, self.y(k0)-h/2, self.y(k0)+h/2, mat, None, self.storeys(k0, k1 or self.n))

    def tint(self, e, s0, s1, axes, k0, k1, mat, half=.75, lo=.75, hi=2.25):
        """Coloured masonry strip that leaves the window openings free."""
        inside = sorted(a for a in axes if s0-.01 <= a <= s1+.01)
        cur = s0
        for a in inside:
            if a-half > cur:
                self.box(e, cur, a-half, 0, .035, self.y(k0), self.y(k1), mat)
            self.box(e, a-half, a+half, 0, .035, self.y(k0)+hi, self.y(k0+1)+lo, mat, None, self.storeys(k0, k1-1))
            cur = a+half
        if s1 > cur:
            self.box(e, cur, s1, 0, .035, self.y(k0), self.y(k1), mat)

    # --- balconies ------------------------------------------------------
    def balcony(self, e, s0, s1, k0, k1, screen='screen', depth=1.05, glazed=None, slab='trim'):
        """Projecting stack. `glazed` maps era -> share of enclosed storeys; other eras keep open rails."""
        rep, y = self.storeys(k0, k1), self.y(k0)
        self.box(e, s0, s1, 0, depth, y-.08, y+.06, slab, None, rep)
        closed = [y_ for y_ in (glazed or {})]
        for era in (1985, 2005, 2025):
            if era in closed:
                continue
            self.add('rail', e, 'rail', [era], rep, points=[[s0+.03, 0, y+.06], [s0+.03, depth-.04, y+.06], [s1-.03, depth-.04, y+.06], [s1-.03, 0, y+.06]], heights=[.12, .98], post=.55)
        if closed:
            self.box(e, s0, s1, depth-.07, depth, y+.02, y+1.06, screen, closed, rep)
            for s in (s0, s1-.06):
                self.box(e, s, s+.06, 0, depth-.05, y+.02, y+1.06, screen, closed, rep)
        for era, share in (glazed or {}).items():
            for k in range(k0, k1):
                if self.rng.random() < share:
                    yy = self.y(k)
                    self.pane(e, s0, s1, yy+1.06, yy+self.step-.1, max(2, round((s1-s0)/1.05)), depth-.08, frame='sash' if self.rng.random() < (.7 if era == 2005 else .25) else 'frame', eras=[era])

    def loggia(self, e, s0, s1, k0, k1, mat, d=.1, low=-.3, sill=.98, div=None, frame='frame', eras=None):
        """Continuous glazed loggia ribbon: coloured parapet and a band of sashes on each storey."""
        rep, y = self.storeys(k0, k1), self.y(k0)
        self.box(e, s0, s1, 0, d, y+low, y+sill, mat, eras, rep)
        self.pane(e, s0+.05, s1-.05, y+sill, y+self.step+low, div or max(2, round((s1-s0)/.95)), d-.06, frame=frame, eras=eras, rep=rep)

    def recess(self, e, s0, s1, k0, k1, mat, d=.12, back='dark', sill=1.02):
        """Open stair gallery: dark opening behind a solid parapet."""
        y = self.y(k0)
        self.box(e, s0, s1, 0, .03, y, self.y(k1), back)
        self.box(e, s0, s1, .02, d, y-.12, y+sill, mat, None, self.storeys(k0, k1))

    def coolers(self, e, axes, k0, k1, share=.09):
        for a in axes:
            for k in range(k0, k1):
                if self.rng.random() < share:
                    self.box(e, a+.85, a+1.6, .05, .4, self.y(k)+.35, self.y(k)+.9, 'ac', [2025])

    # --- entrances ------------------------------------------------------
    def porch(self, e, s, w=3.2, depth=2.2, top=.45, canopy=3.0, roof='trim', roof_d=None, roof_w=None, thick=.25, posts='steel', post_r=.09,
              door=1.7, leaf='door', ramp=0, ramp_len=5.5, parapet=None, rail='steel', apron=6, eras=None, sheet='trim'):
        steps = max(1, round(top/.16)) if top > .2 else 0
        self.box(e, s-w/2, s+w/2, 0, depth, -.5, top, 'step', eras, walk=True)
        if steps:
            self.add('stairs', e, 'step', eras, axis='d', run=[depth+steps*.33, depth], across=[s-w/2+.15, s+w/2-.15], top=top, steps=steps)
        if ramp:
            a, b = s+ramp*w/2, s+ramp*(w/2+ramp_len)
            self.add('ramp', e, 'step', eras, axis='s', run=[a, b], across=[depth-1.35, depth-.1], top=top, filled=True,
                     **({'rail': dict(mat=rail, heights=[.45, .9], post=1.5)} if not parapet else {}))
            if parapet:
                for d in (depth-1.45, depth-.02):
                    self.box(e, min(a, b), max(a, b), d-.06, d+.06, -.3, top+.32, parapet, eras)
        if top > .3 and not parapet:
            for side in (-1, 1):
                if side == ramp:
                    continue
                x = s+side*(w/2-.06)
                self.add('rail', e, rail, eras, points=[[x, .1, top], [x, depth, top]], heights=[.45, .9], post=1.0)
        self.box(e, s-door/2, s+door/2, .02, .1, top, top+2.12, leaf, eras)
        self.box(e, s-.02, s+.02, .1, .12, top, top+2.12, 'frame', eras)
        self.box(e, s+door/2+.3, s+door/2+.95, .03, .07, top+1.0, top+1.9, sheet, eras)
        rw, rd = roof_w or w+.7, roof_d or depth+.35
        self.box(e, s-rw/2, s+rw/2, 0, rd, canopy, canopy+thick, roof, eras)
        if posts:
            for side in (-1, 1):
                x = s+side*(rw/2-.35)
                if post_r > .2:
                    self.box(e, x-post_r, x+post_r, rd-.2-2*post_r, rd-.2, -.4, canopy, posts, eras, solid=True)
                else:
                    self.add('column', e, posts, eras, s=x, d=rd-.35, top=canopy, r=post_r)
        if apron:
            self.aprons.append((e, s, w+(.6 if not ramp else 1.2), depth, apron, eras or (1985, 2005, 2025)))

    def lift_rooms(self, e, at, mat, d=(-10, -5), half=2.8, h=2.6):
        for s in at:
            self.box(e, s-half, s+half, d[0], d[1], self.H-.05, self.H+h, mat)

    # --- output ---------------------------------------------------------
    def finish(self, facade, color, plinth='#8b8a84', palettes=None, observed=None):
        b, ev, note = self.b, self.ev, self.note
        full = [self.walls[2025][e] for e in self.edges]
        b['facade'] = attr(facade, ev, note)
        b['wallFinishes'] = attr([dict(w, **{'from': 1985}) for w in full], ev, note)
        b['facadeWindows'] = attr([{'from': 1985, 'edge': e, 'columns': sorted(c, key=lambda c: c['fraction'])} for e, c in sorted(self.cols.items())], ev, note)
        b['appearance'] = attr({'from': 1985, 'facadeColor': color, 'balconyEdges': [], 'balconyEvery': 0, 'balconyWidth': 2.4, 'balconyDepth': .9,
                                'plinthColor': plinth, 'plinthHeight': .5}, ev, note)
        b['architecture'] = attr({'facadeColor': color}, ev, note)
        # Doors, steps and ramps are authored parts: no default residential porch.
        b['siteModel'] = attr({'basis': 'authored-entrances', 'parts': [], 'palettes': {'2025': {}}}, ev, note)
        b['entrances'] = attr([], ev, 'Входы собраны отдельными деталями фасада.')
        for key in ('stairwells', 'entranceDesign'):
            b.pop(key, None)
        packed = {}
        for year in ('2025', '2005', '1985'):
            colours = {**self.palette['2025'], **((palettes or {}).get(year) or {})}
            if year != '2025' and not (palettes or {}).get(year):
                continue
            packed[year] = {k: (v if isinstance(v, dict) else {'finish': v[0], 'color': v[1]}) for k, v in colours.items()}
        used = {p[k] for p in self.parts for k in ('mat', 'glass', 'frame', 'rim') if k in p} | {p['rail']['mat'] for p in self.parts if isinstance(p.get('rail'), dict)}
        missing = used-set(packed['2025'])
        if missing:
            raise ValueError(f'{self.basis}: no finish for {sorted(missing)}')
        packed = {y: {k: v for k, v in p.items() if k in used} for y, p in packed.items()}
        b['eraModel'] = attr({'basis': self.basis, 'parts': self.parts, 'palettes': packed}, ev, note)
        periods = []
        for year in (1985, 2005):
            changed = self.walls.get(year)
            if not changed:
                continue
            finishes = [dict(changed.get(e, self.walls[2025][e]), **{'from': 1985}) for e in self.edges]
            periods.append(dict(year=year, observedYear=(observed or {}).get(year, year), confidence='inferred', evidence=list(ev), note=note,
                                model=dict(wallFinishes=attr(copy.deepcopy(finishes), ev, note))))
        if periods:
            b['presentationPeriods'] = periods
        else:
            b.pop('presentationPeriods', None)
        return self
