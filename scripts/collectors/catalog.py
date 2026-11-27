"""Import licensed photograph metadata, optionally retrieve explicitly permitted files.

python3 scripts/collectors/catalog.py path/to/manifest.json [--download]
No speculative scraping. Unknown or restricted licenses are metadata-only.
"""
import argparse
import hashlib
import json
from pathlib import Path
from client import Collector, ROOT

FIELDS = ['id', 'source_url', 'image_url', 'photographer', 'capture_date', 'coordinates',
          'camera_position', 'camera_direction', 'visible_buildings', 'visible_elements',
          'period', 'description', 'license', 'permitted_uses', 'confidence']
ALLOWED = {'CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'CC-BY-SA-4.0', 'Public Domain'}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    folder = ROOT / 'data/raw/photographs'
    folder.mkdir(parents=True, exist_ok=True)
    target = ROOT / 'data/processed/evidence/photographs.json'
    catalog = json.loads(target.read_text()) if target.exists() else []
    records = json.loads(args.manifest.read_text())
    client = Collector(3)
    for record in records:
        if not record.get('source_url'):
            raise ValueError('Every catalog record needs its actual source URL')
        key = hashlib.sha256((record.get('image_url') or record['source_url']).encode()).hexdigest()[:20]
        if any(r['id'] == key for r in catalog):
            continue
        entry = {field: record.get(field) for field in FIELDS}
        entry['id'] = key
        entry['confidence'] = record.get('confidence', 'unknown')
        entry['license'] = record.get('license', 'unknown')
        if args.download and entry['license'] in ALLOWED and 'download' in (entry['permitted_uses'] or []) and entry['image_url']:
            body = client.get(entry['image_url'], entry['source_url'], entry['license'])
            digest = hashlib.sha256(body).hexdigest()
            (folder / (digest + '.image')).write_bytes(body)
            entry['sha256'] = digest
            entry['local_file'] = digest + '.image'
        catalog.append(entry)
        target.write_text(json.dumps(catalog, ensure_ascii=False, indent=2))
    print('Catalog contains', len(catalog), 'unique records')


if __name__ == '__main__':
    main()
