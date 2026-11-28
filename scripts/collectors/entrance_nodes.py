"""Select existing entrance nodes from retained official OSM extracts.

No network calls or runtime edits. A node must be a member of the source
building way, predate the2025 cutoff, and match the selected footprint.
Unnumbered staircase nodes do not supply apartment/entrance numbers.
"""
import json
import math
import xml.etree.ElementTree as ET
from client import ROOT


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    buildings = {str(b['osmId']): b for b in world['buildings'] if b['tags'].get('building') in ['apartments', 'residential', 'house']}
    origin = world['meta']['origin']; degree = 6378137*math.pi/180
    local = lambda n: [round((float(n.get('lon'))-origin['lon'])*degree*math.cos(math.radians(origin['lat'])), 3), round((float(n.get('lat'))-origin['lat'])*degree, 3)]
    records = {}
    for source in sorted((ROOT/'data/raw/osm').glob('*current.osm')):
        root = ET.parse(source).getroot(); nodes = {n.get('id'): n for n in root.findall('node')}
        for way in root.findall('way'):
            building = buildings.get(way.get('id'))
            if not building: continue
            for ref in way.findall('nd'):
                n = nodes.get(ref.get('ref'))
                if n is None: continue
                tags = {t.get('k'): t.get('v') for t in n.findall('tag')}
                if tags.get('entrance') != 'staircase' or not n.get('timestamp') or n.get('timestamp') > '2025-12-31T23:59:59Z': continue
                p = local(n)
                if min(math.dist(p, q) for q in building['footprint']) > .02: continue
                records[(building['id'], n.get('id'))] = dict(building=building['id'], address=building['address'], nodeId=int(n.get('id')), version=int(n.get('version')), timestamp=n.get('timestamp'), longitude=float(n.get('lon')), latitude=float(n.get('lat')), position=p, tags=tags, source=str(source.relative_to(ROOT)), url=f"https://www.openstreetmap.org/node/{n.get('id')}/history")
    result = dict(cutoff='2025-12-31T23:59:59Z', license='ODbL-1.0', note='Positive mapped entrance locations; mapping timestamps are not construction dates. Current source ways only establish membership; positions also match the independent selected2025 footprint. Numbering/porch geometry/historical finishes require separate evidence.', nodes=sorted(records.values(), key=lambda r: (r['building'], r['nodeId'])))
    (ROOT/'data/raw/osm/entrance-nodes-2025.json').write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')
    print('Retained', len(result['nodes']), 'entrance nodes in', len({r['building'] for r in result['nodes']}), 'residential buildings')


if __name__ == '__main__': main()
