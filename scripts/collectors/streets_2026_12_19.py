"""Convert the street researchers' findings.json into repo specs + evidence.

Inputs: data/raw/research/streets-2026-12-19/<street>.json (researchers' findings with source URLs;
no images). Outputs: data/overrides/streets-2026-12-19/<street>.json and
data/processed/evidence/streets-2026-12-19/<street>.json, applied by scripts/generators/five_streets.py.
It compares the findings with the world of commit fa6b47b (before this layer); rebuild the data afterwards:
  python3 scripts/collectors/streets_2026_12_19.py . pionerskaya lesnaya sportivnaya pushkovykh shkolnaya
Manual curation per street lives in MANUAL below.
"""
import copy
import json
import math
import re
import sys
from pathlib import Path

REPO = Path(sys.argv[1])
sys.path.insert(0, str(REPO/'scripts/generators'))
from chronology import stage_at  # noqa: E402

def _segd(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t)


EXISTING_ROWS = {}
for _y, _f in (('1985', 'greenery-1985.json'), ('2005', 'greenery-2005.json')):
    _plan = json.loads((Path(sys.argv[1])/'data/overrides'/_f).read_text())
    EXISTING_ROWS[_y] = [r for z in _plan['zones'] for r in z.get('rows', [])]
# Compare with the world as it was before this layer (commit fa6b47b), not with a build that already
# contains it: otherwise each run would undo what the previous one added.
import subprocess  # noqa: E402
BASE_COMMIT = 'fa6b47b'
WORLD = json.loads(subprocess.check_output(['git', '-C', str(REPO), 'show', f'{BASE_COMMIT}:public/data/world.json']))
BUILDINGS = {b['id']: b for b in WORLD['buildings']}
ROUTES = {r['id']: r for r in WORLD['roads']+WORLD['environment']['paths']}
FENCES = {f['id']: f for f in WORLD['environment']['fences']}
STYLES = {'picket', 'mesh', 'chain-link', 'solid-metal', 'concrete', 'po2'}
ITEMS = {'bench', 'play-complex', 'play-tower', 'play-swing', 'play-rocker', 'play-ring', 'play-arch', 'play-climber',
         'play-carousel', 'outdoor-gym'}
ITEM_ALIAS = {'play-slide': 'play-tower'}
NAMES = {'pionerskaya': 'Пионерская улица', 'lesnaya': 'Лесная улица', 'sportivnaya': 'Спортивная улица',
         'pushkovykh': 'улица Пушковых', 'shkolnaya': 'Школьная улица'}


def status(raw, evidence):
    s = str(raw or '').lower()
    if not evidence or s in ('', 'unknown', 'none'):
        return None
    if 'verified' in s and 'proxy' not in s and 'inferred' not in s and 'approx' not in s and '±' not in s and '+/-' not in s:
        return 'verified'
    return 'inferred'


def rect(cx, cz, length, width, deg):
    a = math.radians(deg)
    u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    return [[round(cx+u[0]*x+v[0]*z, 2), round(cz+u[1]*x+v[1]*z, 2)]
            for x, z in ((-length/2, -width/2), (length/2, -width/2), (length/2, width/2), (-length/2, width/2))]


def attr(value, evidence, note, confidence='inferred'):
    return dict(value=value, confidence=confidence, evidence=list(evidence), note=note)


