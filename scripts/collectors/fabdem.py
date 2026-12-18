"""Compare bare-earth FABDEM with SRTM without downloading a 1.9 GB bundle.

Reads only the ZIP directory and one compressed 1-degree tile using ordinary
public HTTP Range requests. Dataset is CC BY-NC-SA 4.0 (noncommercial project).
Requires the optional geospatial venv. No inference runs locally.
"""
import hashlib
import io
import json
import math
import ssl
import time
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from client import Collector, ROOT, USER_AGENT
try:
    import rasterio
except ImportError:  # Pillow reads the same single-band float32 GeoTIFF tile.
    rasterio=None

URL='https://data.bris.ac.uk/datasets/s5hqmjcdj8yo2ibzi9b4ew3sn/N50E030-N60E040_FABDEM_V1-2.zip'


class RangeFile(io.RawIOBase):
    def __init__(self,client):
        self.client=client;self.pos=0;self.context=ssl.create_default_context(cafile='/etc/ssl/cert.pem')
        with urllib.request.urlopen(urllib.request.Request(URL,method='HEAD'),context=self.context,timeout=30) as r:
            self.size=int(r.headers['Content-Length'])
    def seekable(self):return True
    def readable(self):return True
    def tell(self):return self.pos
    def seek(self,offset,whence=0):
        self.pos=offset if whence==0 else self.pos+offset if whence==1 else self.size+offset
        return self.pos
    def read(self,size=-1):
        if size<0:size=self.size-self.pos
        size=min(size,self.size-self.pos)
        if size<=0:return b''
        if size>60_000_000:raise RuntimeError('Refuse oversized ZIP range')
        first,last=self.pos,self.pos+size-1
        key=hashlib.sha256((URL+'#bytes=%s-%s'%(first,last)).encode()).hexdigest()
        path=self.client.cache/key
        if path.exists():body=path.read_bytes()
        else:
            time.sleep(1)
            req=urllib.request.Request(URL,headers={'Range':'bytes=%s-%s'%(first,last),'User-Agent':USER_AGENT})
            with urllib.request.urlopen(req,context=self.context,timeout=90) as response:
                if response.status!=206:raise RuntimeError('Server ignored Range; full bundle not downloaded')
                body=response.read(size+1)
                if len(body)!=size:raise RuntimeError('Unexpected range size')
            path.write_bytes(body)
            self.client._log(dict(url=URL,range=[first,last],source='FABDEM V1-2 University of Bristol',license='CC-BY-NC-SA-4.0',collected_at=datetime.now(timezone.utc).isoformat(),status=206,bytes=len(body),sha256=hashlib.sha256(body).hexdigest()))
        self.pos+=len(body)
        return body


def main():
    client=Collector();cache=ROOT/'.cache/fabdem';cache.mkdir(exist_ok=True)
    tile=cache/'N55E037.tif'
    if not tile.exists():
        with zipfile.ZipFile(RangeFile(client)) as archive:
            name=next(n for n in archive.namelist() if 'N55E037' in n and n.endswith('.tif'))
            info=archive.getinfo(name);print(name,info.compress_size,'compressed bytes',flush=True)
            tile.write_bytes(archive.read(name))
    original=json.loads((ROOT/'data/processed/geography/elevation.json').read_text())
    crop=json.loads((ROOT/'data/project.json').read_text()).get('elevationCropBoundsMetres')
    if crop:
        x0,z0,x1,z1=crop;step=original['step']
        original={**original,'x0':x0,'z0':z0,'columns':round((x1-x0)/step)+1,'rows':round((z1-z0)/step)+1}
    origin=original['origin'];r=6378137*math.pi/180
    if rasterio is None:
        _without_rasterio(tile,original,origin,r)
        return
    with rasterio.open(tile) as ds:
        # Bound the window by the configured crop; the former fixed window
        # stopped before the Kaluzhskoe extension. Keep two source pixels for
        # bilinear neighbours and round-off at the crop edges.
        x0,z0=original['x0'],original['z0'];x1=x0+(original['columns']-1)*original['step'];z1=z0+(original['rows']-1)*original['step'];pad=2/3600
        lon0=origin['lon']+x0/(r*math.cos(math.radians(origin['lat'])));lon1=origin['lon']+x1/(r*math.cos(math.radians(origin['lat'])))
        lat0=origin['lat']+z0/r;lat1=origin['lat']+z1/r
        win=rasterio.windows.from_bounds(lon0-pad,lat0-pad,lon1+pad,lat1+pad,ds.transform).round_offsets().round_lengths()
        a=ds.read(1,window=win);affine=ds.window_transform(win)
        def sample(x,z):
            lon=origin['lon']+x/(r*math.cos(math.radians(origin['lat'])));lat=origin['lat']+z/r
            u,v=(~affine)*(lon,lat);u-=.5;v-=.5;i,j=math.floor(u),math.floor(v);u-=i;v-=j
            values=[float(a[j,i]),float(a[j,i+1]),float(a[j+1,i]),float(a[j+1,i+1])]
            if any(not math.isfinite(h) or h<-1000 for h in values):raise RuntimeError('FABDEM nodata')
            return (values[0]*(1-u)+values[1]*u)*(1-v)+(values[2]*(1-u)+values[3]*u)*v
        heights=[round(sample(original['x0']+i*original['step'],original['z0']+j*original['step']),3) for j in range(original['rows']) for i in range(original['columns'])]
        result={**original,'source':'terrain-fabdem','url':URL,'sha256':hashlib.sha256(tile.read_bytes()).hexdigest(),
            'name':'FABDEM','license':'CC-BY-NC-SA-4.0','verticalDatum':'EGM2008 orthometric metres',
            'acquisition':'Copernicus GLO-30 (2011–2015), published FABDEM V1-2 January 2023; static terrain across all periods',
            'reference':round(sample(0,0),3),'heights':heights,'min':min(heights),'max':max(heights),
            'cropBoundsMetres':[x0,z0,x1,z1],
            'note':'Forest/building height biases removed by provider; ~30 m original data, not a cadastral ground survey. Crop/resampling by Solnechnaya project. CC BY-NC-SA 4.0; see dataset source and asset register.'}
        (ROOT/'data/processed/geography/elevation-fabdem.json').write_text(json.dumps(result,separators=(',',':')))
        print({k:v for k,v in result.items() if k not in ['heights','note']},flush=True)


