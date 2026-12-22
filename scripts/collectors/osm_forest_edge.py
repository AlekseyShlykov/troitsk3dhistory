"""Extract only dated vertices from the retained OSM download, without user metadata."""
import json
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
# Two outer member ways and the clearings belong to woodland relation 1639716.
# The far part of 34380020 lies outside the study area and has newer vertices.
WAYS = [430415420, 121549088, 49055862, 49055863, 49055864, 49055868, 49055869, 49055870, 514871968, 514871969,
        553210764, 553210730, 454280143, 116043297, 1023933110, 40422160, 1231934126,
        44104633, 696627305, 696627306, 696952540, 1295662817,
        1151933974, 34380020, 1318920213, 1318920015]


def main():
    directory = ROOT/'data/raw/osm'
    tree = ET.parse(directory/'expansion-current.osm')
    nodes = {n.get('id'): n for n in tree.findall('node')}
    result = {}
    for w in tree.findall('way'):
        key = int(w.get('id'))
        if key not in WAYS:
            continue
        refs = w.findall('nd')[:13 if key == 34380020 else None]
        vertices = [nodes[n.get('ref')] for n in refs]
        if any(v.get('timestamp')[:4] > '2025' for v in [w]+vertices):
            raise ValueError('Check historical versions before updating way %s' % key)
        result[str(key)] = dict(version=int(w.get('version')), timestamp=w.get('timestamp'),
                                tags={t.get('k'): t.get('v') for t in w.findall('tag')},
                                lonLat=[[float(n.get('lon')), float(n.get('lat'))] for n in vertices])
    if len(result) != len(WAYS):
        raise ValueError('Incomplete extract')
    doc = dict(license='ODbL-1.0', source='expansion-current.osm', ways=result)
    (directory/'forest-edge-2025.json').write_text(json.dumps(doc, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    main()
