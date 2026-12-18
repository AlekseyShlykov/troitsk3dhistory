"""2025 extract for the north-east end of Октябрьский проспект (owner request
2026-12-18): both frontages from Окт. 17 to Академическая площадь.

Add a separate, reproducible 2025 extract without replacing the old district.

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


def main():
    config = json.loads((ROOT/'data/project.json').read_text())['expansion']
    target = ROOT/'data/raw/osm/oktyabrsky-ne-2025.json'
    if target.exists():
        print('Resume: retaining', target.name)
        return
    # The NE end (Дом быта, Октябрьский 20) is only in the Kaluzhskoe extract.
    trees = [ET.parse(ROOT/'data/raw/osm'/name).getroot() for name in ('expansion-current.osm', 'kaluzhskoe-current.osm')]
    tree = trees[0]
    nodes, ways = {}, {}
    for t in trees:
        nodes.update({n.get('id'): n for n in t.findall('node') if n.get('id') not in nodes})
        ways.update({w.get('id'): w for w in t.findall('way') if w.get('id') not in ways})
    baseline = {str(e['id']) for f in ['2025.json','expansion-2025.json','yubileynaya-2025.json','yubileynaya-east-2025.json','pushkovykh-2025.json','kaluzhskoe-2025.json'] if (ROOT/'data/raw/osm'/f).exists() for e in json.loads((ROOT/'data/raw/osm'/f).read_text())['elements']}
    client = Collector(delay=1)
    scope = config['oktyabrskyNeWgs84']
    def tags(e):return {t.get('k'):t.get('v') for t in e.findall('tag')}
    def geometry(w):return [[float(nodes[n.get('ref')].get('lon')), float(nodes[n.get('ref')].get('lat'))] for n in w.findall('nd') if n.get('ref') in nodes]
    def selected(points):
        return bool(points) and (any(inside(p, scope) for p in points) or bool(clip_line(points, scope)))
    def version(kind, e, id):
        if e is not None and e.get('timestamp','')<=STAMP:return e
        body = client.get('https://api.openstreetmap.org/api/0.6/%s/%s/history'%(kind,id), 'Official OSM version history / Oktyabrsky NE expansion', 'ODbL-1.0')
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
    candidates = [w for id,w in ways.items() if id not in baseline and any(k in tags(w) for k in ['building','highway','landuse','natural','leisure','barrier']) and selected(geometry(w))]
    for i,w in enumerate(candidates):
        resolve_way(w.get('id'))
        if i%20==0:print('Resolved %d/%d ways'%(i+1,len(candidates)),flush=True)
    for relation in tree.findall('relation'):
        if 'building' not in tags(relation):continue
        points = [p for m in relation.findall('member') if m.get('type')=='way' and m.get('ref') in ways for p in geometry(ways[m.get('ref')])]
        if not points or not inside([sum(p[i] for p in points)/len(points) for i in [0,1]],scope):continue
        old = version('relation',relation,relation.get('id'))
        if old is None:continue
        members = [dict(type=m.get('type'),ref=int(m.get('ref')),role=m.get('role','')) for m in old.findall('member')]
        for m in members:
            if m['type']=='way':resolve_way(str(m['ref']))
        result[('relation',old.get('id'))] = dict(type='relation',id=int(old.get('id')),tags=tags(old),members=members,version=int(old.get('version')),timestamp=old.get('timestamp'),evidence='osm-versions-2025')
    target.write_text(json.dumps(dict(osmSnapshotDate=STAMP,license='ODbL-1.0',scope=config,coverage='Surviving current IDs, positive mapped presence only; deleted/unmapped 2025 features not recovered.',elements=list(result.values())),ensure_ascii=False,separators=(',',':'))+'\n')
    print('Saved expansion:',len(result),'elements;',len(resolved_nodes),'nodes')


if __name__=='__main__':main()
