"""Датированные поправки после сбора геометрии и правок отдельных домов."""
import json
import math
from era_parts import Frame, attr, box, column, legend, pane, rect, reference_building, segment_outline

NOTE = 'Реконструкция по видам соседних лет. Положение, размеры и оттенки оценочные.'
COLORS = {
    'frame': ('paint', '#eeede3'), 'glass': ('glass', '#526d7c'), 'plinth': ('stone', '#746e66'),
    'dark': ('metal', '#40464b'), 'trim': ('concrete', '#dbdad0'), 'panel': ('concrete', '#eee9d9'),
    'sand': ('ribs', '#dec390'), 'green': ('metal', '#34584b'), 'red': ('metal', '#ae3730'),
    'yellow': ('paint', '#f3bb46'), 'brick': ('brick', '#b25c3e'), 'blue': ('paint', '#275689'),
    'wood': ('paint', '#985331'), 'seam': ('metal', '#9c9b95'), 'silver': ('metal', '#b3bfc4'),
    'old': ('metal', '#766854'), 'rust': ('ribs', '#954d3e'), 'slate': ('ribs', '#526978'),
    'leaves': ('paint', '#63814c'), 'flowers': ('paint', '#d97579')
}


def model(b, parts, ev, custom=None):
    keys = {p[k] for p in parts for k in ('mat', 'frame', 'glass', 'rim') if k in p}
    palette = {k: dict(finish=f, color=c) for k, (f, c) in COLORS.items() if k in keys}
    palette.update(custom or {})
    b['eraModel'] = attr(dict(basis='district-review-'+b['id'], parts=parts, palettes={'2025': palette}), ev, NOTE)


def body(b, ev, color, finish='paint'):
    b['wallFinishes'] = attr([{'from': 2025, 'edges': list(range(len(b['footprint']))),
                               'finish': finish, 'color': color, 'windowColumns': []}], ev, NOTE)
    # All doors are part of the composed facade, suppress the default porch.
    b['siteModel'] = attr(dict(basis='authored-entrances', parts=[], palettes={'2025': {}}), ev)


def period(ev, start, end=2025, note=NOTE):
    return {'from': start, 'to': end, 'confidence': 'inferred', 'evidence': ev, 'note': note}


def quad(f, e, a, b, near, far):
    return [f.at(e, s, d) for s, d in ((a,near),(b,near),(b,far),(a,far))]


def space(env, key, name, pts, ev, start=2025, lift=.095, walk=True, end=2025):
    env['spaces'].append(dict(id='d16-'+key, name=name, points=pts, approach=walk,
                               style='asphalt', lift=lift, **period(ev, start, end)))


