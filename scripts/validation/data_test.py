"""Check that regeneration preserves raw input and manual overrides byte-for-byte."""
import hashlib
import json
import subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
files = list((ROOT/'data/raw/osm').glob('*'))+list((ROOT/'data/overrides').glob('*.json'))+list((ROOT/'data/processed/evidence').glob('*.json'))+[ROOT/'data/processed/geography/elevation.json',ROOT/'data/processed/geography/woodland.json',ROOT/'data/processed/geography/elevation-fabdem.json']
files = [p for p in files if p.is_file()]
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
before = {str(p): digest(p) for p in files}
subprocess.run(['python3', 'scripts/geospatial/build.py'], cwd=str(ROOT), check=True, stdout=subprocess.DEVNULL)
outputs=[ROOT/'public/data/world.json',ROOT/'public/data/elevation.json']
first = [digest(p) for p in outputs]
subprocess.run(['python3', 'scripts/geospatial/build.py'], cwd=str(ROOT), check=True, stdout=subprocess.DEVNULL)
assert first == [digest(p) for p in outputs], 'Non-deterministic data build'
assert before == {str(p): digest(p) for p in files}, 'Collector or build modified raw data / manual edits'
data = json.loads((ROOT / 'public/data/world.json').read_text())
assert next(b for b in data['buildings'] if b['id'] == 'osm-way-503221002')['completed']['value'] == 2017
print('Data regeneration deterministic; raw data and overrides preserved.')
