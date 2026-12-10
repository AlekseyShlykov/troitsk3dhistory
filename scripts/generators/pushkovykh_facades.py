"""Deterministic original geometry from a separate, manually reviewed facade spec.

No network/imagery input here. Geography and capture-year evidence remain in
separate files; hidden repetitions and metre dimensions are explicit estimates.
"""
import copy
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EV = 'pushkovykh-facades-2026-12-10'


def attr(value, note):
    return dict(value=value, confidence='inferred', evidence=[EV], note=note)


def main():
    world = {b['id']: b for b in json.loads((ROOT/'public/data/world.json').read_text())['buildings']}
    specs = json.loads((ROOT/'data/overrides/pushkovykh-facade-specs.json').read_text())['buildings']
    geography = json.loads((ROOT/'data/overrides/pushkovykh-frontage-geography.json').read_text())
    patches = {}
    for bid, spec in specs.items():
        kind = spec['type']
        if bid.startswith('manual-'):
            geo = geography['buildings'][bid]
            b = dict(id=bid, osmId=0, address=geo['address'], kind=geo['kind'], footprint=geo['footprint'], name=None,
                     floors=attr(spec['floors'], 'Two main levels interpreted from the2012 reference; metric height and hidden details inferred.'),
                     height=attr(spec.get('height',6.8), 'Envelope height estimate, not surveyed.'),
                     completed=dict(value=None, confidence='unknown', evidence=[]), started=dict(value=None, confidence='unknown', evidence=[]),
                     demolished=dict(value=None, confidence='unknown', evidence=[]), series=dict(value=None, confidence='unknown', evidence=[]),
                     facade=attr('paint', spec['note']), presence=attr('Separate address8 confirmed by the public map;2025 partly masked,2012 supplies the red-brick/green-roof form. Historical presence unresolved.', spec['note']),
                     states=[], tags={'building':'house','addr:street':'улица Пушковых','addr:housenumber':'8'}, observedPeriods=[2025], background=False)
            patch = copy.deepcopy(b)
        else:
            b = copy.deepcopy(world[bid])
            patch = {}
            if bid in geography['buildings']:
                b['footprint'] = geography['buildings'][bid]['footprint']
                patch['footprint'] = copy.deepcopy(b['footprint'])
                patch['geometryNote'] = geography['note']
        fp = b['footprint']
        lengths = [math.dist(a, fp[(i+1) % len(fp)]) for i,a in enumerate(fp)]
        wall = spec['wall'];plinth = spec.get('plinth', '#8e8d85')
        patch['facade'] = attr('brick' if kind in ('brick-flat','townhouse','garages') else 'paint', 'Visible material interpretation; texture is original procedural art.')
        patch['architecture'] = attr({**b.get('architecture', {}).get('value', {}), 'facadeColor':wall}, 'Panorama colour interpreted by eye, not a sampled photographic texture.')
        patch['appearance'] = attr(dict(**{'from':2025},facadeColor=wall, balconyEdges=[], balconyEvery=0, balconyWidth=2.4, balconyDepth=.9,
                                        plinthColor=plinth, plinthHeight=.5), 'Address-specific visible surfaces; hidden counts/dimensions remain estimates.')
        parts = []
        palette = {key:dict(finish=finish,color=col) for key,finish,col in [
            ('wall','paint',wall),('brick','brick',wall),('base','paint',plinth),('trim','paint','#deded2'),
            ('glass','glass',spec.get('glass','#5d7176')),('frame','metal',spec.get('frame','#e1e3d8')),
            ('metal','metal','#797a72'),('roof','metal',spec.get('roof','#737871')),
            ('cream','paint',spec.get('cream','#dfd2b2')),('brown','paint',spec.get('brown','#78685f')),
            ('orange','paint','#d26b3e'),('green','paint','#496b54')]}
        def box(edge,s,d,y,mat,**kw):
            parts.append(dict(kind='box',edge=edge,s=s,d=d,y=y,mat=mat,**kw))
        def pane(edge,s,y,d=.06,frame='frame',divisions=2):
            parts.append(dict(kind='pane',edge=edge,s=s,y=y,d=d,glass='glass',frame=frame,divisions=divisions))
        def beam(edge,a,c,w=.065,h=.065,mat='trim'):
            parts.append(dict(kind='beam',edge=edge,**{'from':a,'to':c},w=w,h=h,mat=mat))
        def finish(edges,material='stucco',colour=wall,columns=None):
            return dict(**{'from':2025},edges=edges,finish=material,color=colour,windowColumns=columns or [])
        def windows(edge,count,width=1.5,height=1.5):
            return dict(**{'from':2025},edge=edge,columns=[dict(fraction=round((i+.5)/count,6),width=width,height=height,offsets=[.8],skipGroundLow=False) for i in range(count)])
        finishes=[];layouts=[]
        if kind in ('old-render','brick-flat','kindergarten'):
            patch['verticalProfile'] = attr(dict(floorHeights=[3.05,3.05] if kind=='old-render' else [3.2,3.2] if kind=='kindergarten' else [2.85]*spec['floors'],plinth=.5,roofSlab=.18,technicalHeight=0), 'Estimated floor pitches; no extra attic facade row.')
            H = sum(patch['verticalProfile']['value']['floorHeights'])+.68
            for edge,L in enumerate(lengths):
                if kind=='old-render':
                    count=spec['frontBays'] if L>20 else spec['endBays'];width=1.55 if L<20 else 1.8
                else:
                    count=spec.get('longBays',12) if L>25 else spec.get('endBays',2);width=1.8
                layouts.append(windows(edge,count,width))
                finishes.append(finish([edge], 'brick' if kind=='brick-flat' else 'stucco'))
                if kind=='kindergarten':finishes[-1].update(brickBase=3.45,baseColor=plinth)
                box(edge,[0,L],[-.03,.22],[H-.22,H+.03],'trim')
                if kind=='brick-flat':
                    # Thin ochre brick courses and sparse vents under the roof, not another window storey.
                    for y in [H-.75]+[.5+k*2.85 for k in range(1,spec['floors'])]:box(edge,[0,L],[.018,.045],[y,y+.075],'cream')
                    for i in range(max(1,round(L/6.5))):
                        s=(i+.5)*L/max(1,round(L/6.5));box(edge,[s-.12,s+.12],[.024,.055],[H-.54,H-.30],'metal')
            if kind=='old-render':
                patch['entrances']=attr([], 'No doorway on the observed street face; the photographed rear door is authored separately where visible.')
                if spec.get('balconies'):
                    e=(spec['frontEdge']+2)%4;c=lengths[e]/2
                    pane(e,[c-.65,c+.65],[.25,2.65],.08)
                    box(e,[c-1.0,c+1.0],[0,1.3],[2.8,2.94],'roof')
                    box(e,[c-1.0,c+1.0],[0,1.3],[.03,.22],'base',walk=True)
                patch['pitchedRoof']=attr(dict(**{'from':2025},rise=spec['roofRise'],overhang=.38,color=spec['roof']), 'Brown/grey hip roof; rise inferred from perspective.')
                edge=spec['gableEdge'];c=lengths[edge]/2;half=spec['gableWidth']/2
                # Shaped pediment: curved shoulders, stepped ledges and a segmental crown.
                profile=[(-1,0),(-1,.22),(-.83,.24),(-.78,.42),(-.69,.55),(-.63,.8),(-.57,.82),(-.57,1.05),(-.35,1.05)]
                profile += [(x,1.05+.43*math.sqrt(max(0,1-(x/.35)**2))) for x in [-.28,-.21,-.14,-.07,0,.07,.14,.21,.28,.35]]
                profile += [(.57,1.05),(.57,.82),(.63,.8),(.69,.55),(.78,.42),(.83,.24),(1,.22),(1,0)]
                outline=[[round(c+x*half,4),round(H+y,4)] for x,y in profile]
                parts.append(dict(kind='profile-wall',edge=edge,outline=outline,d=[-.22,.2],mat='wall'))
                for a,q in zip(outline,outline[1:]):beam(edge,[a[0],.24,a[1]],[q[0],.24,q[1]],.09,.09,'base')
                for r,mat,depth in [(.42,'trim',.27),(.29,'glass',.3)]:parts.append(dict(kind='disc',edge=edge,s=c,y=H+.75,r=r,depth=.03,d0=depth,mat=mat))
                for edge in range(len(fp)):
                    # Original shallow sills, not photo decals.
                    for col in layouts[edge]['columns']:
                        for y in [1.29,4.34]:
                            s=col['fraction']*lengths[edge];box(edge,[s-col['width']/2-.1,s+col['width']/2+.1],[.02,.16],[y-.1,y],'trim')
                for k,f in enumerate(spec.get('balconies',[])):
                    e=spec['frontEdge'];c=f*lengths[e];bw=2.8;yb=3.6
                    box(e,[c-bw/2,c+bw/2],[0,1.05],[yb,yb+.14],'base')
                    parts.append(dict(kind='rail',edge=e,points=[[c-bw/2,0,yb+.14],[c-bw/2,1.02,yb+.14],[c+bw/2,1.02,yb+.14],[c+bw/2,0,yb+.14]],mat='metal',heights=[.22,.92],post=.22))
                    # The left balcony has white lower panels and enclosure; right has a thin hood/open rails.
                    if k==0:
                        box(e,[c-bw/2,c+bw/2],[.98,1.03],[yb+.15,yb+.8],'trim');pane(e,[c-bw/2+.06,c+bw/2-.06],[yb+.85,yb+2.35],1.04,divisions=3)
                    else:box(e,[c-bw/2-.1,c+bw/2+.1],[0,1.2],[yb+2.6,yb+2.68],'roof')
                if spec.get('balconies'):
                    # Broad door openings behind the two observed balcony platforms.
                    e=spec['frontEdge']
                    for f in spec['balconies']:pane(e,[f*lengths[e]-1.25,f*lengths[e]+1.25],[3.75,6.1])
            elif kind=='brick-flat':
                edges=spec['balconyEdges'];fr=spec['balconyFractions'];patch['appearance']['value'].update(balconyEdges=edges,balconyWidth=spec.get('balconyWidth',2.4),balconyColumns=[dict(edge=e,fractions=fr,width=spec.get('balconyWidth',2.4)) for e in edges])
                if 'entryEdge' in spec:
                    e=spec['entryEdge'];c=lengths[e]*spec['entryFraction'];patch['entrances']=attr([], 'Observed entrance is supplied by the authored assembly; generic mid-wall porch omitted.')
                    box(e,[c-3.7,c+3.7],[.02,.08],[.5,3.5],'green');pane(e,[c-.9,c+.9],[.1,2.8],.12)
                    box(e,[c-4.8,c+4.8],[0,2.0],[3.55,3.88],'metal');box(e,[c-4.45,c-4.25],[1.68,1.88],[0,3.55],'metal',solid=True)
                    for k in range(3):box(e,[c-4.7,c+4.7],[.1+k*.6,.1+(k+1)*.6],[-.25,.12-k*.06],'base',walk=True)
                    for col in layouts[e]['columns']:
                        s=col['fraction']*lengths[e]
                        if abs(s-c)>4.4:pane(e,[s-1.1,s+1.1],[.75,2.9],.06)
            else:
                patch['entrances']=attr([], 'School entrance extension authored from the partially visible courtyard; no default residential porch.')
                patch['pitchedRoof']=attr(dict(**{'from':2025},rise=1.45,overhang=.45,color=spec['roof']), 'Grey pitched roof, height estimated; rear profile hidden.')
                e=spec['frontEdge'];L=lengths[e]
                box(e,[-3,L*.47],[0,3.7],[0,3.7],'orange',solid=True)
                for s in [.7,4.8]:pane(e,[s-1.2,s+1.2],[.85,3.0],3.76)
                box(e,[-3.2,L*.47+.2],[-.15,3.9],[3.7,3.88],'roof')
        elif kind=='townhouse':
            patch['floors']=attr(2, 'Two main floors plus a pitched attic; the attic is not a full third facade row.')
            patch['verticalProfile']=attr(dict(floorHeights=[3.1,3.1],plinth=.45,roofSlab=.15,technicalHeight=0), 'Two-storey house profile; metre values estimated from2012/2025 references.')
            H=6.8;front=spec['frontEdge'];L=lengths[front];N=spec['units'];step=L/N;depth=lengths[(front+1)%4]
            patch['pitchedRoof']=None
            patch['entrances']=attr([], 'Original townhouse door assemblies replace the generic residential entrance.')
            finishes=[finish(list(range(len(fp))),'brick')]
            for k in range(N):
                s0=k*step;s1=(k+1)*step;c=(s0+s1)/2
                # Alternating brick/cream upper bay, framed glazing, low entrance, dormer and chimney.
                bw=min(3.1,step*.42)
                box(front,[c-bw/2,c+bw/2],[0,.65],[3.45,6.7],'cream',solid=True)
                pane(front,[c-bw/2+.2,c+bw/2-.2],[4.12,6.1],.71,divisions=3)
                pane(front,[s0+.65,s0+2.1],[1.25,2.85],.06)
                box(front,[c-.6,c+.6],[.025,.09],[.45,2.85],'brown')
                box(front,[c-.9,c+.9],[0,1.35],[3.0,3.13],'roof')
                box(front,[c-1.0,c+1.0],[0,1.35],[.1,.42],'base',walk=True)
                # Per-unit shallow hip roofs retain a broken roofline; no colossal single pyramid.
                if k%2==0:parts.append(dict(kind='hip',edge=front,s=[s0,min(L,s0+step*2)],d=[-depth,0],y=H,rise=spec['roofRise'],overhang=.34,mat='roof',solid=True))
                box(front,[c-.5,c+.5],[-depth*.48-.5,-depth*.48+.5],[H+1.4,H+spec['roofRise']+.65],'brick',solid=True)
                box(front,[c-.62,c+.62],[-depth*.48-.62,-depth*.48+.62],[H+spec['roofRise']+.65,H+spec['roofRise']+.8],'metal')
                # White triangular dormer on the visible roof slope, set above its plane.
                y=H+.88;d=-1.85
                parts.append(dict(kind='profile-wall',edge=front,outline=[[c-1.2,y],[c+1.2,y],[c,y+1.05]],d=[d-.12,d],mat='cream'))
                pane(front,[c-.7,c+.7],[y+.1,y+.5],d+.03,divisions=2)
                for a,q in [([c-1.3,d,y],[c,d,y+1.13]),([c,d,y+1.13],[c+1.3,d,y])]:beam(front,a,q,.1,.1)
            # Rear and ends remain simplified; broad placement is an inference under heavy foliage.
            for edge in range(4):
                if edge!=front:layouts.append(windows(edge,max(2,round(lengths[edge]/4.8)),1.6))
        elif kind=='garages':
            patch['floors']=attr(1, 'Readable2025 gate elevation has one storey; supersedes the former floor-area guess.')
            patch['height']=attr(spec['height'], 'One garage storey, height estimated from the doors.')
            patch['entrances']=attr([], 'Garage gates are facade parts, not residential porches.')
            finishes=[finish(list(range(len(fp))),'brick')]
            e=spec['gateEdge'];L=lengths[e];N=round(L/spec['gatePitch']);step=L/N
            for k in range(N):
                key='gate-'+str(k%len(spec['gateColours']));palette[key]=dict(finish='metal',color=spec['gateColours'][k%len(spec['gateColours'])])
                c=(k+.5)*step;w=step-.42;box(e,[c-w/2,c+w/2],[.03,.08],[.12,2.63],key)
                for s in [c-w/2,c,c+w/2]:box(e,[s-.022,s+.022],[.08,.12],[.12,2.63],'metal')
                box(e,[c+.12,c+.24],[.12,.16],[1.1,1.24],'metal')
            for e,L in enumerate(lengths):box(e,[0,L],[-.1,.18],[2.98,3.12],'roof')
        elif kind=='social-centre':
            patch['floors']=attr(spec['floors'], 'Six front levels visible2025, also supported by the municipal service address on floor6. Back-wing height split remains simplified.')
            patch['floors']['evidence'].append('pushkovykh-2a-floor6-municipal')
            patch['verticalProfile']=attr(dict(floorHeights=spec['floorHeights'],plinth=.35,roofSlab=.3,technicalHeight=0), 'Six-level height estimate; lower rear wing not separately surveyed.')
            patch['observedPeriods']=[2025];patch['presencePeriods']=[]
            patch['presence']=attr('Contemporary six-level building. The existing2025-only chronology gate is preserved after correcting the two-storey fallback.', '2012 references do not establish this current volume in2005; construction year not invented.')
            patch['completed']=dict(value=None,confidence='unknown',evidence=[])
            patch['entrances']=attr([], 'Explicit social-centre hood, stair and ramp assembly; no default residential porch.')
            H=sum(spec['floorHeights'])+.65;levels=[.35]
            for h in spec['floorHeights']:levels.append(levels[-1]+h)
            finishes=[finish(list(range(len(fp))),'cladding')]
            for e,L in enumerate(lengths):
                if L<5:continue
                if e in (spec['glazedEdge'],spec['loggiaEdge']):continue
                count=max(1,round(L/3.5))
                for f in range(6):
                    if e in [0,4,8,13]:box(e,[0,L],[.025,.095],[levels[f]-.05,levels[f]+(.75 if f else .25)],'brown')
                    for k in range(count):
                        c=(k+.5)*L/count;pane(e,[c-.86,c+.86],[levels[f]+.7,levels[f]+spec['floorHeights'][f]-.55],.11,divisions=2)
            e=spec['glazedEdge'];L=lengths[e]
            pane(e,[.12,L-.12],[.5,H-.35],.15,frame='frame',divisions=max(2,round(L/1.35)))
            for y in [.5+i*1.5 for i in range(round((H-1)/1.5))]:box(e,[0,L],[.17,.23],[y,y+.065],'frame')
            for s in [0,L-.32]:box(e,[s,s+.32],[.02,.28],[0,H],'brown')
            e=spec['loggiaEdge'];L=lengths[e]
            for f in range(1,6):
                y=levels[f];box(e,[0,L],[0,1.65],[y,y+.18],'brown');box(e,[0,L],[1.5,1.65],[y+.18,y+1.03],'brown')
                for s in [L*.35,L*.68]:box(e,[s-.19,s+.19],[1.1,1.5],[y+.18,levels[f+1]],'cream')
                pane(e,[.2,L-.2],[y+.65,levels[f+1]-.5],.1,divisions=4)
            e=spec['entryEdge'];c=lengths[e]*.52
            pane(e,[c-1.4,c+1.4],[.65,3.15],.14,divisions=2)
            box(e,[c-3.6,c+3.6],[0,2.65],[3.6,3.94],'cream')
            box(e,[c-3.8,c+3.8],[0,2.7],[.05,.55],'base',walk=True)
            parts.append(dict(kind='stairs',edge=e,axis='d',run=[4.1,2.7],across=[c-2,c+2],top=.55,steps=3,mat='base'))
            parts.append(dict(kind='ramp',edge=e,axis='s',run=[c+3.8,c+11.8],across=[1.0,2.4],top=.55,filled=True,mat='base',rail=dict(mat='metal',heights=[.5,.9],post=1.4)))
        else:
            # No invented photographic detail on the unresolved8 envelope.
            finishes=[finish(list(range(len(fp))),'stucco')]
            patch['entrances']=attr([], spec['note'])
            patch['pitchedRoof']=attr(dict(**{'from':2025},rise=1.5,overhang=.3,color=spec['roof']), spec['note'])
        patch['wallFinishes']=attr(finishes, 'Original metric procedural surfaces, no source pixels; exact shades and hidden finishes inferred.')
        patch['facadeWindows']=attr(layouts, 'Observed facade rhythm interpreted where readable; repeats on occluded sides are estimated, not verified totals.')
        if parts:
            patch['eraModel']=attr(dict(basis='pushkovykh-'+kind,palettes={'2025':palette},parts=parts), 'Original facade geometry. Same model in surviving eras follows the existing display convention; historical finishes remain unverified.')
        patches[bid]=patch
    (ROOT/'data/overrides/pushkovykh-facades.json').write_text(json.dumps(dict(note='Generated by scripts/generators/pushkovykh_facades.py from separate manual specs/geography/evidence. No panorama pixels or historical construction dates fabricated.', buildings=patches,playableAreas=geography.get('playableAreas',[])),ensure_ascii=False,indent=2)+'\n')
    print('Pushkovykh facade models:',len(patches))


if __name__=='__main__':main()