def _write(tile,original,origin,sample,x0,z0,x1,z1):
    heights=[round(sample(original['x0']+i*original['step'],original['z0']+j*original['step']),3) for j in range(original['rows']) for i in range(original['columns'])]
    result={**original,'source':'terrain-fabdem','url':URL,'sha256':hashlib.sha256(tile.read_bytes()).hexdigest(),
        'name':'FABDEM','license':'CC-BY-NC-SA-4.0','verticalDatum':'EGM2008 orthometric metres',
        'acquisition':'Copernicus GLO-30 (2011–2015), published FABDEM V1-2 January 2023; static terrain across all periods',
        'reference':round(sample(0,0),3),'heights':heights,'min':min(heights),'max':max(heights),
        'cropBoundsMetres':[x0,z0,x1,z1],
        'note':'Forest/building height biases removed by provider; ~30 m original data, not a cadastral ground survey. Crop/resampling by Solnechnaya project. CC BY-NC-SA 4.0; see dataset source and asset register.'}
    (ROOT/'data/processed/geography/elevation-fabdem.json').write_text(json.dumps(result,separators=(',',':')))
    print({k:v for k,v in result.items() if k not in ['heights','note']},flush=True)


def _without_rasterio(tile,original,origin,r):
    """Same bilinear pixel-centre sampling as the rasterio path, using the
    tile's GeoTIFF tie point and pixel scale tags (north-up 1-degree tile)."""
    from PIL import Image
    import numpy
    with Image.open(tile) as im:
        tie=im.tag_v2[33922];scale=im.tag_v2[33550];keys=im.tag_v2.get(34735,());a=numpy.array(im)
    lon_origin,lat_origin=tie[3],tie[4];sx,sy=scale[0],scale[1]
    # GTRasterTypeGeoKey (1025) = 2 means PixelIsPoint: the tie point is a
    # pixel centre, which rasterio handles by shifting the transform half a pixel.
    entries={keys[k]:keys[k+3] for k in range(4,len(keys),4)}
    shift=0 if entries.get(1025)==2 else .5
    x0,z0=original['x0'],original['z0'];x1=x0+(original['columns']-1)*original['step'];z1=z0+(original['rows']-1)*original['step']
    def sample(x,z):
        lon=origin['lon']+x/(r*math.cos(math.radians(origin['lat'])));lat=origin['lat']+z/r
        u=(lon-lon_origin)/sx-shift;v=(lat_origin-lat)/sy-shift;i,j=math.floor(u),math.floor(v);u-=i;v-=j
        values=[float(a[j,i]),float(a[j,i+1]),float(a[j+1,i]),float(a[j+1,i+1])]
        if any(not math.isfinite(h) or h<-1000 for h in values):raise RuntimeError('FABDEM nodata')
        return (values[0]*(1-u)+values[1]*u)*(1-v)+(values[2]*(1-u)+values[3]*u)*v
    _write(tile,original,origin,sample,x0,z0,x1,z1)


if __name__=='__main__':main()
