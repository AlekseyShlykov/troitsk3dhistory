"""Geometry inferred from the December street review. All offsets are in metres."""
import json
import math
from copy import deepcopy

from central_courts import nearest
from era_parts import Frame, attr, box, column, legend, pane, sign
from forest_edge import period
from greenery_1985 import Clearances
from sites_21 import strip, update
from walks_1985 import network


YEARS = (1985, 2005, 2025)
NOTE = 'Положение и размеры оценены по плану и снимкам соседних лет. Не обмер.'


def refs(*keys):
    return ['district22-'+str(k) for k in keys]


def feature(key, sources, since=2025, until=2025, **kwargs):
    return dict(id='district22-'+key, confidence='inferred', evidence=sources,
                note=NOTE, to=until, **{'from':since}, **kwargs)


def local(rect, u, v):
    x,z,a = rect[:3]
    c,s = math.cos(a),math.sin(a)
    return [round(x+c*u+s*v,3),round(z-s*u+c*v,3)]


def corners(rect):
    w,h = rect[3]/2,rect[4]/2
    return [local(rect,u,v) for u,v in [(-w,-h),(w,-h),(w,h),(-w,h)]]


def adjust(item, ev, note=NOTE):
    update(item,item.get('evidence',[])+ev,note)


def yards(env, cfg):
    objects,spaces,fences,parking = [{r['id']:r for r in env[k]}
        for k in ('objects','spaces','fences','parkingAreas')]
    # One shared local frame for the floor, equipment and fence. Keep the
    # older equipment and dates even where a later fence is used as a guide.
    for name,r in cfg['yards'].items():
        street,indices,ev = {
            'shkolnaya':('shkolnaya',[0,1,2],refs('school1','school2','school3')),
            'lesnaya':('lesnaya',[0,1,2],refs('les1','les2','les3')),
            'pionerskaya':('pionerskaya',[0,1],['edge22-psw','edge22-playW']),
            'sportivnaya':('sportivnaya',[2],refs('sport1','sport2','sport3')),
            'sport-old':('sportivnaya',[1],refs('sport1','sport3'))
        }[name]
        for j in indices:
            i = (2 if name=='sport-old' else 0) if street=='sportivnaya' else j
            prefix = f'st-{street}-play-{i}-{YEARS[j]}-'
            if j==2:
                floor = objects[prefix+'surface']
                floor.update(position=r[:2],yaw=r[2],width=r[3],depth=r[4])
            else:
                floor = spaces[prefix+'ground']
                floor['points'] = corners(r)
            adjust(floor,ev)
            equipment = [objects[prefix+str(k)] for k in range(5) if prefix+str(k) in objects]
            spots = [(-.23,-.2),(.26,-.21),(-.21,.26),(.27,.29)]
            if j==2:
                spots = [(-.09,-.13),(.23,.33),(-.38,.29)]
                if name=='sportivnaya':
                    spots = [(.3,-.24),(.29,.25),(-.19,0)]
            if len(equipment)==1:
                spots = [(0,0)]
            for obj,(u,v) in zip(equipment,spots):
                obj.update(position=local(r,r[3]*u,r[4]*v),yaw=r[2])
                adjust(obj,ev)
        if name in ('shkolnaya','lesnaya'):
            key = 'st-'+name+('-fence-3-2025' if name=='shkolnaya' else '-fence-0-2025')
            fence = fences[key]
            ring = corners(r)
            # apply_gates supplies the single opening in this same segment.
            fence.update(points=ring+[ring[0]],gaps=[])
            gate = local(r,r[3]/2,0)
            target = [677.877,638.54] if name=='shkolnaya' else [723.77,866.14]
            area(env,name+'-entry',strip(gate,target,1.82),'asphalt',ev)
            adjust(fence,ev)
            if name=='lesnaya':
                old = fences['st-lesnaya-fence-3-2005']
                old['points'] = ring[2:]
                adjust(old,ev)
    # Keep the eastern drive in the gap between house 13 and the play area.
    for year in (2005,2025):
        ground = spaces['review21-thirteen-play-'+str(year)]
        for p in (ground['points'][0],ground['points'][3]):
            p[0] += 2.89
        adjust(ground,refs('o8e'))
    objects['october4-play-surface'].update(width=21.1,depth=17.1)
    slide = spaces['c17-slide']
    slide['points'] = [[x-1.1,z-1.3] for x,z in slide['points']]
    adjust(slide,[])
    court = spaces['review21-tennis']
    court['points'] = strip([682.5,278.52],[667.4,291.2],1.25)
    adjust(court,[])
    for key,r in cfg['pads'].items():
        obj = objects[key]
        ev = refs('square1','square2','square3') if '-4-2025' in key else refs('bench1','bench2','ben21')
        obj.update(position=r[:2],yaw=r[2])
        adjust(obj,ev)
        old = spaces[key[:-1]+'ground']
        pad = old if key.endswith('-0') else deepcopy(old)
        if pad is not old:
            pad['id'] += '-second'
            env['spaces'].append(pad)
        pad.update(points=corners(r),name='Карман у скамейки',lift=.044)
        adjust(pad,ev,'Два отдельных кармана у дорожки. Между ними газон.')
        if '-4-2025' in key:
            target = [653.8,726.3] if key.endswith('-0') else [672.93,711.0]
            area(env,key+'-approach',strip(r[:2],target,1.65),'asphalt',ev)
    for key,r in cfg['moves'].items():
        obj = objects[key]
        obj['position'] = r[:2]
        adjust(obj,[], 'Скамейка отступает от края дорожки. '+NOTE)
    for key,r in cfg['parking'].items():
        p = parking[key]
        ring = corners(r)
        p.update(points=ring,rows=[dict(start=ring[0],end=ring[1],inset=r[4]/2,parallel=r[4]<4,
                                              count=int(r[3]/(5.8 if r[4]<4 else 2.56)))])
        adjust(p,[],p['note']+' Ряд ориентирован вдоль местного проезда.')


