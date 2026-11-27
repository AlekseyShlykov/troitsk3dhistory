"""Alternative dated OSM collector; stops on access rejection, retains original GeoJSON.
python3 scripts/collectors/ohsome.py --date 2025-07-01
"""
import argparse
import json
from urllib.parse import urlencode
from client import Collector, ROOT

parser = argparse.ArgumentParser()
parser.add_argument('--date', default='2025-07-01')
args = parser.parse_args()
config = json.loads((ROOT / 'data/project.json').read_text())
params = {'bboxes': ','.join(map(str, config['sourceBBox'])), 'time': args.date,
          'filter': 'type:way and (building=* or highway=* or landuse=* or natural=* or leisure=*)',
          'properties': 'tags,metadata', 'clipGeometry': 'false', 'timeout': '25'}
url = 'https://api.ohsome.org/v1/elements/geometry?' + urlencode(params)
path = ROOT / ('data/raw/osm/ohsome-' + args.date + '.geojson')
try:
    body = path.read_bytes() if path.exists() else Collector().get(url, 'OpenStreetMap via HeiGIT ohsome', 'ODbL-1.0', timeout=35)
    data = json.loads(body)
    if data.get('type') != 'FeatureCollection':
        raise ValueError('Unexpected extraction response; no data replaced')
    path.write_bytes(body)
    path.with_suffix('.source.json').write_text(json.dumps({'url': url, 'date': args.date, 'license': 'ODbL-1.0', 'warning': 'An OSM mapping snapshot, not construction evidence.'}, indent=2))
    elements = []
    for f in data['features']:
        p, g = f['properties'], f.get('geometry') or {}
        id = str(p.get('@osmId', ''))
        if not id.startswith('way/') or g.get('type') not in ['Polygon', 'LineString']:
            continue
        points = g['coordinates'][0] if g['type'] == 'Polygon' else g['coordinates']
        elements.append({'id': int(id.split('/')[1]), 'type': 'way',
                         'tags': {k: v for k, v in p.items() if not k.startswith('@')},
                         'geometry': [{'lon': c[0], 'lat': c[1]} for c in points]})
    target = ROOT / ('data/raw/osm/' + args.date[:4] + '.json')
    target.write_text(json.dumps({'elements': elements, 'osmSnapshotDate': args.date}, ensure_ascii=False))
    print('Saved', len(elements), 'dated ways; original response and source metadata retained.')
except Exception as error:
    raise SystemExit('Historical extraction unavailable: ' + str(error) + '. No restriction was bypassed; existing data retained.')