def new_house(template_id, id, address, footprint, floors, height, facade, evidence, note, eras, extra=None):
    t = copy.deepcopy(BUILDINGS[template_id])
    for k in ('lowPanelAsset', 'eraModel', 'modelAsset', 'entranceDesign', 'facadeWindows', 'wallFinishes', 'panelDetail',
              'towerDetail', 'verticalProfile', 'appearance', 'architecture', 'stairwells', 'presentationPeriods', 'finishPeriods',
              'siteModel', 'civic', 'lowRise', 'pitchedRoof'):
        t.pop(k, None)
    t.update(id=id, osmId=None, address=address, footprint=footprint, background=False,
             floors=attr(floors, evidence, note), height=attr(height, evidence, note+' Высота оценена по этажности.'),
             facade=attr(facade, evidence, note), presence=attr(note, evidence, ''),
             entrances=attr([], evidence, 'Положение подъездов не установлено.'),
             completed=attr(None, [], '', 'unknown'), started=attr(None, [], '', 'unknown'),
             demolished=attr(None, [], '', 'unknown'), states=[], tags={'note': 'historic reconstruction'},
             observedPeriods=[y for y, _ in eras],
             presencePeriods=[dict(year=y, confidence=c, evidence=evidence, note=note) for y, c in eras])
    t.update(extra or {})
    return t


MANUAL = {
    'pionerskaya': dict(
        skipPaths=[],
        roads={0: 'osm-way-41817331', 1: 'osm-way-137388239', 2: 'osm-way-137960426'},
        # Approximate trodden path: start it at the SE wall of Пионерская 2 (stood in 1985), not inside the house.
        pathPoints={4: [[864, 821], [875, 800], [890, 775]]},
        skipFences=[0, 1],  # kindergarten street side: 1985 mesh from the Пушковых review; 2025 bars recolour the existing fence
        fenceEdits=[
            dict(id='school-fence-osm-way-138114952-0', eras=[2005, 2025], why='ДШИ: в 2025 году низкий бордовый штакетник (отдельная линия), в 2005 году ограда не подтверждена.'),
            dict(id='school-fence-osm-way-144315524-0', eras=[2025], set=dict(color='#5a5d5e'),
                 evidence=['pi-ya-2025-873-891', 'pi-ya-2025-914-855'], why='В 2025 году серые секции между столбами с охристой облицовкой.'),
        ],
        clearings=[dict(eras=[1985], points=[[846, 787], [867, 771], [907, 811], [883, 831]],
                        why='Поле на месте катка 1968–1977 годов на аэрофото 1984 года без деревьев.')],
    ),
    'lesnaya': dict(
        skipPaths=[2],  # house-side sidewalk already in the game for all eras
        roads={0: 'osm-way-521048820', 1: 'osm-way-27950939', 3: 'osm-way-968854945'},
        fenceEdits=[
            dict(id='school-fence-osm-way-144276675-0', eras=[2025], set=dict(color='#3e9b47'),
                 evidence=['ls-ya25-l3', 'ls-ya25-n', 'ls-ya25-x'], why='В 2025 году ярко-зелёные секции.'),
            dict(id='school-fence-osm-way-144276675-0', eras=[2005], set=dict(color='#1f2a22'),
                 evidence=['ls-ya12-l1', 'ls-ya12-x'], why='В 2012 году (замена 2005 года) почти чёрные секции на бетонном бортике.'),
        ],
        skipFences=[0, 1],  # street-side kindergarten fence: recoloured above instead of doubling
    ),
    'sportivnaya': dict(
        roads={4: 'osm-way-41817313'},
        skipPaths=[5],  # sidewalk already in the game (osm-way-145210731)
    ),
    'pushkovykh': dict(
        fenceEdits=[dict(id='school-fence-osm-way-144315524-0', eras=[1985],
                         why='В 1979 и 1986 годах сетка в стальных рамах между столбами (отдельная линия).')],
        # NE sidewalk and the corner-garden path are OSM footway osm-way-519369738, already in all three eras.
        roads={0: 'osm-way-519369738', 1: 'osm-way-519369738', 2: 'osm-way-519369738', 4: 'osm-way-519369738'},
        # SW footway: the reported line (±) ran through №7; drawn parallel to the fronts of №7/№9, 3.5 m before №7.
        pathPoints={3: [[1077.1, 876.5], [1073.3, 879.8], [1024.3, 922.5], [975.0, 965.5]]},
        skipPaths=[7],  # already in game
        skipFences=[3, 4],  # unfinished Школьная 1 shell: resolved with the Школьная review
    ),
    'shkolnaya': dict(
        skipPlaygrounds=[3, 4],  # same corner and Лесная yard playgrounds as the Пионерская/Лесная reviews
        skipFences=[0, 5],  # School 1 street side: recoloured via fenceEdits; corner playground fence (Пионерская review)
        # Wooden boards have no style of their own: solid sheet in the board colour.
        fenceStyle={1: dict(style='solid-metal', height=2.2), 2: dict(height=2.2),
                    # Line is ±15 m: start it past the 1985 footway osm-way-519543507 (x≈872) instead of across it.
                    3: dict(style='solid-metal', color='#7a6a55', height=1.8, points=[[876, 910], [905, 945], [930, 975]])},
        fenceEdits=[dict(id='school1-chainlink-2005', eras=[2005], set=dict(style='picket', color='#5e9a6a', height=1.8),
                         evidence=['sh-ya12-p2-nw'], why='В 2012 году (замена 2005 года) светло-зелёные прутья на побелённых столбах.')],
        roads={},
    ),
}