def shop(b, data, spec):
    ev = ['d16-sol13e', 'building-panorama-audit-2026', 'd16-market']
    b['observedPeriods'] = [2025]
    b['presence'] = attr('В 2010 году на участке лес. Магазин упоминается в 2021 году. Точная дата ввода неизвестна.', ev)
    f = Frame(b['footprint'])
    body(b, ev, '#ddcba6')
    L = f.length(4)
    parts = []
    for e in range(5):
        length = f.length(e)
        parts += [box(e,[0,length],[0,.12],[-.45,.65],'plinth'),
                  box(e,[0,length],[-.1,.23],[10.05,10.36],'sand')]
        if e in (0,1,3):
            parts.append(box(e,[0,length],[0,.17],[5.4,6.1],'red'))
            for i in range(int(length/5)):
                s = 2.4+i*5
                parts += [pane(e,[s-1.42,s+1.42],[7.3,8.35],3),box(e,[s-2.15,s-1.82],[0,.22],[.6,10.38],'sand')]
    for i in range(12):
        s = 1.4+i*4.86
        if s>L-.55:
            break
        parts += [box(4,[s-.32,s+.32],[0,.35],[.48,10.92],'sand'),
                  box(4,[s-.36,s+.36],[-.08,.38],[10.84,11],'seam')]
        if 2<=i<=7:
            parts += [box(4,[s+.35,s+4.5],[.02,.12],[.67,4.93],'green'),
                      pane(4,[s+.64,s+4.2],[4.05,4.65],3,.14),
                      box(4,[s+.36,s+4.49],[.01,.09],[7.46,7.56],'seam')]
    parts += [box(4,[0,4.7],[.02,.4],[5.4,10.25],'red'),box(4,[3.2,6.1],[.02,.33],[5.4,6.2],'red'),
              pane(4,[7.35,9.3],[1.35,8.95],2,.16),box(4,[39.4,L],[.02,.42],[.25,4.8],'yellow'),
              pane(4,[40,L-.65],[.28,3.55],12,.48),box(4,[38.5,L],[0,3.2],[3.75,4.42],'red'),
              box(4,[38.4,L],[.03,3.24],[4.42,4.54],'silver')]
    for y in [2.85,4.33,5.81,7.29]:
        parts.append(box(4,[7.32,9.33],[.16,.22],[y,y+.08],'frame'))
    for s in [40,51.8]:
        parts.append(column(4,s,2.77,3.78,.14,'red'))
    model(b,parts,ev)
    env = data['environment']
    # Drive centreline is only ~6 m from the wall. Put the parking row on
    # the outer side of the aisle and keep the unloading apron clear.
    space(env,'shop-walk',b['address'],quad(f,4,.2,L,-.1,4.4),ev)
    bays = quad(f,4,3,44,7.35,13.3)
    env.setdefault('districtParking',[]).append(dict(id='d16-shop-parking',name='Солнечная, 13',style='asphalt',lift=.035,
        points=bays,rows=[dict(start=f.at(4,4,8.05),end=f.at(4,43,8.05),count=14,inset=-2.55)],kerbs=[[1,2,3,0]],**period(ev,2025)))
    space(env,'shop-cross','Подход к магазину',quad(f,4,45,48,3.5,23),ev)
    data['land'].append(dict(id='d16-grove',kind='wood',points=spec['grove'],periods=[
        dict(year=y, confidence='inferred',evidence=ev,note='Лес на панораме 2010 года, ранний контур условный.') for y in (1985,2005)]))
    for i,(x,z) in enumerate([(-101,154),(-113,169),(-101,171),(-108,181),(-101,193),(-122,162),(-95,161)]):
        env['trees'].append(dict(id='d16-birch-'+str(i),position=[x,z],height=11+i%4,species='birch',crownRadius=2.7,**period(ev,1985,2005)))


