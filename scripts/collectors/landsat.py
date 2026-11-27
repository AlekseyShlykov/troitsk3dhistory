"""Small public Landsat windows for historical woodland review (optional rasterio).

Install scripts/geospatial/requirements.txt in a separate venv. API calls are
cached/throttled; raw full scenes and temporary SAS credentials are never saved.
"""
import hashlib
import json
import os
import time
import urllib.parse
from client import Collector, ROOT

os.environ['CURL_CA_BUNDLE'] = '/etc/ssl/cert.pem'
os.environ['GDAL_DISABLE_READDIR_ON_OPEN'] = 'EMPTY_DIR'
import numpy as np
import rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds

BBOX = [37.279, 55.463, 37.305, 55.478]


def main():
    client = Collector(delay=3)
    # A documented, anonymous SAS token grants access to this public container.
    # Obtain once per run rather than requesting a signature for every band.
    token = json.loads(client.get('https://planetarycomputer.microsoft.com/api/sas/v1/token/landsateuwest/landsat-c2',
        'Planetary Computer public Landsat container', 'USGS Landsat public domain',cache=False))['token']
    for year in [1985,2005]:
        target = ROOT/'data/processed/evidence'/('landsat-%s-crop.json' % year)
        if target.exists():
            old=json.loads(target.read_text())
            if old.get('clearFraction',0)>.95:
                print(year,'cached reviewed clear crop',flush=True)
                continue
        query = urllib.parse.urlencode(dict(collections='landsat-c2-l2',bbox=','.join(map(str,BBOX)),
            datetime='%s-05-15T00:00:00Z/%s-09-15T23:59:59Z' % (year,year),limit=100))
        response = json.loads(client.get('https://planetarycomputer.microsoft.com/api/stac/v1/search?'+query,
            'Planetary Computer STAC', 'USGS Landsat public domain'))
        scenes = sorted([f for f in response['features'] if f['properties']['platform']=='landsat-5'],key=lambda f:f['properties']['eo:cloud_cover']+(10 if f['id'].endswith('T2') else 0))
        for f in scenes:
            def read(band):
                # Delay also applies to COG range reads, not only catalog requests.
                time.sleep(2)
                href=f['assets'][band]['href']
                with rasterio.open(href+'?'+token) as ds:
                    box=transform_bounds('EPSG:4326',ds.crs,*BBOX)
                    window=from_bounds(*box,ds.transform).round_offsets().round_lengths()
                    return ds.read(1,window=window),dict(crs=str(ds.crs),transform=list(ds.window_transform(window)),shape=[int(window.height),int(window.width)],bounds=BBOX)
            qa,meta=read('qa_pixel')
            # Collection 2 QA bits: fill/dilated cloud/cirrus/cloud/shadow/snow.
            valid=(qa & 63)==0
            fraction=float(valid.mean())
            print(year,f['id'],'local clear',round(fraction,3),flush=True)
            if fraction<.95:
                continue
            bands={'qa_pixel':qa.tolist()}
            assets={}
            for band in ['red','green','blue','nir08','swir16']:
                a,_=read(band);bands[band]=a.tolist();assets[band]=f['assets'][band]['href']
            result=dict(meta=meta,scene=f['id'],date=f['properties']['datetime'],clearFraction=fraction,
                source='landsat-%s' % year,license='USGS Landsat public domain',assets=assets,
                scale=.0000275,offset=-.2,bands=bands,
                note='30 m surface reflectance. Used for woodland review, never to invent pedestrian paths. NDVI alone does not distinguish trees from grass.')
            target.write_text(json.dumps(result,separators=(',',':')))
            print('Saved',target,flush=True)
            break
        else:
            raise RuntimeError('No locally clear summer scene for '+str(year))


if __name__ == '__main__':
    main()
