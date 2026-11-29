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
                cols=[];bc=[];w=spec['dimensions']['balconyWidth'];unit=length/sections
                for section in range(sections):
                    # Four ordinary windows on either side; the entrance
                    # additionally has a separate half-flight stair pair.
                    for pos,width in ([(.23,1.45),(.36,1.2),(.64,1.2),(.77,1.45)] if side=='entrance' else [(.07,1.45),(.39,1.2),(.61,1.2),(.93,1.45)]):
                        cols.append(dict(fraction=round((section+pos)/sections,7),width=width,height=1.5,offsets=[.73]))
                    if side=='entrance':cols.append(dict(fraction=face['stairFractions'][section],width=1.1,height=.62,offsets=[.2,1.6],skipGroundLow=True))
                    # Two balconies per side; on the rear their columns sit
                    # farther inward, matching the existing photo reading.
                    distances=[w/2,unit-w/2] if side=='entrance' else [unit*.23,unit*.77]
                    assert distances==sorted(distances) and unit>5*w,(b['id'],edge,unit)
                    bc.extend(round((section*unit+d)/length,7) for d in distances)
                windows.append({'from':2025,'edge':edge,'columns':cols})
                balconies.append({'edge':edge,'fractions':bc,'width':w})
        note='II-57 section interpretation: 4 ordinary columns on each side, plus 23 entrance-side stair openings; 2 balcony columns per side per floor, including floor1. Exact metrics and obscured/altered bays inferred. Modern finishes/glazing apply2025 only.'
        evidence=set(b.get('facadeWindows',{}).get('evidence',[])+b.get('appearance',{}).get('evidence',[]))
        evidence.add('mniitep-ii57-2011')
        if b['id'] in ('osm-way-116967651','osm-way-116967650'):evidence.add('panel-series-review-2026')
        attr=lambda v:dict(value=v,confidence='inferred',evidence=sorted(evidence),note=note)
        gables=[i for i in range(len(b['footprint'])) if i not in binding['front']+binding['rear']]
        detail=dict(spec['dimensions'],facades=faces,gableEdges=gables)
        if 'gableService' in binding:detail['gableService']=binding['gableService']
        b['panelDetail']=attr(detail)
        b['facadeWindows']=attr(windows)
        b['appearance']['value']['blankEdges']=gables
        b['appearance']['value']['balconyColumns']=balconies