def stops(data):
    for y in YEARS:
        roads = [r for r in network(data,y).values() if r['kind'] in ('secondary','primary','tertiary','residential')]
        for stop in data['environment']['busStops']:
            if not stop['from']<=y<=stop['to'] or not stop['id'].startswith(('bus-stop-','okt-ne-stop-')):
                continue
            x,z = stop['position']
            distance,foot = min((d-r['width']/2,p) for r in roads
                                 for d,p,_ in [nearest([x,z],r['points'])])
            if not 1<distance<15:
                continue
            # Recompute after historical road narrowing. A short overlap is
            # trimmed to the actual edge, including the outside of curves.
            back,front = stop['depth']/2+.5,distance+.15
            stop.update(yaw=round(math.atan2(foot[0]-x,foot[1]-z),6),
                        platformDepth=round(front+back,3),platformOffset=round((front-back)/2,3))
            adjust(stop,[],stop['note']+' Настил доведён до проезжей части этого года.')


def add_path(env,key,points,width,ev,years=YEARS,kind='footway',surface='asphalt',name='Пешеходная дорожка'):
    section = (dict(lift=.022,kerbSides=[]) if surface=='dirt' else
               dict(lift=.035 if kind=='service' else .065,kerbLift=.104,kerbWidth=.155,
                    kerbSides=['left','right']))
    sources = ev+(['edge22-owner'] if section['kerbSides'] else [])
    env['paths'].append(dict(id='district22-'+key,name=name,kind=kind,width=width,
        points=points,surface=surface,periods=[dict(period(y,sources,NOTE),crossSection=section) for y in years]))


def area(env,key,points,style,ev,since=2025,until=2025,name='Мощение'):
    env['spaces'].append(feature(key,ev,since,until,name=name,points=points,style=style,lift=.044))


