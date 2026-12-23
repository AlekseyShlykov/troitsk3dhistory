"""December site review. Metric offsets live in the override, not the renderer."""
from copy import deepcopy
import json
import math

from central_courts import nearest
from chronology import stage_at
from era_parts import Frame, attr, box
from scope import inside

YEARS = (1985, 2005, 2025)


def evidence(*keys):
    return ['dec21-'+str(k) for k in keys]


def update(field, refs, note):
    field['evidence'] = list(dict.fromkeys(field['evidence']+refs))
    field['note'] = note
    field['confidence'] = 'inferred'


def feature(key, since, refs, until=2025, **kwargs):
    return dict(id='review21-'+key, confidence='inferred', evidence=refs, to=until,
                note='Контур и размеры оценочные. Сопоставление источников в отчёте за 21 декабря.',
                **{'from': since}, **kwargs)


def strip(a, b, width):
    length = math.dist(a, b)
    nx, nz = (b[1]-a[1])*width/(2*length), (a[0]-b[0])*width/(2*length)
    return [[round(p[0]+s*nx, 3), round(p[1]+s*nz, 3)] for p,s in ((a,1),(b,1),(b,-1),(a,-1))]


def apron(env, key, a, b, width, since, refs, style='asphalt', until=2025):
    env['spaces'].append(feature(key,since,refs,until, name='Пешеходный подход', style=style,
                                 points=strip(a,b,width), lift=.036))


def through(b, edge, s, ends, width, height, refs, note):
    f = Frame(b['footprint'])
    opening = dict(width=width,height=height)
    for name,d in zip(('from','to'),ends):
        opening[name] = f.at(edge,s,d)
    b['passage'] = attr(opening,refs,note)
    return f


