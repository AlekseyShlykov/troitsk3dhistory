"""Dated additions at the forest edge, and street finishes after all network edits."""
from copy import deepcopy
import json
import math

from era_parts import Frame, attr, box, pane
from sites_21 import strip


def refs(*names):
    return ['edge22-'+str(s) for s in names]


def feature(key, sources, since=2025, **kwargs):
    return dict(id='edge22-'+key, evidence=sources, confidence='inferred', to=2025,
                note='Реконструкция по карте и фотографиям. Размеры оценочные.',
                **{'from': since}, **kwargs)


def period(y, sources, note):
    return dict(year=y, confidence='inferred', evidence=sources, note=note)


def forest(data, cfg, geo):
    data['meta']['playableAreas'].append(cfg['area'])
    spec = cfg['forest']
    def section(key):
        way, start, end = spec[key]
        return geo[way][start:end]
    # The north and east ways join at the SE corner of the school site.
    border = section('north') + section('east') + spec['west']
    older = ['okt-ne-1984', 'okt-ne-2005-aerial', 'dec21-1077859']
    for y in [1985, 2005, 2025]:
        sources = refs('osm', 'wood1', 'wood3') + (older if y < 2025 else [])
        data['land'].append(dict(id='edge22-wood-y'+str(y), kind='wood', points=border, stand='mature',
            holes=[geo[k][:-1] for k in spec['holes']] if y == 2025 else [],
            periods=[period(y, sources, 'Лесной массив. Историческая кромка оценена без современных вырубок.')]))

    roads = {r['id']:r for r in data['roads']}
    # Extend the four clipped lines in place. Never draw a duplicate stub.
    for key, (first, last, width) in cfg['trails'].items():
        rid = 'osm-way-'+key
        points = geo[int(key)][first:last]
        r = roads.get(rid)
        if r is None:
            r = dict(id=rid, name='Лесная тропа', kind='path', width=width,
                     surface='dirt', points=points, periods=[])
            data['roads'].append(r)
        r.update(points=points, surface='dirt', width=width)
        for year in (1985, 2005, 2025):
            p = next((p for p in r['periods'] if p['year']==year), None)
            if p is None:
                p = period(year, [], '')
                r['periods'].append(p)
            start = cfg['oldStart'].get(key, 0) if year == 1985 else 0
            sources = refs('osm', 'wood1', 'wood3')
            if year != 2025:
                sources += older
            if key=='49055862' and year==1985:
                sources.append('g85-664964')
            p.update(surface='dirt', width=width, points=points[start:],
                     crossSection=dict(lift=.022, kerbSides=[]), confidence='inferred',
                     evidence=list(dict.fromkeys(p['evidence']+sources)),
                     note='Лесная тропа по оси OSM '+key+'. В ранних срезах трасса предположительна.')
    for key, start in cfg['through'].items():
        r = roads['osm-way-'+key]
        p = next(p for p in r['periods'] if p['year']==2025)
        p.update(points=geo[int(key)][start:], surface='asphalt')
        p['evidence'] += refs('osm')


def utility(data, cfg):
    b = next(b for b in data['buildings'] if b['id']=='osm-way-'+str(cfg['utility']))
    ev = refs(cfg['utility'], 'techN')+['dec21-1077863']
    note = 'Низкое техническое здание у дома 21. Назначение, точный номер и высота не установлены.'
    b.update(kind='service', address='Октябрьский проспект · технический корпус у дома 21',
             observedPeriods=[2005, 2025], presence=attr('2005, 2025', ev, note),
             presencePeriods=[period(2005, ev, 'Сопоставление со светлым корпусом на снимке 1999–2000 годов.')],
             floors=attr(1, ev, note), height=attr(4.85, ev, note),
             facade=attr('brick', ev, note), lowRise=attr(dict(kind='utility',
                 wallColor='#e1e2df', roofColor='#696c70', roofHeight=.18), ev, note),
             wallFinishes=attr([dict(edges=[0,1,2,3], finish='paint', color='#e1e2df',
                                     windowColumns=[], **{'from':2005})], ev, note))
    f = Frame(b['footprint'])
    parts = []
    for edge in range(4):
        length = f.length(edge)
        parts += [box(edge,[0,length],[0,.06],[-.65,.32],'base'),
                  box(edge,[-.09,length+.09],[0,.13],[4.71,4.93],'coping')]
    for edge, centres in [(0,[3.0,9.3]), (2,[3.2]), (3,[4.3])]:
        for u in centres:
            parts.append(box(edge,[u-1.09,u+1.09],[.04,.18],[.05,2.65],'frame'))
            for s in [u-1,u+.02]:
                parts.append(box(edge,[s,s+.98],[.16,.205],[.08,2.56],'steel'))
            parts.append(box(edge,[u-1.18,u+1.18],[0,.42],[2.65,2.75],'coping'))
    for edge, u in [(0,11.86),(1,4.75),(2,9.2),(3,2.3)]:
        parts.append(box(edge,[u-.55,u+.55],[0,.12],[2.92,3.98],'frame'))
        for i in range(8):
            h = 2.98+i*.127
            parts.append(box(edge,[u-.51,u+.51],[.12,.18],[h,h+.04],'steel'))
    palette = dict(base=dict(finish='concrete',color='#8a8b8d'), frame=dict(finish='metal',color='#333b40'),
                   steel=dict(finish='metal',color='#879199'), coping=dict(finish='metal',color='#a7acb4'))
    b['eraModel'] = attr(dict(basis='october-utility',parts=parts,palettes={'2025':palette}),ev,note)