def routes(data,cfg):
    env = data['environment']
    ways = {r['id']:r for r in data['roads']+env['paths']}
    def reshape(key,pts,ev,width=None,years=YEARS,section=None):
        r = ways[key]
        for p in r['periods']:
            if p['year'] in years:
                p['points'] = pts
                if width:
                    p['width'] = width
                if section:
                    p['crossSection'] = section
                adjust(p,ev)
        if years==YEARS:
            r['points'] = pts
            if width:
                r['width'] = width

    for key,(i,point) in cfg['trailEnds'].items():
        r = ways[key]
        pts = list(r['points'])
        if key=='edge22-gate31':
            pts.pop()
            pts[-1] = point
        else:
            pts[i] = point
        reshape(key,pts,[])
    # The approach terminates at the fence. Two obsolete connectors went
    # back along the same segment, generating needle-shaped kerbs.
    for key in ['osm-way-520811695','st-shkolnaya-path-0']:
        for p in ways[key]['periods']:
            pts = p.get('points',[])
            if len(pts)>=3 and math.dist(pts[0],pts[2])<math.dist(pts[1],pts[2]):
                p['points'] = pts[1:]
    reshape('era-review-2025-footway-1',cfg['fork'],refs('14n','s12','12w','12front','10w'),2.45,
            section=dict(lift=.065,kerbLift=.1,kerbWidth=.16,kerbSides=['left','right']))
    east = ways['historical-east-sidewalk']
    for p in east['periods']:
        pts = p.get('points',east['points'])
        if p['year']==1985:
            p['points'] = [pts[0],[-69.1,264],[-60.4,220],[-43.5,132],[-24.5,47]]+pts[4:]
        adjust(p,refs(1084703,1079981,1079608),'Один тротуар. Развилка с велодорожкой в ранних срезах не подтверждена.')
    # The old ramp polyline wandered outside the retaining walls. Keep the
    # curved drive and upper street independent, meeting at the top landing.
    ev = refs('oe',1558086,665552)
    reshape('osm-way-1139282784',cfg['ramp'],ev,3.39,section=dict(lift=.035,kerbSides=[]))
    add_path(env,'upper',[[4.4,349],[5.14,350.401],[26.919,381.904]],4.1,ev,kind='service',name='Верхний проезд')
    house = next(b for b in data['buildings'] if b['id']=='osm-way-44104640')
    f = Frame(house['footprint'])
    for wall in house['towerDetail']['value']['siteWalls']:
        a,b = wall['points'][:2]
        wall['points'][0] = [round(x+(z-x)*.5/math.dist(a,b),3) for x,z in zip(a,b)]
    adjust(house['towerDetail'],ev,house['towerDetail']['note']+' Начало стенок отодвинуто от верхнего проезда.')
    apron = [f.at(2,s,d) for s,d in [(0,.05),(f.length(2),.05),(f.length(2),8.2),(2,8.2)]]
    area(env,'4-front',apron,'asphalt',ev,1985)
    area(env,'4-turn',[[13,336],[23.74,329.44],[24.18,330.23],[23.39,334.65],[3.5,348.77],[-1,342.5]],
         'asphalt',ev,1985)
    area(env,'4-yard',[[23.9,325.7],[29.8,319.2],[32.6,322.2],[31,329.5],[26,333]],
         'asphalt',ev,1985)
    ev = refs('o8e','u8','u8t',1558085,665552)
    add_path(env,'rear',cfg['rear'],4.15,ev,kind='service',name='Дворовый проезд к Сиреневому бульвару')
    reshape('osm-way-1139282788',[[54.464,299.238],[39.3,324.9],[36.3,326.2],[31.65,326]],ev)
    reshape('october4-playground-path',[[21,298],[25,294.5],[32.6,281.1],[38.8,274.7],[35,269]],ev)
    add_path(env,'8-walk',cfg['front'],1.95,ev)
    for i,link in enumerate(cfg['rearLinks']):
        add_path(env,'8-link-'+str(i),link,1.8,ev)
    road = ways['osm-way-41817335']
    # The lawn between the cross walk and parking is narrow. Set furniture
    # back towards the doors, keeping the marked spaces free.
    for i in range(3):
        key = 'october-entry-44104637-'+str(i)
        a = ways[key]['points'][0]
        _,b,_ = nearest(a,road['points'])
        reshape(key,[a,b],ev,4.35)
        for side in (-1,1):
            u,v = b[0]-a[0],b[1]-a[1]
            l = math.hypot(u,v)
            point = [round(b[0]-(8.86*u+side*3.18*v)/l,2),round(b[1]-(8.86*v-side*3.18*u)/l,2)]
            if side==1:
                env['objects'].append(feature('bench-8-'+str(i),ev,2005,kind='bench',position=point,yaw=-.964))
            else:
                env['hedges'].append(feature('8-shrub-'+str(i),ev,2025,kind='shrubs',height=.91,width=1.1,
                    points=[point,[point[0]+3.1,point[1]-2.13]]))
    # Continue the service road across the access apron near house 5.
    ev = refs('af','ai','ts')
    reshape('osm-way-391339142',[[737.956,1695.507],[818.797,1734.458],[825,1735.1],[833.247,1733.912]],ev)
    reshape('osm-way-391339146',[[756.906,1676.583],[798.825,1711.782],[824.892,1728.024],
        [830,1729.5],[837.759,1731.831]],ev,years=[2025])
    # Keep a pedestrian route on the institute side, independent of the
    # modern cycle lane, then join the existing footway around the bend.
    ev = refs('ah','ag',606849,1681740,754109)
    spine = cfg['institute']
    add_path(env,'institute',spine,2.25,ev)
    add_path(env,'institute-cross',[[759.096,1643.287],[746.601,1655.699]],2,ev,[1985])
    for hedge in env['hedges']:
        if hedge['id'] in ('yards-14-bed-0','yards-14-bed-1','hedge-osm-way-144315521-542-left-0'):
            hedge['points'] = [[round(x-2.31,3),z] for x,z in hedge['points']]
            adjust(hedge,refs('14n'))