def square(buildings, env, config):
    shop = buildings['osm-way-84301838']
    refs = evidence('plan',721137,721136,1315687,'c1','owner')
    arch = config['bookshop']
    # The long front runs north to south. The void is under the middle link
    # (1985 drawings, first vs second floor); both end bays stay glazed.
    s = arch['axis']
    f = through(shop,0,s,[1,-29],arch['width'],3.84,refs,
                'Сквозное пространство между двумя залами под галереей. Размер по пропорциям плана.')
    parts = []
    for side in (-1,1):
        u = s+side*(arch['width']/2+.26)
        parts += [box(0,[u-.24,u+.24],[0,.32],[-.3,4.14],'pier'),
                  box(0,[u-.28,u+.28],[0,.37],[0,.35],'base')]
    parts.append(box(0,[s-6,s+6],[0,.19],[3.86,4.19],'base'))
    shop['eraModel'] = attr(dict(basis='bookshop-1985-plan',parts=parts,palettes={
        '2025':dict(pier=dict(finish='brick',color='#aa4f38'),base=dict(finish='stone',color='#b5ae9f'))}),refs)
    apron(env,'bookshop-gallery',f.at(0,s,.5),f.at(0,s,-35.3),arch['width']-.22,1985,refs,'slabs')
    for bed in env['landmarks']:
        if bed['id'] in arch['bedCorners']:
            bed['points'] = arch['bedCorners'][bed['id']]
            bed['position'] = bed['points'][0]
            update(bed,refs,'Низкий цветник со стороны газона, вне сквозной дорожки. Контур условный.')

    b = buildings['osm-way-41902202']
    refs = evidence('archw','c1',1236423,1338212,'owner')
    model = b['eraModel']['value']
    # One row down the centre, with a continuous lane on either side.
    size = config['arcade']['width']
    b['passage']['value']['width'] = size
    update(b['passage'],refs,'Один продольный ряд квадратных опор. Ширина по лестнице со стороны Центральной.')
    for pal in model['palettes'].values():
        pal.setdefault('column',dict(finish='paint',color='#e5e2d5'))
    for p in model['parts']:
        if p['kind']=='ramp' and p['edge']==0 and p['axis']=='d':
            p['across'] = [21.8-size/2,21.8+size/2]
        if p['edge']==6 and p.get('mat')=='recess':
            p['s'] = [.2,1.15] if p['s'][0]<1 else [10.5,20]
        if p['edge']==6 and p.get('mat')=='column' and p['s'][0]<10:
            p['s'] = [.25,.65] if p['s'][0]<2 else [10.8,11.2]
        if p['edge']==6 and p.get('mat')=='rail':
            p['points'][0][0] = 10.6
    for side in (-1,1):
        # Narrow recessed panels between the square piers, along the side walls.
        u = 21.8+side*(size/2-.06)
        for d in (-4.65,-14.65,-19.65):
            model['parts'].append(box(0,[u-.045,u+.045],[d-1.42,d+1.42],[.94,3.04],'glass'))
            for v in (d-1.45,d,d+1.45):
                model['parts'].append(box(0,[u-.08,u+.08],[v-.04,v+.04],[.92,3.06],'frame'))
    for i,d in enumerate(config['arcade']['supports']):
        model['parts'].append(box(0,[21.57,22.03],[d-.23,d+.23],[-.32,3.72],'column',
                                  solid=True,id='arcade-post-'+str(i)))
    update(b['eraModel'],refs,'Торец лестницы, пандус и две полосы прохода. Галерея на внешней стороне относится к ранней площади.')

    dm = buildings['osm-way-41902200']
    parts = dm['eraModel']['value']['parts']
    # Turn the complete stair assembly around vertex 7. The upper landing
    # remains beside that vertex; the lower end now faces west.
    for p in parts:
        if p['edge']!=6 or p.get('id') or p.get('mat') not in ('brick','louvre','concrete','steel') or p['kind']=='column':
            continue
        if p['kind']=='disc' and p['s']<35:
            continue
        if p['kind']=='box' and p['s'][0]<26:
            continue
        if p['kind']=='rail' and p['points'][0][0]<26:
            continue
        p['edge'] = 7
        turn = lambda t: round(42.5-t,3)
        if p['kind']=='disc':
            p['s'] = turn(p['s'])
        elif p['kind']=='arch-wall':
            p['at'] = turn(p['at'])
            # Recess the cross-wall behind the concrete flight. Its outer
            # pier used to occupy the same plane as the visible stair cheek.
            p.update(d=[0,3.28], y=[-.3,2.38], arch=dict(d=[.32,2.96],spring=.57))
        elif p['kind']=='rail':
            for point in p['points']:
                point[0] = turn(point[0])
        elif p['kind']=='stairs':
            p['run'] = list(map(turn,p['run']))
        else:
            p['s'] = sorted(map(turn,p['s']))
        if p['kind'] in ('stairs','box'):
            p['duringConstruction'] = True
    update(dm['eraModel'],evidence('owner',665515,985675,985679),'Лестница перенесена за северо-восточный угол на северную стену. Марш в период стройки условный.')
    f = Frame(dm['footprint'])
    apron(env,'mir-stairs',f.at(7,15.46,4),f.at(7,20.7,4),2.25,1985,dm['eraModel']['evidence'],'slabs')


def shift_part(part, delta):
    """Move the door, both landings, flights, cheeks and rails in the same frame."""
    def offset(x):
        return round(x+delta,3)
    for key in ('s','across'):
        if key in part:
            part[key] = list(map(offset,part[key]))
    for p in part.get('points',[]):
        p[0] = offset(p[0])


