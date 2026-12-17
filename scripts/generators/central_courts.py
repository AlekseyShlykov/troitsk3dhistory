"""Central Street courtyards. Local metric frames, separated from dated sources."""
import json
import math
from copy import deepcopy

from district_review import body, model, quad
from era_parts import Frame, attr, box, legend, pane, rect, sign, unit
from scope import inside
from sun_courts import NOTE, bay, dated, reshape


def evidence(keys):
    return ['c17-'+key for key in keys.split()]


def view(b, year, observed, refs, **patch):
    b.setdefault('presentationPeriods', []).append(dict(year=year, observedYear=observed,
        confidence='inferred', evidence=refs, note=NOTE, model=patch))


def lettering(b, color, text, width, ink, plain):
    # For a counter-clockwise footprint increasing s already reads left
    # to right when facing the exterior in Babylon's left-handed scene.
    return dict(legend(color,text,width,ink,plain),flipU=not Frame(b['footprint']).ccw)


def zags(b, refs):
    # The upper service stair on the south tower is independent of the lower court.
    m = b['eraModel']
    m['evidence'].extend(refs)
    m['note'] += ' Площадка ниже служебной лестницы. Связь со двором уточнена жителем, высота и западный спуск оценочные.'
    parts = m['value']['parts']
    for year, palette in m['value']['palettes'].items():
        palette['court'] = dict(finish='brick', color='#b47759' if year=='2005' else '#a76b53')
    parts += [box(7,[.3,11],[3.6,10],[-.65,1.15],'court',walk=True),
              dict(kind='stairs', edge=7, axis='s', run=[14.45,11], across=[4.02,7.36],
                   top=1.15, steps=7, mat='stone'),
              dict(kind='stairs', edge=7, axis='d', run=[12.95,10], across=[.68,3.8],
                   top=1.15, steps=7, mat='stone')]
    # Do not close the ends of either flight with a solid parapet.
    for a,c,d,t,h in [(.3,.68,3.66,10,1.96),(3.8,11,9.64,10,1.98),
                       (10.62,11,7.36,9.66,1.98),(10.62,11,3.62,4.02,1.98),
                       (10.56,11.06,9.57,10.06,2.38),(3.75,4.25,9.57,10.06,2.23),
                       (.24,.71,9.57,10.06,2.23)]:
        parts += [box(7,[a,c],[d,t],[-.6,h],'brick',solid=True),
                  box(7,[a-.025,c+.025],[d-.025,t+.025],[h,h+.075],'base')]
    for x,z,u,v in [(11,3.83,14.45,3.83),(11,7.54,14.45,7.54),(.49,10,.49,12.95),(3.99,10,3.99,12.95)]:
        parts += [dict(kind='beam',edge=7,**{'from':[x,z,1.12],'to':[u,v,{'ground':.04}]},
                       w=.34,h=1.85,mat='brick'),
                  dict(kind='rail',edge=7,points=[[u,v,'ground'],[x,z,1.15]],mat='base',
                       heights=[.94],post=3.5,solid=True)]


def trade(b, refs):
    body(b,refs,'#e1e2dd')
    parts = []
    f = Frame(b['footprint'])
    for e in range(len(f.fp)):
        length = f.length(e)
        parts += [box(e,[0,length],[0,.16],[-.45,.42],'plinth'),
                  box(e,[-.14,length+.14],[0,.3],[3.28,3.97],'red',[2025]),
                  box(e,[-.16,length+.16],[0,.33],[3.95,4.06],'silver',[2025]),
                  box(e,[0,length],[0,.21],[3.12,3.85],'brick',[1985]),
                  box(e,[0,length],[0,.21],[3.18,3.85],'rust',[2005])]
        for s in range(1,int(length),3):
            parts.append(box(e,[s-.07,s+.07],[.01,.17],[.4,3.28],'silver',[2025]))
        if e not in (0,7,1):
            continue
        for i in range(int(length/3)):
            start = .26+i*3
            parts += [pane(e,[start,start+2.74],[.16 if i==2 and e==0 else .7,2.94],3,.23),
                      box(e,[start,start+2.74],[.23,.29],[2.37,2.45],'frame')]
    parts += [dict(kind='gable',edge=0,s=[-.3,15.8],d=[-23.7,-.05],y=3.86,rise=1.08,
                   overhang=.04,mat='red',eras=[2025]),
              sign(0,7.6,7.6,3.1,'grocery',[1985],.4),
              sign(0,7.6,7.8,3.08,'magnet',[2025],.42),
              sign(7,11,6.6,3.18,'magnetSmall',[2025],.41),
              box(0,[5.2,10.1],[.2,2.44],[2.9,3.15],'red',[2025]),
              box(0,[.1,15.5],[.14,3.24],[3,3.28],'yellow',[2005]),
              dict(kind='gable',edge=0,s=[0,15.5],d=[-.3,3.48],y=3.26,rise=1.28,
                   overhang=.21,mat='rust',eras=[2005]),
              box(0,[.1,15.5],[3.22,3.3],[2.98,3.25],'yellow',[2005])]
    for s in [.36,4.48,10.87,15.2]:
        parts += [box(0,[s-.12,s+.12],[2.9,3.18],[-.38,3.12],'yellow',[2005],solid=True)]
    model(b,parts,refs,{'grocery':lettering(b,'#ede5ce','ПРОДУКТЫ',7.6,'#a3392e',True),
        'magnet':lettering(b,'#c72029','МАГНИТ',7.8,'#ffffff',True),
        'magnetSmall':lettering(b,'#c72029','МАГНИТ',6.6,'#ffffff',True)})


