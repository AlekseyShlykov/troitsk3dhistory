"""Apply reviewed ground profiles/paths after dated network collection.
Modern edge dimensions are an explicit visual convention, never a curb survey.
"""
import copy,json

def apply_street_ground(data,root):
 spec=json.loads((root/'data/overrides/street-ground-review.json').read_text())
 routes={r['id']:r for r in data['roads']+data['environment']['paths']}
 for patch in spec['profiles']:
  r=routes[patch['id']];p=next(p for p in r['periods'] if p['year']==patch['year'])
  p['crossSection']=copy.deepcopy(patch['crossSection']);p['evidence']=list(dict.fromkeys(p['evidence']+patch['evidence']));p['note']=p.get('note','')+' '+patch['note']
 data['environment']['paths'].extend(copy.deepcopy(spec['paths']))
 data['environment']['trees'].extend(copy.deepcopy(spec['trees']))
 data['environment']['parkingAreas']=copy.deepcopy(spec['parkingAreas'])

 data['environment']['fleet']=json.loads((root/'data/overrides/vehicle-fleet.json').read_text())
 # Keep period route exports consistent without rewriting unrelated reports.
 for year in [1985,2005,2025]:
  features=[]
  for r in data['roads']+data['environment']['paths']:
   p=next((p for p in r.get('periods',[]) if p['year']==year and p['confidence'] in ['verified','inferred'] and p['evidence']),None)
   if not p:continue
   features.append(dict(type='Feature',id=r['id'],geometry=dict(type='LineString',coordinates=p.get('points',r['points'])),properties=dict(kind=r['kind'],evidence=p['evidence'],confidence=p['confidence'],note=p.get('note',''),widthMetres=p.get('width',r['width']))))
  folder=root/'data/generated'/str(year);folder.mkdir(parents=True,exist_ok=True)
  (folder/'roads.geojson').write_text(json.dumps(dict(type='FeatureCollection',origin=data['meta']['origin'],units='local metres, east/north',year=year,features=features),ensure_ascii=False))