def finish(kind, color):
    return dict(finish=kind,color=color)


def facade(b,key,ev,colour,parts,height=None,material='paint',extra=None,columns=False):
    if height:
        b['height'] = attr(height,ev,NOTE)
    f = Frame(b['footprint'])
    walls = []
    for i in range(len(f.fp)):
        n = int(f.length(i)/3.12) if columns else 0
        walls.append(dict(edges=[i],finish=material,color=colour,**{'from':1985},
                          windowColumns=[round((j+.5)/n,5) for j in range(n)]))
    b['wallFinishes'] = attr(walls,ev,NOTE)
    palette = dict(frame=finish('metal','#d2d7d6'),glass=finish('glass','#477d87'),
                   tin=finish('metal','#bfc4c6'),steel=finish('metal','#52616a'),
                   base=finish('concrete','#837f78'),cream=finish('paint','#e9d8b8'))
    palette.update(extra or {})
    model = dict(basis=key,parts=parts,palettes={'2025':palette})
    b['eraModel'] = attr(model,ev,NOTE)
    return model


def drum(edge,s,d,y1,y2,r1,r2,mat):
    return dict(kind='stack',edge=edge,s=s,d=d,y=[y1,y2],r=[r1,r2],
                mat=mat,cap='flat',segments=32,solid=False)


def kvant(buildings):
    b = buildings['144276424']
    f = Frame(b['footprint'])
    parts = []
    ev = refs('kvant','topo','kv3')
    for i in range(len(f.fp)):
        l = f.length(i)
        parts += [box(i,[-.04,l+.04],[0,.24],[13.93,14.4],'tin'),
                  box(i,[0,l],[0,.13],[-.65,.53],'base')]
        if i in (0,1):
            parts.append(pane(i,[1,l-1],[8.6,10.3],int(l/1.7)))
            continue
        for h in (9.5,10.68,11.86):
            parts.append(pane(i,[.08,l-.08],[h,h+.82],max(1,round(l/1.1)),.16))
        if i in (2,7):
            # Lower glazed wings are bounded above by a curved silver fascia.
            def top(x):
                t = x/l if i==7 else 1-x/l
                return 8.86-5.62*(1-t)**2
            n = round(l/3.2)
            for k in range(n):
                x,z = k*l/n,(k+1)*l/n
                parts.append(pane(i,[x,z],[.56,top((x+z)/2)],2,.185))
                parts.append(box(i,[x-.06,x+.07],[.13,.25],[.5,top(x)],'frame'))
            parts.append(box(i,[0,l],[.19,.25],[3.16,3.32],'frame'))
            if i==7:
                parts.append(sign(i,l*.32,15.2,12.58,'sport',d=.23))
        else:
            parts.extend([pane(i,[.02,l-.02],[.13,4.52],3,.23),
                          pane(i,[.03,l-.03],[5.16,8.85],3,.19)])
    s = round(f.length(4)/2,3)
    for lower,upper,small,large,mat in [(4.28,4.75,7.85,8.24,'steel'),(4.75,5.08,8.24,8.24,'tin'),
        (13.7,16.9,6.65,6.65,'tin'),(16.9,17.14,6.84,6.84,'steel'),
        (17.14,20.36,6.67,6.67,'frame'),(20.36,20.62,6.86,6.86,'tin')]:
        parts.append(drum(4,s,-4.27,lower,upper,small,large,mat))
    for u in (-4.2,4.2):
        parts.append(column(4,s+u,2.38,4.56,.19,'tin'))
    for u in (-2.85,2.85):
        parts.append(column(4,s+u,3.05,4.47,.12,'steel'))
    parts.extend([box(4,[s-4.9,s+4.9],[2.43,2.51],[17.4,20.05],'kvant'),
                  sign(4,s,8.8,4.66,'entrance',d=4.03)])
    facade(b,'kvant',ev,'#c6c8c9',parts,14.3,extra=dict(
        sport=dict(legend('#c6c8c9','ДВОРЕЦ СПОРТА',15.2,'#315080',True),letterHeight=85),
        kvant=dict(legend('#d2d7d6','К В А Н Т',9.8,'#103b81',True),legend=[list('КВАНТ')],letterHeight=116,boardHeight=2.65),
        entrance=dict(legend('#305f90','КВАНТ',8.8,'#f6efe0',True),letterHeight=91)))
    for j in (0,1):
        shed = buildings['reference-autobase-shed-'+str(j)]
        edge = 0 if j==0 else 2
        l = Frame(shed['footprint']).length(edge)
        parts = [box(edge,[0,l],[.02,.37],[3.78,4.1],'tin')]
        for k in range(int(l/5.6)):
            c = 3.2+5.6*k
            parts.extend([box(edge,[c-2.2,c+2.2],[0,.16],[0,3.37],'steel'),
                          box(edge,[c-.035,c+.035],[.16,.19],[0,3.37],'frame')])
        model = facade(shed,'motor-pool',refs(754109,1572329)+['pastvu-market-1984-2000'],
                       '#b9b4a6',parts)
        model['palettes']['1985'] = dict(model['palettes']['2025'],steel=finish('metal','#677370'))
        model['palettes']['2005'] = dict(model['palettes']['2025'],steel=finish('metal','#77635c'))