def towers(houses, refs):
    for key in ['c20','c22','s3','s5','s11']:
        b,ev = houses[key],refs[key]
        tower = b['towerDetail']['value']
        b['towerDetail']['evidence'].extend(ev)
        lg = tower['loggias']
        if key!='s11':
            lg['periods'] = {
                '1985':dict(openShare=.94,woodShare=.05,claddingColor='#e1ddd1',accentColors=[]),
                '2005':dict(openShare=.41,woodShare=.45,claddingColor='#bebfb7',accentColors=[])}
        if key.startswith('c'):
            continue
        doors = b['entrances']
        doors['evidence'].extend(ev)
        if key!='s3':
            design = deepcopy(houses['s3']['entrances']['value'][0]['design'])
            design.update(landingHeight=.77,steps=5,landingDepth=2.85,sideRamp=dict(side=1,length=8,width=1.2))
            design['canopy'].update(height=2.92,thickness=.22)
            doors['value'][0]['design'] = design
        old = deepcopy(doors)
        old['value'][0].pop('design', None)
        view(b,2005,2012 if key=='s11' else 2000,ev,entrances=old)
        if key=='s11':
            continue
        if key=='s3':
            tower['groundFloors'] = [x for x in tower['groundFloors'] if x['edge']!=0] + [
                dict(edge=0,start=a,end=c,kind='arched-windows',sill=.58,height=2.28,count=2,width=3.65)
                for a,c in [(.03,.43),(.61,.97)]]
        parts = []
        if key=='s3':
            for a,c in [(.15,1.3),(5.4,7.2),(11.5,13.8),(20.3,21.8),(26,28),(32.1,33.2)]:
                parts.append(box(0,[a,c],[.015,.095],[-.34,3.45],'brick'))
            parts.append(box(0,[0,33.3],[.03,.12],[2.92,3.52],'brick'))
        parts += [box(0,[14.4,19.7],[.02,2],[-.55,.65],'plinth',walk=True),
                 dict(kind='stairs',edge=0,axis='d',run=[3.42,2],across=[14.4,19.7],top=.65,steps=4,mat='trim'),
                 box(0,[14,20],[.03,2.2],[3.16,3.4],'brick'),
                 pane(0,[15.6,18.55],[.66,3.12],3,.18)]
        for s in [14.2,19.9]:
            parts.append(box(0,[s-.17,s+.17],[.04,2.09],[-.6,3.18],'brick',solid=True))
        if key=='s5':
            parts.append(sign(0,17,4.8,2.97,'baytik',[2005],2.27))
        model(b,parts,ev,{'baytik':lettering(b,'#254677','БАЙТИК-2',4.8,'#fff8df',True)} if key=='s5' else {})
    b = houses['c20']
    door = deepcopy(houses['c22']['entrances']['value'][1])
    f = Frame(b['footprint'])
    door.update(position=f.at(4,16.5,0),normal=list(f.axes(4)[2]))
    door['design'].update(steps=8,landingHeight=1.12,landingDepth=1.56,wallColor='#808e94')
    door['design']['canopy'].update(width=4.5,depth=1.8,height=2.94)
    door['design'].update(railings=[-1,1],brickCheeks=[1])
    b['entrances']['value'].append(door)
    b['entrances']['evidence'].extend(refs['c20'])
    for key in ['c20','c22']:
        tower = houses[key]
        older = deepcopy(tower['entrances'])
        for access in older['value']:
            if access.get('design',{}).get('modernOnly'):
                del access['design']
        for y,observed in [(1985,1984),(2005,1985)]:
            view(tower,y,observed,refs[key],entrances=older)
    b['towerDetail']['value']['groundFloors'] = [x for x in b['towerDetail']['value']['groundFloors'] if x['edge']!=4] + [
        dict(edge=4,start=a,end=c,kind='windows',sill=1.2,height=1.45,count=3,width=3.1)
        for a,c in [(.04,.42),(.58,.96)]]