def convert(street):
    d = json.loads((REPO/'data/raw/research/streets-2026-12-19'/f'{street}.json').read_text())
    man = MANUAL.get(street, {})
    ev_ids = {e['id'] for e in d['evidence']}
    spec = dict(id='st-'+street, street=NAMES[street], note='Разбор 18–19 декабря 2026 года; положения ±5–15 м, по аэрофото ±15–20 м.',
                buildings=[], newBuildings=[], paths=[], parking=[], fences=[], playgrounds=[], greenery={}, greeneryRefs={},
                fenceEdits=man.get('fenceEdits', []), clearings=man.get('clearings', []))
    def ev(lst):  # noqa: E306
        return [e for e in (lst or []) if e in ev_ids]
    # Buildings
    for row in d['buildings']:
        if row['id'] not in BUILDINGS:
            continue
        b = BUILDINGS[row['id']]
        out = dict(id=row['id'], eras={})
        for y in ('1985', '2005', '2025'):
            e = row['eras'].get(y) or {}
            st = status(e.get('status'), ev(e.get('evidence')))
            if not st or e.get('stage') not in ('complete', 'construction', 'absent'):
                continue
            look = dict(e.get('look') or {})
            if not str(look.get('wall') or '').startswith('#') or len(str(look.get('wall'))) != 7:
                look.pop('wall', None)
            game = stage_at(b, int(y))
            era = dict(stage=e['stage'], status=st, evidence=ev(e.get('evidence')), look=look)
            if e['stage'] == 'absent':
                if game == 'absent' or st != 'verified':
                    continue
                era['remove'] = True
            if e['stage'] == 'construction' and game == 'absent':
                continue  # construction stages need a reviewed frame; not automated
            if e['stage'] == 'construction':
                era['presence'] = False
                look.pop('wall', None)
            out['eras'][y] = era
        if out['eras']:
            spec['buildings'].append(out)
    # Paths
    for i, row in enumerate(d.get('paths', [])):
        if i in man.get('skipPaths', []):
            continue
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        if not st:
            continue
        p = dict(eras=[int(y) for y in row['eras']], kind=row['kind'], surface=row.get('surface'), width=row.get('width', 2),
                 points=man.get('pathPoints', {}).get(i, row['points']), status=st, evidence=evs, note=row.get('note', ''))
        road = man.get('roads', {}).get(i)
        if not road:
            m = [x for x in re.findall(r'osm-way-\d+', row.get('note', '')) if x in ROUTES]
            road = m[0] if m else None
        if road:
            p['road'] = road
            have = {q['year'] for q in ROUTES[road].get('periods', [])}
            p['eras'] = [y for y in p['eras'] if y not in have]
            if not p['eras']:
                continue
            p.pop('width') if ROUTES[road]['kind'] not in ('footway', 'path') else None
        spec['paths'].append(p)
    for row in d.get('roadsFix', []):
        evs = re.findall(r'pk-[\w-]+', row['why'])
        evs = ev(evs) or ['pk-usgs1984']
        have = {q['year'] for q in ROUTES[row['id']].get('periods', [])}
        eras = [y for y in row['eras'] if y not in have]
        if eras:
            spec['paths'].append(dict(road=row['id'], eras=eras, status='inferred', evidence=ev(evs), note=row['why']))
    # Parking
    for row in d.get('parking', []):
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        # 1985 parking is not modelled: cars stood on aprons and kerbs, no marked lots.
        eras = [int(y) for y in row['eras'] if int(y) != 1985]
        if st and eras and len(row['points']) >= 3:
            spec['parking'].append(dict(eras=eras, points=row['points'], spaces=row.get('spaces') or 4,
                                        status=st, evidence=evs, note=row.get('note', '')))
    # Fences
    for i, row in enumerate(d.get('fences', [])):
        if i in man.get('skipFences', []):
            continue
        row = {**row, **man.get('fenceStyle', {}).get(i, {})}
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        if st and row.get('eras') and row.get('style') in STYLES and len(row.get('points', [])) >= 2:
            spec['fences'].append(dict(eras=[int(y) for y in row['eras']], style=row['style'], height=row['height'],
                                       color=row['color'], points=row['points'], status=st, evidence=evs, note=row.get('note', '')))
    # Playgrounds
    for i, row in enumerate(d.get('playgrounds', [])):
        if i in man.get('skipPlaygrounds', []):
            continue
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        if not st or not row.get('center'):
            continue
        items = []
        for it in row.get('items', []):
            k = ITEM_ALIAS.get(it['kind'], it['kind'])
            if k in ITEMS:
                items.append(dict(kind=k, position=it['position']))
        spec['playgrounds'].append(dict(eras=[int(y) for y in row['eras']], center=row['center'], size=row.get('size', [16, 12]),
                                        surface=row.get('surface'), items=items, status=st, evidence=evs, note=row.get('note', '')))
    # Greenery
    for y, z in (d.get('greenery') or {}).items():
        refs = ev(z.get('refs') or z.get('evidence')) or [e['id'] for e in d['evidence'] if y in str(e.get('date', ''))[:4] or
                                                          (y == '2005' and str(e.get('date', '')).startswith(('1998', '1999', '2000', '2012')))
                                                          or (y == '1985' and str(e.get('date', '')).startswith(('198', '1977', '1979')))][:6]
        if not refs:
            continue
        spec['greenery'][y] = {k: z.get(k, []) for k in ('groves', 'rows', 'shrubs')}
        # A row along a line the existing era layer already plants would double the trees.
        spec['greenery'][y]['rows'] = [r for r in spec['greenery'][y]['rows']
                                       if not any(_segd(((r[0]+r[2])/2, (r[1]+r[3])/2), q[:2], q[2:4]) < 15 for q in EXISTING_ROWS.get(y, []))]
        spec['greenery'][y]['singles'] = [s for s in z.get('singles', []) if s.get('position')]
        spec['greenery'][y]['note'] = z.get('note', '')
        spec['greeneryRefs'][y] = refs
    # Manual additions
    for key in ('newBuildings', 'buildingsExtra', 'pathsExtra', 'fencesExtra', 'playgroundsExtra'):
        pass
    if street in EXTRA:
        EXTRA[street](spec, d)
    # Evidence
    evidence = []
    for e in d['evidence']:
        kind = 'photograph' if e.get('source') in ('PastVu', 'Commons') else 'panorama' if 'Yandex' in str(e.get('source')) else 'reference'
        evidence.append(dict(id=e['id'], title='%s · %s · %s' % (e.get('source', ''), e.get('date', ''), str(e.get('shows', ''))[:90]),
                             url=e.get('url', ''), kind=kind,
                             license=e.get('license') or 'Reference only; no pixels redistributed',
                             status='reviewed' if e.get('viewed') else 'catalogued',
                             notes=str(e.get('shows', ''))+' Только визуальная сверка; изображения в проект не копируются.'))
    (REPO/'data/overrides/streets-2026-12-19').mkdir(parents=True, exist_ok=True)
    (REPO/'data/processed/evidence/streets-2026-12-19').mkdir(parents=True, exist_ok=True)
    (REPO/'data/overrides/streets-2026-12-19'/(street+'.json')).write_text(json.dumps(spec, ensure_ascii=False, indent=1)+'\n')
    (REPO/'data/processed/evidence/streets-2026-12-19'/(street+'.json')).write_text(json.dumps(evidence, ensure_ascii=False, indent=1)+'\n')
    print(street, {k: len(v) for k, v in spec.items() if isinstance(v, (list, dict))})


