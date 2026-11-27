"""Check that regeneration preserves raw input and manual overrides byte-for-byte."""
import hashlib
import json
import subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
files = [ROOT / 'data/raw/osm/map.osm', ROOT / 'data/overrides/buildings.json', ROOT / 'data/overrides/environment.json']
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
before = {str(p): digest(p) for p in files}
subprocess.run(['python3', 'scripts/geospatial/build.py'], cwd=str(ROOT), check=True, stdout=subprocess.DEVNULL)
first = digest(ROOT / 'public/data/world.json')
subprocess.run(['python3', 'scripts/geospatial/build.py'], cwd=str(ROOT), check=True, stdout=subprocess.DEVNULL)
assert first == digest(ROOT / 'public/data/world.json'), 'Non-deterministic data build'
assert before == {str(p): digest(p) for p in files}, 'Collector or build modified raw data / manual edits'
data = json.loads((ROOT / 'public/data/world.json').read_text())
assert next(b for b in data['buildings'] if b['id'] == 'osm-way-503221002')['completed']['value'] == 2017
print('Data regeneration deterministic; raw data and overrides preserved.')