def descents(buildings, env, config):
    for key, bid, edge, old, size, path in (
        ('s15','osm-relation-9604729',2,22.6,4.4,'sirenevy15-east-granite'),
        ('s10','osm-way-44104643',4,28.6,3.6,'sirenevy10-basement')):
        b = buildings[bid]
        f = Frame(b['footprint'])
        center = config['basementAxis'][key]
        delta = center-old
        refs = evidence('owner','s10',2264522,1079402)
        parts = b['siteModel']['value']['parts']
        extra = {'original-'+str(i) for i in [51,52,53,56,57,58,59]} if key=='s15' else set()
        for p in parts:
            if p['id'].startswith('basement-') or p['id'] in extra:
                shift_part(p,delta)
            if key=='s10' and p['id']=='basement-bottom-landing':
                p['d'][0] = .12
            if p['kind']=='band' and p['edge']==edge:
                if abs(p['s'][1]-(old-size/2))<.5:
                    p['s'][1] = round(p['s'][1]+delta,3)
                    p['count'] += round(delta/2.5)
                elif p['s'][0]>old:
                    p['s'][0] = round(p['s'][0]+delta,3)
                    p['count'] = 1
        for space in env['spaces']:
            if not space['id'].startswith(path):
                continue
            ds = [f.local(edge,q)[1] for q in space['points']]
            space['points'] = strip(f.at(edge,center,min(ds)),f.at(edge,center,max(ds)),size)
            if key=='s15':
                for tree in env['trees']:
                    if tree.get('from',2025)<=space['from']<=tree.get('to',2025) and inside(tree['position'],space['points']):
                        tree['position'] = config['s15Lawn']
                        update(tree,refs,'Дерево сдвинуто на соседний газон при уточнении положения спуска.')
            update(space,refs,'Подход совмещён с перенесённым спуском у правого края фасада.')
        update(b['siteModel'],refs,'Отдельный боковой спуск, лестница главного входа остаётся на месте.')

    # Октябрьский 4 faces the drive. The clinic and its accessible ramp are
    # on the opposite wall. Keep the residential entrance on this face.
    b = buildings['osm-way-44104640']
    src = buildings['osm-way-44104643']['siteModel']['value']
    refs = evidence('owner','s10')+b['entrances']['evidence']
    edge, s = 6,config['basementAxis']['o4']
    parts = deepcopy([p for p in src['parts'] if p['id'].startswith('basement-') and p['id']!='basement-signboard'])
    for p in parts:
        p['edge'] = edge
        shift_part(p,s-config['basementAxis']['s10'])
        if p['id']=='basement-outer-stairs':
            p.update(steps=6,run=[6.82,5.5])
        if 'cheek' in p['id']:
            p['d'] = [.12,6.83]
    parts.append(box(edge,[s-1.6,s+1.6],[0,.11],[-1.2,2.1],'brick',id='edge-vestibule'))
    keys = {p['mat'] for p in parts}
    palettes = {year:{k:pal[k] for k in sorted(keys)} for year,pal in src['palettes'].items()}
    b['siteModel'] = attr(dict(basis='october4-side-entry',entranceEdges=[],parts=parts,palettes=palettes),
                          refs,'Боковой спуск с правого края. Размеры по аналогии с Сиреневым 10.')
    for row in b['towerDetail']['value']['groundFloors']:
        if row['edge']==edge and row['start']<.1:
            row.update(start=.17,count=4)
    f = Frame(b['footprint'])
    apron(env,'o4-stairs',f.at(edge,s,6.81),f.at(edge,s,9.3),3.6,1985,refs,'slabs')


def courtyard_entries(b, env, refs, six):
    f = Frame(b['footprint'])
    prefix = 'six' if six else 'thirteen'
    for i,entry in enumerate(b['entrances']['value']):
        edge = (0 if i<4 else 3) if six else 1
        s = f.local(edge,entry['position'])[0]
        if six:
            entry['design'] = dict(kind='tower-stair',observedFrom=2025,width=3.24,doorWidth=1.68,
                                   depth=.22,landingHeight=.54,landingDepth=1.25,steps=4,tread=.3,railings=[-1.32,1.32])
        else:
            entry['design'] = dict(kind='panel-vestibule',observedFrom=2025,width=2.84,doorWidth=1.55,
                                   wallColor='#d6d5ca',depth=1.05,landingHeight=.34,landingDepth=1.58,steps=2,tread=.32,
                                   canopy=dict(width=3.38,depth=1.93,thickness=.18,height=2.81,cladding='concrete'))
        if not six:
            apron(env,prefix+'-entry-'+str(i),f.at(edge,s,1.96),f.at(edge,s,17.4),2.3,1985,refs)
        else:
            apron(env,prefix+'-entry-'+str(i),f.at(edge,s,2.38),f.at(edge,s,9.1),3.55,1985,refs)
            for sign in (-1,1):
                u = s+sign*1.35
                b['eraModel']['value']['parts'].append(dict(kind='column',edge=edge,s=u,d=1.63,
                    bottom=.03,top=2.56,r=.13,mat='trim',eras=[1985,2005]))
        a = f.at(edge,s+3.35,1.55)
        z = f.at(edge,s+6.85,1.55)
        env['hedges'].append(feature(prefix+'-shrub-'+str(i),1985 if six else 2005,refs,
                                    points=[a,z],kind='hedge',width=.82,height=.67))
        env['objects'].append(feature(prefix+'-bench-'+str(i),2005,refs,position=f.at(edge,s+4.4,2.8),
                                      kind='bench',yaw=round(math.atan2(entry['normal'][0],entry['normal'][1]),4)))
    update(b['entrances'],refs,'Крыльца и козырьки со стороны двора. Габариты оценочные.')