def slabs(houses, refs, spec):
    for key in ['c26','c14','c14А','c16','c18','c30']:
        b,ev = houses[key],refs[key]
        f = Frame(b['footprint'])
        h = spec[key]
        if 'doors' in h:
            edge,side,labels = h['doors']
            b['entrances'] = attr([dict(label=label,position=f.at(edge,s,0),
                normal=[round(n,6) for n in f.axes(edge)[2]],side=side)
                for s,label in labels],ev,NOTE)
        brick = key in ('c14','c16','c14А')
        if key not in ('c30','c18'):
            b['entranceDesign'] = attr(dict(kind='generic' if brick else 'panel-vestibule',
                width=2.58, depth=.55, doorWidth=1.48, landingHeight=.43, landingDepth=1.13,
                steps=3, tread=.32, observedFrom=2025, brickwork=brick, railings=[-1,1],
                wallColor=h['paint'], canopy=dict(width=3.55,depth=1.76,thickness=.19,
                height=2.85,cladding='concrete')),ev,NOTE)
        app = b['appearance']
        app['value']['facadeColor'] = h['paint']
        app['evidence'].extend(ev)
        if brick or key=='c26':
            app['value'].update(balconyWidth=2.55 if brick else 3.05,balconyDepth=.94)
        parts = []
        for e in app['value']['blankEdges']:
            length = f.length(e)
            if length<6 or key=='c30' and e in (3,7):
                continue
            parts += [box(e,[.02,length-.02],[0,.17],[-1,.72],'plinth'),
                      box(e,[.02,length-.02],[0,.18],[.72,.81],'trim')]
            if brick:
                for floor in range(1,10):
                    y = floor*2.83
                    parts.append(box(e,[.08,length-.08],[.02,.1],[y,y+.15],'sand'))
        for door in b['entrances']['value']:
            edge = min(range(len(f.fp)),key=lambda i:abs(f.local(i,door['position'])[1])+
                max(0,-f.local(i,door['position'])[0],f.local(i,door['position'])[0]-f.length(i)))
            s = f.local(edge,door['position'])[0]
            if brick:
                parts.append(box(edge,[s-1.08,s+1.08],[.02,.21],[2.98,25.79],'sand'))
                for level in range(8):
                    y = 3.6+level*2.82
                    parts.append(pane(edge,[s-.59,s+.59],[y,y+1.55],2,.24))
            if key=='c26':
                parts += [box(edge,[s-1.9,s+1.9],[.05,1.67],[2.91,3.05],'green',[2005]),
                          box(edge,[s-1.9,s+1.9],[.05,1.67],[2.91,3.05],'trim',[1985])]
        model(b,parts,ev,{'sand':dict(finish='brick',color='#d6b38d' if key!='c16' else '#dbc2a1')})
        for year,observed,tint in [(1985,h['early'],h['original']),(2005,h['late'],h['middle'])]:
            if key=='c30' and year==2005:
                continue  # retain the separate 2010 observation
            historic = deepcopy(app)
            historic['value'].update(facadeColor=tint,glazedShare=.045 if year==1985 else .4)
            design = dict(kind='generic',observedFrom=year,width=2.35,depth=.34,doorWidth=1.42,
                landingHeight=.42,landingDepth=.93,steps=3,tread=.3,wallColor='#766f66' if year==1985 else '#446454')
            entries = deepcopy(b['entrances'])
            for e in entries['value']:
                e.pop('design', None)
            view(b,year,observed,ev,appearance=historic,entranceDesign=attr(design,ev,NOTE),entrances=entries)


def nearest(p,line):
    """Return the foot and forward unit vector of the nearest finite segment."""
    candidates = []
    for a,b in zip(line,line[1:]):
        if math.dist(a,b)<.01:
            continue
        u = unit(a,b)
        length = max(0,min(math.dist(a,b),sum((v-x)*t for v,x,t in zip(p,a,u))))
        foot = [round(x+t*length,3) for x,t in zip(a,u)]
        candidates.append((math.dist(p,foot),foot,u))
    return min(candidates)