def hospital(b, env, cranes):
    ev = ['d16-2695051','d16-2695337','d16-2603971','d16-1079407','d16-ranfront','d16-ranwest']
    construction = ['d16-1315690']
    b['states'].append({'from':1985,'to':1985,'stage':'construction','confidence':'inferred',
                        'evidence':construction,'note':'Стройка на снимке 1985–1986. Состояние именно в 1985 году оценочное.'})
    b['constructionFrame'] = attr({'from':1985,'to':1985,'slabThickness':.24,'columnWidth':.46,'baySpacing':3.65,'cranes':cranes},construction,NOTE)
    body(b,ev,'#dedfd8','panel-concrete')
    f = Frame(b['footprint'])
    parts = []
    for e in range(len(f.fp)):
        L = f.length(e)
        parts.append(box(e,[0,L],[-.12,.14],[15.2,15.57],'trim'))
        if e in (6,7,8,9,11,12):
            parts.append(box(e,[0,L],[0,.13],[-.4,7.12],'brick'))
            parts.append(box(e,[0,L],[0,.46],[6.88,7.25],'trim'))
        if L<7 or e in (1,11,16,22):
            continue
        for floor in range(2 if e in (6,9,12) else 0,5):
            y = .94+2.94*floor
            parts += [box(e,[.45,L-.45],[.01,.065],[y-.09,y+1.68],'seam'),
                      pane(e,[.75,L-.75],[y,y+1.57],max(3,round((L-1.5)/1.44)),.09)]
        for s in range(6,int(L-1),6):
            parts.append(box(e,[s-.11,s+.11],[.07,.19],[7.25 if e in (6,9,12) else .45,15.19],'panel'))
    # Short east-facing facets 7 and 8 meet at the mapped public approach.
    for e in (7,8):
        L = f.length(e)
        parts += [pane(e,[.07,L-.07],[.15,3.12],4,.19),box(e,[-.14,L+.12],[0,3.6],[3.23,3.56],'dark'),
                  box(e,[-.14,L+.12],[0,3.7],[3.56,3.72],'trim'),box(e,[.15,.42],[3.05,3.33],[-.24,3.28],'trim')]
    parts += [pane(9,[1,11],[.95,2.85],9,.16),box(9,[0,11.8],[.13,1.3],[3.23,3.55],'dark')]
    model(b,parts,ev)
    space(env,'ran-porch','Крытый вход РАН',[[-8.4,496.1],[-3.4,496.1],[1.85,503.7],[-7.95,507]],ev,2005)
    space(env,'ran-walk','Дорожка к проспекту',[[1,502],[4,504.2],[19,466.4],[16,462]],ev,2005)
    for i,z in enumerate([495,498,501]):
        env.setdefault('districtHedges',[]).append(dict(id='d16-ran-'+str(i),kind='shrubs',width=1.1,height=.64,
                                   points=[[4.1,z],[5.5,z+.6],[7,z+1.2]],**period(ev,2005)))


def brick_tower(b):
    ev = ['d16-k1','d16-k1s','building-panorama-audit-2026']
    f = Frame(b['footprint'])
    body(b,ev,'#b96845','brick')
    parts = []
    for e in range(len(f.fp)):
        L = f.length(e)
        parts.append(box(e,[0,L],[.01,.13],[-.5,4.24],'sand'))
        for y in [4.25,7.02,18.3,29.57,40.86,49.34]:
            parts.append(box(e,[0,L],[0,.21],[y,y+.23],'trim'))
        if L<4.2:
            continue
        n = max(1,round(L/3.65))
        parts.append(pane(e,[.35,L-.35],[.77,3.53],n*3,.16))
        for i in range(n):
            c = (i+.5)*L/n
            bay = L<7 or (L>14 and i%4==1)
            w = (L/n)*(.43 if bay else .27)
            if bay:
                parts.append(box(e,[c-w-.09,c+w+.09],[0,.41],[4.48,49.36],'trim'))
            for j in range(16):
                y = 4.68+j*2.81
                parts.append(pane(e,[c-w,c+w],[y,y+(2.19 if bay else 1.58)],3 if bay else 2,.45 if bay else .09))
    model(b,parts,ev)


