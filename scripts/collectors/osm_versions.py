"""Reconstruct 2025 versions of surviving local OSM ways using the official API.

Positive evidence only: this cannot recover ways deleted before the current extract.
OSM version timestamps describe the map, never physical construction dates.
"""
import json
import xml.etree.ElementTree as ET
from client import Collector, ROOT

STAMP = '2025-12-31T23:59:59Z'


def main():
    tree = ET.parse(ROOT/'data/raw/osm/map.osm').getroot()
    client = Collector(delay=1)
    nodes = {n.get('id'):n for n in tree.findall('node')}
    def version(kind, element):
        if element.get('timestamp','') <= STAMP:
            return element
        url = 'https://api.openstreetmap.org/api/0.6/%s/%s/history' % (kind,element.get('id'))
        history = ET.fromstring(client.get(url,'Official OSM version history','ODbL-1.0',timeout=30))
        eligible = [e for e in history.findall(kind) if e.get('timestamp','')<=STAMP]
        return eligible[-1] if eligible and eligible[-1].get('visible','true')!='false' else None
    resolved = {}
    elements = []
    for way in tree.findall('way'):
        tags = {t.get('k'):t.get('v') for t in way.findall('tag')}
        if not any(k in tags for k in ['building','highway','landuse','natural','leisure']):
            continue
        old = version('way',way)
        if old is None:
            continue
        geometry=[]
        for nd in old.findall('nd'):
            id = nd.get('ref')
            if id not in resolved:
                node = nodes.get(id)
                if node is None:
                    url='https://api.openstreetmap.org/api/0.6/node/%s/history' % id
                    history=ET.fromstring(client.get(url,'Official OSM node history','ODbL-1.0',timeout=30))
                    eligible=[n for n in history.findall('node') if n.get('timestamp','')<=STAMP]
                    node=eligible[-1] if eligible else None
                else:
                    node=version('node',node)
                resolved[id]=node
            node=resolved[id]
            if node is None or node.get('visible','true')=='false':
                geometry=[]
                break
            geometry.append(dict(lon=float(node.get('lon')),lat=float(node.get('lat'))))
        if not geometry:
            continue
        elements.append(dict(type='way',id=int(old.get('id')),version=int(old.get('version')),
            timestamp=old.get('timestamp'),tags={t.get('k'):t.get('v') for t in old.findall('tag')},geometry=geometry,
            evidence='osm-versions-2025'))
    result=dict(osmSnapshotDate='2025-12-31 (surviving-way versions; deleted features not recovered)',
        coverage='Current extract way IDs only. Positive mapped presence, not a complete 2025 survey.',elements=elements)
    (ROOT/'data/raw/osm/2025.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
    print('2025 versions:',len(elements),'ways,',len(resolved),'nodes')


if __name__ == '__main__':
    main()
