"""Deterministic original address assemblies and supported visual-era patches.

Manual observations are separate from collection, geography and chronology.
Source pixels are never read. Runtime applies only the allowlisted visual patch.
"""
import copy
import json
import math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
EV='three-streets-era-review-2026-12-10'
KEYS=('facade','floors','height','architecture','appearance','verticalProfile','entrances','entranceDesign','facadeWindows','wallFinishes','lowRise','civic','towerDetail','panelDetail','modelAsset','lowPanelAsset','siteModel','eraModel','pitchedRoof')
def attr(v,note):return dict(value=v,confidence='inferred',evidence=[EV],note=note)
def main():
    world={b['id']:b for b in json.loads((ROOT/'public/data/world.json').read_text())['buildings']}
    specs=json.loads((ROOT/'data/overrides/three-streets-era-specs.json').read_text())
    patches={}
    for bid,s in specs['modern'].items():
        b=world[bid];fp=b['footprint'];lengths=[math.dist(a,fp[(i+1)%len(fp)]) for i,a in enumerate(fp)]
        kind=s['type'];H=s['pitch']*s['floors']+.6;wall=s['wall'];parts=[]
        palette=dict(wall=dict(finish='brick' if kind=='brick-five' else 'paint',color=wall),base=dict(finish='concrete',color=s['base']),frame=dict(finish='paint',color='#e4e6df'),glass=dict(finish='glass',color='#71888c'),trim=dict(finish='metal',color='#898c87'),joint=dict(finish='paint',color='#b7b6ac'),accent=dict(finish='paint',color='#b99559'),red=dict(finish='paint',color='#c7593f'),balcony=dict(finish='siding',color='#c7c4a4'),dark=dict(finish='metal',color='#495258'))
        def box(e,a,q,y,mat,**kw):parts.append(dict(kind='box',edge=e,s=a,d=q,y=y,mat=mat,**kw))
        def pane(e,c,w,y,d=.12,divisions=2,**kw):parts.append(dict(kind='pane',edge=e,s=[c-w/2,c+w/2],y=y,d=d,glass='glass',frame='frame',divisions=divisions,**kw))
        patch=dict(facade=attr('brick' if kind=='brick-five' else 'paint',s['note']),architecture=attr(dict(facadeColor=wall,bayWidth=s['bayPitch']),s['note']),appearance=attr(dict(**{'from':2025},facadeColor=wall,balconyEdges=[],balconyEvery=0,balconyWidth=0,balconyDepth=0,plinthHeight=.65,plinthColor=s['base']),s['note']),wallFinishes=attr([dict(**{'from':2025},edges=list(range(len(fp))),finish='brick' if kind=='brick-five' else 'cladding' if kind=='kindergarten' else 'stucco',color=wall,windowColumns=[])],s['note']),facadeWindows=attr([], 'Openings authored separately; no duplicate generic civic windows.'),civic=None)
        if kind!='brick-five':patch['entrances']=attr([], 'Only visible authored door zones; no residential centre-wall fallback. Hidden doors unresolved.')
        if kind=='annex':
            patch.update(floors=attr(2,s['note']),height=attr(round(H,4),'Two observed storeys; metre dimensions inferred, not a survey.'),verticalProfile=attr(dict(floorHeights=[s['pitch']]*2,plinth=.35,roofSlab=.25,technicalHeight=0),s['note']))
        for e,L in enumerate(lengths):
            box(e,[0,L],[.018,.06],[0,.65 if kind!='annex' else 1.1],'base')
            box(e,[0,L],[-.05,.20],[H-.18,H+.04],'trim')
            if kind=='clinic':box(e,[0,L],[.025,.075],[H-1.0,H-.72],'accent')
            if kind in ('clinic','administration'):
                # Approximate tile pitch, not source photograph or an extra floor.
                for y in [i*.6+.65 for i in range(math.ceil((H-.65)/.6)) if i*.6+.65<H-.2]:box(e,[0,L],[.064,.07],[y,y+.012],'joint')
                for j in range(1,math.ceil(L/.6)):
                    x=j*.6;box(e,[x,x+.012],[.064,.07],[.65,H-.2],'joint')
            if kind=='kindergarten' and L>15:
                box(e,[L*.43,L*.57],[.025,.08],[.65,H-.2],'red')
            # Collinear courtyard pieces of4 form one continuous facade below.
            if kind=='brick-five' and e in range(1,8):continue
            N=max(1,round(L/s['bayPitch']))
            for k in range(s['floors']):
                y=.35+k*s['pitch'];low=(kind=='clinic' and k==0)
                for j in range(N):
                    c=(j+.5)*L/N
                    pane(e,c,(L/N-.17 if low else min(2.0,L/N-.8)),[y+.42 if low else y+.78,y+s['pitch']-.5 if low else y+2.35],divisions=3 if low else 2)
                    if kind=='administration' and k==0:
                        for ds in [-.6,-.3,0,.3,.6]:box(e,[c+ds-.015,c+ds+.015],[.15,.18],[y+.78,y+2.35],'frame')
                    if kind=='administration' and k>0 and j%5==1:
                        box(e,[c+1.05,c+1.75],[.1,.48],[y+1.5,y+2.04],'frame',id=f'ac-{e}-{k}-{j}')
            if kind=='annex' and e in [6,8]:
                for j in range(max(1,round(L/5))):
                    c=(j+.5)*L/max(1,round(L/5));parts.append(dict(kind='profile-wall',edge=e,outline=[[c-.28,3.8],[c,4.12],[c+.28,3.8],[c,3.48]],d=[.07,.10],mat='dark',id=f'diamond-{e}-{j}'))
        if kind in ('clinic','administration'):
            e=s['front'];L=lengths[e];c=L*.82
            pane(e,c,1.65,[.25,2.65],.2)
            box(e,[c-1.65,c+1.65],[0,1.35],[2.95,3.1],'trim')
            box(e,[c-1.65,c+1.65],[0,1.5],[.05,.35],'base',walk=True)
            parts.append(dict(kind='stairs',edge=e,axis='d',run=[2.5,1.5],across=[c-1.5,c+1.5],top=.35,steps=3,mat='base'))
            if kind=='clinic':parts.append(dict(kind='ramp',edge=e,axis='s',run=[c+1.65,c+7.65],across=[.3,1.5],top=.35,filled=True,mat='base',rail=dict(mat='trim',heights=[.85],post=1.5)))
            if kind=='administration':
                e=2;c=lengths[e]*.12;pane(e,c,1.25,[3.2,H-1.1],.13)
                for k in range(1,4):box(e,[c-.625,c+.625],[.14,.20],[.35+k*s['pitch'],.43+k*s['pitch']],'frame')
        if kind=='brick-five':
            # Keep source contour/entrance nodes. Continuous rear edge runs over
            # several nearly collinear source segments; facade coordinates do
            # not replace those geography nodes.
            L=sum(lengths[1:8]);e=1
            for k in range(5):
                y=.35+k*s['pitch']
                for j in range(30):pane(e,(j+.5)*L/30,1.8,[y+.72,y+2.15])
            for e,L in [(1,L),(9,lengths[9])]:
                for j,f in enumerate(s['balconies']):
                    c=L*f;w=s['balconyWidth']
                    for k in range(1,5):
                        y=.35+k*s['pitch'];box(e,[c-w/2-.12,c+w/2+.12],[0,1.02],[y,y+.14],'frame')
                        box(e,[c-w/2,c+w/2],[.93,1.0],[y+.14,y+.95],'balcony')
                        pane(e,c,w-.12,[y+1.0,min(y+2.58,H-.25)],1.03,3,id=f'balcony-glass-{e}-{j}-{k}')
                        for x in [c-w/2,c+w/2]:box(e,[x-.03,x+.03],[0,1.03],[y+.14,min(y+2.6,H-.2)],'frame')
            patch['appearance']['value'].update(balconyEdges=[],balconyColumns=[])
        patch['eraModel']=attr(dict(basis='three-streets-'+kind,entranceEdges=[] if kind=='brick-five' else None,palettes={'2025':palette},parts=parts),s['note']+' Original procedural geometry/materials; no panorama pixels.')
        if patch['eraModel']['value']['entranceEdges'] is None:del patch['eraModel']['value']['entranceEdges']
        patches[bid]=patch
    for bid,s in specs['period2005'].items():
        # Explicit source model attributes only; never clone previous periods.
        b={**world[bid],**patches.get(bid,{})};model={k:copy.deepcopy(b[k]) for k in KEYS if k in b}
        for key in ('architecture','appearance'):
            if model.get(key):model[key]['value']['facadeColor']=s['wall']
        if model.get('appearance'):model['appearance']['value'].update(plinthColor=s['base'])
        for finish in model.get('wallFinishes',{}).get('value',[]):finish.update(color=s['wall'],finish='stucco' if s['finish']=='siding' else s['finish'],**{'from':2005})
        if model.get('civic'):
            model['civic']['value'].update(frameColor='#e1e0d3',trimColor=s['wall'],historicTrimColor=s['wall'])
        if model.get('pitchedRoof') and s.get('roof'):model['pitchedRoof']['value']['color']=s['roof']
        era=model.get('eraModel')
        if era:
            m=era['value'];palette=copy.deepcopy(m['palettes'].get('2025',next(iter(m['palettes'].values()))))
            for key in ['wall','brick']:
                if key in palette:palette[key].update(color=s['wall'],finish=s['finish'] if s['finish'] in ('siding','brick') else 'paint')
            for key,col in [('base',s['base']),('frame',s.get('frame')),('roof',s.get('roof')),('red',s.get('roof') if s.get('kiosk') else None),('green',s.get('green')),('joint',s['wall']),('balcony','#9baca8')]:
                if col and key in palette:palette[key]['color']=col
            if s.get('removeAC'):m['parts']=[p for p in m['parts'] if not p.get('id','').startswith('ac-') and not (bid=='osm-way-137447157' and p['kind']=='box' and p.get('mat') in ('white','frame') and p.get('y',[0])[0]>5.8 and p.get('y',[0,0])[1]<6.5)]
            if s.get('removeDiamonds'):m['parts']=[p for p in m['parts'] if not p.get('id','').startswith('diamond-')]
            if bid=='osm-way-27950159':m['parts']=[p for p in m['parts'] if p.get('mat')!='joint']
            if s.get('olderBalconies'):
                retained=[]
                for p in m['parts']:
                    if p.get('id','').startswith('balcony-glass-'):
                        _,_,e,j,k=p['id'].split('-')
                        if (int(j)+int(k))%2:
                            c=sum(p['s'])/2;y=.35+int(k)*2.81
                            retained.append(dict(kind='rail',edge=p['edge'],points=[[c-1.6,1.04,y+.15],[c+1.6,1.04,y+.15]],heights=[.18,.85],post=.22,mat='dark'));continue
                    retained.append(p)
                m['parts']=retained
            m['palettes']={'2005':palette};m['basis']+='-proxy2005'
        for a in model.values():
            if isinstance(a,dict) and 'value' in a:a.update(confidence='inferred',evidence=[EV],note=s['note'])
        patches.setdefault(bid,{})['presentationPeriods']=[dict(year=2005,observedYear=s['year'],confidence='inferred',evidence=[EV],note=s['note'],model=model)]
    eight=patches['manual-pushkovykh-8']
    eight.update(observedPeriods=[2005,2025],presence=attr('Own2012 observation used as an inferred2005 proxy at the owner request; historical completion/1985 presence unknown.',specs['period2005']['manual-pushkovykh-8']['note']),presencePeriods=[dict(year=2005,confidence='inferred',evidence=[EV],note='2012 positive observation, explicitly a later proxy for2005; not an exact construction date.'),dict(year=2025,confidence='inferred',evidence=[EV],note='Current address envelope retained from prior manual geography review.')])
    annex=patches['osm-way-426138916']
    annex.update(observedPeriods=[2005,2025],presence=attr('Two-storey annex visible in2010, used as an inferred2005 proxy; the former five-floor fallback had incorrectly excluded it.',specs['period2005']['osm-way-426138916']['note']),presencePeriods=[dict(year=2005,confidence='inferred',evidence=[EV],note='Positive2010 observation used as the requested2005 proxy; construction year remains unknown.')])
    out=dict(note='Generated by scripts/generators/three_streets_eras.py. Visual patches cannot alter geography or chronology; separate presence inferences for8/9Б use the requested2012/2010 proxies. Source imagery excluded.',buildings=patches)
    (ROOT/'data/overrides/three-streets-eras.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print('Modern assemblies:',len(specs['modern']),'2005 visual interpretations:',len(specs['period2005']))
if __name__=='__main__':main()
