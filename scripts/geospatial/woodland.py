"""Conservative dated woodland masks, supported by reviewed aerial + Landsat.

This is an interpreted woodland core, not a cadastral forest boundary. The hand
reviewed 1984 regions only seed classification: a clear, green Landsat pixel in
the requested year is also required. Grass outside these regions is not forest.
"""
import json
import math
from pathlib import Path
import numpy as np
from affine import Affine
from rasterio.features import shapes
from rasterio.warp import transform

ROOT=Path(__file__).resolve().parents[2]
origin=json.loads((ROOT/'data/project.json').read_text())['origin']


def local(lon,lat):
    r=6378137*math.pi/180
    return [round((lon-origin['lon'])*r*math.cos(math.radians(origin['lat'])),2),round((lat-origin['lat'])*r,2)]


def inside(p,ring):
    result=False
    for a,b in zip(ring,ring[1:]+ring[:1]):
        if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]:
            result=not result
    return result


def main():
    regions=json.loads((ROOT/'data/overrides/landscape.json').read_text())['land']
    polygons=[]
    review=[]
    for year in [1985,2005]:
        crop=json.loads((ROOT/'data/processed/evidence'/('landsat-%s-crop.json'%year)).read_text())
        meta=crop['meta'];a=Affine(*meta['transform'][:6]);bands=crop['bands']
        red=np.array(bands['red'])*crop['scale']+crop['offset'];nir=np.array(bands['nir08'])*crop['scale']+crop['offset']
        ndvi=(nir-red)/np.maximum(nir+red,.0001)
        clear=(np.array(bands['qa_pixel'])&63)==0
        mask=np.zeros(red.shape,dtype='uint8')
        for row in range(red.shape[0]):
            for col in range(red.shape[1]):
                x,y=a*(col+.5,row+.5)
                lon,lat=transform(meta['crs'],'EPSG:4326',[x],[y])
                p=local(lon[0],lat[0])
                if clear[row,col] and ndvi[row,col]>.65 and any(inside(p,r['points']) for r in regions):
                    mask[row,col]=1
        for index,(geom,value) in enumerate(shapes(mask,transform=a)):
            if value!=1:
                continue
            rings=[]
            for ring in geom['coordinates']:
                lon,lat=transform(meta['crs'],'EPSG:4326',[p[0] for p in ring],[p[1] for p in ring])
                rings.append([local(x,y) for x,y in zip(lon,lat)])
            polygons.append(dict(id='woodland-%s-%s'%(year,index),kind='wood',points=rings[0],holes=rings[1:],
                periods=[dict(year=year,confidence='inferred',evidence=['aerial-1984','landsat-%s'%year],
                    note='Conservative reviewed woodland core intersected with clear Landsat vegetation pixels (NDVI > 0.65). 30 m boundary uncertainty; no individual tree inventory.')]))
        review.append(dict(year=year,scene=crop['scene'],date=crop['date'],clearFraction=crop['clearFraction'],woodlandPixels=int(mask.sum()),pixelAreaSquareMetres=900,threshold=.65))
    result=dict(method='Reviewed woodland ROI + clear 30 m Landsat pixel; not NDVI-only forest classification',limitations='Positive woodland cores only. Absence outside masks is unknown; differences may reflect phenology, mixed pixels or source dates, not proven forest-loss events.',review=review,polygons=polygons)
    (ROOT/'data/processed/geography/woodland.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print(review,'polygons',len(polygons))


if __name__=='__main__':
    main()