def towers(by_id, env, spec):
    for key, ev in spec['panelHouses'].items():
        b = by_id[int(key)]
        b['presentationPeriods'] = []
        for y, observed, tint in [(1985,1985,'#e1e1d6'),(2005,1999,'#c7c9be')]:
            look = {**b['appearance']['value'],'facadeColor':tint}
            b['presentationPeriods'].append(dict(year=y,observedYear=observed,confidence='inferred',evidence=ev,
                note=NOTE,model={'appearance':attr(look,ev,NOTE)}))
        # Keep the imported II-57 shells and the three surveyed door positions.
        for i,entry in enumerate(b['entrances']['value']):
            x,z = entry['position']
            nx,nz = entry['normal']
            def at(s,d):
                return [round(x+nx*d+nz*s,2),round(z+nz*d-nx*s,2)]
            reach = 10.3 if int(key)==44104639 else 18.1
            space(env,key+'-entry-'+str(i),b['address'],[at(-1.55,0),at(1.55,0),at(1.55,reach),at(-1.55,reach)],ev,1985,.1)
            if int(key)!=44104639 and i!=2:
                # The II-57 doors are 22 m apart. Leave the walks through
                # the parking strip free at each end of a group of bays.
                pts = [at(2.4,10.1),at(19.2,10.1),at(19.2,16.75),at(2.4,16.75)]
                env.setdefault('districtParking',[]).append(dict(id='d16-'+key+'-bays-'+str(i),
                    name=b['address'],points=pts,style='asphalt',lift=.035,kerbs=[[3,0,1,2]],
                    rows=[dict(start=at(2.7,10.5),end=at(18.9,10.5),inset=2.55,count=6)],**period(ev,2025)))
            if int(key)==44104647:
                env['objects'].append(dict(id='d16-seat-'+str(i),kind='bench',position=at(3.2,2.1),
                                           yaw=math.atan2(nx,nz),**period(ev,2025)))
        if int(key)==44104647:
            parts = []
            f = Frame(b['footprint'])
            for entry in b['entrances']['value']:
                c,_ = f.local(3,entry['position'])
                for j in [-1,1]:
                    parts.append(dict(kind='stack',edge=3,s=round(c+j*1.63,3),d=3.45,y=[.08,.38],
                                      r=[.32,.12],segments=10,cap='flat',mat='orange',eras=[2025]))
            model(b,parts,ev,{'orange':dict(finish='paint',color='#eb5a20')})
    for key, ev in [(44104640,['october4-panoramas-2025','d16-1078860']),
                    (41902198,['d16-615708','d16-1319082','d16-985677','d16-1566499','d16-towers']),
                    (44104643,['sirenevy10-owner-panoramas-2026','d16-1079399'])]:
        b = by_id[key]
        tower = b['towerDetail']
        tower['evidence'] = list(dict.fromkeys(tower['evidence']+ev))
        loggias = tower['value']['loggias']
        loggias['periods'] = {str(y):dict(openShare=o,woodShare=w,claddingColor=c)
            for y,o,w,c in [(1985,.9,.07,'#e2dfd1'),(2005,.52,.33,'#c1c6c2'),(2025,.15,.13,'#c4c6bf')]
            if y>=b['completed']['value']}
        loggias.update(panels=4,depth=1.02)
        if key==41902198:
            loggias['edgeFromFloor'] = {'0':2}
            L = Frame(b['footprint']).length(0)
            parts = [box(0,[0,L],[0,.32],[-.3,5.75],'brick'),box(0,[0,L],[.3,.57],[5.53,5.76],'trim')]
            for j in range(6):
                c = L*(j+.5)/6
                for inset,mat,d in [(0,'trim',.36),(.12,'glass',.4)]:
                    a = 2.45-inset
                    outline = [[c-a,.55+inset],*segment_outline(c,a,4.2,.88-inset),[c+a,.55+inset]]
                    parts.append(dict(kind='profile-wall',edge=0,outline=outline,d=[d,d+.04],mat=mat))
                parts.append(box(0,[c-2.34,c+2.34],[.43,.5],[2.5,2.92],'trim'))
                for k in (-1,0,1):
                    s = c+k*1.17
                    parts.append(box(0,[s-.045,s+.045],[.44,.52],[.68,4.92-abs(k)*.12],'frame'))
            parts += [pane(0,[13.9,18.9],[.16,2.45],4,.54),box(0,[13,19.8],[.45,3.55],[2.67,2.93],'trim'),
                      box(0,[13,19.8],[3.5,3.61],[2.68,3.02],'blue',[2005,2025])]
            model(b,parts,ev)
            space(env,'baytik',b['address'],quad(Frame(b['footprint']),0,12.6,20.2,0,12.5),ev,1985)
        if key==44104643:
            model(b,[box(4,[12.55,18.45],[5.5,5.59],[4.07,4.48],'trim'),
                     box(4,[12.54,18.46],[5.53,5.62],[4.48,4.57],'silver'),
                     *[box(4,[s,s+.065],[.2,5.47],[4.01,4.08],'seam') for s in range(13,19)]],ev)
            for i,s in enumerate([8,22]):
                env['trees'].append(dict(id='d16-spruce-'+str(i),position=Frame(b['footprint']).at(4,s,6.6),
                                          height=7+i,species='spruce',crownRadius=1.9,**period(ev,2025)))
    # Post office is the east stair on edge 2. Preserve the measured site mesh.
    ev = ['d16-1570524','d16-1080597','sirenevy15-panoramas-2025']
    model(by_id[9604729],[box(2,[9.1,14.55],[5.38,5.43],[3.29,3.96],'post',[2005]),
                          box(2,[14.55,15.95],[5.38,5.43],[3.29,3.96],'yellow',[2005])],ev,
          {'post':legend('#255395','ПОЧТА   ТЕЛЕФОН   ТЕЛЕГРАФ',5.45,'#ffffff',True)})


