"""Add separately sourced north-side buildings, sports geometry and fences.

Discovery geometry is not physical chronology. Resolve surviving OSM IDs at
2025-12-31 and retain a new raw file, never overwrite the preceding extracts.
"""
import json,sys,xml.etree.ElementTree as ET
from pathlib import Path
from client import Collector,ROOT
sys.path.insert(0,str(ROOT/'scripts/geospatial'))
from scope import inside,clip_line
STAMP='2025-12-31T23:59:59Z'
def east_frontage():
 # The second modern renovation block is just beyond the first frontage scope.
 # Its way AND every source node already predate the cutoff; no timestamp is
 # interpreted as a construction date. Retain this small supplement separately.
 source=ROOT/'data/raw/osm/expansion-current.osm';target=ROOT/'data/raw/osm/yubileynaya-east-2025.json'
 if target.exists():return
 root=ET.parse(source).getroot();nodes={n.get('id'):n for n in root.findall('node')}
 way=next(w for w in root.findall('way') if w.get('id')=='44104681')
 refs=[nodes[n.get('ref')] for n in way.findall('nd')]
 assert all(e.get('timestamp')<=STAMP for e in [way,*refs])
 e=dict(type='way',id=44104681,version=int(way.get('version')),timestamp=way.get('timestamp'),tags={t.get('k'):t.get('v') for t in way.findall('tag')},geometry=[dict(lon=float(n.get('lon')),lat=float(n.get('lat'))) for n in refs],evidence='osm-versions-2025')
 target.write_text(json.dumps(dict(osmSnapshotDate=STAMP,license='ODbL-1.0',source=str(source.relative_to(ROOT)),note='Existing source way and nodes all predate2025 cutoff. Sportivnaya3 modern block; chronology interpreted separately.',elements=[e]),ensure_ascii=False,indent=2)+'\n')

def main():
 east_frontage()
 target=ROOT/'data/raw/osm/yubileynaya-2025.json'
 if target.exists():print('Retaining',target.name);return
 client=Collector(delay=1)
 south=ROOT/'data/raw/osm/plaza-borders-current.osm';url='https://api.openstreetmap.org/api/0.6/map?bbox=37.288,55.464,37.306,55.4707'
 if not south.exists():
  south.write_bytes(client.get(url,'Plaza and south-side fence discovery','ODbL-1.0'))
  south.with_suffix('.source.json').write_text(json.dumps(dict(url=url,collectedAt='2026-11-28',license='ODbL-1.0',note='Discovery only; separate2025 version reconstruction applies.'),indent=2)+'\n')
 nodes={};ways={};relations={}
 for p in [ROOT/'data/raw/osm/expansion-current.osm',south]:
  root=ET.parse(p).getroot()
  for n in root.findall('node'):nodes[n.get('id')]=n
  for w in root.findall('way'):ways[w.get('id')]=w
  for r in root.findall('relation'):relations[r.get('id')]=r
 known=set()
 for p in [ROOT/'data/raw/osm/2025.json',ROOT/'data/raw/osm/expansion-2025.json']:
  known.update((e['type'],str(e['id'])) for e in json.loads(p.read_text())['elements'])
 scope=json.loads((ROOT/'data/project.json').read_text())['expansion']['polygonWgs84']
 tags=lambda e:{t.get('k'):t.get('v') for t in e.findall('tag')}
 def geom(w):return [[float(nodes[n.get('ref')].get('lon')),float(nodes[n.get('ref')].get('lat'))] for n in w.findall('nd') if n.get('ref') in nodes]
 def selected(p):return bool(p) and (any(inside(v,scope) for v in p) or bool(clip_line(p,scope)))
 def version(kind,e,id):
  if e is not None and e.get('timestamp','')<=STAMP:return e
  body=client.get('https://api.openstreetmap.org/api/0.6/%s/%s/history'%(kind,id),'Yubileynaya2025 official history','ODbL-1.0')
  eligible=[e for e in ET.fromstring(body).findall(kind) if e.get('timestamp','')<=STAMP]
  return eligible[-1] if eligible and eligible[-1].get('visible','true')!='false' else None
 result={};resolved={}
 def resolve(id):
  if ('way',id) in result:return
  e=version('way',ways.get(id),id)
  if e is None:return
  points=[]
  for n in e.findall('nd'):
   ref=n.get('ref')
   if ref not in resolved:resolved[ref]=version('node',nodes.get(ref),ref)
   node=resolved[ref]
   if node is None:return
   points.append(dict(lon=float(node.get('lon')),lat=float(node.get('lat'))))
  result[('way',id)]=dict(type='way',id=int(id),version=int(e.get('version')),timestamp=e.get('timestamp'),tags=tags(e),geometry=points,evidence='osm-versions-2025')
 candidates=[id for id,w in ways.items() if ('way',id) not in known and any(k in tags(w) for k in ['building','highway','leisure','barrier']) and selected(geom(w))]
 for i,id in enumerate(candidates):
  resolve(id)
  if i%15==0:print('Resolved',i+1,'/',len(candidates),'ways',flush=True)
 for id,r in relations.items():
  if ('relation',id) in known or 'building' not in tags(r):continue
  pts=[p for m in r.findall('member') if m.get('type')=='way' and m.get('ref') in ways for p in geom(ways[m.get('ref')])]
  if not selected(pts):continue
  e=version('relation',r,id)
  if e is None:continue
  members=[dict(type=m.get('type'),ref=int(m.get('ref')),role=m.get('role','')) for m in e.findall('member')]
  for m in members:
   if m['type']=='way':resolve(str(m['ref']))
  result[('relation',id)]=dict(type='relation',id=int(id),version=int(e.get('version')),timestamp=e.get('timestamp'),tags=tags(e),members=members,evidence='osm-versions-2025')
 target.write_text(json.dumps(dict(osmSnapshotDate=STAMP,license='ODbL-1.0',scope=scope,coverage='Surviving source IDs only; mapping date is not construction date. Fences/sports surfaces require separate appearance and period interpretation.',elements=list(result.values())),ensure_ascii=False,separators=(',',':'))+'\n')
 print('Saved',len(result),'elements',len(resolved),'nodes',flush=True)
if __name__=='__main__':main()
