"""2025 extract of the forest between микрорайон «В» and the older southern map
(owner request of 2026-12-22, evening).

Woodland multipolygons are fetched whole (relation/ID/full), then every way and
node is resolved to its last version on or before 2025-12-31. Trails come from
the retained map downloads (kurochkina-current.osm, expansion-current.osm).
OSM histories date the mapping only, never the forest or the trails.
"""
import json
import sys
import xml.etree.ElementTree as ET
from client import Collector, ROOT

STAMP = '2025-12-31T23:59:59Z'
LON0, LAT0 = 37.2921, 55.4686
# Area of interest in game metres: x −410…470, z 1640…2730.
BOX = (-410, 1640, 470, 2730)
WOOD_RELATIONS = [1639716, 1836095, 1836096, 1836097, 1836098, 1836099, 19380989]
TRAILS = {'path', 'footway', 'track', 'cycleway', 'steps', 'pedestrian', 'bridleway', 'service'}
SOURCES = ['kurochkina-current.osm', 'expansion-current.osm']


def local(lon, lat):
    return (lon-LON0)*63080.3, (lat-LAT0)*111319.49


def main():
    target = ROOT/'data/raw/osm/gap-forest-2025.json'
    client = Collector(delay=1)
    tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
    cache = {}

    def version(kind, element, id):
        if element is not None and element.get('timestamp', '') <= STAMP:
            return element
        key = (kind, id)
        if key not in cache:
            body = client.get('https://api.openstreetmap.org/api/0.6/%s/%s/history' % (kind, id),
                              'Official OSM version history / forest between мкр В and the old map', 'ODbL-1.0')
            eligible = [n for n in ET.fromstring(body).findall(kind) if n.get('timestamp', '') <= STAMP]
            cache[key] = eligible[-1] if eligible and eligible[-1].get('visible', 'true') != 'false' else None
        return cache[key]

    ways_out, woods = {}, {}

    def resolve_way(id, way, nodes):
        old = version('way', way, id)
        if old is None:
            return None
        points = []
        for nd in old.findall('nd'):
            ref = nd.get('ref')
            node = version('node', nodes.get(ref), ref)
            if node is None:
                return None
            points.append([float(node.get('lon')), float(node.get('lat'))])
        ways_out[old.get('id')] = dict(version=int(old.get('version')), timestamp=old.get('timestamp'),
                                       tags=tags(old), lonLat=points)
        return old

    for rid in WOOD_RELATIONS:
        body = client.get('https://api.openstreetmap.org/api/0.6/relation/%d/full' % rid,
                          'OpenStreetMap API full woodland relation / forest between мкр В and the old map', 'ODbL-1.0', timeout=180)
        tree = ET.fromstring(body)
        nodes = {n.get('id'): n for n in tree.findall('node')}
        ways = {w.get('id'): w for w in tree.findall('way')}
        rel = version('relation', tree.find('relation'), str(rid))
        if rel is None or not ({'natural', 'landuse'} & set(tags(rel))):
            continue
        t = tags(rel)
        if t.get('natural') != 'wood' and t.get('landuse') != 'forest':
            continue
        members = []
        for m in rel.findall('member'):
            if m.get('type') != 'way':
                continue
            # A member missing from the current relation is fetched from history.
            resolve_way(m.get('ref'), ways.get(m.get('ref')), nodes)
            members.append(dict(way=int(m.get('ref')), role=m.get('role', '')))
        woods[str(rid)] = dict(version=int(rel.get('version')), timestamp=rel.get('timestamp'), tags=t, members=members)
        print('relation', rid, len(members), 'members', flush=True)

    world = json.loads((ROOT/'public/data/world.json').read_text())
    known = {r['id'] for r in world['roads']} | {p['id'] for p in world['environment']['paths']} | {b['id'] for b in world['buildings']} | {l['id'] for l in world['land']}
    for name in SOURCES:
        tree = ET.parse(ROOT/'data/raw/osm'/name).getroot()
        nodes = {n.get('id'): n for n in tree.findall('node')}
        for w in tree.findall('way'):
            tg = tags(w)
            if (tg.get('highway') not in TRAILS and tg.get('natural') != 'wood' and tg.get('landuse') != 'forest'
                    and 'building' not in tg and tg.get('leisure') != 'pitch'):
                continue
            if w.get('id') in ways_out or 'osm-way-'+w.get('id') in known:
                continue
            pts = [local(float(nodes[n.get('ref')].get('lon')), float(nodes[n.get('ref')].get('lat')))
                   for n in w.findall('nd') if n.get('ref') in nodes]
            if any(BOX[0] <= x <= BOX[2] and BOX[1] <= z <= BOX[3] for x, z in pts):
                resolve_way(w.get('id'), w, nodes)
    doc = dict(osmSnapshotDate=STAMP, license='ODbL-1.0', box=BOX, woods=woods,
               ways={k: ways_out[k] for k in sorted(ways_out, key=int)},
               note='Woodland relations whole; trails, standalone woods, buildings and pitches with a vertex in the box that are not yet in the world. Mapping dates only.')
    target.write_text(json.dumps(doc, ensure_ascii=False, indent=1)+'\n')
    # Elements for the regular build (buildings, highways, pitches) in the
    # format of the other 2025 extracts. Woodland stays with gap_forest.py.
    elements = [dict(type='way', id=int(k), version=w['version'], timestamp=w['timestamp'], tags=w['tags'],
                     geometry=[dict(lon=p[0], lat=p[1]) for p in w['lonLat']], evidence='osm-versions-2025')
                for k, w in doc['ways'].items()
                if 'building' in w['tags'] or w['tags'].get('highway') in TRAILS or w['tags'].get('leisure') == 'pitch']
    (ROOT/'data/raw/osm/mkr-v-west-2025.json').write_text(json.dumps(dict(
        osmSnapshotDate=STAMP, license='ODbL-1.0', box=BOX, source='osm_gap_forest.py',
        coverage='Buildings, highways and pitches between мкр В and the older map; surviving 2025 versions, mapping dates only.',
        elements=elements), ensure_ascii=False)+'\n')
    print('Saved', len(woods), 'woodland relations and', len(ways_out), 'ways;', len(elements), 'build elements')


if __name__ == '__main__':
    sys.exit(main())
