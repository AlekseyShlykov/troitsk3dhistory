"""Crop Mapzen/USGS SRTM HGT to the project's metric height field. No API key."""
import gzip
import hashlib
import json
import math
import struct
from pathlib import Path
from client import Collector, ROOT


def main():
    config = json.loads((ROOT / 'data/project.json').read_text())
    origin = config['origin']
    south, west = math.floor(origin['lat']), math.floor(origin['lon'])
    tile = 'N%02dE%03d' % (south, west)
    url = 'https://elevation-tiles-prod.s3.amazonaws.com/skadi/N%02d/%s.hgt.gz' % (south, tile)
    raw = Collector().get(url, 'Mapzen Terrain Tiles / USGS SRTM', 'Public domain USGS SRTM; attribution retained', timeout=120)
    body = gzip.decompress(raw)
    n = math.isqrt(len(body)//2)
    assert n*n*2 == len(body) and n in (1201, 3601), 'Unexpected HGT dimensions'
    def sample(lon, lat):
        x = (lon-west)*(n-1)
        y = (south+1-lat)*(n-1)
        i, j = math.floor(x), math.floor(y)
        def at(a,b):
            v = struct.unpack_from('>h', body, 2*(b*n+a))[0]
            assert v != -32768, 'SRTM void in project crop'
            return v
        a, b, c, d = at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1)
        u,v=x-i,y-j
        return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v
    r = 6378137*math.pi/180
    step, minimum, size = 20, -1100, 111
    heights = []
    for z in range(size):
        for x in range(size):
            lon = origin['lon']+(minimum+x*step)/(r*math.cos(math.radians(origin['lat'])))
            lat = origin['lat']+(minimum+z*step)/r
            heights.append(round(sample(lon,lat),3))
    result = dict(source='terrain-srtm',url=url,sha256=hashlib.sha256(raw).hexdigest(),
        sourceGridArcSeconds=3600/(n-1),sourceResolutionMetres=30 if n==3601 else 90,
        acquisition='SRTM mission, February 2000; static terrain used in all three periods',
        verticalDatum='EGM96 orthometric metres', origin=origin, x0=minimum,z0=minimum,step=step,
        columns=size,rows=size,reference=round(sample(origin['lon'],origin['lat']),3),
        min=min(heights),max=max(heights),heights=heights,
        note='20 m runtime resampling does not improve original SRTM resolution. Canopy/building bias; no historic earthworks or curb-scale survey.')
    for folder in ['data/processed/geography']+(['public/data'] if config.get('elevationSource','srtm')=='srtm' else []):
        (ROOT/folder/'elevation.json').write_text(json.dumps(result,separators=(',',':')))
    print({k:v for k,v in result.items() if k!='heights'})


if __name__ == '__main__':
    main()
