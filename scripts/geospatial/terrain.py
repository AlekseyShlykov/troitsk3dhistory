"""Condition a coarse satellite DTM for street-scale rendering, without scaling Y.

The original crop remains untouched. Low-pass filtering removes unsupported
cell-scale bumps; inferred level building aprons prevent DEM error becoming a
multi-metre foundation. These corrections are modelling assumptions, not survey
measurements or historical earthworks. All parameters and deltas are exported.
"""
import hashlib
import json
import math
import statistics


def sample(grid, heights, x, z):
    u=max(0,min(grid['columns']-1,(x-grid['x0'])/grid['step']))
    v=max(0,min(grid['rows']-1,(z-grid['z0'])/grid['step']))
    i=min(grid['columns']-2,int(u));j=min(grid['rows']-2,int(v));a=u-i;b=v-j
    at=lambda dx,dz:heights[(j+dz)*grid['columns']+i+dx]
    return (at(0,0)+(at(1,0)-at(0,0))*a+(at(0,1)-at(0,0))*b if a+b<=1
            else at(1,1)+(at(0,1)-at(1,1))*(1-a)+(at(1,0)-at(1,1))*(1-b))


def distance(x,z,ring):
    inside=False;nearest=float('inf')
    for a,b in zip(ring,ring[1:]+ring[:1]):
        dx=b[0]-a[0];dz=b[1]-a[1]
        t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
        nearest=min(nearest,math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return 0 if inside else nearest


def condition(source, buildings, config):
    heights=source['heights'];cols=source['columns'];rows=source['rows']
    sigma=config['gaussianSigmaMetres']/source['step'];radius=math.ceil(3*sigma)
    kernel=[math.exp(-k*k/(2*sigma*sigma)) for k in range(-radius,radius+1)];den=sum(kernel)
    horizontal=[sum(heights[j*cols+max(0,min(cols-1,i+k))]*w for k,w in zip(range(-radius,radius+1),kernel))/den for j in range(rows) for i in range(cols)]
    smooth=[sum(horizontal[max(0,min(rows-1,j+k))*cols+i]*w for k,w in zip(range(-radius,radius+1),kernel))/den for j in range(rows) for i in range(cols)]
    pads=[]
    for b in buildings:
        if b['id'] not in config['buildingPadIds']:continue
        ring=b['footprint'];cx=sum(p[0] for p in ring)/len(ring);cz=sum(p[1] for p in ring)/len(ring)
        target=statistics.median([sample(source,smooth,*p) for p in ring]+[sample(source,smooth,cx,cz)])
        pads.append(dict(id=b['id'],ring=ring,height=target,bounds=[min(p[0] for p in ring),min(p[1] for p in ring),max(p[0] for p in ring),max(p[1] for p in ring)]))
    step=config['runtimeStep'];columns=round((cols-1)*source['step']/step)+1;rows_out=round((rows-1)*source['step']/step)+1
    apron=config['apronMetres'];blend=config['blendMetres'];out=[]
    for j in range(rows_out):
        z=source['z0']+j*step
        for i in range(columns):
            x=source['x0']+i*step;base=sample(source,smooth,x,z);total=base;weight=1
            for p in pads:
                a,b,c,d=p['bounds']
                if x<a-blend or x>c+blend or z<b-blend or z>d+blend:continue
                dist=distance(x,z,p['ring'])
                if dist>=blend:continue
                t=max(0,(dist-apron)/(blend-apron));w=(1-t*t*(3-2*t))**2
                w=w/max(1e-9,1-w);total+=w*p['height'];weight+=w
            out.append(round(total/weight,3))
    result={**source,'columns':columns,'rows':rows_out,'step':step,'heights':out,'min':min(out),'max':max(out)}
    result['reference']=round(sample(result,out,0,0),3)
    result['conditioning']=dict(**config,verticalScale=1,horizontalScale=1,confidence='inferred',sourceCropSha256=hashlib.sha256(json.dumps(source,sort_keys=True).encode()).hexdigest(),
        note=str(config['gaussianSigmaMetres'])+' m Gaussian low-pass plus inferred level aprons. Metres remain 1:1. Building-pad corrections are not ground survey data; the unchanged source crop is retained separately.',
        pads=[dict(id=p['id'],height=round(p['height'],3)) for p in pads])
    result['note']+=' Runtime model additionally smooths coarse DEM artifacts and levels building aprons; see conditioning metadata. This does not improve source precision.'
    return result