def sirenevy6(b, env, spec):
    ev = ['d16-s6','building-panorama-audit-2026','d16-1079399']
    f = Frame(b['footprint'])
    parts = []
    for i, entry in enumerate(b['entrances']['value']):
        e = 0 if i<4 else 3
        s,_ = f.local(e,entry['position'])
        parts += [box(e,[s-1.25,s+1.25],[0,.19],[3,26.49],'trim'),
                  box(e,[s-1.68,s+1.68],[.02,1.98],[2.56,2.8],'trim'),
                  box(e,[s-1.7,s+1.7],[1.94,2.04],[2.59,2.88],'green',[2025])]
        for j in range(8):
            y = 3.42+j*2.88
            parts.append(pane(e,[s-.86,s+.86],[y,y+1.83],2,.21))
        space(env,'s6-'+str(i),b['address'],quad(f,e,s-1.18,s+1.18,0,14.5),ev,1985,.1)
    model(b,parts,ev)
    x,z = spec['playArea']
    for i,(kind,dx,dz,opts,start) in enumerate([
        ('play-surface',0,0,dict(width=19,depth=13),2025),('play-tower',-4,-1,dict(color='yellow'),2025),
        ('play-swing',4,1,dict(width=3.6),2005),('play-climber',0,3,{},2025),
        ('bench',-4,-7,{},2005),('bench',0,-7,{},2025)]):
        env['objects'].append(dict(id='d16-play-'+str(i),kind=kind,position=[x+dx,z+dz],yaw=-.29,**opts,
                                   **period(ev,start,note='Площадка видна в 2025 году. Более ранние качели и скамейка условны.')))
    space(env,'play-link','Подход к площадке',[[330,324],[332,324],[336,339],[334,339]],ev,2005,.06)


def small_building(data, name, address, fp, years, height, ev, color):
    b = reference_building('reference-'+name,address,fp,'utility',1,height,years,NOTE,ev,{
        'lowRise':attr(dict(kind='utility',wallColor=color,roofColor='#777775',roofHeight=.06),ev,NOTE)})
    data['buildings'].append(b)
    return b