def sirenevy(data, buildings, env, config):
    b = buildings['osm-way-138246207']
    refs = evidence(663981,665548,1613909,1079983,'s6d','s6e')
    courtyard_entries(b,env,refs,True)
    p = b['passage']['value']
    p['width'] = config['sixWidth']
    update(b['passage'],refs,'Проход на изломе секций, с выходами к обоим тротуарам.')
    road = next(r for r in data['roads'] if r['id']=='osm-way-691939293')
    for q in road['periods']:
        if q['year']!=1985:
            # walks_1985 joins the early period later in the build. Its two
            # approach segments are required in modern snapshots as well.
            q['points'] = config['sixConnection']
            q['connector'] = [dict(end='start',target='route:osm-way-144338116'),
                              dict(end='end',target='route:osm-way-144338109')]
            q['evidence'].extend(refs)
            q['note'] = 'Совмещено с осью проёма и двумя тротуарами. Без возврата в стену.'
    for r in data['roads']:
        line = config['sixSides'].get(r['id'].replace('osm-way-',''))
        if line:
            for period in r['periods']:
                period.update(points=line,confidence='inferred',evidence=period['evidence']+refs,
                              note='Боковая дорожка подведена к фактическому проёму в колене дома.')
    parts = b['eraModel']['value']['parts']
    for year, colour in zip(YEARS,['#c7ceac','#b6c4a4','#acbea7']):
        pal = b['eraModel']['value']['palettes']
        pal[str(year)] = {**pal['2025'],'tile':dict(finish='paint',color=colour),
                          'pipe':dict(finish='metal',color='#d1a342'), 'base':dict(finish='stone',color='#625f59')}
    frames = Frame(b['footprint'])
    layouts, balconies = [], []
    for edge, count in [(0,24),(3,26),(5,26),(8,24)]:
        length = frames.length(edge)
        # Horizontal joints and plinth, clear of the two short tunnel faces.
        parts += [box(edge,[.05,length-.05],[0,.065],[-.65,.58],'base'),
                  box(edge,[.05,length-.05],[.02,.105],[2.99,3.08],'pipe',eras=[2005,2025])]
        for j in range(1,9):
            parts.append(box(edge,[.03,length-.03],[0,.014],[j*2.8-.22,j*2.8+.17],'tile'))
        layouts.append(dict(edge=edge,**{'from':1985},columns=[
            dict(fraction=round((i+.5)/count,6),width=1.98 if i%3==0 else 1.49,height=1.52,offsets=[.73])
            for i in range(count) if edge not in (0,3) or
            all(abs((i+.5)/count*length-frames.local(edge,q['position'])[0])>1.8
                for q in b['entrances']['value'] if abs(frames.local(edge,q['position'])[1])<.2)]))
        if edge in (5,8):
            balconies.append(dict(edge=edge,width=2.95,fractions=[round((i+.5)/count,6) for i in range(1,count-1,3)]))
    b['facadeWindows'] = attr(layouts,refs,'Оконный ритм по секциям. Точное число окон по квартирам не подтверждено.')
    b['appearance']['value'].update(facadeColor='#afbfa4',plinthColor='#625f59',plinthHeight=.56,
                                    balconyColumns=balconies,balconyDepth=.96)
    update(b['appearance'],refs,'Светло-зелёные панели, тёмный цоколь и выступающие балконы.')
    update(b['eraModel'],refs,'Ряд крылец, первоначальные опоры и поздняя жёлтая труба.')
    refs = evidence('owner','s13f','s13w','district')
    courtyard_entries(buildings['osm-way-44104646'],env,refs,False)
    env['terrainCuts'].append(feature('hill-13',2005,refs,corridors=[config['hill']],**{'raise':True}))


