"""2025 extract for the owner request of 2026-12-22: the wedge between
улица Полковника Милиции Курочкина and Большая Октябрьская улица, улица
Текстильщиков, and the Крёкшино road from Фабричная площадь north-west to
where it approaches the Desna.

Adds a separate, reproducible 2025 extract without replacing the old district.
Official OSM histories date mapping only. Unknown older physical presence must
be resolved separately in evidence/overrides, never from version timestamps.
"""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from client import Collector, ROOT

sys.path.insert(0, str(ROOT/'scripts/geospatial'))
from scope import inside, clip_line

STAMP = '2025-12-31T23:59:59Z'
BBOX = (37.2845, 55.4840, 37.3160, 55.5035)
URL = 'https://api.openstreetmap.org/api/0.6/map?bbox=%s,%s,%s,%s' % BBOX
EARLIER = ['2025.json', 'expansion-2025.json', 'yubileynaya-2025.json', 'yubileynaya-east-2025.json',
           'pushkovykh-2025.json', 'kaluzhskoe-2025.json', 'oktyabrsky-ne-2025.json']


def main():
    config = json.loads((ROOT/'data/project.json').read_text())['expansion']
    target = ROOT/'data/raw/osm/kurochkina-2025.json'
    if target.exists():
        print('Resume: retaining', target.name)
        return
    client = Collector(delay=1)
    current = ROOT/'data/raw/osm/kurochkina-current.osm'
    if not current.exists():
        current.write_bytes(client.get(URL, 'OpenStreetMap API map extract / Kurochkina–Desna expansion', 'ODbL-1.0', timeout=180))
        (ROOT/'data/raw/osm/kurochkina-current.source.json').write_text(json.dumps(dict(
            url=URL, collectedAt='2026-12-22', license='ODbL-1.0',
            note='Discovery extract for the owner-requested extension to Курочкина, Большая Октябрьская, Текстильщиков and the Крёкшино road to the Desna. Version reconstruction (≤2025-12-31) and scope filtering apply separately; never a construction-date source.'),
            ensure_ascii=False, indent=2)+'\n')
    tree = ET.parse(current).getroot()
    nodes = {n.get('id'): n for n in tree.findall('node')}
    ways = {w.get('id'): w for w in tree.findall('way')}
    baseline = {str(e['id']) for f in EARLIER if (ROOT/'data/raw/osm'/f).exists() for e in json.loads((ROOT/'data/raw/osm'/f).read_text())['elements']}
    scope = config['polygonWgs84']
    def tags(e):return {t.get('k'):t.get('v') for t in e.findall('tag')}
    def geometry(w):return [[float(nodes[n.get('ref')].get('lon')), float(nodes[n.get('ref')].get('lat'))] for n in w.findall('nd') if n.get('ref') in nodes]
    def selected(points):
        # Only the new northern part: anything wholly south of z≈1790 belongs
        # to the earlier extracts.
        return bool(points) and max(p[1] for p in points) > 55.4846 and (any(inside(p, scope) for p in points) or bool(clip_line(points, scope)))
    def version(kind, e, id):
        if e is not None and e.get('timestamp','')<=STAMP:return e
        body = client.get('https://api.openstreetmap.org/api/0.6/%s/%s/history'%(kind,id), 'Official OSM version history / Kurochkina–Desna expansion', 'ODbL-1.0')
        eligible = [n for n in ET.fromstring(body).findall(kind) if n.get('timestamp','')<=STAMP]
        return eligible[-1] if eligible and eligible[-1].get('visible','true')!='false' else None
    resolved_nodes, result = {}, {}
    def resolve_way(id):
        key = ('way',id)
        if key in result:return
        old = version('way', ways.get(id), id)
        if old is None:return
        points = []
        for nd in old.findall('nd'):
            ref = nd.get('ref')
            if ref not in resolved_nodes:resolved_nodes[ref] = version('node', nodes.get(ref), ref)
            node = resolved_nodes[ref]
            if node is None or node.get('visible','true')=='false':return
            points.append(dict(lon=float(node.get('lon')),lat=float(node.get('lat'))))
        result[key] = dict(type='way', id=int(id), version=int(old.get('version')), timestamp=old.get('timestamp'), tags=tags(old), geometry=points, evidence='osm-versions-2025')
    keys = ['building','highway','landuse','natural','leisure','barrier','amenity','waterway','man_made','power']
    candidates = [w for id,w in ways.items() if id not in baseline and any(k in tags(w) for k in keys) and selected(geometry(w))]
    for i,w in enumerate(candidates):
        resolve_way(w.get('id'))
        if i%50==0:print('Resolved %d/%d ways'%(i+1,len(candidates)),flush=True)
    for relation in tree.findall('relation'):
        if 'building' not in tags(relation):continue
        points = [p for m in relation.findall('member') if m.get('type')=='way' and m.get('ref') in ways for p in geometry(ways[m.get('ref')])]
        if not points or not inside([sum(p[i] for p in points)/len(points) for i in [0,1]],scope) or str(relation.get('id')) in baseline:continue
        old = version('relation',relation,relation.get('id'))
        if old is None:continue
        members = [dict(type=m.get('type'),ref=int(m.get('ref')),role=m.get('role','')) for m in old.findall('member')]
        for m in members:
            if m['type']=='way':resolve_way(str(m['ref']))
        result[('relation',old.get('id'))] = dict(type='relation',id=int(old.get('id')),tags=tags(old),members=members,version=int(old.get('version')),timestamp=old.get('timestamp'),evidence='osm-versions-2025')
    target.write_text(json.dumps(dict(osmSnapshotDate=STAMP,license='ODbL-1.0',scope=dict(polygonWgs84=scope,bbox=BBOX,request='2026-12-22'),coverage='Surviving current IDs, positive mapped presence only; deleted/unmapped 2025 features not recovered.',elements=list(result.values())),ensure_ascii=False,separators=(',',':'))+'\n')
    print('Saved expansion:',len(result),'elements;',len(resolved_nodes),'nodes')


if __name__=='__main__':main()