def roadside(data, spec):
    ev = spec['cherenkova']['evidence']
    for i,c in enumerate(spec['cherenkova']['metalBoxes']):
        angle = .945+(.04,-.05,-.015,.035)[i%4]
        fp = rect(c,(math.cos(angle),math.sin(angle)),1.54,2.73)
        key = ['rust','slate','old','green'][i%4]
        b = small_building(data,'metal-'+str(i),'Старый проезд у леса · металлический гараж',fp,[1985,2005],2.42,ev,COLORS[key][1])
        e = max((0,2),key=lambda j: Frame(fp).axes(j)[2][0])
        model(b,[box(e,[.12,2.96],[0,.11],[.07,2.22],key),box(e,[1.52,1.56],[.1,.14],[.07,2.22],'dark'),
                 box(e,[1.36,1.65],[.14,.2],[.93,1.03],'silver'),
                 dict(kind='gable',edge=e,s=[0,3.08],d=[-5.46,0],y=2.36,rise=.29,overhang=.16,mat='dark')],ev)
    ev = spec['junction']['evidence2005']
    b = small_building(data,'gai','Пост у развилки',rect([136,-321],(.84,.5426),1.85,1.84),[2005],2.96,ev,'#26558a')
    parts = []
    for e in range(4):
        parts += [box(e,[0,3.7],[0,.07],[0,.88],'yellow'),pane(e,[.16,3.53],[1.08,2.46],4,.08,frame='blue')]
    parts += [dict(kind='hip',edge=0,s=[0,3.7],d=[-3.68,0],y=2.87,rise=1.05,overhang=.28,mat='silver'),
              dict(kind='stack',edge=0,s=1.85,d=-1.84,y=[3.78,4.57],r=[.72,.05],mat='blue')]
    model(b,parts,ev)
    b = small_building(data,'welcome','Деревянная фигура на островке',rect([118,-334],(.84,.5426),.58,.58),[2005],.53,ev,'#80553a')
    parts = [dict(kind='stack',edge=0,s=.58,d=-.58,y=[a,c],r=r,mat='wood',cap='flat',segments=12)
             for a,c,r in [(.42,2.15,[.48,.27]),(2.15,2.9,[.27,.41]),(2.9,3.47,[.22,.25]),(3.47,3.98,[.4,.035])]]
    parts += [box(0,[.1,1.06],[-.5,.17],[2.56,2.71],'wood'),box(0,[.3,.86],[-.07,.23],[2.71,2.83],'wood')]
    model(b,parts,ev)


def apply_district_buildings(data, root):
    spec = json.loads((root/'data/overrides/district-review.json').read_text())
    data['evidence'].extend(json.loads((root/'data/processed/evidence/district-review-2026-12-16.json').read_text()))
    by_id = {int(b['id'].split('-')[-1]):b for b in data['buildings'] if b['id'].startswith(('osm-way-','osm-relation-'))}
    shop(by_id[503207700],data,spec)
    hospital(by_id[47450739],data['environment'],spec['cranes'])
    brick_tower(by_id[503207701])
    towers(by_id,data['environment'],spec)
    sirenevy6(by_id[138246207],data['environment'],spec)
    roadside(data,spec)
    for i in range(44104601,44104615):
        if i in by_id and by_id[i]['kind']=='garages':
            low = by_id[i]['lowRise']
            low['value']['wallColor'] = '#d5ccba'
            low['value']['pairedDoors'] = True
            low['evidence'] += ['d16-chern']


