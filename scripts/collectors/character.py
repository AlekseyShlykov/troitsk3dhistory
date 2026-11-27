"""Reacquire the specifically verified CC0 GLB. Never overwrite an existing source."""
from pathlib import Path
import hashlib
import json
from client import Collector, ROOT
url = 'https://static.poly.pizza/3746be88-6799-4817-929b-6bc067c47caa.glb'
path = ROOT / 'assets/characters/player/man-source.glb'
path.parent.mkdir(parents=True, exist_ok=True)
if not path.exists():
    body = Collector().get(url, 'https://poly.pizza/m/HMnuH5geEG', 'CC0-1.0')
    if body[:4] != b'glTF':
        raise SystemExit('Not a GLB; source was not saved.')
    path.write_bytes(body)
print('CC0 source retained, SHA-256:', hashlib.sha256(path.read_bytes()).hexdigest())