def academic(buildings):
    b = buildings['391339151']
    f = Frame(b['footprint'])
    parts = []
    for i in range(len(f.fp)):
        l = f.length(i)
        parts.extend([box(i,[0,l],[0,.16],[-.45,.46],'base'),
                      box(i,[-.06,l+.06],[0,.4],[12.32,12.74],'gold')])
        if i in range(3,17) and l>1.55:
            for y in (0,4.05,8.1):
                parts.append(pane(i,[.09,l-.09],[y+.48,y+3.46],max(2,round(l/1.25)),.12))
                parts.append(box(i,[-.02,l+.02],[.04,.28],[y+3.46,y+3.82],'gold'))
            parts.append(box(i,[-.14,.18],[.02,.45],[.42,12.42],'gold'))
    parts.extend([box(9,[.5,17],[.15,1.9],[3.72,3.98],'gold'),
        sign(9,10,14.4,3.64,'shop',d=.53),pane(7,[.04,f.length(7)-.04],[.06,3.3],4,.31),
        drum(6,1.8,-4.4,12.28,13.67,5.95,6.3,'glass'),drum(6,1.8,-4.4,13.67,14.13,6.5,6.5,'gold')])
    facade(b,'academic-centre',refs('af','centre'),'#dda94d',parts,12.59,extra=dict(
        gold=finish('metal','#e2b254'),shop=dict(legend('#edc474','АКАДЕМИЧЕСКИЙ',14.4,'#136c41',True),flipU=False,letterHeight=87)))
    b = buildings['153024267']
    f = Frame(b['footprint'])
    parts = []
    h = b['height']['value']
    for i in range(len(f.fp)):
        l = f.length(i)
        parts.extend([box(i,[0,l],[0,.24],[h-.8,h+.26],'red'),
                      box(i,[0,l],[0,.14],[-.4,.54],'base')])
        if l<14:
            continue
        # Wide bays of stacked pale loggias. Ordinary windows use the
        # building batch rather than a separate mesh per apartment.
        n = int(l/3.12)
        for j in range(1,n-1,5):
            u = (j+.5)*l/n
            parts.append(box(i,[u-1.6,u+1.6],[0,.92],[h/17,h+.41],'cream'))
            for floor in range(1,17):
                y = floor*h/17
                parts.extend([pane(i,[u-1.42,u+1.42],[y+.92,y+2.63],4,.95),
                    box(i,[u-1.64,u+1.64],[.9,1.04],[y+.05,y+.28],'red')])
        if i in (5,6,12,2):
            for j in range(1,n,6):
                u = (j+.5)*l/n
                parts.extend([pane(i,[u-1.3,u+1.3],[.08,2.49],3,.14),
                              box(i,[u-1.78,u+1.78],[0,1.7],[2.5,2.72],'steel')])
    facade(b,'academic-residential',refs('af','ai','as','ts'),'#ca7651',parts,
           material='brick',columns=True,extra=dict(red=finish('brick','#a64932')))
    for key,colour,storeys in [('791298787','#a4563f',4),('41292266','#a9533c',3),
        ('214642210','#cec6b6',5),('214657846','#d3cbbb',2),('214657848','#c9c4b8',2),
        ('214672567','#b7b09e',2),('214687414','#b59c83',2),('791858701','#d2c2a8',1),
        ('791858702','#ccc5b4',1)]:
        b = buildings[key]
        ev = refs('ag','ak','ah')+['dec21-1079977']
        f = Frame(b['footprint'])
        utility = storeys==1
        if utility:
            b['floors'] = attr(1,ev,'Оценка по малому пятну застройки, назначение не установлено.')
        h = 3.65 if utility else b['height']['value']
        parts = []
        for i in range(len(f.fp)):
            l = f.length(i)
            parts.extend([box(i,[0,l],[0,.14],[-.53,.39],'base'),
                          box(i,[-.1,l+.1],[0,.33],[h-.22,h+.12],'tin')])
            if not utility and l>6.5:
                n = max(1,round(l/4.1))
                for level in range(storeys):
                    y = level*h/storeys
                    for j in range(n):
                        u = (j+.5)*l/n
                        parts.append(pane(i,[u-1.39,u+1.39],[y+.83,y+2.51],3,.12))
        edge = max(range(len(f.fp)),key=f.length) if utility else 0
        u = f.length(edge)/2
        parts.extend([box(edge,[u-1.33,u+1.33],[0,.21],[0,2.54],'steel'),
                      box(edge,[u-.035,u+.035],[.21,.25],[0,2.54],'frame'),
                      box(edge,[u-1.69,u+1.69],[0,.58 if utility else 2.2],[2.56,2.74],'tin')])
        if utility:
            for j in range(5):
                parts.append(box(edge,[u-1,u+1],[.08,.16],[2.78+j*.112,2.85+j*.112],'steel'))
        model = facade(b,'academic-'+key,ev,colour,parts,h,'brick' if key in ['791298787','41292266'] else 'paint')
        for year,tint in [('1985','#8e7d6d'),('2005','#b8ada1')]:
            model['palettes'][year] = dict(model['palettes']['2025'],frame=finish('paint',tint))


