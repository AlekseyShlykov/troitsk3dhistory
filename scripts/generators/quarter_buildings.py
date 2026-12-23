"""Академическая площадь 1/3/4, микрорайон В 16–21, 23, 23А, 37–40, 42,
Курочкина 15/17/19 and Летохова 1 as authored era models.

Every facade is original procedural geometry. Photographs and panoramas are
references only: no pixels, logos or measured drawings are copied.
"""
import copy
import json
import math

from era_parts import attr, box, reference_building
from quarter_kit import House

OVERRIDE = 'data/overrides/academic-quarter-2026-12-23.json'
EVIDENCE = 'data/processed/evidence/academic-quarter-2026-12-23.json'
# (long west side, long east side, short ends) of each 12-storey tower.
TOWERS = {'39622052': (0, 2, (1, 3)), '39622053': (0, 2, (1, 3)), '39622060': (1, 3, (0, 2)),
          '41902800': (3, 1, (0, 2)), '41902854': (2, 0, (1, 3)), '41902855': (1, 3, (0, 2))}


def arch(h, e, c, half, y0, rise, mat, d=(-.3, .25), n=10):
    """Segmental pediment standing on the parapet."""
    pts = [[round(c-half+2*half*k/n, 3), round(y0+rise*math.sin(math.pi*k/n)**.8, 3)] for k in range(n+1)]
    h.parts.append({'kind': 'profile-wall', 'edge': e, 'outline': [[round(c-half, 3), round(y0-.4, 3)]]+pts+[[round(c+half, 3), round(y0-.4, 3)]], 'd': list(d), 'mat': mat})


def tower(b, ev, sides):
    west, east, ends = sides
    h = House(b, 'quarter-tower-12', ev)
    h.palette['2025'].update(screen=('ribs', '#c3c9cd'), rail=('metal', '#5d6468'), joint=('paint', '#b9bab4'), gas=('paint', '#dcae22'),
                             plinth=('paint', '#4d5256'), room=('paint', '#a4573c'))
    h.wall(h.edges, 'paint', '#e9e9e4')
    h.wall(h.edges, 'paint', '#dfddd4', 2005)
    h.wall(h.edges, 'paint', '#ebe8df', 1985)
    for e in h.edges:
        h.joints(e)
        h.box(e, -.02, h.L(e)+.02, 0, .06, -.6, .62, 'plinth')
        h.box(e, -.05, h.L(e)+.05, -.2, .1, h.H-.05, h.H+.42, 'trim')
    for e in ends:
        L = h.L(e)
        h.windows(e, [L*.36, L*.66], 1.15, 1.45)
    L, m = h.L(west), h.L(west)/2
    axes = [1.6, 5.4, m-5.5, m-2.35, m+2.35, m+5.5, L-5.4, L-1.6]
    h.windows(west, axes, 1.55, 1.5)
    h.windows(west, [m], 1.05, 1.75, .5, True)
    glazed = {2005: .45, 2025: .8}
    for a, c in ((3.0, 7.8), (L-7.8, L-3.0)):
        h.balcony(west, a, c, 2, h.n, glazed=glazed)
    L = h.L(east)
    h.windows(east, h.spread(east, 3.25, 1.7), 1.5, 1.5)
    for a, c in ((L*.13, L*.13+3.1), (L*.5-1.5, L*.5+1.5), (L*.87-3.1, L*.87)):
        h.balcony(east, a, c, 2, h.n, glazed=glazed)
    # Flat slab on two thin posts, a wide lobby door and a narrow service door.
    h.porch(west, m-.5, 4.4, 2.5, .16, 3.05, roof='trim', roof_d=2.9, roof_w=6.4, thick=.22, posts='steel', post_r=.1, door=1.45, apron=5)
    h.box(west, m+1.0, m+2.0, .02, .09, .16, 2.2, 'door')
    h.box(west, 1.2, L-1.2, .05, .13, h.y(1)+.18, h.y(1)+.27, 'gas', [2005, 2025])
    for s in (4.6, L-4.6):
        h.box(west, s, s+.08, .05, .13, .5, h.y(1)+.2, 'gas', [2005, 2025])
    h.lift_rooms(west, [m], 'room', (-9.2, -4.2), 3.0, 2.3)
    h.coolers(west, axes[:3], 1, h.n, .12)
    h.coolers(east, h.spread(east, 3.25, 1.7)[::2], 1, h.n, .1)
    h.finish('panel', '#e9e9e4', '#4d5256', {
        '2005': dict(screen=('siding', '#9c7048'), plinth=('paint', '#77756e'), trim=('paint', '#d8d5ca'), frame=('paint', '#cfccc2')),
        '1985': dict(screen=('siding', '#9c7048'), rail=('metal', '#4c6472'), plinth=('paint', '#8b8779'), trim=('paint', '#dcd8cc'), frame=('paint', '#c4b9a4'), door=('paint', '#7c5a3e'), steel=('paint', '#8f8b80'))},
        {1985: 1980, 2005: 2000})
    return h


SAND, RED = '#d6b083', '#a8452c'


def brick17(b, basis, ev):
    h = House(b, basis, ev)
    h.palette['2025'].update(red=('brick', RED), sand=('brick', SAND), belt=('paint', '#ebe7dc'), white=('paint', '#eceae4'), fascia=('paint', '#d9dcdc'),
                             pier=('brick', '#a44a33'), dome=('metal', '#a8b2ab'), shop=('glass', '#6d868e'))
    h.wall(h.edges, 'brick', SAND, brickBase=round(h.y(4), 3), baseColor=RED)
    for e in h.edges:
        h.box(e, -.05, h.L(e)+.05, -.25, .16, h.H-.5, h.H+.9, 'red')
        h.box(e, 0, h.L(e), 0, .1, -.6, .55, 'base')
    h.belts([e for e in h.edges if h.L(e) > 2.5], 1, h.n, 'belt')
    return h


def alternating(h, e, group=2, pitch=3.12):
    """Ochre and red vertical strips, two window axes each, above the red base."""
    axes = h.spread(e, pitch, 1.7)
    h.windows(e, axes, 1.55, 1.5)
    half = (axes[1]-axes[0])/2 if len(axes) > 1 else 1.6
    for i in range(0, len(axes), group*2):
        pair = axes[i:i+group]
        h.tint(e, max(.05, pair[0]-half), min(h.L(e)-.05, pair[-1]+half), axes, 4, h.n, 'red', .775)
    return axes


def academic1(b, ev):
    h = brick17(b, 'quarter-academic-1', ev)
    yard = alternating(h, 0)
    for e in (1, 7):
        h.windows(e, [h.L(e)*.3, h.L(e)*.7], 1.5)
    for e in (2, 3, 4, 5, 6):
        L = h.L(e)
        start = 5.2 if e != 2 else 1.6
        axes = [s for s in h.spread(e, 3.0, 1.6) if s >= start-.01] if e != 2 else h.spread(e, 3.0, 1.6)
        h.windows(e, axes, 1.45, 1.5)
        for a, c in zip(axes[::2], axes[1::2]):
            h.box(e, a+.73, c-.73, 0, .035, h.y(4)+.75, h.y(4)+2.25, 'red', None, h.storeys(4, h.n))
        if e != 2:
            # The white open stair galleries stand above each lobby door.
            h.recess(e, 1.0, 3.0, 1, h.n, 'white', .16)
            h.porch(e, 2.0, 3.6, 2.4, .62, 3.0, roof='red', roof_w=4.6, posts='red', post_r=.28, ramp=1 if e != 6 else 0, ramp_len=6.2, apron=7)
            h.box(e, -.3, 4.3, 0, 2.8, 3.25, 3.36, 'belt')
        arch(h, e, L/2, min(4.5, L*.3), h.H+.9, 1.0, 'red')
    for s in (10.9, 32.7, 54.5, 76.3):
        h.porch(0, s, 3.4, 1.9, .3, 3.0, roof='red', roof_w=4.4, posts='red', post_r=.26, apron=6)
        arch(h, 0, s, 4.6, h.H+.9, 1.0, 'red')
    h.lift_rooms(0, (10.9, 32.7, 54.5, 76.3), 'sand', (-11.5, -5.5), 3.2, 2.7)
    h.coolers(0, yard, 1, h.n, .1)
    return h.finish('brick', SAND, '#8b8a84')