def space(env,key,pts,ev,start=2025,style='asphalt',end=2025,walk=True):
    env['spaces'].append(dict(id='c17-'+key,name='Центральная и Сиреневый бульвар',
        points=pts,style=style,approach=walk,lift=.115 if walk else .07,**dated(ev,start,end)))


def link(env,key,line,width,ev,start=2025,end=2025):
    for n,(a,b) in enumerate(zip(line,line[1:])):
        center = [(x+y)/2 for x,y in zip(a,b)]
        space(env,key+'-'+str(n),rect(center,unit(a,b),math.dist(a,b)/2+.36,width/2),ev,start,end=end)


def approaches(env,houses,refs,spec,routes):
    early = routes['historical-central30-courtyard-return']
    # Join the missing 68 m stretch at the *same* vertex as the western drive.
    a = routes['historical-courtyard-2-8']
    early['points'] = [a['points'][-1]]+early['points']
    early['periods'][0].update(points=early['points'],note=NOTE,
        evidence=early['periods'][0]['evidence']+refs['c30'])
    for k,h in spec.items():
        b = houses[k]
        if 'drive' not in h:
            continue
        start = h.get('from',1985)
        for i,door in enumerate(b['entrances']['value']):
            road = routes['osm-way-'+str(h['drive'][min(i,len(h['drive'])-1)])]
            p = door['position']
            distance,q,u = nearest(p,road['points'])
            if k=='c30':
                end = [round(x+n*1.72,3) for x,n in zip(p,door['normal'])]
                reshape(routes['south-entry-44104616-'+str(i)],[p,end,q],[1.75,2,2.4],refs[k],True)
            else:
                startPoint = [round(x+.63*n,3) for x,n in zip(p,door['normal'])]
                link(env,k+'-entry-'+str(i),[startPoint,q],h.get('width',2.55),refs[k],start)
                if start<2025 and distance>8:
                    space(env,k+'-mouth-'+str(i),rect(q,u,2.34,3.7),refs[k],2025)
    # A continuous walk on the house side, outside the two rows of vehicles.
    walk = routes['south-front-walk-44104616']
    b = houses['c30']
    line = []
    for i in [3,4,5,0,1,2]:
        door = b['entrances']['value'][i]
        line.append([round(x+n*5.2,3) for x,n in zip(door['position'],door['normal'])])
    reshape(walk,line,[1.5,1.7,1.95],refs['c30'])
    for key,e,a,c,d,t in [('s3',0,12,22,0,6),('s5',0,12,22,0,5),('c24',0,-.2,15.9,.05,5.25)]:
        f = Frame(houses[key]['footprint'])
        space(env,key+'-forecourt',quad(f,e,a,c,d,t),refs[key],1985 if key=='c24' else 2005,
              'slabs' if key!='s5' else 'red-paving',walk=False)
    for k in ['s3','s5','s11']:
        f = Frame(houses[k]['footprint'])
        space(env,k+'-porch',quad(f,4,8,26.4,0,5.35),refs[k],2005)
    f = Frame(houses['c28']['footprint'])
    link(env,'zags-side',[f.at(0,12,5.1),f.at(7,16.9,5.58),f.at(7,14,5.58)],2.9,refs['c28'],2005)
    link(env,'zags-lower',[f.at(7,2.18,12.58),[213,-121],[209,-122]],2.72,refs['c28'],2005)


