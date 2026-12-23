"""Apply reviewed ground profiles/paths after dated network collection.
Modern edge dimensions are an explicit visual convention, never a curb survey.
"""
import copy,json

def apply_era_ground(data,root,reviewed=()):
 spec=json.loads((root/'data/overrides/era-ground-and-grove.json').read_text())
 evidence=spec['evidence'];note=spec['note']
 routes=data['roads']+data['environment']['paths']
 for route_id in spec['groveRouteIds']:
  r=next(r for r in routes if r['id']==route_id)
  modern=next(p for p in r['periods'] if p['year']==2025)
  for year in [1985,2005]:
   p=next((p for p in r['periods'] if p['year']==year),None)
   if p is None:
    p=copy.deepcopy(modern);p['year']=year;r['periods'].append(p)
   p['confidence']='inferred';p['evidence']=list(dict.fromkeys(p['evidence']+evidence));p['note']=p.get('note','')+' '+note
 data['environment']['paths'].extend(copy.deepcopy(spec['grovePaths']))
 for r in data['roads']+data['environment']['paths']:
  modern=next((p for p in r.get('periods',[]) if p['year']==2025),{})
  for p in r.get('periods',[]):
   if p['year'] not in spec['profileYears'] or (r['id'],p['year']) in reviewed:continue
   surface=p.get('surface',r.get('surface'))
   if surface in ['dirt','earth','ground','unpaved','mud','gravel','fine_gravel','sand','grass'] or r['kind']=='path' and not surface or r['kind']=='steps':continue
   section=modern.get('crossSection',r.get('crossSection'))
   if section is None:
    pedestrian=r['kind'] in ['footway','pedestrian','cycleway']
    section=dict(lift=.15 if pedestrian else .035,kerbSides=['left','right'],kerbWidth=.18,kerbLift=.17,vergeWidth=1.4 if pedestrian else 2.2,vergeLift=.15,vergeBlend=2)
   p['crossSection']=copy.deepcopy(section)
   p['evidence']=list(dict.fromkeys(p['evidence']+evidence));p['note']=p.get('note','')+' '+note
 for area in data['environment']['parkingAreas']:
  if area['id'] in spec['parkingYears']:
   area['from']=spec['parkingYears'][area['id']];area['evidence']=list(dict.fromkeys(area['evidence']+evidence));area['note']+=' '+note

def apply_street_ground(data,root,reviewed=()):
 spec=json.loads((root/'data/overrides/street-ground-review.json').read_text())
 routes={r['id']:r for r in data['roads']+data['environment']['paths']}
 for patch in spec['profiles']:
  r=routes[patch['id']];p=next((p for p in r['periods'] if p['year']==patch['year']),None)
  if p is None and (r['id'],patch['year']) in reviewed:continue # a later review took the route out of this year
  p['crossSection']=copy.deepcopy(patch['crossSection']);p['evidence']=list(dict.fromkeys(p['evidence']+patch['evidence']));p['note']=p.get('note','')+' '+patch['note']
 data['environment']['paths'].extend(copy.deepcopy(spec['paths']))
 data['environment']['trees'].extend(copy.deepcopy(spec['trees']))
 data['environment']['parkingAreas']=copy.deepcopy(spec['parkingAreas'])

 data['environment']['fleet']=json.loads((root/'data/overrides/vehicle-fleet.json').read_text())
 apply_era_ground(data,root,reviewed)
 # Keep period route exports consistent without rewriting unrelated reports.
 for year in [1985,2005,2025]:
  features=[]
  for r in data['roads']+data['environment']['paths']:
   p=next((p for p in r.get('periods',[]) if p['year']==year and p['confidence'] in ['verified','inferred'] and p['evidence']),None)
   if not p:continue
   features.append(dict(type='Feature',id=r['id'],geometry=dict(type='LineString',coordinates=p.get('points',r['points'])),properties=dict(kind=r['kind'],evidence=p['evidence'],confidence=p['confidence'],note=p.get('note',''),widthMetres=p.get('width',r['width']))))
  folder=root/'data/generated'/str(year);folder.mkdir(parents=True,exist_ok=True)
  (folder/'roads.geojson').write_text(json.dumps(dict(type='FeatureCollection',origin=data['meta']['origin'],units='local metres, east/north',year=year,features=features),ensure_ascii=False))