def corner_tower(h, e, s, d, r, k0):
    """Rounded glazed bands on the upper storeys under a low dome."""
    y0 = h.y(k0)
    h.drum(e, s, d, y0-.5, h.H+1.0, r, r, 'white', seg=28)
    h.drum(e, s, d, y0+.95, y0+h.step-.35, r+.06, r+.06, 'shop', None, h.storeys(k0, h.n), 28)
    h.drum(e, s, d, h.H+1.0, h.H+1.45, r+.35, r+.35, 'red', seg=28)
    h.drum(e, s, d, h.H+1.45, h.H+2.6, r*.92, r*.62, 'dome', seg=28)
    h.drum(e, s, d, h.H+2.6, h.H+3.1, r*.62, r*.12, 'dome', seg=28)


def shopfront(h, e, s0, s1, bay=3.7):
    """Ground-floor shops: brick piers, wide white windows and a light fascia."""
    n = max(1, round((s1-s0)/bay))
    w = (s1-s0)/n
    h.box(e, s0, s1, 0, .06, .3, 3.0, 'red')
    h.box(e, s0-.12, s0+.22, 0, .34, -.4, 3.05, 'pier', None, [{'count': n, 'ds': round(w, 4)}])
    h.pane(e, s0+.5, s0+w-.3, .45, 2.7, 3, .08, 'shop', rep=[{'count': n, 'ds': round(w, 4)}])
    h.box(e, s0-.1, s1+.1, 0, .55, 3.0, 3.75, 'fascia')
    h.box(e, s0-.1, s1+.1, .55, .6, 3.0, 3.08, 'steel')


def rotunda_canopy(h, e, s, r=2.7):
    """Semicircular white hood on two white columns at a shop door."""
    h.drum(e, s, .3, 2.75, 3.05, r, r, 'white', seg=24)
    h.box(e, s-r-.1, s+r+.1, -.05, .3, -.5, .22, 'step')
    h.drum(e, s, .3, -.5, .16, r-.1, r-.1, 'step', seg=24)
    for x in (-1.7, 1.7):
        h.add('column', e, 'white', s=s+x, d=1.95, top=2.8, r=.15)
    h.box(e, s-.95, s+.95, .08, .16, .2, 2.5, 'shop')
    h.box(e, s-.03, s+.03, .16, .19, .2, 2.5, 'frame')


def academic3(b, ev):
    h = brick17(b, 'academic-residential', ev)
    for e in (6, 7, 8, 9, 12, 13, 0):
        if h.L(e) > 5:
            shopfront(h, e, .25, h.L(e)-.25)
    for e in (0, 1, 3, 5, 7, 8, 9, 11, 13):
        if h.L(e) > 6:
            h.windows(e, h.spread(e, 3.2, 1.7), 1.45)
    for e in (6, 12):
        axes, L = h.spread(e, 3.1, 1.7), h.L(e)
        h.windows(e, axes, 1.5)
        bays = [L*(k+.5)/4 for k in range(4)]
        for c in bays:
            # Red piers frame the pale glazed bay of the seven upper storeys.
            h.box(e, c-2.6, c-2.1, 0, .32, h.y(4), h.H+.9, 'red')
            h.box(e, c+2.1, c+2.6, 0, .32, h.y(4), h.H+.9, 'red')
            h.box(e, c-2.1, c+2.1, 0, .55, h.y(9)-.4, h.H+.4, 'white')
            h.pane(e, c-2.02, c+2.02, h.y(9)+.35, h.y(10)-.12, 5, .55, 'shop', rep=h.storeys(9, h.n))
            h.box(e, c-2.05, c+2.05, 0, .1, h.y(1)+.05, h.y(1)+.7, 'red', None, h.storeys(1, 9))
            arch(h, e, c, 5.0, h.H+.9, 1.7, 'red', (-.35, .4))
    for e in (2, 4):
        axes, L = alternating(h, e, 2), h.L(e)
        for f in (.2, .5, .8):
            s = L*f
            h.recess(e, s-1.5, s+1.5, 1, h.n, 'red', .18)
            # High yard doors: a tall flight with doubled metal rails.
            h.porch(e, s, 4.2, 2.3, 1.12, 3.75, roof='red', roof_w=5.0, posts='red', post_r=.3, leaf='white', apron=5, ramp=1 if f == .5 else 0, ramp_len=9.0)
            arch(h, e, s, 4.4, h.H+.9, 1.1, 'red')
        h.coolers(e, axes, 1, h.n, .1)
    h.lift_rooms(12, [h.L(12)*(k+.5)/4 for k in range(4)], 'sand', (-12, -6), 3.2, 2.6)
    h.lift_rooms(6, [h.L(6)*(k+.5)/4 for k in range(4)], 'sand', (-12, -6), 3.2, 2.6)
    corner_tower(h, 13, h.L(13)/2, -4.6, 7.0, 10)
    corner_tower(h, 8, h.L(8)/2, -5.0, 7.4, 10)
    for s in (h.L(12)-9, h.L(12)-27, h.L(12)-44, 20):
        rotunda_canopy(h, 12, s)
    rotunda_canopy(h, 0, 9.8)
    for s in (14, 40, 66):
        h.porch(6, s, 5.0, 2.2, .3, 2.95, roof='white', thick=.12, posts='white', post_r=.12, leaf='shop', door=2.2, apron=0)
    # Boards hang beside the hoods: straight above a door the hood would hide them.
    h.sign(12, h.L(12)-14.8, 6.0, 3.02, 'АПТЕКА', '#2f8f4e', d=.66)
    h.sign(12, h.L(12)-32.8, 6.0, 3.02, 'МЕДИЦИНСКИЙ ЦЕНТР', '#e8ebea', '#2b6ea3', d=.66)
    h.sign(12, h.L(12)-49.8, 6.0, 3.02, 'ПРОДУКТЫ', '#d9dcdc', '#a4372a', d=.66)
    h.sign(13, h.L(13)/2, 6.0, 3.02, 'СВЯЗЬ', '#c0392f', d=.66)
    h.sign(6, 40, 6.0, 3.02, 'МАГАЗИН', '#d9dcdc', '#7a3b2c', d=.66)
    return h.finish('brick', SAND, '#8b8a84')


def curved_bay(h, e, s, r=2.35, k0=1, top=None):
    """Curved red-brick loggia stack with continuous white sashes."""
    k1 = top or h.n
    h.drum(e, s, -.95, h.y(k0)-.35, h.H+.35, r, r, 'bay', seg=18)
    h.drum(e, s, -.95, h.y(k0)+.92, h.y(k0)+h.step-.32, r+.05, r+.05, 'glass', None, h.storeys(k0, k1), 18)
    h.drum(e, s, -.95, h.y(k0)+.84, h.y(k0)+.94, r+.1, r+.1, 'white', None, h.storeys(k0, k1), 18)
    h.drum(e, s, -.95, h.y(k0)+h.step-.34, h.y(k0)+h.step-.24, r+.1, r+.1, 'white', None, h.storeys(k0, k1), 18)