def apply_facades(data, root):
    cfg = json.loads((root/'data/overrides/district-2026-12-22.json').read_text())
    data['evidence'].extend(json.loads((root/'data/processed/evidence/district-2026-12-22.json').read_text()))
    buildings = {b['id'].replace('osm-way-',''):b for b in data['buildings']}
    kvant(buildings)
    academic(buildings)
    ev = refs(722818,722822,1619145,1594150)
    # Two lightweight structures represent the earlier cluster. Locations and
    # survival until 2005 are hypotheses, never contemporary OSM buildings.
    for i,rect in enumerate(cfg['square']['kiosks']):
        def unknown():
            return attr(None,[],confidence='unknown')
        note = 'Небольшой торговый павильон по аналогии с застройкой конца 1990-х. Место и сохранность к 2005 году предположительны.'
        b = dict(id='district22-kiosk-'+str(i),osmId=0,address='Район Академической площади · павильон',
            footprint=corners(rect),kind='kiosk',floors=attr(1,ev,note),height=attr(3.1,ev,note),
            completed=unknown(),started=unknown(),demolished=unknown(),series=unknown(),
            facade=attr('utility',ev,note),presence=attr(note,ev),states=[],tags={},background=False,
            observedPeriods=[2005],presencePeriods=[period(2005,ev,note)],
            lowRise=attr(dict(kind='pavilion',wallColor=['#5583a5','#af6045'][i],
                roofColor=['#355780','#893b34'][i],roofHeight=.65,roofForm='gable'),ev,note))
        data['buildings'].append(b)
    return cfg


