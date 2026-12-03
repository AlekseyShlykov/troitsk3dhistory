"""Plot the three dated open satellite crops with interpreted canopy boundaries."""
import json,math,os
from pathlib import Path
os.environ['MPLCONFIGDIR']='/tmp/troitsk-mpl'
import numpy as np
import matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt
from affine import Affine
from rasterio.warp import transform
w=json.load(open('public/data/world.json'));o=w['meta']['origin'];r=6378137*math.pi/180
parks=[l for l in w['land'] if l['kind']=='park']
def project(points):
 lon=[o['lon']+p[0]/(r*math.cos(math.radians(o['lat']))) for p in points];lat=[o['lat']+p[1]/r for p in points]
 return transform('EPSG:4326','EPSG:32637',lon,lat)
fig,axs=plt.subplots(1,3,figsize=(18,11))
for ax,year in zip(axs,[1985,2005,2025]):
 f=json.load(open('data/processed/evidence/'+('sentinel-2025-crop.json' if year==2025 else f'landsat-{year}-crop.json')));b=f['bands'];tr=Affine(*f['meta']['transform'][:6]);h,ww=f['meta']['shape']
 names=['B04','B03','B02'] if year==2025 else ['red','green','blue'];scale=f.get('reflectanceScale',f.get('scale'));off=f.get('reflectanceOffset',f.get('offset'))
 rgb=np.stack([np.array(b[n])*scale+off for n in names],axis=2);rgb=np.clip((rgb-.015)/.22,0,1)**.7
 extent=[tr.c,tr.c+ww*tr.a,tr.f+h*tr.e,tr.f];ax.imshow(rgb,extent=extent,interpolation='nearest')
 for l in w['land']:
  if l['kind'] not in ['wood','forest'] or not any(p['year']==year for p in l.get('periods',[])):continue
  for ring in [l['points']]+l.get('holes',[]):
   x,y=project(ring+[ring[0]]);ax.plot(x,y,color='#00ff91' if l['id'].startswith('tree-cover-review-') else '#00cfff',linewidth=1)
 for i,l in enumerate(parks):
  x,y=project(l['points']+[l['points'][0]]);ax.plot(x,y,color='magenta',linewidth=1.2,linestyle='-' if year==2025 else ':');ax.text(sum(x)/len(x),sum(y)/len(y),'P'+str(i+1),color='magenta',fontsize=10)
 for rd in w['roads']+w['environment']['paths']:
  period=next((p for p in rd.get('periods',[]) if p['year']==year and p['confidence'] in ['verified','inferred'] and p['evidence']),None)
  if not period:continue
  x,y=project(period.get('points',rd['points']));ax.plot(x,y,color='gold',linewidth=.25,alpha=.7)
 bounds=w['meta']['bounds'];x,y=project([[bounds[0],bounds[1]],[bounds[2],bounds[3]]]);ax.set_xlim(min(x),max(x));ax.set_ylim(min(y),max(y));ax.set_aspect('equal');ax.set_title(str(year)+' · '+f['date'][:10]);ax.set_xticks([]);ax.set_yticks([])
fig.suptitle('Проверка древесного покрова: зелёный — добавленные участки; голубой — прежние маски; розовый — парки 2025 года\nДля старых лет границы современных парков служат только ориентиром. Landsat1985/2005 (USGS public domain); modified Copernicus Sentinel data2025; © OSM contributors',fontsize=11)
fig.tight_layout();fig.savefig('reports/tree-cover-review.png',dpi=150)
print('saved audit plot')