def grounds(data, env, config):
    sun = evidence(2264519,662508,1357067,505245,'h28','h8')
    court = evidence('owner','court',661332)
    rink = evidence('ice','h8')+['rink-trv-2005','osm-hockey-footprint']
    refs = dict(sun2=sun,sun6=sun,thirteen=evidence('district','owner','s13f'),six=evidence(663981,665548,'s6e'))
    for key,since,a,b,width,objects in config['play']:
        yaw = round(math.atan2(a[1]-b[1],b[0]-a[0]),4)
        for y in YEARS:
            if y>=since:
                env['spaces'].append(feature(key+'-play-'+str(y),y,refs[key],y,name='Дворовая площадка',
                    points=strip(a,b,width),style='rubber' if y==2025 else 'sand',lift=.036))
        for i,(kind,x,z,*years) in enumerate(objects):
            start = years[0] if years else since
            end = 2005 if kind=='play-climber' and key in ('sun6','thirteen') else 2025
            env['objects'].append(feature(key+'-play-item-'+str(i),start,refs[key],end,
                                          position=[x,z],yaw=yaw,kind=kind,**(dict(width=6.4,depth=5.1) if kind=='play-complex' else {})))
    for key,since,a,b,width,style,*end in config['links']:
        source = {'play-13':refs['thirteen'],'play-s6':refs['six'],'ice':rink,'tennis':court,'mir-north':evidence('owner',985675)}.get(key,sun)
        apron(env,key,a,b,width,since,source,style,*end)
    for k,a,b,width in config['pockets']:
        env['parkingAreas'].append(feature('parking-'+k,2005,sun,2005,
            name='Край дворового проезда',style='asphalt',lift=.03,points=strip(a,b,width),
            rows=[dict(start=a,end=b,inset=0,count=2,parallel=True)]))
    # A secondary summer pad by the hockey box, not a second regulation rink.
    env['spaces'].append(feature('rink-practice',2025,rink,name='Площадка для начинающих рядом с катком',
                                  points=strip([111,-95],[129,-95],10.5),style='asphalt',lift=.034))
    for i,(x,z) in enumerate([(113,-101.3),(110,-90),(125,-101.3),(113,-155)]):
        env['objects'].append(feature('rink-seat-'+str(i),2025 if i<3 else 2005,rink,
                                      kind='bench',position=[x,z],yaw=0 if i<3 else .74))
    # Centre of the 2 m gate. The former connector continued away from the ramp.
    path = next(p for p in env['paths'] if p['id']=='observed-hockey-approach')
    period = next(q for q in path['periods'] if q['year']==2025)
    # Turn east before the substation. A straight line clips its eastern corner.
    period['points'] = deepcopy(dict(config['trails2005'])['rink'])
    period['connector'][-1]['target'] = 'court:hockey-solnechnaya-4'
    period.update(note='По оси пандуса к калитке в борту катка.',evidence=period['evidence']+rink)

    pts = config['tennis']
    env['sports'].append(feature('central14-tennis',2005,court,2005,points=pts,
                                 name='Корт напротив Центральной, 14',kind='tennis',track=False))
    for i in [0,2]:
        a,b,c,z = pts[i:]+pts[:i]
        inset = lambda a,b: [round(x+(y-x)*.43,3) for x,y in zip(a,b)]
        env['fences'].append(feature('tennis-net-'+str(i),2005,court,2005,
                    points=[inset(a,z),a,b,inset(b,c)],style='chain-link',height=2.85,color='#4f6858'))

    # Mapped geometry and historic surfaces have separate provenance.
    ways = {'osm-way-'+str(k) for k in config['groundWays2005']}
    for r in data['roads']:
        if r['id'] not in ways:
            continue
        for p in r['periods']:
            if p['year']==2005:
                p.update(surface='dirt',width=min(1.38,r['width']),crossSection=dict(lift=.018,kerbSides=[]),
                         evidence=p['evidence']+sun, note='Ось по OSM. Грунтовое покрытие в 2005 году предположительно.')
    for key,line in config['trails2005']:
        source = rink if key.startswith('rink') else refs['thirteen'] if key.startswith('s13') else refs['six'] if key=='s6' else sun
        env['paths'].append(dict(id='review21-trail-'+key,name='Дворовая тропа',kind='path',
            width=1.15,surface='dirt',points=line,periods=[dict(year=2005,confidence='inferred',evidence=source,
            note='Предполагаемая связь между существующими подходами. Маршрут не обмерялся.',
            crossSection=dict(lift=.018,kerbSides=[]))]))


