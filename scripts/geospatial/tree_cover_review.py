"""Reproducible additions from independently reviewed dated canopy envelopes.

Modern park/wood envelopes locate the review, not historic land-use boundaries.
RGB inspection is recorded in the review; NDVI alone never defines a forest.
No network calls. Requires the optional geospatial Python environment.
"""
import json,math,hashlib
from pathlib import Path
import numpy as np
from affine import Affine
from rasterio.features import shapes
from rasterio.warp import transform
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
from shapely import set_precision
ROOT=Path(__file__).resolve().parents[2]

def main():
    cfg=json.loads((ROOT/'data/overrides/tree-cover-review.json').read_text())
    origin=json.loads((ROOT/'data/project.json').read_text())['origin'];r=6378137*math.pi/180
    def local(x,y):return [(x-origin['lon'])*r*math.cos(math.radians(origin['lat'])),(y-origin['lat'])*r]
    def poly(l):return Polygon(l['points'],l.get('holes',[])).buffer(0)
    original=json.loads((ROOT/'data/processed/geography/woodland.json').read_text())['polygons']
    result=[];audits=[]
    for year in [1985,2005,2025]:
        path=ROOT/'data/processed/evidence'/('sentinel-2025-crop.json' if year==2025 else f'landsat-{year}-crop.json')
        crop=json.loads(path.read_text());a=Affine(*crop['meta']['transform'][:6]);b=crop['bands'];modern=year==2025
        red=np.array(b['B04' if modern else 'red'])*crop.get('reflectanceScale',crop.get('scale'))+crop.get('reflectanceOffset',crop.get('offset'))
        nir=np.array(b['B08' if modern else 'nir08'])*crop.get('reflectanceScale',crop.get('scale'))+crop.get('reflectanceOffset',crop.get('offset'))
        clear=np.array(b['SCL'])==4 if modern else (np.array(b['qa_pixel'])&63)==0
        ndvi=(nir-red)/np.maximum(nir+red,.001)
        positive=clear&(ndvi>cfg['thresholds']['ndviMin'])&(red<cfg['thresholds']['redMax'])&(red>0)
        rows,cols=np.indices(red.shape);east,north=a*(cols.ravel()+.5,rows.ravel()+.5)
        lon,lat=transform(crop['meta']['crs'],'EPSG:4326',east,north);centres=[local(x,y) for x,y in zip(lon,lat)]
        selected=[z for z in cfg['regions'] if year in z['years']];envelope=unary_union([poly(z) for z in selected])
        mask=positive&np.array([envelope.covers(Point(p)) for p in centres]).reshape(red.shape)
        cells=[]
        for geom,value in shapes(mask.astype('uint8'),transform=a):
            if value!=1:continue
            rings=[]
            for ring in geom['coordinates']:
                x,y=transform(crop['meta']['crs'],'EPSG:4326',[p[0] for p in ring],[p[1] for p in ring]);rings.append([local(u,v) for u,v in zip(x,y)])
            cells.append(Polygon(rings[0],rings[1:]).buffer(0))
        cover=unary_union(cells).intersection(envelope)
        # Preserve existing masks, including their explicit holes; additions
        # are clipped positive observations rather than wholesale replacement.
        existing=unary_union([poly(z) for z in original if any(p['year']==year for p in z['periods'])])
        if modern:existing=unary_union([poly(z) for z in cfg['regions'] if z['kind']=='wood' and z['id'].startswith('osm-')])
        # Snap with topology preservation before serializing millimetre coordinates.
        # Rounding individual vertices afterwards can introduce self-intersections.
        added=set_precision(cover.difference(existing),.001,mode='valid_output')
        parts=[added] if added.geom_type=='Polygon' else list(added.geoms)
        parts=sorted([p for p in parts if p.geom_type=='Polygon' and p.area>=100],key=lambda p:(round(p.bounds[0],3),round(p.bounds[1],3),round(p.area,3)))
        for i,p in enumerate(parts):
            rings=[p.exterior]+list(p.interiors)
            result.append({'id':f'tree-cover-review-{year}-{i}','kind':'wood','points':[[round(x,3),round(y,3)] for x,y in rings[0].coords], 'holes':[[[round(x,3),round(y,3)] for x,y in ring.coords] for ring in rings[1:]],'periods':[{'year':year,'confidence':'inferred','evidence':['tree-cover-recheck-2026','sentinel-2025-review' if modern else f'landsat-{year}','osm-versions-2025'],'note':f'Reviewed canopy core from {crop["date"][:10]}. {10 if modern else 30}m source; envelope is a location guide, not proof of historic park designation or exact forest edges. Individual trees procedural.'}]})
        regions=[]
        for z in selected:
            shape=poly(z);regions.append({'id':z['id'],'kind':z['kind'],'envelopeAreaM2':round(shape.area,1),'positiveCanopyAreaM2':round(cover.intersection(shape).area,1),'newCoreAreaM2':round(added.intersection(shape).area,1),'note':z['note']})
        audits.append({'year':year,'scene':crop['scene'],'date':crop['date'],'cropSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'sourceResolutionMetres':10 if modern else 30,'cropBoundsWgs84':crop['meta']['bounds'],'locallyClearFraction':crop['clearFraction'],'addedPolygons':len(parts),'addedCoreAreaM2':round(sum(p.area for p in parts),1),'regions':regions})
    (ROOT/'data/processed/geography/tree-cover-review.json').write_text(json.dumps({'method':cfg['method'],'polygons':result},ensure_ascii=False,indent=2)+'\n')
    (ROOT/'data/processed/evidence/tree-cover-recheck.json').write_text(json.dumps({'date':'2026-12-02','status':'Partial canopy reconstruction, not complete survey','method':cfg['method'],'thresholds':cfg['thresholds'],'limitations':['Historic30m pixels do not resolve paths, individual trees or narrow clearings.','Modern park outlines are review envelopes only, not dated historic park boundaries.','Unmodelled canopy outside reviewed envelopes remains unknown; apparent inter-year differences can reflect phenology/mixed pixels.','2025 Sentinel10m cannot distinguish all crowns/lawns; geometry remains inferred and route/court/building exclusions apply at runtime.'],'years':audits},ensure_ascii=False,indent=2)+'\n')
    print([(a['year'],a['addedPolygons'],a['addedCoreAreaM2']) for a in audits])
if __name__=='__main__':main()
