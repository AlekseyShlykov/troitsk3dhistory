"""Original facade assemblies from manually reviewed Sportivnaya specs.

No collection, source images, date inference or footprint editing here. The
licensed panel asset retains its geometry and staircase/entrance bindings.
"""
import copy
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EV = 'sportivnaya-facades-2026-12-10'


def attr(value, note):
    return dict(value=value, confidence='inferred', evidence=[EV], note=note)


def main():
    world = {b['id']: b for b in json.loads((ROOT/'public/data/world.json').read_text())['buildings']}
    specs = json.loads((ROOT/'data/overrides/sportivnaya-facade-specs.json').read_text())['buildings']
    out = {}
    for bid, spec in specs.items():
        b = world[bid]; fp = b['footprint']; kind = spec['type']; wall = spec['wall']
        lengths = [math.dist(a, fp[(i+1) % len(fp)]) for i, a in enumerate(fp)]
        patch = dict(architecture=attr(dict(facadeColor=wall, bayWidth=3.1), spec['note']))
        palette = {
            'wall': dict(finish='brick' if kind in ('renovation','brick-four','shop') else 'siding', color=wall),
            'buff': dict(finish='brick', color='#d5bea1'), 'grey': dict(finish='brick', color='#858587'),
            'dark': dict(finish='brick', color='#655e55'), 'red': dict(finish='brick', color='#ac5540'),
            'frame': dict(finish='metal', color='#464d50'), 'white': dict(finish='paint', color='#e8e7de'),
            'glass': dict(finish='glass', color='#728c91'), 'shopglass': dict(finish='glass', color='#8b9b8c'),
            'base': dict(finish='concrete', color=spec.get('plinth','#969b96')),
            'pipe': dict(finish='metal', color='#b6a342'), 'roof': dict(finish='metal', color=spec.get('roof','#64656a')),
        }
        parts = []

        def box(e, s, d, y, mat, **flags):
            parts.append(dict(kind='box', edge=e, s=s, d=d, y=y, mat=mat, **flags))

        def pane(e, c, w, y, d=.12, frame='white', glass='glass', divisions=2):
            parts.append(dict(kind='pane', edge=e, s=[c-w/2,c+w/2], y=y, d=d, glass=glass, frame=frame, divisions=divisions))

        def beam(e, a, q, mat='frame', w=.055):
            parts.append(dict(kind='beam', edge=e, **{'from': a, 'to': q}, w=w, h=w, mat=mat))

        def profile(heights, plinth=.35, slab=.25):
            patch['verticalProfile'] = attr(dict(floorHeights=heights,plinth=plinth,roofSlab=slab,technicalHeight=0), 'Estimated metric pitches; the observed storey count is preserved.')
            return sum(heights)+plinth+slab

        def blank_shell(finish='brick'):
            patch['wallFinishes'] = attr([dict(**{'from':2025},edges=list(range(len(fp))),finish=finish,color=wall,windowColumns=[])], 'Plain shell; separately authored openings prevent generic repeated windows on blank ends.')
            patch['facadeWindows'] = attr([], 'Opening geometry is supplied by the address assembly.')
            patch['appearance'] = attr(dict(**{'from':2025},facadeColor=wall,balconyEdges=[],balconyEvery=0,plinthColor=palette['base']['color'],plinthHeight=.35), spec['note'])

        if kind == 'panel':
            # Keep source geometry, textures, section count, UVs and door alignment.
            binding = copy.deepcopy(b['lowPanelAsset']['value']); binding['tint'] = spec['tint']
            patch['lowPanelAsset'] = attr(binding, spec['note'])
            patch['lowPanelAsset']['evidence'].append('input-render-low-panel-asset')
            appearance = copy.deepcopy(b['appearance']['value']); appearance['facadeColor'] = wall
            appearance.update(plinthColor=spec['plinth'],plinthHeight=.65)
            patch['appearance'] = attr(appearance, spec['note'])
            for e,L in enumerate(lengths):
                box(e,[0,L],[.02,.055],[-.05,.64],'base')
            # The close views show a low yellow gas pipe, distinct from concrete seams.
            e=spec['pipeEdge'];L=spec.get('pipeLength',lengths[e])
            beam(e,[0,.13,2.55],[L,.13,2.55],'pipe',.045)
            for f in [0.02,.98]:beam(e,[f*L,.13,.55],[f*L,.13,2.55],'pipe',.045)
        elif kind == 'renovation':
            blank_shell(); H=profile([3.1]+[3.05]*10)
            patch['civic']=None  # Superseded civic generator would add duplicate generic windows/glass.
            patch['entrances']=attr([], 'Only photographed door zones are authored below; no default mid-wall residential porch or guessed numbering.')
            for e,L in enumerate(lengths):
                box(e,[0,L],[.015,.065],[0,3.45],'dark')
                box(e,[0,L],[-.02,.26],[3.4,3.64],'frame')
                box(e,[0,L],[-.04,.1],[H-.22,H+.08],'frame')
                mode=spec['faces'].get(str(e),'blank-end')
                if mode in ('blank-end','window-end'):
                    box(e,[0,L],[.025,.075],[3.66,9.5 if e==0 else 6.5],'buff')
                    if mode=='blank-end':
                        box(e,[0,L],[.025,.075],[H-6.1,H-.25],'buff' if bid.endswith('681') else 'grey')
                        if bid.endswith('660'):box(e,[0,L],[.03,.08],[15.6,24.7],'dark')
                    else:
                        box(e,[0,L],[.025,.075],[3.66,25.0],'buff')
                        for k in range(1,11):pane(e,L*.62,1.8,[.35+3.1+(k-1)*3.05+.72,.35+3.1+k*3.05-.62],frame='frame')
                    continue
                if L<12:continue
                # Vertical fields deliberately break the previous uniform buff facade.
                for f0,f1,mat in [(0,.18,'buff'),(.28,.44,'buff'),(.69,.86,'buff')]:
                    box(e,[L*f0,L*f1],[.025,.075],[3.66,H-.25],mat)
                box(e,[0,L],[.03,.08],[3.66,6.45],'buff')
                box(e,[L*.32,L*.44],[.078,.095],[18.7,27.8],'red')
                if mode=='loggia-end':columns=[.21,.52,.79]; glazed=[]
                elif mode=='screened':columns=[.22,.81];glazed=[.105,.34,.935]
                else:columns=[.13,.37,.59,.78];glazed=[.255,.88]
                for k in range(1,11):
                    y=.35+3.1+(k-1)*3.05
                    for j,f in enumerate(columns):
                        w=1.65 if mode=='loggia-end' else 1.95
                        pane(e,L*f,w,[y+.72,y+2.43],frame='frame')
                        if mode=='loggia-end' or j==0:
                            box(e,[L*f-w/2-.16,L*f+w/2+.16],[.09,.5],[y+.1,y+.22],'white')
                            box(e,[L*f-w/2-.1,L*f+w/2+.1],[.43,.5],[y+.22,y+.85],'buff')
                            box(e,[L*f-w/2-.1,L*f+w/2+.1],[.5,.57],[y+.38,y+.58],'frame')
                for f in glazed:
                    w=2.4 if L<25 else 2.85
                    pane(e,L*f,w,[3.75,H-1.6],.24,'frame',divisions=3)
                    for k in range(1,21):box(e,[L*f-w/2,L*f+w/2],[.25,.31],[3.5+k*1.48,3.56+k*1.48],'frame')
                for f in [.13,.38,.63,.87]:pane(e,L*f,min(4,L*.16),[.45,3.18],.13,'frame','shopglass',3)
            for entry in spec['entries']:
                e=entry['edge'];c=lengths[e]*entry['fraction'];pane(e,c,1.45,[.12,2.8],.18,'frame','shopglass')
                box(e,[c-1.3,c+1.3],[0,1.0],[2.98,3.12],'frame')
                box(e,[c-1.3,c+1.3],[0,1.15],[-.04,.14],'base',walk=True)
        elif kind == 'brick-four':
            blank_shell();H=profile([2.95]*4,.45,.25)
            patch['entrances']=attr([], 'No readable own doorway position in this pass; generic centre-wall porch suppressed. Existing absence of source entrance points is preserved.')
            palette['course']=dict(finish='brick',color='#a25e45')
            for e,L in enumerate(lengths):
                box(e,[0,L],[.025,.08],[H-.68,H-.12],'course')
                box(e,[0,L],[-.1,.22],[H-.13,H+.08],'roof')
            for run in spec['runs']:
                e=run['edge'];L=run['length'];N=16
                for k in range(4):
                    y=.45+k*2.95
                    for j in range(N):
                        c=(j+.5)*L/N
                        pane(e,c,1.75 if j%3 else 2.05,[y+.78,y+2.22],.11)
                for j,f in enumerate(spec['balconies']):
                    c=L*f;w=2.7;key='enclosure'+str(j);palette[key]=dict(finish='siding',color=spec['balconyColours'][j])
                    # Thin red vertical brick courses alongside the photographed bays.
                    for s in [c-w/2-.17,c+w/2+.04]:box(e,[s,s+.13],[.023,.065],[3.4,H-.7],'course')
                    for k in range(1,4):
                        y=.45+k*2.95
                        box(e,[c-w/2-.12,c+w/2+.12],[0,1.02],[y,y+.15],'white')
                        box(e,[c-w/2,c+w/2],[.91,1.0],[y+.15,y+.94],key)
                        if (j+k)%3:
                            pane(e,c,w-.12,[y+1.0,y+2.65],1.02,'white',divisions=3)
                            for side in [c-w/2,c+w/2]:box(e,[side-.03,side+.03],[0,1.03],[y+.15,y+2.68],'white')
                        else:
                            parts.append(dict(kind='rail',edge=e,points=[[c-w/2,1.02,y+.15],[c+w/2,1.02,y+.15]],heights=[.16,.83],post=.22,mat='frame'))
            for e in spec['ends']:
                L=lengths[e]
                for k,f in enumerate([.36,.63,.36,.36]):
                    y=.45+k*2.95;pane(e,L*f,1.45,[y+.8,y+2.16],.11)
                beam(e,[.28,.14,.3],[.28,.14,H],'frame',.075)
                beam(e,[0,.14,2.65],[L,.14,2.65],'pipe',.04)
        elif kind == 'club':
            blank_shell('cladding');H=profile([3.05],.35,.2)
            patch['pitchedRoof']=None
            e=spec['frontEdge']
            parts.append(dict(kind='hip',edge=e,s=[0,lengths[e]],d=[-lengths[(e+1)%4],0],y=H,rise=1.9,overhang=.4,mat='roof',solid=True))
            patch['entrances']=attr([], 'Photographed porch replaces the residential fallback.')
            for e,L in enumerate(lengths):
                box(e,[0,L],[.018,.06],[.24,H-.08],'wall')
                N=7 if L>20 else 2
                for j in range(N):
                    f=(j+.5)/N
                    if e==spec['frontEdge'] and abs(f-spec['entryFraction'])<.1:continue
                    pane(e,L*f,1.25,[1.05,2.72],.12)
            e=spec['frontEdge'];c=lengths[e]*spec['entryFraction']
            pane(e,c,1.1,[.35,2.85],.14,'white','shopglass')
            box(e,[c-1.2,c+1.2],[0,1.25],[.05,.35],'base',walk=True)
            parts.append(dict(kind='stairs',edge=e,axis='d',run=[2.6,1.25],across=[c-1.2,c+1.2],top=.35,steps=3,mat='base'))
            # Two roof slopes and open light metal frame of the gabled canopy.
            parts.append(dict(kind='profile-wall',edge=e,outline=[[c-1.45,3.05],[c,3.65],[c+1.45,3.05],[c+1.45,3.13],[c,3.75],[c-1.45,3.13]],d=[0,1.8],mat='roof'))
            for s in [c-1.35,c+1.35]:
                beam(e,[s,1.65,.03],[s,1.65,3.07]);beam(e,[s,1.7,3.05],[c,1.7,3.65])
            parts.append(dict(kind='rail',edge=e,points=[[c-1.2,2.6,.02],[c-1.2,1.25,.35]],heights=[.8],post=1.2,mat='frame'))
        elif kind == 'shop':
            blank_shell();H=profile([3.75,3.05],.35,.25)
            patch['entrances']=attr([], 'Two observed shop door zones are included in the glass groups; purposes and numbering unverified.')
            for e,L in enumerate(lengths):
                N=spec['upperBays'] if L>20 else 4
                for j in range(N):
                    c=(j+.5)*L/N;pane(e,c,min(2.15,L/N-.55),[4.65,6.5],.12,'frame')
                    if e!=spec['frontEdge']:pane(e,c,1.5,[1.0,2.6],.12,'frame')
                    elif j%2==0:
                        box(e,[c+1.05,c+1.8],[.08,.45],[5.9,6.46],'white')
                        box(e,[c+1.15,c+1.65],[.46,.48],[6.02,6.37],'frame')
                box(e,[0,L],[-.05,.16],[H-.12,H+.1],'frame')
            e=spec['frontEdge'];L=lengths[e]
            for j in range(3):
                c=(j+.5)*L/3;pane(e,c,L/3-.5,[.28,3.55],.15,'frame','glass',4)
            for f in [.18,.82]:
                pane(e,L*f,1.45,[.12,2.75],.22,'frame','glass')
                box(e,[L*f-1.25,L*f+1.25],[.16,1.0],[2.9,2.98],'frame')
                box(e,[L*f-1.3,L*f+1.3],[0,1.15],[-.03,.12],'base',walk=True)
            box(e,[0,L],[.03,.22],[3.72,3.87],'frame')
        elif kind == 'kiosk':
            blank_shell('cladding');H=profile([2.25],.2,.2)
            palette['red']=dict(finish='metal',color='#98534b')
            patch['address']=spec['address']
            patch['entrances']=attr([], 'Door is not visible in the selected kiosk views; no guessed residential porch.')
            patch['pitchedRoof']=None
            for e,L in enumerate(lengths):
                box(e,[0,L],[.02,.06],[.1,H],'wall')
                pane(e,L*.5,1.3,[1.55,2.15],.12,'white')
                for j in range(6):box(e,[L*.5-.6+j*.24,L*.5-.58+j*.24],[.14,.18],[1.55,2.15],'white')
            e=0;L=lengths[e];depth=lengths[1]
            parts.append(dict(kind='profile-wall',edge=e,outline=[[-.2,H],[L/2,H+1.0],[L+.2,H]],d=[-depth-.2,.2],mat='roof',solid=True))
            parts.append(dict(kind='profile-wall',edge=2,outline=[[0,H],[lengths[2]/2,H+.94],[lengths[2],H]],d=[.21,.25],mat='red'))
        patch['eraModel']=attr(dict(basis='sportivnaya-'+kind,palettes={'2025':palette},parts=parts), 'Original procedural surfaces and facade parts; no panorama pixels. Shared surviving-era geometry follows the existing owner display convention, not dated evidence.')
        out[bid]=patch
    target=ROOT/'data/overrides/sportivnaya-facades.json'
    target.write_text(json.dumps(dict(note='Generated by scripts/generators/sportivnaya_facades.py; separate manual specs and dated evidence. No footprint or chronology changes.',buildings=out),ensure_ascii=False,indent=2)+'\n')
    print('Sportivnaya facade assemblies:',len(out))


if __name__ == '__main__':main()