def academic4(b, ev):
    orange, red = '#d98248', '#b24a2c'
    h = House(b, 'quarter-academic-4', ev)
    h.palette['2025'].update(bay=('brick', red), red=('brick', red), white=('paint', '#e8e5de'), sand=('brick', orange), rail=('metal', '#8d9498'))
    h.wall(h.edges, 'brick', orange)
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.05, L+.05, 0, .12, -.6, .95, 'white')
        h.box(e, -.05, L+.05, -.25, .14, h.H-.6, h.H+.7, 'red')
    for e, sections in ((0, 4), (1, 2), (3, 3), (4, 5)):
        L = h.L(e)
        unit = L/sections
        yard = e in (0, 1)
        for k in range(sections):
            c = (k+.5)*unit
            h.windows(e, [c-unit/2+1.9, c-unit/2+4.9, c-8.9, c+8.9, c+unit/2-4.9, c+unit/2-1.9] if unit > 23 else [c-unit/2+1.9, c+unit/2-1.9], 1.5)
            for side in (-1, 1):
                curved_bay(h, e, c+side*5.4)
                h.box(e, c+side*2.4-.42, c+side*2.4+.42, 0, 1.25, -.4, h.H+.9, 'white')
            # Open red balconies between two white pilasters.
            h.box(e, c-2.0, c+2.0, 0, .03, h.y(1), h.H-.6, 'dark')
            h.box(e, c-2.0, c+2.0, .02, 1.15, h.y(1)-.1, h.y(1)+.06, 'white', None, h.storeys(1, h.n))
            h.box(e, c-2.0, c+2.0, 1.05, 1.16, h.y(1)+.02, h.y(1)+1.05, 'red', None, h.storeys(1, h.n))
            h.pane(e, c-1.75, c+1.75, h.y(1)+.1, h.y(1)+2.3, 3, .04, rep=h.storeys(1, h.n))
            arch(h, e, c, 7.6, h.H+.7, 1.9, 'red', (-.3, .3), 12)
            if yard:
                h.porch(e, c, 4.0, 2.9, .75, 3.05, roof='red', roof_w=8.4, roof_d=3.7, thick=.42, posts='white', post_r=.26, ramp=1 if k % 2 else -1, ramp_len=7.5, apron=5)
                h.box(e, c-4.25, c+4.25, 0, 3.75, 2.93, 3.06, 'white')
        h.lift_rooms(e, [(k+.5)*unit for k in range(sections)][::2], 'sand', (-11, -6), 3.0, 2.6)
    for e in (2, 5):
        h.windows(e, [h.L(e)*.28, h.L(e)*.72], 1.5)
        h.box(e, h.L(e)*.45, h.L(e)*.55, 0, .1, h.y(4), h.H-.6, 'red')
    h.coolers(4, [4.9*k+3 for k in range(24)], 1, h.n, .06)
    return h.finish('brick', orange, '#dcd9d1')


def kurochkina15(b, ev):
    cream, ochre, coral = '#e4d3a0', '#d6a43f', '#cf6b52'
    h = House(b, 'quarter-kurochkina-15', ev)
    h.palette['2025'].update(white=('paint', '#e9e7e0'), coral=('paint', coral), ochre=('paint', ochre), joint=('paint', '#b9ad8c'), screen=('paint', '#ecebe5'), rail=('metal', '#9aa0a2'), cream=('paint', cream))
    h.wall(h.edges, 'paint', cream)
    for e in h.edges:
        L = h.L(e)
        h.joints(e, pitch=3.3)
        h.box(e, -.02, L+.02, 0, .1, -.6, .8, 'white')
        h.box(e, -.05, L+.05, -.2, .1, h.H-.1, h.H+.6, 'white')
    for e in (0, 3):
        L = h.L(e)
        axes = [L*.5]
        h.windows(e, axes, 1.6, 1.6)
        h.tint(e, .02, L-.02, axes, 0, 3, 'ochre', .8, .75, 2.35)
        h.coolers(e, axes, 1, h.n, .5)
    yard, L1 = {1: [(0, 18.3)], 2: [(0, 18.15), (18.15, 36.3)]}, {}
    street = {4: [(0, 18.17), (18.17, 36.34), (36.34, 54.5)]}
    for e, sections in {**yard, **street}.items():
        axes = []
        for a, c in sections:
            u = c-a
            # white ribbon · coral ribbon · rounded balcony · cream wall · balcony · coral · white
            h.loggia(e, a+.1, a+3.3, 1, h.n, 'white')
            h.loggia(e, a+3.4, a+5.6, 1, h.n, 'coral')
            h.loggia(e, c-5.6, c-3.4, 1, h.n, 'coral')
            h.loggia(e, c-3.3, c-.1, 1, h.n, 'white')
            for s in (a+6.1, c-6.1):
                h.drum(e, s, .05, h.y(1)-.25, h.y(1)+1.0, .85, .85, 'white', None, h.storeys(1, h.n), 14)
                h.drum(e, s, .05, h.y(1)+1.0, h.y(1)+h.step-.27, .78, .78, 'glass', [2025], h.storeys(1, h.n), 14)
            own = [a+8.0, a+u/2, c-8.0]
            axes += own
            h.tint(e, a+7.1, c-7.1, own, 0, 3, 'ochre', .8, .75, 2.35)
            if e in yard:
                h.porch(e, a+2.6, 4.2, 2.6, .8, 3.15, roof='white', roof_w=4.8, thick=.85, posts=None, ramp=1, ramp_len=7.0, parapet='white', apron=4)
                h.drum(e, a+2.6, 1.5, 3.15, 4.0, 2.3, 2.3, 'white', seg=20)
        h.windows(e, axes, 1.6, 1.6)
        h.coolers(e, axes, 1, h.n, .12)
    h.lift_rooms(4, (9, 27, 45.4), 'cream', (-12, -6), 3.2, 2.7)
    return h.finish('panel', cream, '#dedcd5', {'2005': dict(frame=('paint', '#e6e4dc'))})


def kurochkina17(b, ev):
    white, yellow = '#e3e3df', '#e8d284'
    h = House(b, 'quarter-kurochkina-17', ev)
    h.palette['2025'].update(white=('paint', '#ecebe6'), yellow=('paint', yellow), joint=('paint', '#b6b7b2'), grey=('paint', '#a9acb0'), wall=('paint', white))
    h.wall(h.edges, 'paint', white)
    for e in h.edges:
        L = h.L(e)
        h.joints(e, pitch=3.0)
        h.box(e, -.02, L+.02, 0, .1, -.6, 1.0, 'grey')
        h.box(e, -.05, L+.05, -.2, .1, h.H-.1, h.H+.6, 'white')
    for e in (0, 2):
        unit = h.L(e)/3
        wide, small = [], []
        for k in range(3):
            a = k*unit
            for s in (a+1.6, a+unit-1.6):
                h.loggia(e, s-1.45, s+1.45, 1, h.n, 'white')
            cols = [a+4.6, a+unit-4.6]
            if e == 0:
                small += [a+unit/2-1.9, a+unit/2+1.9]
                h.loggia(e, a+6.0, a+7.3, 1, h.n, 'white', div=2)
                h.loggia(e, a+unit-7.3, a+unit-6.0, 1, h.n, 'white', div=2)
            else:
                cols += [a+unit/2-2.6, a+unit/2+2.6]
                h.loggia(e, a+6.2, a+unit/2-4.2, 1, h.n, 'white')
                h.loggia(e, a+unit/2+4.2, a+unit-6.2, 1, h.n, 'white')
            wide += cols
            for s in cols:
                h.tint(e, s-1.35, s+1.35, [s], 1, h.n, 'yellow', .775)
            if e == 0:
                # White portal: high lobby floor, steps in front, railed ramp towards the west end.
                h.porch(e, a+unit/2, 5.0, 3.0, 1.0, 3.55, roof='white', roof_w=6.2, thick=.75, posts='white', post_r=.3, door=1.6, ramp=-1, ramp_len=8.5, apron=5)
                h.box(e, a+unit/2-4.9, a+unit/2-3.9, .1, .16, .5, 2.6, 'door')
        h.windows(e, wide, 1.55, 1.5)
        for s in small:
            h.cols[e].append(dict(fraction=round(s/h.L(e), 5), width=.62, height=.62, offsets=[.45, 1.55], skipGroundLow=True))
        h.coolers(e, wide, 1, h.n, .1)
    h.lift_rooms(0, (11, 32.9, 54.8), 'wall', (-9.5, -4), 3.2, 2.6)
    return h.finish('panel', white, '#a9acb0')


