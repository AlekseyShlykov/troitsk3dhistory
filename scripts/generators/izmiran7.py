"""Trees on the ИЗМИРАН ground at Юбилейная 7 (owner 2026-12-31: "add more trees, by the photographs").

The whole fenced ground is an old mixed wood. Only the two-storey house, its front lawn and the drive
from the gate are open.

* 1975 and 1985: PastVu 660139 and 1323939 show tall birches and spruces behind the street fence. In 1985
  a strip about 12 m deep between the gate and the Школьная corner is still open grass.
* 2010-2025: Yandex panoramas along the street and the Esri aerials of 2014-2025: closed canopy from
  fence to fence, birches and spruces up to the bars.

The outline of the wood is seen; single trunks, species and heights are generated from a fixed seed.
Run from the repository root; writes data/overrides/izmiran7.json.
"""
import json
import math
import random
from pathlib import Path

import numpy as np

from gap_forest import _trace
from walkable_area import Grid

ROOT = Path(__file__).resolve().parents[2]
PREFIX = 'izmiran7-'
EV = {1985: ['owner-izmiran7-trees-2026-12-31', 'izmiran7-photographs-1975-1985'],
      2005: ['owner-izmiran7-trees-2026-12-31', 'izmiran7-photographs-1975-1985', 'izmiran7-panoramas-2010-2025'],
      2025: ['owner-izmiran7-trees-2026-12-31', 'izmiran7-panoramas-2010-2025']}
FENCE = [(393.645, 679.394), (513.943, 577.08), (497.41, 556.943), (397.21, 439.968), (314.704, 474.755), (374.853, 630.113)]
# House with 4 m around it, the lawn to the street fence, the yard by the porch and the drive from the gate at (464.5, 619.5).
YARD = [(435.8, 645.0), (462.0, 623.0), (469.5, 616.5), (456.0, 599.5), (443.1, 594.6), (435.1, 596.0), (412.9, 614.2)]
OPEN_1985 = [(469.5, 616.5), (516.0, 577.5), (506.0, 567.6), (460.7, 605.9)]
CANOPY = {1985: {'spruce': .35, 'height': 1.8}, 2005: {'spruce': .35, 'height': 1.9}, 2025: {'spruce': .35, 'height': 2.0}}
# In front of the house stand a clump of birches and a broad-leaved tree (panorama of 2010).
FRONT = [((447.3, 631.4), 'birch', 15.), ((446.2, 630.6), 'birch', 14.), ((448.4, 630.2), 'birch', 13.), ((443.2, 635.4), 'broadleaf', 13.)]
NOTE = {1985: 'Старый смешанный лес за оградой института: высокие берёзы и ели видны на снимках 1975 и 1985 годов. Полоса у ограды к Школьной улице в 1985 году ещё открыта. Граница примерная.',
        2005: 'Старый смешанный лес за оградой института: он есть на снимках 1975 и 1985 годов и на панораме 2010 года. Граница примерная.',
        2025: 'Лес занимает всю площадку от ограды до ограды: панорамы и аэроснимки 2010–2025 годов. Открыты только корпус, двор и проезд.'}


class Area:
    """A set of one-metre cells: outlines are added and cut out on it."""
    def __init__(self, ring=None, pad=0.0, mask=None):
        self.grid = Grid([300, 425, 530, 695], 1.0)
        if ring:
            self.grid.polygon([list(p) for p in ring], pad)
        if mask is not None:
            self.grid.mask[:] = mask
        self.mask = self.grid.mask.copy()

    def __and__(self, other):
        return Area(mask=self.mask & other.mask)

    def __sub__(self, other):
        return Area(mask=self.mask & ~other.mask)

    def contains(self, x, z):
        i, j = int(x-self.grid.x0), int(z-self.grid.z0)
        return 0 <= i < self.grid.nx and 0 <= j < self.grid.nz and bool(self.mask[j, i])

    def rings(self):
        self.grid.mask[:] = self.mask
        return _trace(self.grid, self.mask, 1.3, 60)

    hectares = property(lambda self: float(np.count_nonzero(self.mask))/1e4)


