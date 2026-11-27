"""Resolve the large woodland multipolygon omitted by way-only map import."""
import json
import xml.etree.ElementTree as ET
from client import Collector, ROOT
import sys
sys.path.insert(0,str(ROOT/'scripts/geospatial'))
from build import local

STAMP='2025-12-31T23:59:59Z'


def main():
    client=Collector(delay=1)
    url='https://api.openstreetmap.org/api/0.6/relation/1639716/full'
    root=ET.fromstring(client.get(url,'OSM woodland multipolygon 1639716','ODbL-1.0',timeout=60))
    def at(kind,e):
        if e.get('timestamp','')<=STAMP:
            return e
        h=ET.fromstring(client.get('https://api.openstreetmap.org/api/0.6/%s/%s/history'%(kind,e.get('id')),'OSM woodland version history','ODbL-1.0',timeout=30))
        before=[v for v in h.findall(kind) if v.get('timestamp','')<=STAMP]
        if not before or before[-1].get('visible','true')=='false':
            raise RuntimeError('No 2025 version for '+kind+e.get('id'))
        return before[-1]
    rel=at('relation',next(e for e in root.findall('relation') if e.get('id')=='1639716'))
    ways={e.get('id'):e for e in root.findall('way')}
    nodes={e.get('id'):e for e in root.findall('node')}
    resolved={}
    def node(id):
        if id not in resolved:
            if id not in nodes:
                h=ET.fromstring(client.get('https://api.openstreetmap.org/api/0.6/node/%s/history'%id,'OSM woodland node history','ODbL-1.0'))
                candidates=[e for e in h.findall('node') if e.get('timestamp','')<=STAMP]
                if not candidates:raise RuntimeError('Missing old boundary node')
                n=candidates[-1]
            else:n=at('node',nodes[id])
            resolved[id]=local(float(n.get('lon')),float(n.get('lat')))
        return resolved[id]
    rings={}
    for role in ['outer','inner']:
        parts=[]
        for m in rel.findall('member'):
            if m.get('role')!=role or m.get('type')!='way':continue
            id=m.get('ref')
            if id not in ways:
                full=ET.fromstring(client.get('https://api.openstreetmap.org/api/0.6/way/%s/full'%id,'OSM woodland member way','ODbL-1.0'))
                ways.update({w.get('id'):w for w in full.findall('way')});nodes.update({n.get('id'):n for n in full.findall('node')})
            old=at('way',ways[id]);parts.append([n.get('ref') for n in old.findall('nd')])
        assembled=[]
        while parts:
            ring=parts.pop()
            while ring[0]!=ring[-1]:
                for i,part in enumerate(parts):
                    if ring[-1]==part[0]:ring+=part[1:];parts.pop(i);break
                    if ring[-1]==part[-1]:ring+=part[-2::-1];parts.pop(i);break
                    if ring[0]==part[-1]:ring=part[:-1]+ring;parts.pop(i);break
                    if ring[0]==part[0]:ring=part[:0:-1]+ring;parts.pop(i);break
                else:raise RuntimeError('Unclosed '+role+' woodland ring')
            assembled.append([node(n) for n in ring])
        rings[role]=assembled
    result=dict(relation=1639716,date=STAMP,source=url,license='ODbL-1.0',rings=rings,
        note='Complete selected historical relation/way/node versions; presence according to OSM mapping, not a ground survey. Stored in project-local metres.')
    (ROOT/'data/raw/osm/woodland-2025.json').write_text(json.dumps(result,separators=(',',':')))
    print('Woodland',len(rings['outer']),'outer rings,',len(rings['inner']),'holes,',len(resolved),'dated nodes',flush=True)


if __name__=='__main__':main()