def nursery(data, cfg, geo, records):
    key = cfg['nursery']
    ev = refs(key,'sad','sad-photo')
    fp = geo[key][:-1]
    f = Frame(fp)
    note = 'Три этажа по публикации об открытии. Цвет стен, вход и шаг проёмов оценочные.'
    def unknown():
        return attr(None, [], confidence='unknown')
    b = dict(id='osm-way-'+str(key), osmId=key, address='Октябрьский проспект, 33',
             kind='kindergarten', footprint=fp, tags=records[str(key)]['tags'],
             floors=attr(3,ev,note), height=attr(11.25,ev,note), facade=attr('plaster',ev,note),
             started=unknown(), completed=attr(2024,ev,note), demolished=unknown(), series=unknown(),
             presence=attr('2025',ev,note), states=[], observedPeriods=[2025], background=False)
    parts = []
    for i in range(len(fp)):
        length = f.length(i)
        if length < 5:
            continue
        count = max(1, round(length/3.6))
        for j in range(count):
            u = (j+.5)*length/count
            for floor in range(3):
                h = .88+floor*3.58
                parts.append(pane(i,[u-1.14,u+1.14],[h,h+2.04],3))
        parts.append(box(i,[0,length],[0,.12],[-.75,.43],'base'))
    # Glazed entrance and canopy facing the footpath between the two sites.
    parts += [pane(3,[7.8,11.8],[.08,2.9],4,.23),
              box(3,[7.3,12.3],[0,2.5],[3.02,3.21],'frame')]
    b['eraModel'] = attr(dict(basis='october-33',parts=parts,palettes={'2025':{
        'base':dict(finish='stone',color='#8b877f'), 'frame':dict(finish='metal',color='#4f5250'),
        'glass':dict(finish='glass',color='#708d95')}}),ev,note)
    b['wallFinishes'] = attr([dict(edges=list(range(len(fp))),finish='paint',color='#e8dfce',
        windowColumns=[],**{'from':2025})],ev,note)
    b['entrances'] = attr([],ev,note)
    data['buildings'].append(b)


def pioneer(env, s):
    # All parts share a local frame. x runs along the fence facing the road.
    x,z = s['center']
    c,t = math.cos(s['yaw']),math.sin(s['yaw'])
    def at(a,b):
        return [round(x+c*a+t*b,3), round(z-t*a+c*b,3)]
    u,v = [l/2 for l in s['size']]
    ev = refs('psw','playW')
    note = 'Школьная улица у Пионерской, 1. Положение калитки и размеры площадки по перспективе.'
    key = 'st-pionerskaya-play-2-2025-'
    for obj in env['objects']:
        if not obj['id'].startswith(key):
            continue
        if obj['kind']=='play-surface':
            obj.update(position=s['center'],width=2*u,depth=2*v,color='red')
        else:
            obj['position'] = at(*s['items'][int(obj['id'].split('-')[-1])])
        if obj['kind']=='play-swing':
            obj.update(color='blue', width=3.65)
        obj.update(yaw=s['yaw'],confidence='inferred',note=note)
        obj['evidence'] += ev
    gate,width = s['gate']
    f = next(f for f in env['fences'] if f['id']=='st-pionerskaya-fence-5-2025')
    f.update(height=.8,color='#29594e',confidence='inferred',note=note,
        points=[at(-u,v),at(u,v),at(u,-v),at(-u,-v),at(-u,v)],
        gaps=[dict(segment=0,start=u+gate-width/2,end=u+gate+width/2)])
    f['evidence'] += ev
    path = next(p for p in env['paths'] if p['id']=='st-pionerskaya-path-4')
    path.update(points=[at(gate,v),at(gate,20.5)],width=1.65,surface='paving_stones')
    path['periods'][0].update(note=note,confidence='inferred',evidence=f['evidence'])
    env['objects'].append(feature('pioneer-sign',ev,position=at(gate+2.2,v+1.1),
                                  kind='sign-board',yaw=s['yaw']))
    env['hedges'].append(feature('pioneer-hedge',ev,points=[at(-14.35,-8),at(-14.35,8.4)],
                                 height=.52,width=.74,kind='hedge'))


