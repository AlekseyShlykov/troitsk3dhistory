"""Road paint from the panorama review (2025; 2010 stands for 2005) and OSM crossings.

Inputs
  data/processed/evidence/road-marking-review.json: per sample route id, year
    (2025 or 2010), centre ('none'|'dashed'|'solid'|'double'), edges (bool),
    zebra (bool) as seen looking along the road.
  data/raw/osm/*.osm: highway=crossing nodes (marked/zebra/traffic_signals/
    uncontrolled) on vehicle roads.
Per route and era the most common centre label wins; edge lines when at least
half of the samples show them. Crossings: 2025 from OSM; 2005 only where a 2010
sample on the same road within 80 m shows a zebra. 1985 gets no reviewed paint
(no dated evidence); the earlier procedural Solnechnaya centre dashes remain there. Writes data/overrides/road-markings.json.
"""
import collections
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
O = (37.2921, 55.4686)
R = 6378137*math.pi/180
C = R*math.cos(math.radians(O[1]))
VEH = {'trunk', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'}
OSM = ['map.osm', 'expansion-current.osm', 'pushkovykh-current.osm', 'kaluzhskoe-current.osm', 'plaza-borders-current.osm', 'hockey-current.osm']


def _seg(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t), t


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    review = json.loads((ROOT/'data/processed/evidence/road-marking-review.json').read_text())['samples']
    routes = {r['id']: r for r in world['roads'] if r['kind'] in VEH}
    markings = []
    for year, era in (('2025', 2025), ('2010', 2005)):
        by = collections.defaultdict(list)
        for s in review:
            if s['year'] == year and s['route'] in routes:
                by[s['route']].append(s)
        for rid, ss in sorted(by.items()):
            centre = collections.Counter(s['centre'] for s in ss).most_common(1)[0][0]
            edges = sum(1 for s in ss if s['edges']) >= len(ss)/2
            if centre == 'none' and not edges:
                continue
            markings.append({'route': rid, 'from': era, 'to': era, 'center': centre, 'edges': edges, 'confidence': 'inferred',
                             'evidence': ['road-marking-panoramas-2026'],
                             'note': f'Paint seen in {len(ss)} {year} panorama view(s) along the road' + (' (2010 stands for 2005)' if year == '2010' else '') + '; dash rhythm and line offsets are the generic standard, not measured.'})
    # Unsampled segments of a named main street take that street's most common paint in the same era.
    for era in (2025, 2005):
        done = {m['route'] for m in markings if m['from'] == era}
        by_name = collections.defaultdict(list)
        for m in markings:
            if m['from'] == era and routes[m['route']].get('name'):
                by_name[routes[m['route']]['name']].append((m['center'], m['edges']))
        for r in routes.values():
            name = r.get('name')
            if r['id'] in done or not name or name not in by_name or r['kind'] not in ('trunk', 'secondary', 'tertiary') or not any(p['year'] == era for p in r.get('periods') or []):
                continue
            centre, edges = collections.Counter(by_name[name]).most_common(1)[0][0]
            markings.append({'route': r['id'], 'from': era, 'to': era, 'center': centre, 'edges': edges, 'confidence': 'inferred', 'evidence': ['road-marking-panoramas-2026'],
                             'note': f'No own panorama sample; takes the most common reviewed paint of {name} in {era}.'})
    zebra2010 = [s for s in review if s['year'] == '2010' and s['zebra']]
    crossings, seen = [], set()
    for name in OSM:
        f = ROOT/'data/raw/osm'/name
        if not f.exists():
            continue
        for n in ET.parse(f).getroot().findall('node'):
            t = {x.attrib['k']: x.attrib['v'] for x in n.findall('tag')}
            if t.get('highway') != 'crossing' or n.attrib['id'] in seen:
                continue
            if t.get('crossing') in ('no', 'unmarked', 'informal') or t.get('crossing:markings') == 'no':
                continue
            seen.add(n.attrib['id'])
            p = ((float(n.attrib['lon'])-O[0])*C, (float(n.attrib['lat'])-O[1])*R)
            best = None
            for r in routes.values():
                for a, b in zip(r['points'], r['points'][1:]):
                    d, _ = _seg(p, a, b)
                    if d < 1.5 and (best is None or d < best[0]):
                        best = (d, r, a, b)
            if not best:
                continue
            _, r, a, b = best
            yaw = math.atan2(b[0]-a[0], b[1]-a[1])
            years = [2025]
            if any(z['route'] == r['id'] and math.dist(z['point'], p) < 80 for z in zebra2010):
                years.insert(0, 2005)
            crossings.append({'id': 'crossing-'+n.attrib['id'], 'position': [round(p[0], 3), round(p[1], 3)], 'yaw': round(yaw, 4), 'length': r['width'],
                              'from': years[0], 'to': 2025, 'confidence': 'inferred', 'evidence': ['osm-versions-2025'] + (['road-marking-panoramas-2026'] if 2005 in years else []),
                              'note': 'Marked pedestrian crossing mapped in OSM; zebra geometry is the generic standard.' + (' Zebra also seen in the 2010 view (2010 stands for 2005).' if 2005 in years else '')})
    (ROOT/'data/overrides/road-markings.json').write_text(json.dumps({'note': 'Road paint from 2025/2010 panorama review and OSM crossings (scripts/generators/road_markings.py). 1985 keeps only the earlier procedural Solnechnaya centre dashes.', 'markings': markings, 'crossings': crossings}, ensure_ascii=False, indent=1)+'\n')
    print(len(markings), 'route markings', collections.Counter((m['from'], m['center'], m['edges']) for m in markings), len(crossings), 'crossings', sum(c['from'] == 2005 for c in crossings), 'from 2005')


if __name__ == '__main__':
    main()
