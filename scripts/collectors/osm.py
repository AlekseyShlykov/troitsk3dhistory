"""Fetch actual Troitsk geometry, retaining a 2025 OSM snapshot when available.

Public Overpass read API, no keys. Cached exact queries, serial rate limiting,
backoff, endpoint fallback, original responses, provenance, and resume.
"""
import json
import argparse
from urllib.parse import urlencode
from pathlib import Path
from client import Collector, ROOT

ENDPOINTS = ['https://overpass-api.de/api/interpreter',
             'https://overpass.private.coffee/api/interpreter',
             'https://overpass.kumi.systems/api/interpreter']


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--current', action='store_true', help='Use current OSM instead of 2025-12-31 snapshot')
    parser.add_argument('--historical', action='store_true', help='Explicitly retry the historical Overpass endpoints')
    args = parser.parse_args()
    config = json.loads((ROOT / 'data/project.json').read_text())
    directory = ROOT / 'data/raw/osm'
    directory.mkdir(parents=True, exist_ok=True)
    if not args.historical:
        target = directory / 'map.osm'
        if target.exists() and target.stat().st_size > 100:
            print('Resume: retaining official OSM map extract. --historical retries the 2025 snapshot.')
            return
        url = 'https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(map(str, config['sourceBBox']))
        body = Collector().get(url, 'OpenStreetMap contributors', 'ODbL-1.0')
        if b'<osm' not in body:
            raise SystemExit('Unexpected map API response; no data replaced.')
        target.write_bytes(body)
        (directory / 'map.source.json').write_text(json.dumps({'url': url, 'license': 'ODbL-1.0', 'snapshot': 'current map API; check retrieval date in requests.jsonl', 'warning': 'A geographic baseline; not evidence of 2025 appearance.'}, indent=2))
        print('Saved official map extract:', len(body), 'bytes')
        return
    name = 'current' if args.current else '2025'
    target = directory / (name + '.json')
    if target.exists() and json.loads(target.read_text()).get('elements'):
        print('Resume: retaining', target)
        return
    # Seed bbox is Moscow Troitsk; the resulting street geometry determines the final area.
    date = '' if args.current else '[date:"2025-12-31T23:59:59Z"]'
    bbox = '(' + ','.join(map(str, config['historicalBBox'])) + ')'
    query = '[out:json][timeout:35]' + date + ';(way[highway]' + bbox + ';way[building]' + bbox + ';way[landuse]' + bbox + ';way[leisure]' + bbox + ';way[natural]' + bbox + ';node[natural=tree]' + bbox + ';node[amenity]' + bbox + ';);out tags geom;'
    client = Collector()
    for endpoint in ENDPOINTS:
        try:
            body = client.get(endpoint + '?' + urlencode({'data': query}), 'OpenStreetMap contributors', 'ODbL-1.0', timeout=48)
            data = json.loads(body)
            if not data.get('elements'):
                raise ValueError('No elements; response: ' + str(data.get('remark')))
            target.write_bytes(body)
            (directory / (name + '.source.json')).write_text(json.dumps({
                'endpoint': endpoint, 'query': query, 'snapshot': name,
                'source': 'https://www.openstreetmap.org/copyright', 'license': 'ODbL-1.0',
                'warning': 'OSM mapping history is not construction history.'}, indent=2))
            streets = [e for e in data['elements'] if e.get('tags', {}).get('name') == 'Солнечная улица']
            print('Saved', len(data['elements']), 'elements;', len(streets), 'Solnechnaya segments')
            return
        except Exception as error:
            print(endpoint, str(error), flush=True)
    raise SystemExit('All Overpass sources failed. Cached data was preserved; retry later.')


if __name__ == '__main__':
    main()