def sportivnaya_extra(spec, d):
    rows = {b['id']: b for b in d['buildings']}
    one = rows['history-sportivnaya-1-1-447']
    ev1 = [e for e in one['eras']['1985']['evidence']+one['eras']['2005']['evidence']]
    note = ('Спортивная, 1: четырёхэтажный кирпичный дом 1963 года (серия 1-447С-7), контур из истории OSM (way 137447154 v5). '
            'Отселён в 2022 году, снесён в 2022–2023 годах. Облик по аналогии с № 6 и 8 и панорамам 2012 года.')
    house = new_house('history-sportivnaya-3-1-515', 'history-sportivnaya-1-1-447', 'Спортивная улица, 1 (кирпичный дом 1963 года, снесён)',
                      one['footprint'], 4, 11.6, 'brick', ev1, note, [(1985, 'inferred'), (2005, 'inferred')],
                      dict(kind='apartments', series=attr('1-447С-7 (brick)', ev1, note),
                           pitchedRoof=attr({'from': 1963, 'rise': 1.6, 'overhang': 0.35, 'color': '#6e6f70'}, ev1, note)))
    spec['newBuildings'].append(house)
    spec['buildings'].append(dict(id=house['id'], eras={y: dict(stage='complete', status='inferred', evidence=one['eras'][y]['evidence'],
                                                                  look=dict(wall='#c9bfa6', wallMaterial='brick'))
                                                       for y in ('1985', '2005')}))
    museum = rows['history-sportivnaya-museum-1949']
    evm = museum['eras']['1985']['evidence']
    notem = ('Деревянный «финский домик» 1947/49 года, с 1978 года — Троицкий народный музей; к 2012 году снесён. '
             'Положение по трём направлениям съёмки, ±10 м; размеры 18 × 8 м оценены.')
    m = new_house('history-sportivnaya-3-1-515', 'history-sportivnaya-museum-1949', 'Троицкий народный музей (деревянный дом, снесён)',
                  rect(768, 697, 18, 8, -42), 1, 5.0, 'utility', evm, notem, [(1985, 'verified')],
                  dict(kind='museum', series=attr('деревянный дом', evm, notem),
                       completed=attr(1949, evm, 'Дом 1947/49 года по подписям PastVu; точный год не установлен.'),
                       lowRise=attr({'kind': 'pavilion', 'wallColor': '#5b86b5', 'roofColor': '#8f9190', 'roofHeight': 2.0, 'roofForm': 'gable'}, evm, notem)))
    spec['newBuildings'].append(m)


