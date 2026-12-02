#!/usr/bin/env python3
"""Deterministic geometry-only preparation of the attributed user-supplied II-57 GLB."""
import collections,hashlib,json,math,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
SOURCE=ROOT/'assets/buildings/ii57/source.glb'
PITCH=3900/14  # exact repeated source vertical pitch, independently fitted below
CUT_LOW=100+5*PITCH
CUT_HIGH=CUT_LOW+PITCH
LEFT=-2571.372802734375
RIGHT=1.268310546875
MODULE=RIGHT-LEFT
XMIN=-5144.3486328125
XMAX=2573.9140625
FRONT=610.2811279296875
REAR=-678.57421875
PORCHES=[(-3710.2,-3389.8),(-1753,-1432.5),(1435,1755.5)]
EPS=1e-7

def load():
    raw=SOURCE.read_bytes(); magic,ver,size=struct.unpack_from('<III',raw)
    assert magic==0x46546c67 and ver==2 and size==len(raw)
    off=12; g=None; binary=None
    while off<len(raw):
        n,typ=struct.unpack_from('<II',raw,off); data=raw[off+8:off+8+n];off+=8+n
        if typ==0x4e4f534a:g=json.loads(data)
        elif typ==0x004e4942:binary=data
    def accessor(i):
        a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]; fmt={5125:'I',5126:'f'}[a['componentType']]*{'SCALAR':1,'VEC3':3}[a['type']]
        start=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',struct.calcsize('<'+fmt))
        return [struct.unpack_from('<'+fmt,binary,start+j*stride) for j in range(a['count'])]
    result=[]
    for mesh in g['meshes']:
        for pr in mesh['primitives']:
            assert pr.get('mode',4)==4
            ps=accessor(pr['attributes']['POSITION']);ns=accessor(pr['attributes']['NORMAL']);ids=[v[0] for v in accessor(pr['indices'])]
            result.append((pr['material'],[[tuple(ps[i])+tuple(ns[i]) for i in ids[j:j+3]] for j in range(0,len(ids),3)]))
    return raw,g,result

def interpolate(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def clip(poly,axis,bound,less):
    if not poly:return []
    out=[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        da=(a[axis]-bound)*(1 if less else -1);db=(b[axis]-bound)*(1 if less else -1)
        ina=da<=EPS;inb=db<=EPS
        if ina:out.append(a)
        if ina!=inb:
            q=list(interpolate(a,b,(bound-a[axis])/(b[axis]-a[axis])));q[axis]=bound;out.append(tuple(q))
    return out

def triangulate(poly):return [[poly[0],poly[i],poly[i+1]] for i in range(1,len(poly)-1)]
def half(tri,axis,bound,less):return triangulate(clip(tri,axis,bound,less))
def slab(tri,axis,low,high):return triangulate(clip(clip(tri,axis,low,False),axis,high,True))
def move(tri,axis,amount):return [tuple(v[i]+(amount if i==axis else 0) for i in range(6)) for v in tri]
def mirror(tri,plane):
    # Reflection changes handedness: reverse its triangle winding too.
    return [tuple((2*plane-v[i]) if i==0 else -v[i] if i==3 else v[i] for i in range(6)) for v in reversed(tri)]
def area2(tri):
    a,b,c=tri;u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)]
    return sum((u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3])**2 for i in range(3))

def glass_uvs(positions,indices):
    """Normalize each connected glass pane to a horizontal/vertical unit square."""
    count=len(positions)//3;parent=list(range(count))
    def root(i):
        while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
        return i
    for k in range(0,len(indices),3):
        a,b,c=indices[k:k+3];r=root(a);parent[root(b)]=r;parent[root(c)]=r
    groups=collections.defaultdict(list)
    for i in range(count):groups[root(i)].append(i)
    uv=[0.0]*(count*2)
    for ids in groups.values():
        ps=[positions[i*3:i*3+3] for i in ids]
        # Longest horizontal chord defines a consistent pane-horizontal axis.
        a,b=max(((a,b) for a in ps for b in ps),key=lambda ab:(ab[0][0]-ab[1][0])**2+(ab[0][2]-ab[1][2])**2)
        dx,dz=b[0]-a[0],b[2]-a[2];length=math.hypot(dx,dz)
        if dx<0 or (abs(dx)<1e-8 and dz<0):dx,dz=-dx,-dz
        hs=[(p[0]*dx+p[2]*dz)/length if length>1e-9 else 0 for p in ps];ys=[p[1] for p in ps]
        lo,hi=min(hs),max(hs);bottom,top=min(ys),max(ys)
        for i,h,y in zip(ids,hs,ys):uv[i*2:i*2+2]=[round((h-lo)/(hi-lo),7) if hi>lo else 0,round((y-bottom)/(top-bottom),7) if top>bottom else 0]
    return uv

