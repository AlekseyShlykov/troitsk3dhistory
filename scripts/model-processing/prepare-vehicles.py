#!/usr/bin/env python3
"""Deterministic CC0 OBJ -> small shared Babylon templates. Original UVs kept.
Dimensions are fitted visual estimates, not vehicle engineering measurements.
No panorama pixels enter these assets. Normals are recomputed by the runtime.
"""
import hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
SPECS=[('vaz-classic','madmedicsoft/vaz.obj',[1.61,1.44,4.07]),('sedan','kenney/sedan.obj',[1.78,1.48,4.5]),('hatchback','kenney/hatchback-sports.obj',[1.78,1.48,4.1]),('suv','kenney/suv.obj',[1.88,1.76,4.65]),('van','kenney/van.obj',[1.94,1.95,4.9])]
def obj(path,dimensions):
 vertices=[];uv=[];faces=[]
 for line in path.read_text().splitlines():
  p=line.split()
  if not p:continue
  if p[0]=='v':vertices.append(list(map(float,p[1:4])))
  elif p[0]=='vt':uv.append(list(map(float,p[1:3])))
  elif p[0]=='f':
   face=[]
   for ref in p[1:]:
    v=ref.split('/');face.append((int(v[0])-1,int(v[1])-1 if len(v)>1 and v[1] else None))
   for i in range(1,len(face)-1):faces.append([face[0],face[i],face[i+1]])
 lo=[min(p[i] for p in vertices) for i in range(3)];hi=[max(p[i] for p in vertices) for i in range(3)]
 ps=[];uvs=[];indices=[]
 for face in faces:
  start=len(ps)//3
  for v,t in face:
   p=vertices[v];q=[(p[i]-lo[i])/(hi[i]-lo[i])*dimensions[i] for i in range(3)];q[0]-=dimensions[0]/2;q[2]-=dimensions[2]/2
   ps.extend(round(c,6) for c in q);uvs.extend(uv[t] if t is not None else [0,0])
  # OBJ is CCW in a right-handed coordinate system; Babylon's default is CW.
  indices.extend([start,start+2,start+1])
 return dict(positions=ps,uvs=uvs,indices=indices)
def main():
 assets=[];sources={}
 for name,file,dim in SPECS:
  p=ROOT/'assets/vehicles'/file;geometry=obj(p,dim)
  assets.append(dict(id=name,dimensions=dim,**geometry));sources[file]=hashlib.sha256(p.read_bytes()).hexdigest()
 out=ROOT/'public/assets/vehicles/models.json';out.write_text(json.dumps(dict(schemaVersion=1,models=assets),separators=(',',':'))+'\n')
 manifest=dict(sources=sources,outputSHA256=hashlib.sha256(out.read_bytes()).hexdigest(),models=[dict(id=a['id'],triangles=len(a['indices'])//3,dimensions=a['dimensions']) for a in assets])
 (ROOT/'assets/vehicles/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps(manifest['models']))
if __name__=='__main__':main()