def play(env,refs):
    ev = refs['c28']+['c17-playb']
    def place(s,d):
        return [round(203+.78*s-.625*d,2),round(-136.5+.625*s+.78*d,2)]
    def ground(key,a,b):
        corners = [place(a,-6),place(b,-6),place(b,5),place(a,5)]
        space(env,key,corners,ev,style='rubber',walk=False)
        # One continuous open polyline. Both gates face the shared path.
        if a<0:
            corners = corners[2:]+corners[:2]
        side = a if a>0 else b
        flip = 1 if a<0 else -1
        env['fences'].append(dict(id='c17-'+key+'-rail',points=[place(side,1.2*flip)]+corners+
            [place(side,-1.2*flip)],style='mesh',height=1.7 if a<0 else 1.28,
            color='#547573' if a<0 else '#49834d',**dated(ev)))
    ground('gym',-15,-1.45)
    ground('slide',1.45,14.4)
    link(env,'between',[place(0,-7.2),place(0,8),[195,-116],[196,-111]],2.6,ev,2005)
    link(env,'from-parking',[place(0,-7.2),[217,-148]],1.95,ev,2005)
    link(env,'across',[place(-15,6.35),place(12,6.35),[209,-122]],2.05,ev)
    space(env,'old-yard',rect(place(6,0),(.78,.625),6,4.6),ev,2005,'sand',2005,False)
    for n,(kind,s,d,w,color,start,end) in enumerate([
        ('play-complex',7.9,.3,7,'forest',2025,2025),('play-rocker',4,3.3,1,None,2025,2025),
        ('outdoor-gym',-8,-2.8,7,'blue',2025,2025),('play-climber',-11,1.6,4,'blue',2025,2025),
        ('exercise',-5,1.5,2,'blue',2025,2025),('forest-swing',5,0,4,None,2005,2005),
        ('bench',-4,7.9,2,None,2005,2025),('bench',9,7.9,2,None,2005,2025)]):
        env['objects'].append(dict(id='c17-play-'+str(n),kind=kind,position=place(s,d),
            width=w,depth=5,yaw=-.676,color=color,**dated(ev,start,end)))
    space(env,'rink-play',rect([161,-161],(.665,.747),7.3,5.25),refs['c30'],style='rubber',walk=False)
    link(env,'rink-gate',[[166,-161],[179,-162]],1.98,refs['c30'])


def garden(env,key,c,u,length,width,height,ev,start=2025):
    env['landmarks'].append(dict(id='c17-bed-'+key,kind='planter',points=rect(c,u,length/2,width/2),
        position=c,height=height,flowers=True,**dated(ev,start)))


def gardens(env,houses,refs,review):
    f = Frame(houses['s11']['footprint'])
    garden(env,'baytik',f.at(0,6.65,7.62),f.axes(0)[1],9.3,4.6,.81,refs['s11'],2005)
    env['landmarks'][-1]['treeHeight'] = 10.4
    space(env,'baytik-terrace',quad(f,0,-.8,13.3,.3,12.1),refs['s11'],2005,'red-paving',walk=False)
    f = Frame(houses['c20']['footprint'])
    garden(env,'tower',f.at(4,21.4,2.1),f.axes(4)[1],2.65,1.22,.44,refs['c20'])
    for n,(k,kind,x,z,yaw,start,*extra) in enumerate(review['objects']):
        obj = dict(id='c17-yard-'+str(n),kind=kind,position=[x,z],yaw=yaw,**dated(refs[k],start))
        if extra:
            obj['width'] = extra[0]
        if len(extra)>1:
            obj['color'] = extra[1]
        env['objects'].append(obj)
    for i,linkspec in enumerate(review['links']):
        k,width,start,line = linkspec
        link(env,'path-'+str(i),line,width,refs[k],start)
    for i,(k,*row) in enumerate(review['parking']):
        p = bay(k,[str(i),*row],refs[k],2)
        p.update(id='c17-parking-'+str(i),name=houses[k]['address']+' · стоянка')
        env['parkingAreas'].append(p)
    for k,species,points in review['trees']:
        for i,(x,z,height) in enumerate(points):
            for year,scale in [(1985,.47),(2005,.8),(2025,1)]:
                if year==1985 and (i%2 or k.startswith('s') or k=='c28'):
                    continue
                env['trees'].append(dict(id=f'c17-{k}-{i}-{year}',position=[x,z],species=species,
                    height=round(height*scale,2),crownRadius=round(height*scale*.238,2),**dated(refs[k],year,year)))
    # Short rows either side of the door axis keep the landings clear.
    for k,edge,offset,intervals in [
        ('c26',3,2.38,[(2,6),(15,24),(36,44),(55,64),(75,84),(95,104)]),
        ('c14',3,3.8,[(2,10),(21,30),(38,43),(54,57)]),
        ('c16',1,3.2,[(2,11),(22,29),(37,44),(54,61)]),
        ('c18',2,2.7,[(3,6),(17,26),(41,49),(60,65)]),
        ('s3',0,2.1,[(3,11),(23,29)]),('s5',0,2.2,[(3,10),(25,31)]),
        ('s11',4,3.3,[(2,7),(27,31)])]:
        f = Frame(houses[k]['footprint'])
        for i,(a,b) in enumerate(intervals):
            env['hedges'].append(dict(id=f'c17-{k}-border-{i}',kind='shrubs',rail=k=='c26',
                points=[f.at(edge,a,offset),f.at(edge,b,offset)],width=1.28,height=1.1+.22*(i%3),
                dense=True,**dated(refs[k])))


