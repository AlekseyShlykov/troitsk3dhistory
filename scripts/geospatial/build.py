"""Rebuild static runtime JSON and GeoJSON from original OSM + durable overrides."""
import copy
import csv
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / 'data/project.json').read_text())
ORIGIN = CONFIG['origin']


def local(lon, lat):
    r = 6378137 * math.pi / 180
    return [round((lon-ORIGIN['lon'])*r*math.cos(ORIGIN['lat']*math.pi/180), 3), round((lat-ORIGIN['lat'])*r, 3)]


def attr(value, confidence='unknown', evidence=None, note=None):
    a = dict(value=value, confidence=confidence, evidence=evidence or [])
    if note:
        a['note'] = note
    return a


def merge(base, patch):
    result = copy.deepcopy(base)
    for key, value in patch.items():
        result[key] = merge(result.get(key, {}), value) if isinstance(value, dict) else copy.deepcopy(value)
    return result


def segment_distance(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz or 1)))
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dz)


def read_osm():
    snapshot = ROOT / 'data/raw/osm/2025.json'
    if snapshot.exists():
        content = json.loads(snapshot.read_text())
        return content['elements'], content.get('osmSnapshotDate', '2025-12-31')
    raw = ROOT / 'data/raw/osm/map.osm'
    tree = ET.parse(raw).getroot()
    nodes = {n.attrib['id']: n for n in tree.findall('node')}
    elements = []
    for w in tree.findall('way'):
        points = [nodes[n.attrib['ref']] for n in w.findall('nd') if n.attrib['ref'] in nodes]
        elements.append(dict(type='way', id=int(w.attrib['id']), tags={t.attrib['k']: t.attrib['v'] for t in w.findall('tag')}, geometry=[dict(lat=float(p.attrib['lat']), lon=float(p.attrib['lon'])) for p in points]))
    return elements, 'current extract 2026-11-27 (2025 geometry inferred)'