def prepare(source,sections):
    parts=[];stats=[]
    xmin=XMIN;xmax=XMAX+(2*MODULE if sections==5 else 0);center=(xmin+xmax)/2
    for material,tris in source:
        floors=[];porch_count=0
        for tri in tris:
            # Keep lower and upper halfspaces; discard one complete internal storey.
            floors.extend(half(tri,2,CUT_LOW,True))
            floors.extend(move(t,2,-PITCH) for t in half(tri,2,CUT_HIGH,False))
        clean=[]
        for tri in floors:
            # Only authored entrance bounding boxes, not the low balcony fronts.
            is_porch=material==0 and max(v[2] for v in tri)<300 and any(min(v[0] for v in tri)>=a-1e-3 and max(v[0] for v in tri)<=b+1e-3 for a,b in PORCHES)
            if is_porch and max(v[1] for v in tri)>FRONT:
                clipped=half(tri,1,FRONT,True);porch_count+=1;clean.extend(clipped)
            else:clean.append(tri)
        expanded=[]
        for tri in clean:
            if sections==3:expanded.append(tri);continue
            # Original left and central section stay; original right shifts by 2P.
            expanded.extend(half(tri,0,RIGHT,True))
            expanded.extend(move(t,0,2*MODULE) for t in half(tri,0,RIGHT,False))
            for t in slab(tri,0,LEFT,RIGHT):
                expanded.append(mirror(t,RIGHT))
                expanded.append(move(t,0,2*MODULE))
        positions=[];normals=[];indices=[];weld={};dropped=0
        for tri in expanded:
            rounded=[(round((v[0]-center)*.01,7),round(v[2]*.01,7),round(v[1]*.01,7)) for v in tri]
            if area2(tri)<1e-12 or area2(rounded)<=1e-20:dropped+=1;continue
            # axis swap changes handedness once more.
            for v in reversed(tri):
                n=(v[3],v[5],v[4]);length=math.sqrt(sum(x*x for x in n));assert length>0
                pos=(round((v[0]-center)*.01,7),round(v[2]*.01,7),round(v[1]*.01,7))
                normal=tuple(round(x/length,7) for x in n)
                key=pos+normal
                if key not in weld:
                    weld[key]=len(positions)//3;positions.extend(pos);normals.extend(normal)
                indices.append(weld[key])
        part={'material':material,'positions':positions,'normals':normals,'indices':indices}
        if material==1:part['uvs']=glass_uvs(positions,indices)
        parts.append(part)
        stats.append({'material':material,'sourceTriangles':len(tris),'preparedTriangles':len(indices)//3,'vertices':len(positions)//3,'porchTrianglesClipped':porch_count,'zeroAreaTrianglesDiscarded':dropped})
    doors=[(-3881.261,0),(-1261.49,0),(1264.026,0)]
    if sections==5:
        # original central door, mirrored central, translated central, shifted right
        doors=[doors[0],doors[1],(2*RIGHT-doors[1][0],0),(doors[1][0]+2*MODULE,0),(doors[2][0]+2*MODULE,0)]
    result={'schemaVersion':1,'sections':sections,'floors':12,'axes':'X longitudinal, Y vertical, Z transverse; metres','core':{'xMin':round((xmin-center)*.01,7),'xMax':round((xmax-center)*.01,7),'zMin':round(REAR*.01,7),'zMax':round(FRONT*.01,7)},'frontZ':round(FRONT*.01,7),'floorPitch':PITCH*.01,'plinth':1.0,'floorOrigin':1.0,'residentialTop':(3721.428571428571-PITCH)*.01,'bodyHeight':(4000-PITCH)*.01,'totalHeight':(4250-PITCH)*.01,'doors':[{'x':round((x-center)*.01,7),'normalizedX':(x-xmin)/(xmax-xmin)} for x,_ in sorted(doors)],'parts':parts,'attribution':{'title':'II-57','author':'Alexander Motoonoff (@motoonoff)','source':'https://sketchfab.com/3d-models/ii-57-f05c7cf6e11247eeb4809880a93426e6','license':'CC BY 4.0','licenseUrl':'https://creativecommons.org/licenses/by/4.0/','changes':'Removed one internal storey and entrance projections, removed source node transforms, remapped axes/scale, recentered; five-section derivative alternates mirrored central modules.'},'measurements':{'metricScaleIsInferred':True,'coreBoundsAreInferredEnvelope':True,'sourceScaleMetresPerUnit':.01,'sourceModuleLengthUnits':MODULE,'sourceSeamXUnits':[LEFT,RIGHT],'sourcePorchCentersXUnits':[-3549.999,-1592.745,1595.282],'stairWindowCentersAreDoorAlignmentProxy':True,'removedStoreySourceZUnits':[CUT_LOW,CUT_HIGH],'floorOrigin':1.0,'residentialTop':(3721.428571428571-PITCH)*.01,'roofBodyBottom':(3721.428571428571-PITCH)*.01,'roofParapetTop':(4056.94189453125-PITCH)*.01,'typicalFirstWindowSill':2.14882080078125,'typicalWindowHeight':1.451351318359375,'stats':stats}}
    return result

def main():
    raw,g,source=load();out=ROOT/'public/assets/buildings/ii57';out.mkdir(parents=True,exist_ok=True)
    archive=ROOT/'assets/buildings/ii57';archive.mkdir(parents=True,exist_ok=True);(archive/'source.glb').write_bytes(raw)
    reports=[]
    for sections in (3,5):
        result=prepare(source,sections);p=out/f'ii57-{sections}sections-12floors.json';p.write_text(json.dumps(result,separators=(',',':'))+'\n')
        reports.append({'file':str(p.relative_to(ROOT)),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'stats':result['measurements']['stats'],'core':result['core'],'doors':result['doors']})
    report={'sourceSha256':hashlib.sha256(raw).hexdigest(),'outputs':reports,'algorithm':['Ignore all source nodes, use untransformed POSITION/NORMAL accessor geometry.','Clip every triangle against Z<=1492.857142857 and Z>=1771.428571429; translate upper geometry down278.571428571sourceunits, retaining roof. Interpolate and renormalize normals.','Remove entrance projections only in the three measured entrance X boxes, below300sourceunits and beyond front core Y610.2811; clip triangles on that plane. Preserve all other lower facade/balcony geometry.','For five sections clip central module X[-2571.372802734,1.268310547]; append its reflection about right seam and its translation by2modulelengths. Shift original right section by2modulelengths. Reflection alternates asymmetric seam profiles; reverse triangle winding.','Remap source(X,Y,Z) to output(X,Z,Y)*.01, recenter longitudinally; reverse winding for axis swap. Weld exact rounded position+normal pairs,7decimalplaces; discard numerically zero-area triangles.'],'limitations':['Source dimensions and core envelope are inferred, not a metric survey or an address-specific match.','No textures added. Glass UVs normalize each connected pane using its longest horizontal chord and vertical extent; original wall cutouts/frames retained. Material slots preserved.','Core transverse envelope approximates primary walls; original sections include small angular/asymmetric facade offsets.','No capping surfaces added at clipping planes: matching storey/module interfaces join surface geometry. Source model itself is not asserted watertight.','Source13windowrows become12; floor count is a measured derivative correction, not proof of original asset variant.','Source archive is preserved byte-for-byte; root ii-57.glb remains untouched.']}
    (ROOT/'reports/ii57-preparation.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':main()