def kurochkina19(b, ev):
    yellow, brown, orange = '#d8a45a', '#5b3d33', '#c9713c'
    h = House(b, 'quarter-kurochkina-19', ev, 5, 17.4)
    h.palette['2025'].update(brown=('brick', brown), orange=('brick', orange), white=('metal', '#eceeed'), shop=('glass', '#6c8793'))
    h.wall(h.edges, 'brick', yellow)
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.04, L+.04, 0, .1, -.6, .7, 'brown')
        h.box(e, -.06, L+.06, -.2, .2, h.H-.25, h.H+.55, 'brown' if e in (0, 8, 9, 10) else 'white')
        if e in (0, 9, 10, 7, 8):
            if L < 5:
                continue
            n = max(1, round(L/3.4))
            w = L/n
            h.pane(e, .55, w-.35, h.y(1)+.75, h.y(1)+2.5, 3, .06, 'shop', rep=[{'count': 4, 'dy': round(h.step, 4)}, {'count': n, 'ds': round(w, 4)}])
            h.pane(e, .35, w-.2, .75, 2.75, 3, .07, 'shop', rep=[{'count': n, 'ds': round(w, 4)}])
            h.box(e, 0, L, 0, .05, h.y(1)-.55, h.y(1)+.3, 'brown', None, h.storeys(1, 5))
            h.box(e, 0, .35, 0, .22, 0, h.H, 'orange')
            h.box(e, L-.35, L, 0, .22, 0, h.H, 'orange')
        elif L > 3:
            # Curved south-west front: continuous white-framed glazing with a slab at each floor.
            h.pane(e, .03, L-.03, h.y(0)+.4, h.y(1)-.35, max(2, round(L/1.3)), .1, 'shop', 'white', rep=h.storeys(0, 5))
            h.box(e, -.05, L+.05, 0, .24, h.y(1)-.36, h.y(1)+.36, 'white', None, h.storeys(1, 5))
    for s in (1.2, 5.0, 9.4):
        h.box(7, s-.35, s+.35, .3, 1.0, -.5, h.y(1)-.3, 'orange', solid=True)
    h.box(7, -.1, h.L(7)+.1, 0, 1.25, h.y(1)-.35, h.y(1)+.1, 'brown')
    h.sign(9, h.L(9)/2, 7.2, h.y(1)-.62, 'АЛГОРИТМИКА', '#6250a6', d=.16)
    h.sign(7, h.L(7)/2, 6.4, h.y(1)-.42, 'ДИКСИ', '#e07a24', d=1.4)
    h.porch(9, 3.0, 3.0, 1.8, .45, 3.0, roof='white', posts=None, leaf='shop', apron=4)
    h.porch(7, h.L(7)*.32, 2.6, 1.2, .16, 2.9, roof='white', posts=None, leaf='shop', apron=4)
    h.box(10, 3, 8.5, -10, -5, h.H, h.H+2.4, 'orange')
    return h.finish('brick', yellow, brown)


def dormitory40(b, ev):
    h = House(b, 'quarter-dormitory-40', ev)
    h.palette['2025'].update(white=('paint', '#e4e5e1'), red=('paint', '#c32f2b'), band=('brick', '#b2402f'), beige=('paint', '#cdb79c'), joint=('paint', '#a9aba7'), cap=('paint', '#9c9f9d'))
    h.wall(h.edges, 'paint', '#cdcfcb')
    h.wall(h.edges, 'paint', '#d3d2ca', 2005)
    h.wall(h.edges, 'paint', '#dedcd3', 1985)
    y1, y2 = h.y(1), h.y(2)
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.05, L+.05, -.2, .16, h.H-.1, h.H+.65, 'cap')
        # 2025: beige socle, white first floor and a red-brick belt above it.
        h.box(e, 0, L, 0, .05, -.6, 1.25, 'beige')
        h.box(e, 0, L, 0, .045, 1.25, y1+.1, 'white')
        h.box(e, 0, L, 0, .05, y1+.1, y2+.1, 'band')
        if e in (1, 3, 5, 7):
            n = round(L/3.05)
            w = L/n
            rep = [{'count': h.n-2, 'dy': round(h.step, 4)}, {'count': n, 'ds': round(w, 4)}]
            h.box(e, 0, L, .0, .1, y2+.1, y2+.72, 'joint', None, h.storeys(2, h.n))
            h.box(e, .14, w*.42, 0, .07, y2+.8, y2+2.3, 'white', None, rep)
            h.pane(e, w*.42, w-.14, y2+.8, y2+2.3, 2, .04, rep=rep)
            h.box(e, -.05, .09, 0, .13, y2, h.H, 'joint', None, [{'count': n+1, 'ds': round((L-.04)/n, 4)}])
            h.pane(e, w*.3, w-.3, y1+.85, y1+2.35, 2, .06, rep=[{'count': n, 'ds': round(w, 4)}])
            h.pane(e, w*.3, w-.3, 1.3, 2.75, 2, .06, rep=[{'count': n, 'ds': round(w, 4)}])
        else:
            h.joints(e, pitch=5.8)
    for e, s in ((0, .15), (0, h.L(0)-2.15), (4, .15), (4, h.L(4)-2.15), (6, .15), (2, h.L(2)-2.15)):
        h.box(e, s, s+2.0, 0, .12, y2+.1, h.H+.7, 'red', [2025])
    h.porch(0, h.L(0)*.62, 5.0, 2.6, .6, 3.0, roof='cap', roof_w=6.4, posts='white', post_r=.24, ramp=1, ramp_len=5.4, apron=7)
    h.porch(5, 4.6, 2.6, 1.8, .9, 3.2, roof='cap', posts=None, apron=4)
    h.lift_rooms(1, (12,), 'cap', (-12, -5), 4.0, 2.8)
    h.lift_rooms(3, (13,), 'cap', (-12, -5), 4.0, 2.8)
    dark = dict(beige=('brick', '#5e463c'), white=('paint', '#d9d8d1'), band=('paint', '#d6d4cb'), red=('paint', '#c32f2b'), joint=('paint', '#b7b5ab'), cap=('paint', '#a5a196'), frame=('paint', '#c9c4b6'))
    return h.finish('panel', '#cdcfcb', '#cdb79c', {'2005': dark, '1985': dict(dark, band=('paint', '#dcdad0'))}, {1985: 1984, 2005: 2000})