def clear_of_routes(data, points, since, margin):
    env = data['environment']
    for r in data['roads']+env['paths']:
        if r['id'] in env['removed_ids']:
            continue
        for period in r['periods']:
            if period['year']>=since:
                line = period.get('points',r['points'])
                if any(nearest(p,line)[0]<period.get('width',r['width'])/2+margin for p in points):
                    return False
    return True


def approach(data, b, point, normal, since, key, refs, length=25):
    """Connect only to a route present in that era, clear of building corners."""
    env = data['environment']
    links = []
    for r in data['roads']+env['paths']:
        if r['id'] in env['removed_ids']:
            continue
        period = next((p for p in r['periods'] if p['year']==since),None)
        if not period:
            continue
        dist,q,_ = nearest(point,period.get('points',r['points']))
        if dist>length or dist<1:
            continue
        outward = sum((x-y)*n for x,y,n in zip(q,point,normal))
        if outward>dist*.64:
            links.append((dist*2-outward,q,dist,outward))
    nearby = [v['footprint'] for v in data['buildings'] if math.dist(v['footprint'][0],point)<140
              and stage_at(v,since)!='absent']
    for _,q,dist,outward in sorted(links):
        a = [x+min(1.46,outward*.42)*n for x,n in zip(point,normal)]
        if any(inside([x+(y-x)*j/20 for x,y in zip(a,q)],fp) for fp in nearby for j in range(21)):
            continue
        apron(env,'oct-'+key,a,q,2.38,since,refs)
        if dist>6.2:
            mid = [(x+y)/2 for x,y in zip(a,q)]
            for sign in (-1,1):
                seat = [round(mid[0]-sign*normal[1]*2.05,2),round(mid[1]+sign*normal[0]*2.05,2)]
                if any(inside(seat,fp) for fp in nearby) or not clear_of_routes(data,[seat],since,1.15):
                    continue
                env['objects'].append(feature('oct-seat-'+key,since,refs,position=seat,
                            yaw=round(math.atan2(normal[0],normal[1]),4),kind='bench'))
                break
        return


