"""Apply authored II-57 bindings to collected buildings, after entrance overrides."""
import json, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def apply_panel_houses(buildings):
    spec=json.loads((ROOT/'data/overrides/panel-series.json').read_text())
    indexed={b['id']:b for b in buildings}
    for binding in spec['bindings']:
        b=indexed[binding['id']];faces=[];windows=[];balconies=[]
        assert b['floors']['value']==12
        for side,key in [('entrance','front'),('rear','rear')]:
            for edge in binding[key]:
                a=b['footprint'][edge];c=b['footprint'][(edge+1)%len(b['footprint'])];dx,dz=c[0]-a[0],c[1]-a[1];length=math.hypot(dx,dz);sections=binding['sections']
                face={'edge':edge,'side':side,'sections':sections}
                if side=='entrance':
                    candidates=[]
                    for e in b['entrances']['value']:
                        x,z=e['position'];t=((x-a[0])*dx+(z-a[1])*dz)/length**2
                        if 0<t<1 and abs((x-a[0])*dz-(z-a[1])*dx)/length<.15:candidates.append(round(t,7))
                    assert len(candidates)==sections,(b['id'],edge,candidates)
                    face['stairFractions']=sorted(candidates)
                faces.append(face)
                cols=[];bc=[];shapes=[];w=spec['dimensions']['balconyWidth'];unit=length/sections
                for section in range(sections):
                    # The owner rear-elevation reference has three windows
                    # between balcony groups. Entrance-side bays stay separate.
                    rear=spec['rearLayout'];margin=rear['endSetback']
                    clear_start=2*w+margin;clear_width=unit-4*w-2*margin
                    positions=[(.23,1.45),(.36,1.2),(.64,1.2),(.77,1.45)] if side=='entrance' else [
                        ((clear_start+clear_width*(i+.5)/rear['windowColumns'])/unit,1.35) for i in range(rear['windowColumns'])]
                    for pos,width in positions:
                        cols.append(dict(fraction=round((section+pos)/sections,7),width=width,height=1.5,offsets=[.73]))
                    if side=='entrance':cols.append(dict(fraction=face['stairFractions'][section],width=1.1,height=.62,offsets=[.2,1.6],skipGroundLow=True))
                    # Two rear pairs per section merge into four-unit groups
                    # at internal joins, leaving two-unit groups at the ends.
                    distances=[w/2,unit-w/2] if side=='entrance' else [margin+w/2,margin+1.5*w,unit-margin-1.5*w,unit-margin-w/2]
                    assert distances==sorted(distances) and unit>5*w,(b['id'],edge,unit)
                    bc.extend(round((section*unit+d)/length,7) for d in distances)
                    if side=='rear':shapes.extend(rear['sectionBalconies'])
                windows.append({'from':2025,'edge':edge,'columns':cols})
                balconies.append(dict(edge=edge,fractions=bc,width=w,**({'shapes':shapes} if shapes else {})))
        note='II-57 interpretation: entrance side unchanged; rear has end pairs (rectangle/angled), internal groups (angled/rectangle/rectangle/angled), three window columns between groups, per owner photo/instruction. Dimensions and hidden bays inferred; modern glazing applies2025 only.'
        evidence=set(b.get('facadeWindows',{}).get('evidence',[])+b.get('appearance',{}).get('evidence',[]))
        evidence.add('mniitep-ii57-2011')
        evidence.add(spec['rearLayout']['evidence'])
        if b['id'] in ('osm-way-116967651','osm-way-116967650'):evidence.add('panel-series-review-2026')
        attr=lambda v:dict(value=v,confidence='inferred',evidence=sorted(evidence),note=note)
        gables=[i for i in range(len(b['footprint'])) if i not in binding['front']+binding['rear']]
        detail=dict(spec['dimensions'],facades=faces,gableEdges=gables)
        detail['angledDepthRatio']=spec['rearLayout']['angledDepthRatio']
        if 'gableService' in binding:detail['gableService']=binding['gableService']
        b['panelDetail']=attr(detail)
        b['facadeWindows']=attr(windows)
        b['appearance']['value']['blankEdges']=gables
        b['appearance']['value']['balconyColumns']=balconies