def yards(env, cfg, geo):
    for group in cfg['play']:
        name, area = group['key'], group['area']
        ev = refs(group['ref'])
        if isinstance(area,int):
            ev += refs(area)
            area = geo[area][:-1]
        env['spaces'].append(feature(name,ev,style='rubber',rubberColor=group.get('rubberColor','dark'),
            lift=.035,points=area,name='Детская площадка'))
        for n,(kind,x,z,yaw) in enumerate(group['items']):
            obj = feature(name+'-'+str(n),ev,position=[x,z],kind=kind,yaw=yaw)
            if kind=='play-complex':
                obj.update(width=7,depth=5)
            if kind=='play-swing':
                obj.update(width=3.5,color='blue')
            env['objects'].append(obj)
        if name in ['play31','play29']:
            env['fences'].append(feature(name+'-fence',ev,points=area+[area[0]],
                style='picket', height=.82, color='#347875',
                gaps=[dict(segment=3 if name=='play31' else 0,start=17 if name=='play31' else 7,
                           end=22 if name=='play31' else 11)]))
    sport = geo[cfg['sport']][:-1]
    ev = refs(cfg['sport'],'court')
    env['sports'].append(feature('volley',ev,kind='volleyball',track=False,points=sport,
        name='Волейбольная площадка на опушке'))
    env['fences'].append(feature('volley-fence',ev,points=sport+[sport[0]],style='chain-link',
        height=3.35,color='#285943',gaps=[dict(segment=1,start=8.1,end=11.6)]))
    for k,a,b,width,count in cfg['parking']:
        env['parkingAreas'].append(feature('parking-'+k,refs('north','n25','play2','yard'),
            style='asphalt',lift=.036,points=strip(a,b,width),rows=[dict(start=a,end=b,inset=0,count=count)],
            name='Парковка у дома '+k))
    for key,points,width in cfg['yardPaths']:
        source = dict(gate31='play3',gate29='play2',sport='court',garden='sad',
                      transformer='techN',tower23='techN')[key]
        env['paths'].append(dict(id='edge22-'+key,name='Пешеходный подход',kind='footway',
            points=points,width=width,surface='asphalt',periods=[
                period(2025,refs(source,'osm'),'Короткое примыкание к проезду. Ось оценочная.')]))
    entry = cfg['entrance']
    for key,kind in [('sign','sign-board'), ('barrier','trail-barrier')]:
        env['objects'].append(feature('gate-'+key,refs('wood1'),position=entry[key],
                                      kind=kind,yaw=entry['yaw']))


def profiles(data, cfg):
    """Cover late additions, including roads whose surface differs by period."""
    unpaved = {'dirt','earth','ground','unpaved','mud','gravel','fine_gravel','sand','grass','compacted'}
    for r in data['roads']+data['environment']['paths']:
        for p in r.get('periods',[]):
            surface = p.get('surface') or r.get('surface')
            section = deepcopy(p.get('crossSection') or r.get('crossSection') or {})
            if surface in unpaved or (not surface and r['kind']=='path'):
                if not section.get('kerbSides'):
                    continue
                section = dict(lift=.022,kerbSides=[])
            elif (r['kind'] in ('footway','pedestrian','cycleway') or
                  r['kind'] in ('path','track','bridleway') and surface in ('asphalt','paved','paving_stones','slabs')):
                if section.get('kerbSides'):
                    continue  # Retain deliberate one-sided profiles against facades.
                lift = section.setdefault('lift',.055)
                section.update(kerbSides=['left','right'],kerbWidth=cfg['width'],kerbLift=lift+cfg['rise'],
                               vergeWidth=.7,vergeLift=lift,vergeBlend=1.25)
            else:
                continue
            p.update(crossSection=section,confidence='inferred')
            p['evidence'] = list(dict.fromkeys(p['evidence']+refs('owner')))
            p['note'] = (p.get('note','')+' Поперечный профиль принят по типу покрытия.').strip()


def apply_edge_buildings(data, root, local):
    cfg = json.loads((root/'data/overrides/forest-2026-12-22.json').read_text())
    records = json.loads((root/'data/raw/osm/forest-edge-2025.json').read_text())['ways']
    geo = {int(k): [local(*v) for v in r['lonLat']] for k,r in records.items()}
    data['evidence'].extend(json.loads((root/'data/processed/evidence/forest-2026-12-22.json').read_text()))
    utility(data, cfg)
    known = {b['id'] for b in data['buildings']}
    nursery(data, cfg, geo, records)
    # The wider map boundary (2026-12-24) also imports this kindergarten; the authored model replaces that outline.
    made = {b['id']: id(b) for b in data['buildings']}
    data['buildings'] = [b for b in data['buildings'] if b['id'] not in known or made[b['id']] == id(b)]
    return cfg, geo


def apply_forest_edge(data, cfg, geo):
    forest(data, cfg, geo)
    data['environment']['fences'].append(feature('garden-fence',refs('sad','osm'),points=cfg['nurseryFence'],
        style='picket', height=1.62, color='#4e7057', gaps=[dict(segment=4,start=.1,end=5.1)]))
    pioneer(data['environment'],cfg['pioneer'])
    yards(data['environment'],cfg,geo)
    profiles(data, cfg['kerbs'])