def apply_district_routes(data, root):
    spec = json.loads((root/'data/overrides/district-review.json').read_text())
    env = data['environment']
    # Earlier procedural passes replace the parking and hedge lists. Append
    # these surveyed areas after they have finished, keeping the base order.
    env['parkingAreas'].extend(env.pop('districtParking'))
    env['hedges'].extend(env.pop('districtHedges'))
    for ref, start, points in spec['planting']:
        for i,pt in enumerate(points):
            env['trees'].append(dict(id='d16-plant-'+ref+'-'+str(i),position=pt,height=8+((i*3)%7),
                species='birch',crownRadius=2.1+(i%3)*.43,**period(['d16-'+ref],start,note='Состав группы по фото, отдельные стволы и перенос на соседние годы условны.')))
    # Gate on the axis of the public hospital walk. Perimeter omits the
    # undocumented rear boundary and keeps the footpath to the north free.
    ev = ['d16-ranfront','d16-ranwest','d16-2603971']
    for i,pts in enumerate([[[2,462],[13,466]],[[20,470],[30,484],[27,503],[21,518]]]):
        env['fences'].append(dict(id='d16-ran-fence-'+str(i),style='picket',color='#535958',height=1.45,
                                  points=pts,gaps=[],**period(ev,2005)))
    env['parkingAreas'].append(dict(id='d16-ran-bays',name='Стоянка у больницы',points=[[14,459],[24,472],[46,461],[36,446]],
        style='asphalt',lift=.035,kerbs=[[0,1,2]],rows=[dict(start=[23,469],end=[36,462],inset=-2.55,count=5)],**period(ev,2025)))
    space(env,'ran-gate','Въезд к больнице',[[14,459],[24,472],[18,472],[12,466]],ev,2005,.035,False)
    ev = ['d16-k1','d16-k1s']
    space(env,'k1','Тротуар у витрин',[[-91,345],[-86,339],[-58,374],[-65,376]],ev)
    space(env,'k1-cross','К проспекту',[[-77,356],[-75,358],[-54,345],[-56,342]],ev)
    space(env,'k1-porch','К подъезду',[[-73,384],[-68,382],[-62,391],[-67,394]],ev)
    space(env,'s11-link','Выход на бульвар',[[269,181],[271,184],[284,186],[284,183]],['d16-615708','d16-1079399'],1985)
    junction = spec['junction']
    routes = {r['id']:r for r in data['roads']+data['environment']['paths']}
    def way(i):
        return routes['osm-way-'+str(i)]
    def modern_only(r):
        r['periods'] = [p for p in r['periods'] if p['year']==2025]
    for i in junction['modernOnly']:
        modern_only(way(i))
    # OSM 2008/2009, aligned to the retained street ends. Direct left
    # turn and separate outbound lane before the July 2017 roundabout.
    center = junction['center']
    sun, central, west = [way(i) for i in junction['arms']]
    east = way(junction['east'])
    tail = way(junction['eastRoute'])['points'][0]
    curve, outbound = junction['southCurve'], junction['outbound']
    exit_lane = routes[junction['oldShortcut']]
    for r in [sun,central,west,east,exit_lane]:
        for p in r['periods']:
            y = p['year']
            if y==2025:
                continue
            p['evidence'] = list(dict.fromkeys(p['evidence']+junction['evidence'+str(y)]))
            p['confidence'] = 'inferred'
            p['note'] = ('Развилка без кольца. Более ранняя форма выезда условна.' if y==1985 else
                         'Левый поворот на Центральную и отдельный выезд к шоссе. Перенос схемы 2008–2009 на 2005 год.')
            # One two-lane width for every carriageway meeting at the fork,
            # matching the 6.5 m estimate of Солнечная and Центральная.
            p['width'] = junction['historicWidth']
            if r is exit_lane:
                p['points'] = curve+outbound[1:]
                p['width'] = 5.2
                p['crossSection'] = dict(lift=.035,kerbSides=['left','right'],kerbWidth=.18,kerbLift=.17,vergeLift=.15,vergeWidth=1.6)
            elif r is east:
                p['points'] = [center]+list(reversed(junction['inbound']))+[tail]
                if y==2005:
                    p['width'] = 5.6
            else:
                p['points'] = [r['points'][0]]+([curve[0]] if r is west else [])+[center]
    # The streets leaving the fork keep that width before the 2017
    # rebuild instead of the modern 9/13 m carried back from OSM.
    for i in junction['historicWidthStreets']:
        for p in way(i)['periods']:
            if p['year']==2025:
                continue
            p['width'] = junction['historicWidth']
            p['confidence'] = 'inferred'
            p['note'] = junction['historicWidthNote']
    # Only the modern circle has one-way splitters. Do not copy their
    # double centrelines or furnish a traffic island with street benches.
    for i in junction['modernOnly']+junction['arms'][:2]+[junction['east']]:
        for p in way(i)['periods']:
            if p['year']==2025:
                p['trafficIsland'] = True
    for i in spec['cherenkova']['ways']:
        for p in way(i)['periods']:
            if p['year']==2025:
                continue
            p.update(surface='dirt',width=3.85 if p['year']==1985 else 4.65,
                     crossSection=dict(lift=.022,kerbSides=[],vergeWidth=0,vergeLift=0,vergeBlend=0),
                     note='Грунтовая колея по воспоминаниям. Ось, ширина и годы отдельных участков условны.',
                     confidence='inferred',evidence=list(dict.fromkeys(p['evidence']+spec['cherenkova']['evidence'])))