def pushkovykh_extra(spec, d):
    pass


def _present(year, evidence, note, model):
    return dict(year=year, observedYear=year, confidence='inferred', evidence=evidence, note=note, model=model)


def _row(spec, id):
    row = next((r for r in spec['buildings'] if r['id'] == id), None)
    if not row:
        row = dict(id=id, eras={})
        spec['buildings'].append(row)
    return row


def lesnaya_extra(spec, d):
    ev05 = ['ls-ya12-x', 'ls-ya12-l45', 'ls-ya12-w']
    note = ('Лесная, 4 в 2012 году (замена 2005 года): одноэтажный кирпичный дом с синей вальмовой крышей; '
            'второй этаж с оранжевой облицовкой появился в 2012–2018 годах.')
    _row(spec, 'osm-way-138205282')['patch'] = dict(presentationPeriods=[_present(2005, ev05, note, dict(
        floors=attr(1, ev05, note), height=attr(3.6, ev05, note), facade=attr('brick', ev05, note),
        pitchedRoof=attr({'from': 2005, 'rise': 1.8, 'overhang': 0.4, 'color': '#2b4fae', 'corners': [0, 1, 9, 10]}, ev05, note)))])
    ev25, ev12 = ['ls-ya25-4a', 'ls-ya25-w'], ['ls-ya12-w']
    note4a = 'Лесная, 4А: четыре этажа в 2025 году и не меньше трёх в 2012 году — по рядам окон, не по паспорту.'
    _row(spec, 'osm-way-144276894')['patch'] = dict(
        floors=attr(4, ev25, note4a), height=attr(13.2, ev25, note4a+' Высота оценена.'),
        presentationPeriods=[_present(2005, ev12, note4a, dict(floors=attr(3, ev12, note4a), height=attr(9.9, ev12, note4a)))])