def shopping42(b, ev):
    old, mid = '#96503a', '#c07a48'
    h = House(b, 'quarter-shopping-42', ev, 2, 8.4)
    h.palette['2025'].update(fascia=('paint', '#2f8b45'), soffit=('paint', '#dcdcd6'), round=('paint', '#d9d8d2'), blue=('glass', '#4c7ba3'), yellow=('brick', '#d3a35f'),
                             shop=('glass', '#64808a'), brick=('brick', '#bd7a4c'), awning=('paint', '#2b8f93'), tin=('metal', '#7e8484'), ribs=('ribs', '#cfd2d1'))
    h.wall(h.edges, 'brick', mid)
    h.wall([4, 5], 'brick', '#d3a35f')
    h.wall(h.edges, 'brick', '#b26440', 2005)
    h.wall([4, 5], 'brick', '#cf9c57', 2005)
    h.wall(h.edges, 'brick', old, 1985)
    for e in h.edges:
        h.box(e, -.05, h.L(e)+.05, -.25, .14, h.H-.2, h.H+.45, 'trim' if e < 4 else 'tin')
        h.box(e, 0, h.L(e), 0, .1, -.6, .4, 'base')
    # South front: glazed ground floor behind a long flat canopy on round columns.
    for e in (0, 1):
        L = h.L(e)
        h.pane(e, .2, L-.2, .4, 3.35, round(L/1.55), .07, 'shop')
        h.pane(e, 1.0, L-1.0, 5.4, 7.2, round(L/2.4), .06)
        h.box(e, -.2, L+.2, 0, 6.2, 3.75, 4.0, 'soffit')
        h.box(e, -.2, L+.2, 6.1, 6.3, 3.6, 4.75, 'fascia')
        n = round(L/5.6)
        for k in range(n):
            s = (k+.5)*L/n
            h.add('column', e, 'round', s=s, d=5.1, top=3.75, r=.19)
            h.drum(e, s, 5.1, 3.5, 3.75, .5, .72, 'round', seg=18)
        h.pane(e, L*.45, L*.45+2.6, .12, 2.75, 2, .14, 'shop')
    h.box(0, -.35, -.15, 0, 6.2, 3.6, 4.75, 'fascia')
    h.box(1, h.L(1)+.15, h.L(1)+.35, 0, 6.2, 3.6, 4.75, 'fascia')
    h.sign(0, 6.0, 7.6, 3.72, 'ДОМ БЫТА', '#2f8b45', eras=[2025], d=6.36)
    h.sign(0, 16.0, 7.6, 3.72, 'УЛЫБКА РАДУГИ', '#2f8b45', eras=[2025], d=6.36)
    h.sign(1, 5.6, 7.6, 3.72, 'ЧЕТЫРЕ ЛАПЫ', '#2f8b45', eras=[2025], d=6.36)
    h.sign(1, 15.8, 7.6, 3.72, 'ПЯТЁРОЧКА', '#2f8b45', eras=[2025], d=6.36)
    h.sign(0, 11.4, 7.6, 5.2, 'ПЛАЗА', '#b7342c', eras=[2005], d=.2)
    h.sign(1, 6.0, 6.4, 3.75, 'АПТЕКА', '#b7342c', eras=[2005], d=6.36)
    h.sign(0, 11.4, 9.6, 5.1, 'УНИВЕРСАМ', '#e4e0d4', '#7c3a2c', eras=[1985], d=.2)
    # East wing: yellow brick, outside stair and small shops. The three-storey 42Б beside it is its own building.
    e, L = 4, h.L(4)
    h.pane(e, 20.3, 22.4, 4.9, 6.5, 2, .05)
    for s in range(27, 48, 5):
        h.pane(e, s, s+2.1, 4.9, 6.5, 2, .05, eras=[1985])
        h.pane(e, s, s+2.6, .7, 2.7, 2, .06, 'shop', eras=[1985])
    for s in (3, 7, 11, 15):
        h.pane(e, s, s+1.3, 4.8, 6.4, 2, .05)
    h.add('stairs', e, 'step', [2005, 2025], axis='s', run=[11.5, 17.6], across=[.1, 1.5], top=4.1, steps=22)
    h.box(e, 17.6, 19.6, 0, 1.5, 3.9, 4.1, 'step', [2005, 2025], walk=True)
    h.add('rail', e, 'steel', [2005, 2025], points=[[11.5, 1.55, .2], [17.6, 1.55, 4.1], [19.6, 1.55, 4.1]], heights=[.5, 1.0], post=1.2)
    h.box(e, 17.7, 18.7, .02, .1, 4.1, 6.2, 'door', [2005, 2025])
    h.sign(e, 22.6, 5.6, 3.0, 'МЯСНОЙ РЯД', '#c3352e', eras=[2025], d=.16)
    h.porch(e, 22.6, 2.6, 1.1, .16, 2.85, roof='awning', thick=.08, posts=None, leaf='shop', apron=3)
    # West side: the orange brick annex with blue windows (seen after 2010) is its own building.
    e, L = 12, h.L(12)
    for s in range(6, 44, 8):
        h.box(e, s, s+3.0, .02, .1, .1, 3.0, 'tin')
        h.pane(e, s+4, s+6, 5.2, 6.4, 2, .05)
    for e in (7, 8, 9, 10, 11):
        L = h.L(e)
        for k in range(int(L//9)):
            h.box(e, 3+9*k, 6.2+9*k, .02, .1, .1, 3.1, 'tin')
            h.pane(e, 7+9*k, 8.6+9*k, 5.2, 6.4, 2, .05)
    h.box(8, 6, 18, 0, 3.0, 3.5, 3.75, 'ribs')
    white = dict(fascia=('paint', '#d8d4c8'), brick=('brick', old), yellow=('brick', '#cf9c57'), round=('paint', '#d2cec2'), frame=('paint', '#c9c4b6'), step=('concrete', '#a9a59a'), awning=('paint', '#c9c4b6'))
    return h.finish('brick', mid, '#8b8a84', {'2005': dict(fascia=('paint', '#e2dccd'), awning=('paint', '#9c3d33')), '1985': white}, {1985: 1984, 2005: 2010})


def k7(b, ev, basis, front, back, plain, base='#a94f39', wall='#b3b7bd'):
    """Grey ribbed 16-storey panel block with loggia ribbons on both long sides."""
    h = House(b, basis, ev)
    h.palette['2025'].update(screen=('ribs', '#c0c3c6'), joint=('paint', '#8f949a'), base2=('brick', base), rail=('metal', '#8d9498'), fin=('paint', '#c9ccd0'), shop=('glass', '#6c8793'), panel=('ribs', wall))
    h.wall(h.edges, 'paint', wall)
    h.wall(h.edges, 'paint', '#c3c5c7', 2005)
    for e in h.edges:
        L = h.L(e)
        h.joints(e, pitch=3.0)
        h.box(e, -.02, L+.02, 0, .1, -.6, .7, 'base')
        h.box(e, -.05, L+.05, -.2, .12, h.H-.1, h.H+.5, 'fin')
    for e in front+back:
        L = h.L(e)
        if L < 6:
            continue
        axes = []
        n = max(1, round(L/8.6))
        w = L/n
        for k in range(n):
            a = k*w
            h.loggia(e, a+.12, a+w*.6, 1, h.n, 'screen', .55, frame='sash' if k % 3 == 2 else 'frame')
            for s in (a+.06, a+w*.6):
                h.box(e, s-.05, s+.07, 0, .58, h.y(1)-.2, h.H, 'fin')
            axes += [a+w*.72, a+w*.9]
        h.windows(e, axes, 1.25, 1.5)
        h.coolers(e, axes, 1, h.n, .1)
    for e in plain:
        L = h.L(e)
        if L > 6:
            h.windows(e, [L*.5], 1.35, 1.5)
        # Slanted fins that crown the corners.
        for s in (.15, L-.35):
            h.box(e, s, s+.2, -1.6, .25, h.H, h.H+1.7, 'fin')
    return h


def house37(b, ev):
    h = k7(b, ev, 'quarter-k7-37', (6, 8), (1, 2, 4), (0, 3, 5, 7))
    for e in (6, 8):
        h.box(e, 0, h.L(e), 0, .62, .1, 3.1, 'base2')
        h.pane(e, 1.4, 4.2, .9, 2.6, 3, .64, 'shop', rep=[{'count': int(h.L(e)//5), 'ds': 5.0}])
    for e, s in ((2, 5.0), (2, 17.0)):
        h.porch(e, s, 3.0, 2.2, .75, 3.0, roof='fin', posts='fin', post_r=.22, ramp=1, ramp_len=5, apron=4)
    h.lift_rooms(6, (8, 21), 'fin', (-12, -6), 3.0, 2.6)
    return h.finish('panel', '#b3b7bd', '#8b8a84', {'2005': dict(frame=('paint', '#dcdad2'), screen=('ribs', '#d0d0cb'))}, {2005: 2010})


def house38(b, ev):
    h = k7(b, ev, 'quarter-k7-38', [e for e in range(len(b['footprint'])) if h_facing(b, e) in ('w',)], [e for e in range(len(b['footprint'])) if h_facing(b, e) == 'e'],
           [e for e in range(len(b['footprint'])) if h_facing(b, e) in ('n', 's')])
    west = max((e for e in h.edges if h_facing(b, e) == 'w'), key=h.L)
    h.porch(west, h.L(west)*.35, 3.0, 2.2, .75, 3.0, roof='fin', posts='fin', post_r=.22, ramp=1, ramp_len=5, apron=4)
    h.lift_rooms(west, (6,), 'fin', (-12, -6), 3.0, 2.6)
    return h.finish('panel', '#b3b7bd', '#8b8a84', {'2005': dict(frame=('paint', '#dcdad2'), screen=('ribs', '#d0d0cb'))}, {2005: 2000})


def house39(b, ev):
    h = k7(b, ev, 'quarter-k7-39', (6, 7, 9), (1, 3), (0, 2, 4, 5, 8))
    for s in (8.0, 26.0):
        h.porch(1, s, 3.0, 2.2, .75, 3.0, roof='fin', posts='fin', post_r=.22, ramp=1, ramp_len=5, apron=4)
    h.box(9, 0, h.L(9), 0, .62, .1, 3.1, 'base2')
    h.pane(9, 1.4, 4.2, .9, 2.6, 3, .64, 'shop', rep=[{'count': int(h.L(9)//5), 'ds': 5.0}])
    h.lift_rooms(1, (9, 27), 'fin', (-12, -6), 3.0, 2.6)
    return h.finish('panel', '#b3b7bd', '#8b8a84', {'2005': dict(frame=('paint', '#dcdad2'), screen=('ribs', '#d0d0cb'))}, {2005: 2010})


def h_facing(b, e):
    from era_parts import Frame
    nx, nz = Frame(b['footprint']).axes(e)[2]
    return ('e' if nx > 0 else 'w') if abs(nx) > abs(nz) else ('n' if nz > 0 else 's')


def library(b, ev):
    """Low wing at house 38: library on brick piers, later a clad shopping row."""
    h = House(b, 'quarter-library-38', ev, 2, 7.4)
    h.palette['2025'].update(clad=('metal', '#54585c'), red=('paint', '#b8362d'), brick=('brick', '#a4452f'), shop=('glass', '#6c8793'), white=('paint', '#dfdcd3'))
    h.wall(h.edges, 'cladding', '#75797d')
    h.wall(h.edges, 'brick', '#a4452f', 2005)
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.1, L+.1, -.3, .3, h.H-.3, h.H+.5, 'red')
        h.box(e, 0, L, 0, .1, -.6, .4, 'base')
        if L < 5:
            continue
        n = max(1, round(L/4.2))
        w = L/n
        rep = [{'count': n, 'ds': round(w, 4)}]
        h.pane(e, .7, w-.5, .5, 2.9, 3, .08, 'shop', rep=rep)
        h.pane(e, .9, w-.7, 4.3, 6.1, 2, .06, rep=rep)
        h.box(e, -.25, .3, 0, .42, -.4, h.H-.3, 'brick', [2005], [{'count': n+1, 'ds': round(w, 4)}])
        h.box(e, 0, L, 0, .34, 3.1, 3.8, 'clad')
    long = max(h.edges, key=h.L)
    h.porch(long, h.L(long)*.45, 4.6, 2.4, .8, 3.0, roof='red', posts='brick', post_r=.28, ramp=1, ramp_len=8.0, leaf='shop', door=2.2, apron=5)
    h.sign(long, h.L(long)*.45, 7.2, 3.05, 'ТРОИЦКАЯ БИБЛИОТЕКА №1', '#b8362d', eras=[2005], d=.5)
    h.sign(long, h.L(long)*.45, 7.2, 3.05, 'БИБЛИОТЕКА', '#54585c', eras=[2025], d=.5)
    h.sign(long, h.L(long)*.14, 5.0, 3.1, 'ЦВЕТЫ', '#54585c', '#f3c8d6', eras=[2025], d=.5)
    return h.finish('brick', '#75797d', '#8b8a84', {'2005': dict(clad=('paint', '#e0dccf'), red=('paint', '#a83a2e'))}, {2005: 2000})


def kindergarten(b, ev):
    h = House(b, 'quarter-kindergarten-23', ev, 2, 7.0)
    h.palette['2025'].update(blue=('paint', '#4f7fb5'), tile=('paint', '#d9cbb0'), white=('paint', '#ebe8df'), wood=('paint', '#5d8a5a'))
    h.wall(h.edges, 'cladding', '#dccfb4')
    h.wall(h.edges, 'paint', '#e4e0d3', 2005)
    h.wall(h.edges, 'paint', '#ece9e0', 1985)
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.05, L+.05, -.2, .14, h.H-.15, h.H+.4, 'white')
        h.box(e, 0, L, 0, .08, -.6, .45, 'base')
        if L < 4:
            continue
        axes = h.spread(e, 3.0, 1.7)
        h.windows(e, axes, 2.0, 1.75, .8)
        # 2025 cladding has blue squares between the window axes.
        if len(axes) > 1:
            p = axes[1]-axes[0]
            h.box(e, axes[0]+p/2-.32, axes[0]+p/2+.32, 0, .03, 1.3, 1.95, 'blue', [2025], [{'count': 2, 'dy': round(h.step, 4)}, {'count': len(axes)-1, 'ds': round(p, 4)}])
    for e in (1, 5, 12, 21):
        h.porch(e, h.L(e)*.5, 2.8, 1.8, .45, 2.95, roof='white', posts='steel', post_r=.07, ramp=1 if e == 12 else 0, ramp_len=4, apron=4)
    return h.finish('panel', '#dccfb4', '#8b8a84', None, {1985: 1984, 2005: 2010})


def market(b, ev):
    h = House(b, 'quarter-market-23a', ev, 1, 3.9)
    h.palette['2025'].update(roof=('metal', '#b23a35'), blue=('paint', '#3a6fb0'), white=('siding', '#e6e6e2'), grey=('metal', '#aab0b3'), shop=('glass', '#7a939c'))
    h.wall(h.edges, 'cladding', '#e4e4df')
    for e in h.edges:
        L = h.L(e)
        n = max(1, round(L/3.6))
        w = L/n
        h.box(e, 0, L, 0, .07, -.6, .55, 'blue')
        h.pane(e, .5, w-.4, .9, 2.35, 2, .08, 'shop', 'blue', rep=[{'count': n, 'ds': round(w, 4)}])
        h.box(e, -.1, L+.1, 0, .8, 2.75, 2.9, 'white')
        h.box(e, -.1, L+.1, .74, .82, 2.55, 3.15, 'roof')
    # Three cross gables at the road and one larger hall behind them.
    for d in (0, 8.2, 16.4):
        h.add('gable', 4, 'roof', s=[1.0, 27.0], d=[-d-8.0, -d], y=3.85, rise=2.3, overhang=.25)
    h.add('gable', 3, 'roof', s=[.6, 22.5], d=[-37.0, -.6], y=3.85, rise=4.2, overhang=.3)
    for s in (6, 16, 28):
        h.porch(4, s, 3.0, 1.4, .3, 2.6, roof='roof', posts='steel', leaf='shop', apron=3)
    h.sign(4, 19, 7.2, 3.15, 'ТК СКИД', '#e9ebea', '#b23a35', d=1.0)
    h.sign(4, 8, 4.8, 3.0, 'ТАБАК', '#3a6fb0', d=1.0)
    return h.finish('panel', '#e4e4df', '#3a6fb0')


def gymnasium(b, ev):
    h = House(b, 'quarter-gymnasium-letokhova', ev, 4, 16.2)
    fins = ('#e0b53a', '#8fae3f', '#d9793a')
    h.palette['2025'].update(brick=('brick', '#8f3f31'), white=('paint', '#eceeec'), green=('paint', '#43a047'), curtain=('glass', '#4a6773'), dark2=('metal', '#4a4f53'),
                             **{'fin%d' % i: ('paint', c) for i, c in enumerate(fins)})
    h.wall(h.edges, 'brick', '#8f3f31')
    glazed = {22, 21, 17, 1}
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.05, L+.05, -.3, .16, h.H-.5, h.H+.7, 'brick')
        h.box(e, 0, L, 0, .08, -.6, .5, 'dark2')
        if e in glazed:
            h.pane(e, .15, L-.15, .5, h.H-.6, max(2, round(L/1.8)), .1, 'curtain', 'dark2')
            h.box(e, 0, L, .1, .2, h.y(1)-.12, h.y(1)+.12, 'dark2', None, h.storeys(1, h.n))
            if e == 17:
                n = int(L//2.6)
                for i in range(3):
                    h.box(e, 1.0+2.6*i, 1.25+2.6*i, .1, .75, .8, h.H-.8, 'fin%d' % i, None, [{'count': n//3, 'ds': 7.8}])
            continue
        if L < 5:
            continue
        n = max(1, round(L/4.4))
        w = L/n
        rep = [{'count': h.n, 'dy': round(h.step, 4)}, {'count': n, 'ds': round(w, 4)}]
        h.pane(e, .9, w-.7, .36+.8, .36+3.0, 3, .06, 'curtain', 'dark2', rep=rep)
        # Every other opening has a narrow coloured reveal.
        h.box(e, w-.68, w-.4, 0, .1, .36+.8, .36+3.0, 'fin0', None, [{'count': h.n, 'dy': round(h.step, 4)}, {'count': max(1, n//2), 'ds': round(2*w, 4)}])
    # White end portal with a round green sign beside the glazed corner.
    L = h.L(24)
    h.box(24, .1, 6.2, 0, 1.2, 0, h.H+.7, 'white')
    h.parts.append({'kind': 'disc', 'edge': 24, 's': 3.1, 'y': 12.2, 'r': 1.75, 'depth': .12, 'd0': 1.2, 'mat': 'green'})
    h.sign(24, 3.1, 5.6, 9.2, 'ГИМНАЗИЯ ИМ. ПУШКОВА', '#eceeec', '#3c4347', d=1.26)
    h.box(24, 6.2, 24, 0, 3.4, 3.7, 4.05, 'white')
    for s in (8, 13, 18, 23):
        h.add('column', 24, 'white', s=float(s), d=3.0, top=3.7, r=.2)
    h.porch(24, 15.0, 7.0, 3.2, .3, 3.68, roof='white', posts=None, leaf='curtain', door=4.0, ramp=0, apron=8)
    for e, s in ((10, 30), (2, 40)):
        h.porch(e, s, 3.0, 2.0, .3, 3.0, roof='dark2', posts=None, apron=5)
    h.box(24, 40, 52, -14, -6, h.H+.5, h.H+2.6, 'dark2')
    return h.finish('brick', '#8f3f31', '#4a4f53')


def low_house(b, basis, ev, wall, finish, floors, height, trim='#d9d6cc', doors=1, roof='#6e7375'):
    h = House(b, basis, ev, floors, height)
    h.palette['2025'].update(cap=('metal', trim), top=('metal', roof))
    h.wall(h.edges, finish, wall)
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.1, L+.1, -.2, .2, h.H-.18, h.H+.2, 'cap')
        h.box(e, 0, L, 0, .07, -.6, .4, 'base')
    long = max(h.edges, key=h.L)
    for i in range(doors):
        s = h.L(long)*(i+.5)/doors
        h.box(long, s-1.2, s+1.2, .02, .1, .05, 2.6, 'door')
    return h


def hosted(rid, address, at, observed, note, ev, palettes, parts, yaw=0.0, size=.5, height=.3):
    """Open structure (stage, pergola, round kiosk) carried by a small plinth; edge 0 runs along yaw."""
    c, s = math.cos(yaw), math.sin(yaw)
    ring = [[round(at[0]+u*c+v*s, 3), round(at[1]-u*s+v*c, 3)] for u, v in ((-size/2, -size/2), (size/2, -size/2), (size/2, size/2), (-size/2, size/2))]
    pal = {y: {k: {'finish': f, 'color': c_} for k, (f, c_) in p.items()} for y, p in palettes.items()}
    return reference_building(rid, address, ring, 'utility', 1, height, observed, note, ev, {
        'lowRise': attr({'kind': 'utility', 'wallColor': '#a6a49c', 'roofColor': '#a6a49c', 'roofHeight': .05}, ev, note),
        'eraModel': attr({'basis': 'quarter-structure', 'palettes': pal, 'parts': parts}, ev, note)})


def split_house38(data, cfg):
    """OSM draws the tower and the low library wing as one ring; only the tower is tall."""
    b = next(b for b in data['buildings'] if b['id'] == cfg['id'])
    ring = b['footprint']
    wing = copy.deepcopy(b)
    wing.update(id=cfg['wing'], osmId=0, address=cfg['address'], footprint=[ring[i] for i in cfg['wingRing']]+cfg.get('wingExtra', []), tags={}, finishPeriods=[])
    b['footprint'] = [ring[i] for i in cfg['towerRing']]+cfg.get('towerExtra', [])
    b['finishPeriods'] = []
    data['buildings'].append(wing)
    return b, wing


def pavilion(row, refs, note):
    """Small shop of the 2000 row: body with shop windows, a coloured pitched roof."""
    w, d = row['size']
    c, s = math.cos(row['yaw']), math.sin(row['yaw'])
    x, z = row['at']
    ring = [[round(x+u*c+v*s, 3), round(z-u*s+v*c, 3)] for u, v in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
    b = reference_building(row['id'], 'Академическая площадь · торговый павильон', ring, 'kiosk', 1, 3.5, [2005], note, refs, {})
    h = House(b, 'quarter-pavilion', refs, 1, 3.5, note)
    h.palette['2025'].update(roof=('metal', row['roof']), wall=('paint', row['wall']), shop=('glass', '#6b7f86'))
    h.wall(h.edges, 'paint', row['wall'])
    for e in h.edges:
        L = h.L(e)
        h.box(e, -.2, L+.2, -.1, .45, 2.75, 3.3, 'roof')
        n = max(1, round(L/2.4))
        q = L/n
        h.pane(e, .4, q-.35, .9, 2.35, 2, .05, 'shop', rep=[{'count': n, 'ds': round(q, 4)}])
    h.porch(2, w/2, 1.8, 1.0, .3, 2.5, roof='roof', posts=None, thick=.1, apron=0)
    if row['form'] == 'hip':
        h.add('hip', 0, 'roof', s=[0, w], d=[-d, 0], y=3.3, rise=2.2, overhang=.45)
    elif row['form'] == 'peak':
        h.add('hip', 0, 'roof', s=[0, w], d=[-d, 0], y=3.3, rise=1.1, overhang=.5)
        h.drum(0, w*.62, -d/2, 3.6, 6.6, 2.1, .05, 'roof', seg=4)
    else:
        h.add('gable', 0, 'roof', s=[w*.4, w*.62], d=[-d-.2, .6], y=3.3, rise=1.1, overhang=.1)
    return h.finish('paint', row['wall'])


def apply_quarter_buildings(data, root):
    cfg = json.loads((root/OVERRIDE).read_text())
    data['evidence'].extend(json.loads((root/EVIDENCE).read_text()))
    by = {b['id'].replace('osm-way-', ''): b for b in data['buildings']}
    ev = cfg['refs']
    houses = [tower(by[k], ev['towers'], sides) for k, sides in TOWERS.items()]
    houses += [academic1(by['391339149'], ev['academic1']), academic3(by['153024267'], ev['academic3']), academic4(by['48491197'], ev['academic4']),
               kurochkina15(by['39947278'], ev['kurochkina15']), kurochkina17(by['39622049'], ev['kurochkina17']), kurochkina19(by['229435662'], ev['kurochkina19']),
               dormitory40(by['40076858'], ev['house40']), shopping42(by['40076853'], ev['house42']), house37(by['40077205'], ev['house37']), house39(by['40077053'], ev['house39'])]
    main, wing = split_house38(data, cfg['house38'])
    houses += [house38(main, ev['house38']), library(wing, ev['house38']), kindergarten(by['47514304'], ev['house23']),
               market(by['1451434237'], ev['house23a']), gymnasium(by['1151933975'], ev['letokhova'])]
    for row in cfg['datedHouses']:
        b = by[row['id']]
        for key in ('completed', 'started'):
            if key in row:
                b[key] = attr(row[key], row['refs'], row['note'])
        if 'floors' in row:
            b['floors'] = attr(row['floors'], row['refs'], row['note'])
            b['height'] = attr(row['height'], row['refs'], row['note'])
    for row in cfg['lowHouses']:
        if 'footprint' in row:
            b = reference_building(row['id'], row['address'], row['footprint'], row['kind'], row['floors'], row['height'], row['observed'], row['note'], row['refs'], {})
            data['buildings'].append(b)
        else:
            b = by[row['id']]
        h = low_house(b, 'quarter-low-'+row['key'], row['refs'], row['wall'], row['finish'], row['floors'], row['height'], row.get('trim', '#d9d6cc'), row.get('doors', 1))
        if row.get('style') == 'pharmacy':
            for e in h.edges:
                axes = h.spread(e, 3.0, 1.9)
                h.windows(e, axes, 1.7, 1.6, .8)
            h.sign(row['front'], h.L(row['front'])/2, 5.6, 3.2, 'АПТЕКА', '#2f8f4e', d=.16)
            h.porch(row['front'], h.L(row['front'])*.3, 2.6, 1.4, .75, 2.9, roof='cap', posts=None, apron=4)
        elif row.get('style') == 'station':
            for e in h.edges:
                if h.L(e) > 8:
                    h.windows(e, h.spread(e, 4.0, 2.4), 1.4, 1.2, 1.4)
        elif row.get('style') == 'annex42':  # two storeys, blue windows
            h.palette['2025'].update(blue=('glass', '#4c7ba3'), shop=('glass', '#64808a'))
            for e in h.edges:
                if h.L(e) > 20:
                    n = round((h.L(e)-2)/6)
                    q = (h.L(e)-2)/n
                    for y in ((.7, 3.4), (5.0, 7.0)):
                        h.pane(e, 1.8, 4.8, *y, 3, .06, 'blue', rep=[{'count': n, 'ds': round(q, 4)}])
                    h.box(e, 0, h.L(e), 0, .1, 4.0, 4.2, 'cap')
            e = row['front']
            h.porch(e, h.L(e)*.62, 3.6, 2.0, .45, 3.3, roof='top', leaf='shop', ramp=1, ramp_len=5, apron=4)
        elif row.get('style') == 'block42b':  # three storeys, shops below
            h.palette['2025'].update(shop=('glass', '#64808a'), awning=('paint', '#2b8f93'))
            for e in h.edges:
                n = max(1, round((h.L(e)-1.6)/4.2))
                q = (h.L(e)-1.6)/n
                for y in ((4.7, 6.3), (8.6, 10.2)):
                    h.pane(e, 1.6, q-.2, *y, 3, .05, rep=[{'count': n, 'ds': round(q, 4)}])
                h.box(e, 0, h.L(e), 0, .08, 3.6, 3.85, 'cap')
            e = row['front']
            L = h.L(e)
            h.pane(e, .8, L-.8, .7, 2.9, round(L/1.5), .06, 'shop')
            h.sign(e, L*.3, 6.4, 3.0, 'ГАСТРОНОМ', '#6b3b36', eras=[2025], d=.2)
            for s in (L*.3, L*.78):
                h.porch(e, s, 2.6, 1.1, .16, 2.85, roof='awning', thick=.08, posts=None, leaf='shop', apron=3)
        elif row.get('style') == 'cabin':  # guard hut of the car park: red roof, windows all round
            h.palette['2025'].update(red=('metal', '#a8432f'))
            for e in h.edges:
                L = h.L(e)
                h.pane(e, .8, L-.8, 1.0, 2.2, max(2, round(L/1.2)), .05)
            h.add('hip', 0, 'red', s=[0, h.L(0)], d=[-h.L(1), 0], y=h.H+.1, rise=1.3, overhang=.5)
        h.finish(row['finish'], row['wall'])
    # Garages known from the aerials get rows of metal doors instead of blank walls.
    for b in data['buildings']:
        if b['id'].startswith('new-kw-gsk-1984') or b['id'] == 'new-kw-garages-track':
            refs, note = b['presence']['evidence'] or b['floors']['evidence'], 'Ряд гаражей с металлическими воротами. Деление на боксы условное.'
            b['lowRise'] = attr({'kind': 'garage', 'wallColor': '#a9a498', 'roofColor': '#6f6a62', 'roofHeight': .12, 'pairedDoors': True}, refs, note)
        elif b['id'].startswith('new-kw-market-skid'):
            refs, note = b['floors']['evidence'], 'Торговый ряд с навесами. Число и цвет ларьков условные.'
            h = House(b, 'quarter-market-rows', refs, 1, 2.8, note)
            colours = ('#d9d9d4', '#3a6fb0', '#c9463c', '#d9d9d4', '#4c8a55')
            h.palette['2025'].update(shutter=('ribs', '#b9bdbd'), **{'a%d' % i: ('paint', c) for i, c in enumerate(colours)})
            h.wall(h.edges, 'paint', '#d5d6d1')
            for e in h.edges:
                n = int(h.L(e)//3.2)
                for i in range(n):
                    h.box(e, .3+3.2*i, 2.9+3.2*i, .02, .08, .9, 2.2, 'shutter')
                    h.box(e, .1+3.2*i, 3.2+3.2*i, 0, 1.5, 2.45, 2.55, 'a%d' % (i % 5))
            h.finish('panel', '#d5d6d1')
    for i, row in enumerate(cfg['garages']):
        (x, z), (x1, z1), depth = row['from'], row['to'], row['depth']
        L = math.dist((x, z), (x1, z1))
        ux, uz = (x1-x)/L, (z1-z)/L
        ring = [[x, z], [x1, z1], [round(x1-uz*depth, 2), round(z1+ux*depth, 2)], [round(x-uz*depth, 2), round(z+ux*depth, 2)]]
        data['buildings'].append(reference_building('quarter-garages-%d' % i, 'Металлические гаражи у грунтовой дороги', ring, 'garage', 1, 2.5, row['years'], cfg['garageNote'], row['refs'], {
            'lowRise': attr({'kind': 'garage', 'wallColor': row['wall'], 'roofColor': '#6b4a3c', 'roofHeight': .1, 'pairedDoors': True}, row['refs'], cfg['garageNote'])}))
    for row in cfg['pavilions']:
        h = pavilion(row, ev['square2005'], cfg['pavilionNote'])
        data['buildings'].append(h.b)
    houses_out = {'aprons': [(h.f, h.b['id'], a) for h in houses for a in h.aprons]}
    data['buildings'].extend(structures(cfg))
    return cfg, houses_out


def structures(cfg):
    out, refs = [], cfg['refs']
    # 2025: long flat pergola along the bus lane.
    p = cfg['pergola']
    L, w, H = p['length'], p['width'], p['height']
    parts = []
    n = round(L/5.4)
    for d in (.2, w-.2):
        parts.append(dict(kind='column', edge=2, s=.25, d=round(d, 2), top=H, r=.08, mat='post', repeat=[{'count': n+1, 'ds': round(L/n, 3)}]))
        parts.append(box(2, [0, L+.5], [d-.08, d+.08], [H, H+.22], 'post'))
    parts.append(dict(box(2, [.1, .2], [-.3, w+.3], [H+.22, H+.34], 'slat'), repeat=[{'count': int(L/.6), 'ds': .6}]))
    parts.append(box(2, [-.3, L+.8], [-.35, w+.35], [H+.34, H+.4], 'roof'))
    out.append(hosted('quarter-pergola', 'Академическая площадь · навес', p['at'], [2025], p['note'], refs['square2025'],
                      {'2025': dict(post=('metal', '#43484a'), slat=('paint', '#8b7a61'), roof=('metal', '#6f7576'))}, parts, p['yaw'], .4, .3))
    # 2005: red timber stage with a flight, a white awning, and two round tiled cabins.
    s = cfg['stage']
    W, D, T = s['size'][0], s['size'][1], 1.25
    parts = [box(0, [0, W], [-D, 0], [T-.12, T], 'deck', walk=True), box(0, [0, W], [-.1, 0], [0, .12], 'red')]
    for x in (0, W/3, 2*W/3, W-.14):
        for d in (-D, -.14):
            parts.append(box(0, [x, x+.14], [d, d+.14], [0, 3.7 if d == -D or x in (0, W-.14) else T], 'red'))
    for x in (0, W-.14):
        parts.append(box(0, [x, x+.14], [-D, 0], [T+.95, T+1.05], 'red'))
    parts.append(box(0, [0, W], [-D, -D+.1], [T+.95, T+1.05], 'red'))
    parts.append(box(0, [-.4, W+.4], [-D-.4, .5], [3.7, 3.82], 'awning'))
    parts.append(dict(kind='stairs', edge=0, axis='s', run=[-2.4, 0], across=[-2.2, -.8], top=T, steps=8, mat='red'))
    out.append(hosted('quarter-stage-2005', 'Площадь салютов · сцена', s['at'], [2005], s['note'], refs['square2005'],
                      {'2025': dict(deck=('paint', '#8d4a3a'), red=('paint', '#a63d2c'), awning=('paint', '#e3e3de'))}, parts, s['yaw'], .4, .2))
    for i, at in enumerate(s['cabins']):
        parts = [dict(kind='stack', edge=0, s=.2, d=-.2, y=[0, 2.55], r=[1.25, 1.25], mat='tile', cap='flat', segments=20, solid=True),
                 dict(kind='stack', edge=0, s=.2, d=-.2, y=[2.55, 3.75], r=[1.75, .05], mat='roof', cap='flat', segments=4),
                 box(0, [-.2, .6], [1.02, 1.12], [.05, 2.15], 'leaf')]
        out.append(hosted('quarter-cabin-2005-%d' % i, 'Площадь салютов · круглая будка', at, [2005], s['note'], refs['square2005'],
                          {'2025': dict(tile=('brick', '#9c6a5c'), roof=('metal', '#a02f33'), leaf=('paint', '#8a5a4d'))}, parts, s['yaw'], .4, .2))
    # 2025: long open-air stop bank of recycling bells and stacked slabs at the north corner.
    return out
