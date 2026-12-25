#!/usr/bin/env python3
"""Bake the supplied, credited glTF transforms; preserve its original UVs.

No panorama pixels enter this derivative. Five source rows stay five rows.
Source entrance projections are clipped so address-specific walkable porches
can replace them. Geographic fitting and section repetition live at runtime.
"""
import hashlib,json,math,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
SOURCE=ROOT/'assets/buildings/low-panel/source.glb'
OUT=ROOT/'public/assets/buildings/low-panel'
IDENTITY=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]

def multiply(a,b):
    return [sum(a[k*4+r]*b[c*4+k] for k in range(4)) for c in range(4) for r in range(4)]
def point(m,p):return tuple(sum(m[c*4+r]*p[c] for c in range(3))+m[12+r] for r in range(3))
def clip(poly):
    result=[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        ia=a[2]>=-1e-5;ib=b[2]>=-1e-5
        if ia:result.append(a)
        if ia!=ib:
            t=-a[2]/(b[2]-a[2]);result.append(tuple(x+(y-x)*t for x,y in zip(a,b)))
    return result

def prepare():
    raw=SOURCE.read_bytes();magic,version,size=struct.unpack_from('<III',raw)
    assert magic==0x46546c67 and version==2 and size==len(raw)
    n=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+n]);off=20+n
    binary=raw[off+8:off+8+struct.unpack_from('<I',raw,off)[0]]
    assert 'CC-BY-4.0' in g['asset']['extras']['license']
    def accessor(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
        fmt='<'+{5123:'H',5125:'I',5126:'f'}[a['componentType']]*{'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        start=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',struct.calcsize(fmt))
        return [struct.unpack_from(fmt,binary,start+j*stride) for j in range(a['count'])]
    parts=[];transformed=[]
    def walk(i,parent):
        node=g['nodes'][i];assert not any(k in node for k in ['rotation','translation','scale'])
        m=multiply(parent,node.get('matrix',IDENTITY))
        if 'mesh' in node:
            for primitive in g['meshes'][node['mesh']]['primitives']:
                ps=[point(m,p) for p in accessor(primitive['attributes']['POSITION'])]
                uv=accessor(primitive['attributes']['TEXCOORD_0']);ids=[v[0] for v in accessor(primitive['indices'])]
                transformed.append((primitive['material'],ps,uv,ids))
        for child in node.get('children',[]):walk(child,m)
    for i in g['scenes'][g.get('scene',0)]['nodes']:walk(i,IDENTITY)
    # Main wall core: measured from the baked source mesh, not a local survey.
    xmin=-27.328080600713747;ymin=.006732710246119211;front=.046920567761049
    projected=sorted(set(round(p[0]-xmin,7) for _,ps,_,_ in transformed for p in ps if p[1]-ymin<3.6 and p[2]<front-.1))
    groups=[]
    for x in projected:
        if not groups or x-groups[-1][-1]>3:groups.append([])
        groups[-1].append(x)
    assert len(groups)==2,'Expected two source entrance projections'
    doors=[round((min(xs)+max(xs))/100,7) for xs in groups]
    for material,ps,uv,ids in transformed:
        positions=[];uvs=[];indices=[]
        for k in range(0,len(ids),3):
            tri=[(ps[i][0]-xmin,ps[i][1]-ymin,ps[i][2]-front,*uv[i]) for i in ids[k:k+3]]
            poly=clip(tri) if max(v[1] for v in tri)<3.6 else tri
            for j in range(1,len(poly)-1):
                start=len(positions)//3
                for v in [poly[0],poly[j],poly[j+1]]:positions.extend(round(x,7) for x in v[:3]);uvs.extend(round(x,7) for x in v[3:])
                indices.extend([start,start+1,start+2])
        parts.append(dict(material=material,positions=positions,uvs=uvs,indices=indices))
    OUT.mkdir(parents=True,exist_ok=True)
    for i,image in enumerate(g['images']):
        v=g['bufferViews'][image['bufferView']];start=v.get('byteOffset',0)
        # The site gets these as WebP: run scripts/assets/compress-pictures.mjs afterwards.
        (ROOT/f'assets/buildings/low-panel/material-{i}.jpg').write_bytes(binary[start:start+v['byteLength']])
    value=dict(schemaVersion=1,id='input-render-low-panel',floors=5,sections=2,width=50,depth=12,height=15,doors=doors,parts=parts)
    (OUT/'five-floors.json').write_text(json.dumps(value,separators=(',',':'))+'\n')
    manifest=dict(source=hashlib.sha256(raw).hexdigest(),author=g['asset']['extras'],measuredDoorFractions=doors,triangles=sum(len(p['indices'])//3 for p in parts),outputs={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [OUT/'five-floors.json',*sorted((ROOT/'assets/buildings/low-panel').glob('material-*.jpg'))]})
    (ROOT/'assets/buildings/low-panel/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({k:v for k,v in manifest.items() if k!='author'}))
if __name__=='__main__':prepare()