def market_row(b,refs):
    """The street-facing row occupies a distinct OSM ring ahead of no. 24."""
    f = Frame(b['footprint'])
    body(b,refs,'#dcdeda')
    b.pop('civic',None)
    parts = []
    for edge in [0,1,7]:
        length = f.length(edge)
        parts += [box(edge,[0,length],[0,.14],[-.3,.51],'plinth'),
                  box(edge,[-.14,length+.14],[0,.29],[2.93,3.8],'red',[2025])]
        n = round(length/3.5)
        for i in range(n):
            start,end = i*length/n,(i+1)*length/n
            parts += [pane(edge,[start+.14,end-.14],[.14 if i==1 else .58,2.9],3,.16),
                      box(edge,[start+.1,end-.1],[.16,.2],[2.31,2.38],'frame')]
    for x in [.12,7.23]:
        parts.append(box(0,[x-.12,x+.12],[0,1.3],[-.4,3.09],'red',[2025],solid=True))
    parts += [sign(0,3.68,6.6,2.94,'magnet',[2025],1.43),
              sign(1,9.5,6.6,2.94,'magnet',[2025],.34),
              box(0,[0,7.35],[.13,1.37],[2.98,3.74],'red',[2025]),
              dict(kind='gable',edge=1,s=[-2.6,26.8],d=[-7.85,2.84],y=3.12,rise=1.42,
                   overhang=.33,mat='rust',eras=[2005]),
              dict(kind='profile-wall',edge=0,outline=[[-2.65,2.97],[4.63,4.52],[10.45,2.97]],
                   d=[2.52,2.65],mat='blue',eras=[2005]),
              sign(0,4.2,9.1,2.63,'market',[2005],2.7)]
    for edge,n in [(0,2),(1,7)]:
        for i in range(n+1):
            s = (7.2 if edge==0 else 26.4)*i/n
            parts.append(box(edge,[s-.07,s+.07],[2.29,2.44],[-.5,3.2],'yellow',[2005],solid=True))
            if i<n and not (i==1 or edge==1 and i==5):
                parts.append(box(edge,[s,s+3.46],[2.31,2.42],[-.35,1.09],'yellow',[2005],solid=True))
    model(b,parts,refs,{'market':lettering(b,'#204a75','ТРОИЦКИЙ МАЛЫЙ РЫНОК',9.1,'#ffffff',True),
                       'magnet':lettering(b,'#c72029','МАГНИТ',6.6,'#ffffff',True)})


def trim_borders(env):
    # Split long cartographic hedges at the reviewed driveways and gates.
    masks = []
    for feature in env['spaces']+env['parkingAreas']:
        if feature['id'].startswith('c17-') and feature['to']==2025:
            x,z = zip(*feature['points'])
            masks.append((min(x)-.5,min(z)-.5,max(x)+.5,max(z)+.5,feature['points']))
    stops = [s['position'] for s in env['busStops'] if s['from']==2025 and s['id'].startswith('c17-')]
    def clear(p):
        x,z = p
        return not any(x0<=x<=x1 and z0<=z<=z1 and (inside(p,ring) or nearest(p,ring+[ring[0]])[0]<.46)
                       for x0,z0,x1,z1,ring in masks) and not any(math.dist(p,s)<5.4 for s in stops)
    groups = []
    for hedge in env['hedges']:
        pts = hedge['points']
        if hedge['from']!=2025 or not hedge['id'].startswith(('hedge-osm-way-','c17-')) or all(clear(p) for p in pts):
            groups.append(hedge)
            continue
        segment = []
        for i,p in enumerate(pts+[None]):
            if p is not None and clear(p):
                segment.append(p)
                continue
            if len(segment)>1:
                groups.append(dict(hedge,id=hedge['id']+'-gap-'+str(i),points=segment,
                                   note=hedge['note']+' Разрыв у дорожки или площадки оценочный.'))
            segment = []
    env['hedges'] = groups


