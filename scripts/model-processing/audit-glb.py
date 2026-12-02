#!/usr/bin/env python3
"""Read-only stdlib GLB inventory; write a JSON report to stdout."""
import hashlib,json,struct,sys,math
from pathlib import Path
p=Path(sys.argv[1]); raw=p.read_bytes(); magic,version,length=struct.unpack_from('<III',raw)
if magic!=0x46546c67: raise ValueError('Not GLB')
chunks=[]; offset=12; binary=b''; g=None
while offset<len(raw):
    size,kind=struct.unpack_from('<II',raw,offset); payload=raw[offset+8:offset+8+size]
    chunks.append({'type':hex(kind),'bytes':size,'sha256':hashlib.sha256(payload).hexdigest()})
    if kind==0x4e4f534a: g=json.loads(payload)
    if kind==0x004e4942: binary=payload
    offset+=8+size
if g is None: raise ValueError('Missing JSON')
def values(i):
    a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]
    fmt={5120:'b',5121:'B',5122:'h',5123:'H',5125:'I',5126:'f'}[a['componentType']]
    count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    stride=v.get('byteStride',struct.calcsize(fmt)*count); start=v.get('byteOffset',0)+a.get('byteOffset',0)
    return [struct.unpack_from('<'+fmt*count,binary,start+j*stride) for j in range(a['count'])]
identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
def mul(a,b): return [sum(a[k*4+r]*b[c*4+k] for k in range(4)) for c in range(4) for r in range(4)]
def pt(m,v): return [sum(m[k*4+r]*v[k] for k in range(3))+m[12+r] for r in range(3)]
accessors=[]
for i,a in enumerate(g.get('accessors',[])):
    vs=values(i); actual_min=[min(v[j] for v in vs) for j in range(len(vs[0]))]; actual_max=[max(v[j] for v in vs) for j in range(len(vs[0]))]
    accessors.append({'index':i,**a,'measuredMin':actual_min,'measuredMax':actual_max})
meshes=[]; triangles=0
for i,m in enumerate(g.get('meshes',[])):
    ps=[]
    for pr in m['primitives']:
        count=g['accessors'][pr.get('indices',pr['attributes']['POSITION'])]['count']; mode=pr.get('mode',4)
        n=count//3 if mode==4 else max(0,count-2) if mode in (5,6) else 0
        triangles+=n; ps.append({**pr,'elementCount':count,'triangles':n})
    meshes.append({'index':i,'name':m.get('name'),'primitives':ps})
world=[]; transforms=[]
def visit(i,parent):
    n=g['nodes'][i]
    if any(k in n for k in ('translation','rotation','scale')): raise ValueError('TRS support required')
    matrix=mul(parent,n.get('matrix',identity)); transforms.append({'node':i,'worldMatrix':matrix})
    if 'mesh' in n:
        for pr in g['meshes'][n['mesh']]['primitives']: world.extend(pt(matrix,v) for v in values(pr['attributes']['POSITION']))
    for child in n.get('children',[]): visit(child,matrix)
for i in g['scenes'][g.get('scene',0)]['nodes']: visit(i,identity)
lo=[min(v[j] for v in world) for j in range(3)]; hi=[max(v[j] for v in world) for j in range(3)]
images=[]
for i,im in enumerate(g.get('images',[])):
    row={'index':i,**im}
    if 'bufferView' in im:
        v=g['bufferViews'][im['bufferView']]; b=binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]; row.update(bytes=len(b),sha256=hashlib.sha256(b).hexdigest())
    images.append(row)
externals=[{'kind':k,'index':i,'uri':x['uri']} for k in ('buffers','images') for i,x in enumerate(g.get(k,[])) if 'uri' in x and not x['uri'].startswith('data:')]
r={'sourceFile':str(p),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'glbVersion':version,'declaredLength':length,'chunks':chunks,'asset':g.get('asset'),'extras':g.get('extras'),'extensionsUsed':g.get('extensionsUsed',[]),'extensionsRequired':g.get('extensionsRequired',[]),'externalResources':externals,'nodes':g.get('nodes',[]),'worldTransforms':transforms,'meshes':meshes,'accessors':accessors,'materials':g.get('materials',[]),'textures':g.get('textures',[]),'images':images,'triangles':triangles,'positionAccessorVertices':sum(a['count'] for i,a in enumerate(g['accessors']) if i in {pr['attributes']['POSITION'] for m in g['meshes'] for pr in m['primitives']}),'transformedBounds':{'min':lo,'max':hi,'dimensions':[hi[j]-lo[j] for j in range(3)]},'warnings':[]}
if length!=len(raw): r['warnings'].append('GLB declared length differs from file size')
print(json.dumps(r,indent=2))