def october(data, buildings, env, config):
    for key,(edge,style,ids,*fraction) in config['october'].items():
        b = buildings[key if key.startswith('osm-') else 'osm-way-'+key]
        f = Frame(b['footprint'])
        years = [y for y in YEARS if stage_at(b,y)=='complete']
        since = min(years)
        refs = evidence(*ids)+(['okt-pastvu-1984','okt-pastvu-2000'] if b['footprint'][0][1]<750 else
                               ['okt-ne-2000','okt-ne-2005-aerial','okt-ne-2025'])
        length = f.length(edge)
        normal = [round(x,6) for x in f.axes(edge)[2]]
        offsets = [.23,.76] if style=='seven' else fraction or [.5]
        home = b['kind']=='apartments'
        note = 'Положение входов и шаг проёмов оценены по характеру фасада и примыканию проезда. Детали не обмерены.'
        if style=='colonnade':
            # 9А. Single-storey pavilion facing the avenue. Keep the existing
            # roof and back wall and give the glass shopfront its deep porch.
            parts = [box(edge,[.1,length-.1],[.05,2.38],[2.98,3.21],'frame'),
                     box(edge,[.1,length-.1],[.04,.18],[.12,.58],'base')]
            for j in range(10):
                u = .38+(length-.76)*j/10
                v = .38+(length-.76)*(j+1)/10
                parts.append(dict(kind='pane',edge=edge,s=[u,v],d=.12,y=[.12 if j in (4,5) else .58,2.88],
                                  glass='glass',frame='frame',divisions=2))
                if j%2==0:
                    parts.append(box(edge,[u-.15,u+.15],[1.84,2.14],[-.65,3.04],'frame',solid=True))
            parts.append(box(edge,[length-.53,length-.23],[1.84,2.14],[-.65,3.04],'frame',solid=True))
            b['eraModel'] = attr(dict(basis='october9a-portico',parts=parts,palettes={
                '2025':dict(frame=dict(finish='paint',color='#e4e6df'),glass=dict(finish='glass',color='#557375'),
                            base=dict(finish='stone',color='#979081'))}),refs,note)
            apron(env,'oct-9a-front',f.at(edge,.12,1.32),f.at(edge,length-.12,1.32),2.6,since,refs)
            approach(data,b,f.at(edge,length/2,0),normal,since,key,refs,45)
            continue
        # Keep measured entrances and the authored school, hospital, market
        # and shopfronts. Do not duplicate their doors or cover their signs.
        if style in ('panel','hospital','utility','school','clinic','pavilion','market','tower4') or b.get('entrances'):
            if style=='tower4':
                continue
            entries = b.get('entrances',{}).get('value',[])
            if entries:
                for i,entry in enumerate(entries):
                    x,z = entry['position']
                    nx,nz = entry['normal']
                    if style=='brick':
                        approach(data,b,[x,z],[nx,nz],since,key+'-'+str(i),refs,28)
                    u = [x+1.25*nx,z+1.25*nz]
                    ends = [[round(u[0]+t*nz,2),round(u[1]-t*nx,2)] for t in (4.1,7.3)]
                    if (all(abs(f.local(edge,p)[1])<3 for p in ends) or style=='panel') and clear_of_routes(data,ends,since,.5):
                        env['hedges'].append(feature('oct-bed-'+key+'-'+str(i),since,refs,
                                    points=ends,height=.56,width=.84,kind='hedge'))
                if style=='brick' and not b.get('eraModel'):
                    # The rectangular houses have opposite long-side indices.
                    b['appearance']['value'].update(balconyEdges=[i for i in range(len(f.fp)) if f.length(i)>40],
                                                    balconyEvery=3,balconyWidth=2.66)
                    update(b['appearance'],refs,note)
            else:
                point = f.at(edge,length/2,0)
                approach(data,b,point,normal,since,key,refs,34)
            continue

        if style=='loggia' or style=='slab':
            long = [i for i in range(len(f.fp)) if f.length(i)>28]
            if 'towerDetail' not in b:
                b['towerDetail'] = attr(dict(loggias=dict(edges=long,bays=5),**{'from':1985}),refs,note)
            tower = b['towerDetail']['value']
            lg = tower['loggias']
            lg.update(openWindows=True,depth=.87 if style=='loggia' else .74, periods={
                '2005':dict(openShare=.37,woodShare=.46,claddingColor='#cbc9bd',accentColors=['#beaa8b']),
                '2025':dict(openShare=.09,woodShare=.17,claddingColor='#d7d9d4',
                            accentColors=['#ad674d','#c6c2b9'] if style=='slab' else ['#c5c6c2'])})
            tower['plinths'] = [dict(edge=i,height=1.08,color='#a35d42' if style=='loggia' else '#777671') for i in long]
            update(b['towerDetail'],refs,note)
            # Ground-floor windows on either side of the door, below the long loggias.
            rows = []
            for side in long:
                ranges = [(.035,.965)]
                if side==edge:
                    ranges = [(.03,offsets[0]-.079),(offsets[0]+.079,.97)]
                for lo,hi in ranges:
                    rows.append(dict(edge=side,start=lo,end=hi,kind='windows',sill=1.13,height=1.42,
                                     count=max(1,round(f.length(side)*(hi-lo)/3.2))))
            tower['groundFloors'] = rows
        elif style in ('exchange','office'):
            faces = []
            for i in range(len(f.fp)):
                span = f.length(i)
                if span<12:
                    continue
                n = max(2,round(span/(4.55 if style=='exchange' else 3.35)))
                cols = [dict(fraction=round((j+.5)/n+dx/span,6),width=.87 if dx else 1.77,
                             height=1.85 if dx else 1.57,offsets=[.78])
                        for j in range(n) for dx in ((-.64,.64) if style=='exchange' else (0,))
                        if i!=edge or abs((j+.5)/n-.5)*span>2.0]
                faces.append(dict(edge=i,columns=cols,**{'from':1985}))
            b['facadeWindows'] = attr(faces,refs,note)
            b['wallFinishes'] = attr([dict(edges=list(range(len(f.fp))),**{'from':1985},
                                      finish=b['facade']['value'] if b['facade']['value']=='brick' else 'paint',
                                      color='#a4563f' if style=='exchange' else '#a9533c' if since==1985 else '#cec6b6')],refs,note)
            b['appearance'] = attr(dict(facadeColor='#ac6851',balconyEdges=[],**{'from':1985}),refs,note)
        elif home:
            faces = [i for i in range(len(f.fp)) if f.length(i)>11]
            appearance = b['appearance']['value']
            appearance.update(balconyEdges=faces,balconyWidth=2.63,balconyDepth=.82,
                              balconyEvery=3,balconyColumns=[dict(edge=i,width=2.72,
                              fractions=[.21,.79] if f.length(i)>22 else [.51]) for i in faces])
            update(b['appearance'],refs,note)
            if style=='seven':
                # Long pale strips divide the brick face. Leave the projected
                # balcony bays on both sides of each section (PastVu 1560424).
                parts = []
                for i in (1,3):
                    span = f.length(i)
                    for t in (.065,.345,.655,.935):
                        u = span*t
                        parts.append(box(i,[u-.41,u+.41],[0,.12],[.2,b['height']['value']-1.1],'pier'))
                    parts.append(box(i,[0,span],[0,.25],[b['height']['value']-1.08,b['height']['value']-.15],'pier'))
                appearance['balconyColumns'] = [dict(edge=i,width=3.12,fractions=[.135,.425,.575,.865]) for i in (1,3)]
                b['eraModel'] = attr(dict(basis='october7-piers',parts=parts,palettes={
                    '2005':dict(pier=dict(finish='concrete',color='#d9d4c6')),
                    '2025':dict(pier=dict(finish='concrete',color='#e5ded4'))}),refs,note)
        # One-storey shops do not enter the residential window renderer.
        if b['floors']['value']==1 or b.get('civic'):
            if not b.get('civic'):
                b['civic'] = attr(dict(kind='centre',glazedEdges=[edge],blankEdges=[i for i in range(len(f.fp)) if i!=edge],
                                       bayWidth=2.25,frameColor='#d6d3c3',**{'from':since}),refs,note)
        entries = []
        for i,t in enumerate(offsets):
            p = f.at(edge,t*length,0)
            design = dict(kind='panel-vestibule' if home else 'tower-stair',observedFrom=since,width=2.83 if home else 3.2,
                          depth=.86 if home else .26,doorWidth=1.57 if home else 1.94,
                          landingHeight=.34,landingDepth=1.24,steps=2,tread=.29,
                          canopy=dict(width=3.47 if home else 3.84,depth=1.82,height=2.92,thickness=.19,cladding='concrete'))
            entries.append(dict(position=p,normal=normal,label=str(i+1) if home else '',design=design,noPlate=not home))
            # The mapped drive behind Дом быта first appears in the 2005
            # reconstruction. Only the entrance apron is justified earlier.
            if style=='office' and since==1985:
                apron(env,'office-front',f.at(edge,t*length-4,2.65),f.at(edge,t*length+4,2.65),2.5,1985,refs)
            approach(data,b,p,normal,max(since,2005) if style=='office' else since,
                     key+'-'+str(i),refs,45 if style in ('exchange','office') else 24)
        b['entrances'] = attr(entries,refs,note)


