"""Independent geometry/source-pixel checks for the dated canopy additions."""
import os,json,math,numpy as np
from pathlib import Path
from affine import Affine
from rasterio.warp import transform
from shapely.geometry import Polygon
from shapely.ops import unary_union
ROOT=Path(__file__).resolve().parents[2]
os.chdir(ROOT)
w=json.load(open('public/data/world.json'));cfg=json.load(open('data/overrides/tree-cover-review.json'));o=w['meta']['origin'];r=6378137*math.pi/180
added=json.load(open('data/processed/geography/tree-cover-review.json'))['polygons'];rows=[]
for year in [1985,2005,2025]:
 f=json.load(open('data/processed/evidence/'+('sentinel-2025-crop.json' if year==2025 else f'landsat-{year}-crop.json')));b=f['bands'];a=Affine(*f['meta']['transform'][:6]);env=unary_union([Polygon(z['points'],z['holes']).buffer(0) for z in cfg['regions'] if year in z['years']]);parts=[]
 for z in added:
  if z['periods'][0]['year']!=year:continue
  p=Polygon(z['points'],z['holes']);assert p.is_valid and p.area>=99.9,z['id'];assert p.buffer(-.01).difference(env).area<.01,z['id']
  q=p.representative_point();lon=o['lon']+q.x/(r*math.cos(math.radians(o['lat'])));lat=o['lat']+q.y/r;x,y=transform('EPSG:4326',f['meta']['crs'],[lon],[lat]);col,row=(~a)*(x[0],y[0]);row=int(row);col=int(col)
  scale=f.get('reflectanceScale',f.get('scale'));off=f.get('reflectanceOffset',f.get('offset'));red=b['B04' if year==2025 else 'red'][row][col]*scale+off;nir=b['B08' if year==2025 else 'nir08'][row][col]*scale+off
  assert (nir-red)/(nir+red)>.65 and 0<red<.08,z['id'];assert b['SCL'][row][col]==4 if year==2025 else b['qa_pixel'][row][col]&63==0,z['id'];parts.append(p)
 holes=unary_union([Polygon(h) for z in w['land'] if any(a['year']==year for a in z.get('periods',[])) for h in z.get('holes',[]) if not z['id'].startswith('tree-cover-review')]);overlap=unary_union(parts).intersection(holes).area;assert overlap<1,overlap
 rows.append({'year':year,'parts':len(parts),'sourceRepresentativePixelsClearAndVegetated':True,'clippedInsideReviewedEnvelopes':True,'overlapWithExistingClearingsM2':overlap})
Path('reports/tree-cover-geometry-validation.json').write_text(json.dumps({'date':'2026-12-03','checks':rows,'note':'Source pixels and envelope clipping validated; does not prove individual crowns/edges or historic park establishment.'},indent=2)+'\n');print(rows)
