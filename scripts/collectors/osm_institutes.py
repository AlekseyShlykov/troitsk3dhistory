"""2025 extract for the owner request of 2026-12-24: Физическая, Научная and Академика
Черенкова, the grounds of ФИАН, ИЯИ and the Institute of Spectroscopy, Калужское шоссе
along ФИАН, and the forest between Октябрьский проспект and the ski lodge.

Works from the stored *-current.osm extracts listed in SOURCES; the network is used only
for the history of elements edited after 2025. OSM histories date mapping only, never construction.
"""
import json
import sys
import xml.etree.ElementTree as ET
from client import Collector, ROOT

sys.path.insert(0, str(ROOT/'scripts/geospatial'))
from scope import inside, clip_line

STAMP = '2025-12-31T23:59:59Z'
KEYS = ['building', 'highway', 'landuse', 'natural', 'leisure', 'barrier', 'amenity', 'waterway', 'man_made', 'power']
EARLIER = ['mkr-v-fabrika-2025.json', '2025.json', 'expansion-2025.json', 'yubileynaya-2025.json', 'yubileynaya-east-2025.json', 'pushkovykh-2025.json',
           'kaluzhskoe-2025.json', 'oktyabrsky-ne-2025.json', 'kurochkina-2025.json', 'mkr-v-west-2025.json']

SOURCES = ['map.osm', 'expansion-current.osm', 'pushkovykh-current.osm', 'kurochkina-current.osm', 'kaluzhskoe-current.osm',
           'ski-north-current.osm', 'ski-forest-current.osm', 'kaluzhskoe-south-current.osm', 'institutes-current.osm']


def main():
    folder = ROOT/'data/raw/osm'
    scope = json.loads((ROOT/'data/project.json').read_text())['expansion']['polygonWgs84']
    target = folder/'institutes-2025.json'
    if target.exists():
        print('Resume: retaining', target.name)
        return
    client = Collector(delay=1)
    nodes, ways = {}, {}
    for name in SOURCES:
        tree = ET.parse(folder/name).getroot()
        nodes.update({n.get('id'): n for n in tree.findall('node')})
        ways.update({w.get('id'): w for w in tree.findall('way')})
    known = {str(e['id']) for f in EARLIER for e in json.loads((folder/f).read_text())['elements']}

    def tags(e):
        return {t.get('k'): t.get('v') for t in e.findall('tag')}

    def geometry(w):
        return [[float(nodes[n.get('ref')].get('lon')), float(nodes[n.get('ref')].get('lat'))] for n in w.findall('nd') if n.get('ref') in nodes]

    def version(kind, e, key):
        if e is not None and e.get('timestamp', '') <= STAMP:
            return e
        body = client.get('https://api.openstreetmap.org/api/0.6/%s/%s/history' % (kind, key), 'Official OSM version history / институты и лес', 'ODbL-1.0')
        old = [n for n in ET.fromstring(body).findall(kind) if n.get('timestamp', '') <= STAMP]
        return old[-1] if old and old[-1].get('visible', 'true') != 'false' else None

    resolved, result = {}, {}

    def resolve(key):
        old = version('way', ways.get(key), key)
        if old is None:
            return
        points = []
        for nd in old.findall('nd'):
            ref = nd.get('ref')
            if ref not in resolved:
                resolved[ref] = version('node', nodes.get(ref), ref)
            if resolved[ref] is None:
                return
            points.append(dict(lon=float(resolved[ref].get('lon')), lat=float(resolved[ref].get('lat'))))
        result[key] = dict(type='way', id=int(key), version=int(old.get('version')), timestamp=old.get('timestamp'), tags=tags(old), geometry=points, evidence='osm-versions-2025')

    for key, w in sorted(ways.items(), key=lambda i: int(i[0])):
        if key in known or not any(k in tags(w) for k in KEYS):
            continue
        points = geometry(w)
        if points and (any(inside(p, scope) for p in points) or clip_line(points, scope)):
            resolve(key)
    target.write_text(json.dumps(dict(osmSnapshotDate=STAMP, license='ODbL-1.0', scope=dict(polygonWgs84=scope, request='2026-12-24'),
                                      coverage='Surviving current IDs, positive mapped presence only; deleted/unmapped 2025 features not recovered.',
                                      elements=list(result.values())), ensure_ascii=False, separators=(',', ':'))+'\n')
    print('Saved:', len(result), 'elements;', len(resolved), 'nodes')


if __name__ == '__main__':
    main()