def main():
    elements, stamp = read_osm()
    ways = [e for e in elements if e['type'] == 'way' and len(e.get('geometry', [])) > 1]
    street = [e for e in ways if e.get('tags', {}).get('name') == CONFIG['streetName']]
    if not street:
        raise SystemExit('No Solnechnaya Street in actual source data')
    lines = [[local(p['lon'], p['lat']) for p in e['geometry']] for e in street]
    all_points = [p for line in lines for p in line]
    buffer = CONFIG['bufferMetres']
    bounds = [min(p[0] for p in all_points)-buffer, min(p[1] for p in all_points)-buffer,
              max(p[0] for p in all_points)+buffer, max(p[1] for p in all_points)+buffer]
    def distance(p):
        return min(segment_distance(p, line[i], line[i+1]) for line in lines for i in range(len(line)-1))
    buildings, roads, land = [], [], []
    overrides = json.loads((ROOT / 'data/overrides/buildings.json').read_text())['buildings']
    for e in ways:
        t = e.get('tags', {})
        points = [local(p['lon'], p['lat']) for p in e['geometry']]
        c = [sum(p[i] for p in points)/len(points) for i in (0, 1)]
        if distance(c) > CONFIG['backgroundBufferMetres']:
            continue
        id = 'osm-way-' + str(e['id'])
        if 'building' in t and len(points) > 3:
            if points[0] == points[-1]:
                points = points[:-1]
            try:
                floors = int(float(t.get('building:levels', '1' if t['building'] in ['garages', 'garage', 'service'] else '5')))
            except ValueError:
                floors = 5
            year = t.get('start_date', '')
            completed = int(year[:4]) if len(year) >= 4 and year[:4].isdigit() else None
            address = ', '.join(filter(None, [t.get('addr:street'), t.get('addr:housenumber')])) or t.get('name', 'Unidentified building')
            building = dict(id=id, osmId=e['id'], address=address, name=t.get('name'), footprint=points,
                kind=t['building'], floors=attr(floors, 'inferred' if 'building:levels' in t else 'procedural', ['osm'] if 'building:levels' in t else []),
                height=attr(float(t.get('height', str(floors*2.85+1.1)).replace(' m', '')), 'inferred' if 'height' in t else 'procedural', ['osm'] if 'height' in t else []),
                completed=attr(completed, 'inferred' if completed else 'unknown', ['osm'] if completed else []),
                started=attr(None), demolished=attr(None), series=attr(None),
                facade=attr('brick' if t.get('building:material') == 'brick' or completed and completed >= 2010 else 'panel', 'procedural'),
                presence=attr('Historic presence inferred from completion date where known; otherwise contemporary footprint carried backward with unknown confidence.', 'inferred' if completed else 'unknown', ['osm']),
                states=[], tags=t, background=distance(c)>190)
            buildings.append(merge(building, overrides.get(id, {})))
        if 'highway' in t and t['highway'] not in ['steps', 'proposed', 'construction']:
            kind = t['highway']
            widths = {'secondary': 13, 'tertiary': 9, 'residential': 6, 'service': 4, 'footway': 1.8, 'path': 1.2, 'cycleway': 2, 'pedestrian': 5}
            try:
                width = float(t.get('width', str(widths.get(kind, 4))))
            except ValueError:
                width = widths.get(kind, 4)
            roads.append(dict(id=id, name=t.get('name', ''), kind=kind, width=width, points=points, surface=t.get('surface')))
        if 'landuse' in t or 'natural' in t or 'leisure' in t:
            land.append(dict(id=id, kind=t.get('landuse', t.get('natural', t.get('leisure'))), points=points))
    # Real street midpoint on the eastern sidewalk, facing along the street to the north.
    line = max(lines, key=len)
    middle = min(line, key=lambda p: abs(p[1]+40))
    spawn = [middle[0]+10.3, middle[1]]
    data = dict(meta=dict(name=CONFIG['name'], streetName=CONFIG['streetName'], origin=ORIGIN, bounds=bounds,
        spawn=spawn, heading=CONFIG['heading'], osmSnapshot=stamp, seed=CONFIG['seed'], limitations=[
            'Historical surfaces, facade details, vehicle placement, vegetation and street furniture are procedural.',
            'Synthetic gentle relief; no measured elevation data yet.',
            'Unknown-age buildings use contemporary geometry with unknown historical presence.',
            'Construction stages in 1985 for houses 10 and 12 are unknown; they are omitted rather than invented.',
            'Current OSM baseline is not a verified 2025 survey.' if '2026' in stamp else 'OSM snapshot describes mapping, not historical construction.'
        ]), buildings=buildings, roads=roads, land=land,
        environment=json.loads((ROOT / 'data/overrides/environment.json').read_text()),
        evidence=json.loads((ROOT / 'data/processed/evidence/sources.json').read_text()))
    geo = {'type': 'FeatureCollection', 'name': 'solnechnaya-local-metres', 'origin': ORIGIN, 'features': []}
    for b in buildings:
        geo['features'].append(dict(type='Feature', id=b['id'], properties=dict(address=b['address'], floors=b['floors']['value'], completed=b['completed']['value']), geometry=dict(type='Polygon', coordinates=[b['footprint']+[b['footprint'][0]]])))
    for r in roads:
        geo['features'].append(dict(type='Feature', id=r['id'], properties=dict(name=r['name'], highway=r['kind']), geometry=dict(type='LineString', coordinates=r['points'])))
    for folder in ['public/data', 'data/processed/geography', 'data/processed/historical']:
        (ROOT / folder).mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (ROOT / 'public/data/world.json').write_text(text)
    (ROOT / 'data/processed/historical/world.json').write_text(json.dumps(data, ensure_ascii=False, indent=2))
    (ROOT / 'data/processed/geography/local.geojson').write_text(json.dumps(geo, ensure_ascii=False))
    with (ROOT / 'reports/building_inventory.csv').open('w') as f:
        writer = csv.writer(f)
        writer.writerow(['id', 'address', 'floors', 'completed', 'confidence', 'background', 'evidence'])
        for b in buildings:
            writer.writerow([b['id'], b['address'], b['floors']['value'], b['completed']['value'], b['completed']['confidence'], b['background'], ';'.join(b['completed']['evidence'])])
    print('Generated', len(buildings), 'buildings,', len(roads), 'roads/paths,', len(land), 'land polygons. Spawn:', spawn)
    for b in buildings:
        if b['address'].startswith('Солнечная'):
            print(b['id'], b['address'], b['floors']['value'], b['completed']['value'])


if __name__ == '__main__':
    main()
