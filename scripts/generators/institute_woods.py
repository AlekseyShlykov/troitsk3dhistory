"""Woods of the institute grounds before 2025: the owner's correction of 25 December 2026.

"There do not seem to be enough woods there in those years, the ones that stand in 2025. And the
earlier, the more woods there should be." Inside the three grounds every wood of 2025 therefore also
stands in 2005, and every wood of 2005 in 1985, each time with a slightly wider edge. What a year
is known to have had instead stays open: its houses, yards, car parks, garden plots, ponds, sports
grounds and fences (the 1984 satellite photograph and the image of 2004-2007 were read for those).
Roads need no gap here, trees keep clear of them anyway. The outlines are an inference, not a survey.
"""
import json

import numpy as np

from chronology import stage_at, state_at
from gap_forest import _trace
from walkable_area import Grid, _shift_or

NOTE = {2005: 'Лес, который стоит здесь и в 2025 году, с немного более широкой кромкой: уточнение автора проекта, на снимке 2004–2007 годов часть этих деревьев ещё молодая. Граница предположительная.',
        1985: 'Лес, который стоит здесь и позже, с более широкой кромкой: уточнение автора проекта. Огороды, стройки и поляны снимка 1984 года оставлены открытыми. Граница предположительная.'}


def _in(item, year):
    if item.get('periods') is not None:
        return next((p for p in item['periods'] if p['year'] == year), None)
    return item if item.get('from', year) <= year <= item.get('to', year) else None


def apply_institute_woods(data, root):
    path = root/'data/overrides/institute-woods-2026-12-25.json'
    if not path.exists():
        return None
    spec = json.loads(path.read_text())
    env, cell, clear = data['environment'], spec['cell'], spec['clear']
    data['evidence'].append(dict(
        id=spec['evidence'][0], title='Леса на территориях институтов в 1985 и 2005 годах', url='', kind='resident account',
        notes=spec['note'], status='reviewed', license='Уточнение автора проекта. Без публикации снимков.', accessed='2026-12-25'))
    report = {}
    for key, ground in spec['territories'].items():
        xs, zs = zip(*ground['points'])
        g = Grid([min(xs)-30, min(zs)-30, max(xs)+30, max(zs)+30], cell)

        def raster(rings, pad=0.0):
            g.mask[:] = False
            for r in rings:
                g.polygon([list(p) for p in r], pad)
            return g.mask.copy()

        def woods(year):
            total = np.zeros_like(g.mask)
            for l in data['land']:
                if l['kind'] in ('wood', 'forest') and len(l['points']) > 2 and _in(l, year):
                    one = raster([l['points']])
                    if l.get('holes'):
                        one &= ~raster([h for h in l['holes'] if len(h) > 2])
                    total |= one
            return total

        def taken(year):
            houses = [(state_at(b, year) or {}).get('geometry', b['footprint']) for b in data['buildings'] if stage_at(b, year) != 'absent']
            places = [s['points'] for kind in ('spaces', 'parkingAreas', 'sports', 'courts', 'water') for s in env.get(kind, [])
                      if len(s.get('points') or []) > 2 and _in(s, year)]
            lawns = [l['points'] for l in data['land'] if l['kind'] in ('grass', 'water', 'pitch') and len(l['points']) > 2 and _in(l, year)]
            g.mask[:] = False
            for f in env['fences']:
                if _in(f, year):
                    g.line([list(p) for p in f['points']], clear['fence'])
            fences = g.mask.copy()
            return raster(houses, clear['building']) | raster(places, clear['place']) | raster(lawns) | fences

        inside = raster([ground['points']])
        later = woods(2025) & inside
        area = {2025: later.sum()}
        for year in (2005, 1985):
            r = spec['margin'][str(year)]/cell
            n = int(np.ceil(r))
            disk = [(j, i) for j in range(-n, n+1) for i in range(-n, n+1) if i*i+j*j <= r*r]
            own = woods(year)
            grown = _shift_or(later | own, disk) & inside
            new = grown & ~own & ~taken(year)
            for n, ring in enumerate(_trace(g, new, 2.6, spec['minimumArea'])):
                data['land'].append(dict(
                    id='institute-wood-%s-%d-%d' % (key, year, n), kind='wood', points=ring,
                    periods=[dict(year=year, confidence='inferred', evidence=spec['evidence'], note=ground['name']+': '+NOTE[year])]))
            later = (own | new) & inside
            area[year] = later.sum()
        report[key] = {y: round(float(n)*cell*cell/1e4, 1) for y, n in sorted(area.items())}
    return report