def verge_planting(data,route,refs):
    env = data['environment']
    # Select positions between the outer edge of the sidewalk and the houses.
    # Work in the road frame so the two sides continue through shallow bends.
    for road,first,last,sides in [(route,198,978,[-1,1]),(next(r for r in data['roads']
        if r['id']=='osm-way-27945844')['points'],1015,1120,[-1,1])]:
        line = list(reversed(road)) if road[0][0]>road[-1][0] else road
        for side in sides:
            for i,x in enumerate(range(first,last,6)):
                if 332<x<430 or 726<x<775 or 578<x<594 or 256<x<278:
                    continue
                _,p,(u,v) = nearest([x,1.16*x-474],line)
                dist = side*((8.3 if first>1000 else 12.35)+(i*7%5)*.49)
                pos = [round(p[0]-dist*v,2),round(p[1]+dist*u,2)]
                if any(inside(pos,b['footprint']) for b in data['buildings']):
                    continue
                for year,scale in [(1985,.64),(2005,.87),(2025,1)]:
                    if year==1985 and side>0 and i%2:
                        continue
                    height = (12+((7*i)%6))*scale
                    env['trees'].append(dict(id=f'c17-road-{side}-{x}-{year}',position=pos,
                        height=round(height,2),species='birch' if i%3 else 'broadleaf',
                        crownRadius=round(height*.235,2),**dated(refs,year,year)))



def street_borders(env,review,routes,refs):
    # Project proposed shrub rows onto the verge. Break the row before an
    # intersection, a stop or a crossing instead of planting across the path.
    segments = []
    for r in routes.values():
        p = next((p for p in r.get('periods',[]) if p['year']==2025),None)
        if p is None or r['id'] in env['removed_ids']:
            continue
        line = p.get('points',r['points'])
        for a,b in zip(line,line[1:]):
            if math.dist(a,b)<.01:
                continue
            margin = p.get('width',r['width'])/2+1.1
            segments.append((min(a[0],b[0])-margin,min(a[1],b[1])-margin,
                max(a[0],b[0])+margin,max(a[1],b[1])+margin,[a,b],margin))
    for n,(osm,first,last,side,offset,height) in enumerate(review['borders']):
        line = routes['osm-way-'+str(osm)]['points']
        if line[0][0]>line[-1][0]:
            line = line[::-1]
        run = []
        for x in range(first,last+2):
            _,p,(u,v) = nearest([x,1.16*x-474],line)
            point = [round(p[0]-v*side*offset,2),round(p[1]+u*side*offset,2)]
            px,pz = point
            if x<=last and not any(l<=px<=r and d<=pz<=t and nearest(point,seg)[0]<m
                                 for l,d,r,t,seg,m in segments):
                run.append(point)
                continue
            if len(run)>2:
                env['hedges'].append(dict(id=f'c17-verge-{n}-{x}',kind='shrubs',dense=True,
                    height=height,width=1.56,points=run,**dated(refs)))
            run = []