def apply_district_sites(data,cfg):
    env = data['environment']
    yards(env,cfg)
    routes(data,cfg)
    stops(data)
    OFFSETS = sorted([(i,j) for i in range(-4,5) for j in range(-4,5)],key=lambda p:math.hypot(*p))
    clear = Clearances(data,network(data,2025),2025)
    for k,points in cfg['trees'].items():
        for i,p in enumerate(points):
            p = next((q for dx,dz in OFFSETS for q in [[p[0]+dx,p[1]+dz]] if clear.clear(q)),None)
            if p is None:
                continue
            clear.occupy(p)
            env['trees'].append(feature(f'{k}-tree-{i}',refs(k),position=p,species='birch' if i%3==0 else 'broadleaf',
                                        height=8+i%6,crownRadius=2.15+i%3*.45))
    # Retain the grassy centre and a few scattered trees at the edge,
    # leaving the historic field paths and later kiosks in the clear.
    for year in (1985,2005):
        allowed = Clearances(data,network(data,year),year)
        ev = refs(721133,665552,1567602) if year==1985 else refs(1594150,722822,754109,1572329)
        for i,p in enumerate(cfg['trees']['u8']+cfg['trees']['af']+[[388,955],[396,970],[406,988],[416,1002]]):
            if year==1985 and (p[1]>1700 or i%3==0):
                continue
            if allowed.clear(p):
                allowed.occupy(p)
                env['trees'].append(feature(f'old-tree-{year}-{i}',ev,year,year,position=p,
                    height=(4 if year==1985 else 7)+i%4,crownRadius=1.5+i%3*.38,species='birch'))
    ev = refs('kvant','kv3','topo')
    area(env,'kvant',[[391,933],[417,972],[430,970],[446,941],[427,933],[419,934],[404,931]],
         'slabs',ev,name='Площадка перед Дворцом спорта')
    for i,p in enumerate([[406,936],[412,957],[418,964],[427,937]]):
        env['objects'].append(feature('kvant-seat-'+str(i),ev,position=p,kind='bench',yaw=-.96))
    ev = refs(754109,1572329,721133)
    area(env,'garages',[[413,950],[430,975],[467,993],[485,984],[452,936],[442,935]],
         'asphalt',ev,1985,2005,'Двор автобазы')
    square = cfg['square']
    ev = refs(665500,665510,1567602,1594150,688827)
    for i,pts in enumerate(square['paths']):
        add_path(env,'field-'+str(i),pts,1.42 if i else 2.45,ev,[1985,2005],surface='dirt',name='Тропа через поле')
    # By 2005 the approach from the road was already paved.
    field = next(r for r in env['paths'] if r['id']=='district22-field-0')
    field['periods'][1]['points'] = [[730,1713],[740,1726]]+square['paths'][0][4:]
    area(env,'stalls',[[794,1742],[799,1751],[816,1756],[818,1746],[805,1740]],'slabs',
         refs(1619145,1547645,722818),2005,2005,'У торговых павильонов')
    ev = refs(1593098,1593099,1570497,1570496)
    rect = [808,1866,.21,19,12]
    area(env,'historic-games',corners(rect),'sand',ev,2005,2005,'Песчаная площадка')
    for i,(kind,u,v) in enumerate([('play-climber',0,1),('play-swing',-5,-2),('play-carousel',5,-.5)]):
        env['objects'].append(feature('games-'+str(i),ev,2005,2005,position=local(rect,u,v),kind=kind,
                                      yaw=rect[2],color='blue' if i==1 else 'red'))
    ev = refs('af','ag','ai','as','ts')
    area(env,'academic',[[833,1749],[840,1739],[877,1746],[882,1756],[871,1757],[846,1751],[837,1758]],
         'slabs',ev,name='У торгового центра')
    area(env,'academic-apron',[[869,1737],[884,1741],[887,1748],[877,1752],[872,1747]],
         'asphalt',ev,name='Поворот у торгового центра')
    area(env,'academic-3',strip([729,1726],[807,1751],4.5),'asphalt',ev)
    for i,(a,b) in enumerate([([751,1732],[753,1721]),([789,1745],[791,1736]),([836,1749],[818,1740]),
                              ([872,1688.35],[880,1706.63]),([928,1689],[955,1670]),([1000,1658],[1025,1684])]):
        add_path(env,'square-'+str(i),[a,b],2.2,ev,[2025],surface='paving_stones' if i<3 else 'asphalt')
    north = next(r for r in env['fences'] if r['id']=='okt-ne-works-2025')
    north.update(points=square['works'][0],color='#234373')
    adjust(north,ev,'Ограждение работ у площади по состоянию на съёмку 2025 года. Границы приблизительны.')
    env['fences'].append(feature('works',ev,points=square['works'][1],height=1.92,
                                 style='solid-metal',color='#234373',gaps=[dict(segment=3,start=16,end=21)]))
