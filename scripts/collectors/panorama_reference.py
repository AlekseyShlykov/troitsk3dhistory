"""Replay explicitly selected public panorama references into an ignored cache.

Usage: python3 scripts/collectors/panorama_reference.py MANIFEST --output .local/references
Requires Pillow for local viewing. Never writes imagery to public/ or data/.
The manifest is manually reviewed metadata, not a bulk image inventory.
"""
import argparse
import io
import json
import math
import ssl
import urllib.parse
import urllib.request
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT/'.local/panorama-references')
    parser.add_argument('--building', help='Limit to one explicit building ID')
    args = parser.parse_args()
    output = args.output.resolve()
    if not any((output == ROOT/name or ROOT/name in output.parents) for name in ['.local','.cache']):
        parser.error('Restricted reference pixels must stay in the ignored .local/ or .cache/ directory.')
    from PIL import Image
    output.mkdir(parents=True, exist_ok=True)
    (output/'full').mkdir(exist_ok=True)
    context = ssl.create_default_context(cafile='/etc/ssl/cert.pem') if Path('/etc/ssl/cert.pem').exists() else ssl.create_default_context()
    def get(url):
        request = urllib.request.Request(url, headers={'User-Agent':'SolnechnayaResearch/0.1 (reference viewing; no redistribution)'})
        with urllib.request.urlopen(request, timeout=30, context=context) as response:
            return response.read()
    entries = json.loads(args.manifest.read_text())['buildings']
    for building in entries:
        if args.building and building['id'] != args.building:continue
        for index, view in enumerate(building['views']):
            oid = view['oid']
            if not all(c.isdigit() or c=='_' for c in oid):raise ValueError('Invalid public panorama ID')
            metadata = output/(oid+'.json')
            if not metadata.exists():
                url = 'https://api-maps.yandex.ru/services/panoramas/1.x/?'+urllib.parse.urlencode(dict(l='stv',lang='ru_RU',origin='userAction',provider='streetview',oid=oid))
                metadata.write_text(json.dumps(json.loads(get(url))['data']))
            data = json.loads(metadata.read_text())['Data']
            year = datetime.fromtimestamp(data['timestamp'], timezone.utc).year
            if year != view['year']:raise ValueError(f'Capture year mismatch: {oid}: {year} != {view["year"]}')
            images = data['Images'];zoom = min((z for z in images['Zooms'] if z['width']>=3000),key=lambda z:z['width'])
            image_id = images['imageId']
            if not all(c.isalnum() or c in '-_' for c in image_id):raise ValueError('Invalid panorama image identifier')
            cache = output/'full'/f'{image_id}-{zoom["level"]}.jpg'
            if cache.exists():full = Image.open(cache)
            else:
                full = Image.new('RGB',(zoom['width'],zoom['height']))
                tw,th = images['Tiles']['width'],images['Tiles']['height']
                for y in range(math.ceil(zoom['height']/th)):
                    for x in range(math.ceil(zoom['width']/tw)):
                        tile = Image.open(io.BytesIO(get(f'https://pano.maps.yandex.net/{image_id}/{zoom["level"]}.{x}.{y}')))
                        full.paste(tile,(x*tw,y*th))
                full.save(cache,quality=90)
            width,height = full.size
            origin = data['EquirectangularProjection']['Origin'][0]
            centre = (view['bearing']-origin)%360/360*width
            half = 48/360*width;x0 = int(centre-half)%width
            repeated = Image.new('RGB',(width*2,height));repeated.paste(full,(0,0));repeated.paste(full,(width,0))
            crop = repeated.crop((x0,int(height*.18),x0+int(half*2),int(height*.9)))
            crop.save(output/f'{building["id"]}-{year}-v{index}.jpg',quality=90)
        print(building['id'],len(building['views']),'reference sectors',flush=True)


if __name__=='__main__':main()