def shkolnaya_extra(spec, d):
    ev = ['sh-pv-1248495', 'sh-pv-1224160', 'sh-pv-660138', 'sh-pv-2573513']
    note = ('Школьная, 6А в 1985 году: одноэтажный остеклённый магазин «ОВОЩИ»/«ОБУВЬ» с навесом на колоннах; '
            'второй этаж надстроен между 2000 и 2012 годами.')
    _row(spec, 'osm-way-144276425')['patch'] = dict(presentationPeriods=[_present(1985, ev, note, dict(
        floors=attr(1, ev, note), height=attr(4.2, ev, note)))])
    # Школьная 1: the north-east ~27 m were never finished (shell since the late 1990s).
    shell = [[909, 968], [923, 956], [940, 977], [926, 988]]
    evs = ['sh-pv-1616181', 'sh-ya12-p7', 'sh-ya24-p7', 'pk-ya12-p07', 'pk-ya25-p06']
    notes = ('Северо-восточная часть Школьной, 1 (около 27 × 18 м) не достроена: девятиэтажный каркас без окон за забором '
             '(доски в 2012 году, профлист с колючей проволокой в 2024–2025 годах). Граница с жилой частью оценена по направлению '
             'съёмки, ±5–8 м.')
    _row(spec, 'osm-way-138114946')['patch'] = dict(footprint=[[875, 928], [889, 916], [923, 956], [909, 968]])
    sh = new_house('osm-way-138114946', 'history-shkolnaya-1-shell', 'Школьная улица, 1 · недостроенная часть', shell, 9, 27.0,
                   'panel', evs, notes, [(2005, 'inferred'), (2025, 'verified')],
                   dict(kind='construction', states=[{'from': 2005, 'to': 2025, 'stage': 'construction', 'confidence': 'verified',
                                                      'evidence': evs, 'note': notes}],
                        constructionFrame=attr({'from': 2005, 'to': 2025, 'slabThickness': 0.22, 'columnWidth': 0.42, 'baySpacing': 3.6}, evs,
                                               'Брошенный каркас; кирпичное крыло и панели не моделируются отдельно.')))
    sh['observedPeriods'] = [2005, 2025]
    spec['newBuildings'].append(sh)
    row = _row(spec, 'osm-way-515854325')
    row['eras']['2005'] = dict(stage='absent', status='inferred', remove=True, evidence=['sh-ya12-p4', 'sh-ya18-p4'], look={},
                               note='В 2012 году участок пустой за профлистом; павильон построен в 2012–2018 годах.')


EXTRA = {'sportivnaya': sportivnaya_extra, 'pushkovykh': pushkovykh_extra, 'lesnaya': lesnaya_extra, 'shkolnaya': shkolnaya_extra}

if __name__ == '__main__':
    for s in sys.argv[2:]:
        convert(s)