def scatter(area, step, seed, taken, year, start, mix, tall):
    """Trunks on a jittered grid, clear of the ones that are known already."""
    rnd, rows = random.Random(seed), []
    x0, z0, x1, z1 = 300, 425, 530, 695
    for i in range(int((x1-x0)/step)+1):
        for j in range(int((z1-z0)/step)+1):
            x, z = x0+(i+.5+rnd.uniform(-.38, .38))*step, z0+(j+.5+rnd.uniform(-.38, .38))*step
            pick, h = rnd.random(), rnd.uniform(*tall)
            if not area.contains(x, z) or any(math.hypot(x-a, z-b) < 3.2 for a, b in taken):
                continue
            species = next(s for s, share in mix if pick < share)
            taken.append((x, z))
            rows.append(tree(start+len(rows), year, (x, z), species, h))
    return rows


def tree(n, year, at, species, h):
    return {'id': f'{PREFIX}tree-{n}-{year}', 'position': [round(at[0], 2), round(at[1], 2)], 'height': round(h, 1), 'species': species,
            'crownRadius': round(h*{'birch': .16, 'spruce': .14, 'broadleaf': .2}[species], 2), 'from': year, 'to': year,
            'confidence': 'inferred', 'evidence': EV[year], 'note': 'Дерево старого леса у института; место ствола, порода и высота подобраны по виду, это не съёмка.'}


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    land, trees = [], []
    for k, year in enumerate((1985, 2005, 2025)):
        rim = Area()
        rim.grid.line([list(p) for p in FENCE+FENCE[:1]], 1.2)
        wood = Area(FENCE)-Area(mask=rim.grid.mask)-Area(YARD)
        if year == 1985:
            wood = wood-Area(OPEN_1985)
        for n, ring in enumerate(sorted(wood.rings(), key=len, reverse=True)):
            land.append({'id': f'{PREFIX}wood-{year}-{n}', 'kind': 'wood', 'stand': 'mature', 'canopy': CANOPY[year],
                         'points': [[round(float(x), 2), round(float(z), 2)] for x, z in ring],
                         'periods': [{'year': year, 'confidence': 'inferred', 'evidence': EV[year], 'note': NOTE[year]}]})
        taken = [tuple(t['position']) for t in world['environment']['trees']
                 if not t['id'].startswith(PREFIX) and t.get('from', 0) <= year <= t.get('to', 9999) and 290 < t['position'][0] < 540 and 415 < t['position'][1] < 705]
        rows = [tree(n, year, *f) for n, f in enumerate(FRONT)]
        taken += [f[0] for f in FRONT]
        # Dense along the street, where the wood is seen from outside, then the rest of it.
        a, b = FENCE[0], FENCE[1]
        street = wood & Area([a, b, (b[0]-9.1, b[1]-10.7), (a[0]-9.1, a[1]-10.7)])
        rows += scatter(street, 5., 100+k, taken, year, len(rows), (('birch', .5), ('spruce', .75), ('broadleaf', 1.)), (11., 17.))
        rows += scatter(wood-street, 8.5, 200+k, taken, year, len(rows), (('spruce', .4), ('birch', .75), ('broadleaf', 1.)), (13., 20.))
        trees += rows
        print(year, 'wood ha %.2f of %.2f' % (wood.hectares, Area(FENCE).hectares), 'separate trees', len(rows))
    out = {'note': 'Лес на площадке ИЗМИРАН, Юбилейная 7 (scripts/generators/izmiran7.py).', 'land': land, 'trees': trees}
    (ROOT/'data/overrides/izmiran7.json').write_text(json.dumps(out, ensure_ascii=False, indent=1)+'\n')


if __name__ == '__main__':
    main()
