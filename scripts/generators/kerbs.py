"""Edges of hard-surfaced ways: the owner's rule of 25 December 2026.

"Every road, for people and for cars, has kerbs along its edges in each of the eras. Look at
photographs for what they are like. Dirt roads have none." This runs last, over what every other pass
has made, and only where a hard way has no edge yet:

* a street or drive gets the raised concrete stone of the town (photographs of 1975-1979, 1998, 2012
  and 2025 show it: about 14 cm above the asphalt), lower along yard drives;
* where photographs or panoramas were read as "no raised kerb" (the highway of 1985 and 2005 with its
  gravel shoulders, forest roads, slab roads inside the institutes), the stone lies almost level with
  the asphalt. The stone itself is the owner's rule there, not an observation, and the note says so;
* ways of earth, gravel or sand lose any edge they had;
* helper lines that only carry road paint stay without one.

A way with a stone on one side only gets the other one too, unless a house wall stands there.
"""
import copy
import math

from chronology import stage_at, state_at

LOOSE = {'dirt', 'earth', 'ground', 'unpaved', 'mud', 'gravel', 'fine_gravel', 'sand', 'grass', 'compacted'}
WALKS = {'footway', 'path', 'cycleway', 'pedestrian', 'bridleway'}
STREETS = {'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street',
           'trunk_link', 'secondary_link', 'tertiary_link'}
BOTH = ['left', 'right']
# `kerbsYield`: no stone where the asphalt goes on beyond it, between two lanes or along a car park.
# With the name of a side it holds for that side only.
STREET = dict(lift=.035, kerbSides=BOTH, kerbWidth=.18, kerbLift=.17, vergeWidth=2.2, vergeLift=.15, vergeBlend=2, kerbsYield=True)
DRIVE = dict(lift=.035, kerbSides=BOTH, kerbWidth=.15, kerbLift=.14, vergeWidth=1.2, vergeLift=.12, vergeBlend=1.5, kerbsYield=True)
FLUSH = dict(lift=.035, kerbSides=BOTH, kerbWidth=.16, kerbLift=.065, vergeWidth=0, vergeBlend=0, kerbsYield=True)
WALK = dict(lift=.055, kerbSides=BOTH, kerbWidth=.16, kerbLift=.09, vergeWidth=.7, vergeLift=.055, vergeBlend=1.25)
SOURCE = 'kerbs-owner-2026-12-25'
NOTES = {'other': 'Бордюр со второй стороны показан по правилу автора проекта.',
         'raised': 'Бордюр показан по правилу автора проекта для дорог с твёрдым покрытием; высота оценена по снимкам соседних улиц.',
         'flush': 'Поднятого бордюра на снимках нет: по правилу автора проекта край отмечен камнем почти вровень с асфальтом.'}


def is_loose(way, period):
    surface = period.get('surface') or way.get('surface')
    # A forest or field track of unknown surface is taken for what tracks are.
    return surface in LOOSE or (not surface and way['kind'] in ('path', 'track'))


def is_helper(way, period):
    """Lines laid only to carry road paint: they have no paving of their own to edge."""
    return (period.get('width') or way['width']) < .8 or 'без своего покрытия' in period.get('note', '')


def walls_beside(way, period, side, houses):
    """Share of the edge that has a house wall right behind it."""
    points = period.get('points') or way['points']
    reach = (period.get('width') or way['width'])/2+.45
    hit = total = 0
    for (ax, az), (bx, bz) in zip(points, points[1:]):
        length = math.hypot(bx-ax, bz-az)
        for k in range(max(1, int(length/2))):
            t = (k+.5)/max(1, int(length/2))
            nx, nz = -(bz-az)/(length or 1), (bx-ax)/(length or 1)
            sign = 1 if side == 'left' else -1
            x, z = ax+(bx-ax)*t+nx*reach*sign, az+(bz-az)*t+nz*reach*sign
            total += 1
            hit += any(b[0] <= x <= b[2] and b[1] <= z <= b[3] and inside(x, z, ring) for b, ring in houses)
    return hit/max(1, total)


def inside(x, z, ring):
    odd = False
    for (ax, az), (bx, bz) in zip(ring, ring[-1:]+ring[:-1]):
        if (az > z) != (bz > z) and x < (bx-ax)*(z-az)/(bz-az)+ax:
            odd = not odd
    return odd


def apply_kerbs(data, reviewed=frozenset()):
    """`reviewed`: (way, year) pairs whose bare edges were read from photographs."""
    data['evidence'].append(dict(
        id=SOURCE, title='Бордюры у всех дорог с твёрдым покрытием', url='', kind='resident account',
        notes='Уточнение автора проекта: у пешеходных и автомобильных дорог во все эпохи есть бордюры, у грунтовых их нет. '
              'Высота камня принята по снимкам 1975–1979, 1998 и 2012 годов и панорамам 2025 года, отдельно не измерялась.',
        status='reviewed', license='Уточнение автора проекта. Без публикации снимков.', accessed='2026-12-25'))
    counts, houses = {}, {}
    for year in (1985, 2005, 2025):
        rings = [(state_at(b, year) or {}).get('geometry', b['footprint']) for b in data['buildings'] if stage_at(b, year) != 'absent']
        houses[year] = [((min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r)), r) for r in rings]
    for way in data['roads']+data['environment']['paths']:
        for period in way.get('periods', []):
            section = period.get('crossSection') or way.get('crossSection') or {}
            loose = is_loose(way, period)
            if loose:
                if section.get('kerbSides'):
                    period['crossSection'] = dict(lift=.022, kerbSides=[])
                    counts['dirt'] = counts.get('dirt', 0)+1
                if not (period.get('surface') or way.get('surface')) and way['kind'] == 'track':
                    period['surface'] = 'dirt'
                continue
            if len(section.get('kerbSides') or []) == 1 and way['kind'] != 'steps' and not is_helper(way, period):
                missing = 'left' if section['kerbSides'] == ['right'] else 'right'
                if walls_beside(way, period, missing, houses[period['year']]) < .5:
                    period['crossSection'] = {**copy.deepcopy(section), 'kerbSides': list(BOTH), 'kerbsYield': missing}
                    period['evidence'] = list(dict.fromkeys(period.get('evidence', [])+[SOURCE]))
                    period['note'] = (period.get('note', '')+' '+NOTES['other']).strip()
                    counts['%s second side' % period['year']] = counts.get('%s second side' % period['year'], 0)+1
                    continue
            if section.get('kerbSides') or way['kind'] == 'steps' or is_helper(way, period):
                continue
            if way['kind'] in WALKS:
                kind, profile = 'raised', WALK
            else:
                # The auxiliary lanes of 2025 have the kerb of the street they widen.
                bare = (way['id'], period['year']) in reviewed and not (period['year'] == 2025 and way['kind'] in STREETS)
                kind = 'flush' if bare else 'raised'
                profile = FLUSH if bare else STREET if way['kind'] in STREETS else DRIVE
            # The level of the asphalt and a tapered end belong to the way.
            kept = {k: section[k] for k in ('endLift', 'endKerbLift', 'taperLength', 'flare') if k in section}
            period['crossSection'] = {**copy.deepcopy(profile), **kept}
            period['evidence'] = list(dict.fromkeys(period.get('evidence', [])+[SOURCE]))
            period['note'] = (period.get('note', '')+' '+NOTES[kind]).strip()
            key = '%s %s' % (period['year'], kind)
            counts[key] = counts.get(key, 0)+1
    return counts