def apply_sites(data, root):
    config = json.loads((root/'data/overrides/sites-2026-12-21.json').read_text())
    data['evidence'].extend(json.loads((root/'data/processed/evidence/sites-2026-12-21.json').read_text()))
    buildings = {b['id']:b for b in data['buildings']}
    env = data['environment']
    square(buildings,env,config)
    descents(buildings,env,config)
    sirenevy(data,buildings,env,config)
    grounds(data,env,config)
    october(data,buildings,env,config)


def plant_sites(data, root):
    """Populate only the remaining lawns, after the dated planting plans."""
    from greenery_1985 import plant
    from walks_1985 import network
    config = json.loads((root/'data/overrides/sites-2026-12-21.json').read_text())
    mix = json.loads((root/'data/overrides/greenery-1985.json').read_text())['mix']
    for year,prefix in zip(YEARS,['g85-','g05-','g25-']):
        zones = []
        for name,refs,areas in config['groves']:
            if year==1985 and name=='north':
                continue
            species = 'birch' if name in ('south','exchange') else 'lime'
            height = {1985:7.2,2005:9.5,2025:13}[year]
            if name=='north' and year==2005:
                height = 4.8
            groves = [[x,z,rx,rz,count,species,height] for x,z,rx,rz,count in areas]
            zones.append(dict(id='dec21-'+name,refs=evidence(*refs),groves=groves))
        plant(data,network(data,year),dict(mix=mix,zones=zones),year,prefix)