def central_street(data,review,routes):
    env = data['environment']
    refs = evidence('661332 662911 1571796 660133 662497 747491 780409 school nstop repair')
    for osm in review['walks']:
        road = routes['osm-way-'+str(osm)]
        for p in road['periods']:
            if p['year']==2025:
                p['width'] = road['width'] = 2.26 if osm in (968854951,522514894) else 2.02
                p['crossSection'].update(kerbWidth=.145,kerbLift=.165)
                p.update(evidence=p['evidence']+refs,note=NOTE,confidence='inferred')
    for osm,x,z,name,road,key,start in review['stops']:
        route = routes['osm-way-'+str(road)]
        for year in (1985,2005,2025):
            if year<start:
                continue
            p = next(p for p in route['periods'] if p['year']==year)
            _,q,(ux,uz) = nearest([x,z],p.get('points',route['points']))
            side = 1 if (x-q[0])*uz-(z-q[1])*ux>0 else -1
            nx,nz = side*uz,-side*ux
            modern = year==2025
            edge = 3.42 if modern else 2.42
            offset = p.get('width',route['width'])/2+edge
            position = [round(q[0]+nx*offset,3),round(q[1]+nz*offset,3)]
            ev = evidence(key+' registry repair')+['osm-bus-platforms'] if modern else evidence('661332 registry')
            stop = dict(id=f'c17-stop-{osm}-{year}',name=name,position=position,platformPoint=[x,z],
                yaw=round(math.atan2(-nx,-nz),6),width=4.8,depth=1.8,height=2.52,
                platformWidth=10.4 if modern else 6.4,platformDepth=edge+1.4,platformOffset=(edge-1.4)/2,
                shelter='glass' if modern else ('metal' if year==2005 else 'pole'),
                yellowBay=modern and key in ('stop2','stop4','stop5'),**dated(ev,year,year))
            if not modern:
                stop['note'] = 'Гипотеза по трассе автобуса. Название и привязка приведены по поздней сети, форма павильона условна.'
            env['busStops'].append(stop)
    # Woodland edge separated from the pedestrian lane. Thin groups where
    # stops, access roads, crossings and the forecourts break the verge.
    route = routes['osm-way-27945831']['points']
    verge_planting(data,route,refs)
    street_borders(env,review,routes,refs)
    # Corner grocery in the archive and the later shopping centre have
    # different volumes. The earlier footprint is an estimate on the same plot.
    shop = next(b for b in data['buildings'] if b['id']=='osm-way-44104669')
    f = Frame(shop['footprint'])
    old = {'id':shop['id'],'footprint':f.fp}
    body(old,refs,'#e1c89d','brick')
    length = f.length(3)
    parts = [box(3,[0,length],[0,2.1],[3.32,3.62],'trim'),sign(3,length/2,7,3.01,'shop',[1985],2.16)]
    for e in (3,4,5):
        for i in range(int(f.length(e)/4)):
            parts.append(pane(e,[i*4+.24,i*4+3.99],[.65 if i!=2 else .16,3.12],4))
    model(old,parts,refs,{'shop':lettering(shop,'#ece6ce','РОМАШКА',7,'#ad3d32',True)})
    view(shop,1985,1985,refs,height=attr(4.22,refs),floors=attr(1,refs),civic=None,entrances=None,verticalProfile=None,
        wallFinishes=old['wallFinishes'],siteModel=old['siteModel'],eraModel=old['eraModel'])
    space(env,'corner-shop',quad(f,3,-.25,length+.25,.03,5),refs+['c17-romashka'],2025,'red-paving',walk=False)
    space(env,'corner-door',quad(f,0,1.5,15,0,5),refs+['c17-romashka'],2025,'red-paving',walk=False)
    link(env,'shop-approach',[f.at(0,8,2.7),[751,446],[754,437]],2.2,refs,2005)
    garden(env,'shop',f.at(3,3.6,4.3),f.axes(3)[1],5.4,1.18,.39,['c17-romashka'])


def apply_central_presence(data,root):
    # Register dated observations before the per-year inventory is exported.
    review = json.loads((root/'data/overrides/central-courts.json').read_text())
    data['evidence'].extend(json.loads((root/'data/processed/evidence/central-courts-2026-12-17.json').read_text()))
    buildings = {b['id']:b for b in data['buildings']}
    for osm,photos in [(144329570,'662505 747470 664977'),(44104669,'660133 662497 747491')]:
        b = buildings['osm-way-'+str(osm)]
        b['observedPeriods'] = [1985,2005,2025]
        b['presencePeriods'].append(dict(year=1985,confidence='inferred',evidence=evidence(photos),
            note='Низкий магазин в этой части улицы. Совмещение с современным контуром приблизительное.'))
    return review


def apply_central_courts(data,review,grading,config):
    env = data['environment']
    routes = {r['id']:r for r in data['roads']+env['paths']}
    buildings = {b['id']:b for b in data['buildings']}
    spec = review['houses']
    houses = {k:buildings['osm-way-'+str(v['osm'])] for k,v in spec.items()}
    refs = {k:evidence(v['refs']) for k,v in spec.items()}
    zags(houses['c28'],refs['c28'])
    trade(houses['c24'],refs['c24'])
    row = buildings['osm-way-702237241']
    market_row(row,refs['c24'])
    f = Frame(row['footprint'])
    space(env,'market-walk',quad(f,0,-1.7,11.3,.01,5.1),refs['c24'],2005,'slabs',walk=False)
    space(env,'market-side',quad(f,1,-1.4,26.8,0,3.8),refs['c24'],2005)
    link(env,'market-link',[[427,56],[431,51],[438,41]],2.34,refs['c24'],2005)
    towers(houses,refs)
    slabs(houses,refs,spec)
    approaches(env,houses,refs,spec,routes)
    play(env,refs)
    gardens(env,houses,refs,review)
    central_street(data,review,routes)
    trim_borders(env)
    ids = [b['id'] for b in houses.values()]
    grading['buildingPadIds'] = list(dict.fromkeys(config['buildingPadIds']+ids))
    for k,b in houses.items():
        grading['padAdjustments'][b['id']] = 0
        grading['padAprons'][b['id']] = 10 if k in ['c28','c30','c14','c16'] else 6
