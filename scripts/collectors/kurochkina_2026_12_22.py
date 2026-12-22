"""Convert the 2026-12-22 area researchers' findings.json into repo specs + evidence.

Areas: the wedge between Курочкина and Большая Октябрьская (south and north
halves), улица Текстильщиков, the Крёкшино road to the Desna, and the fence /
garage review (ТРИНИТИ, ИЗМИРАН ЦКИТ, School 5, Юбилейная 5–7 garages).

Inputs: data/raw/research/kurochkina-2026-12-22/<area>.json (findings with source
URLs; no images). Outputs: data/overrides/kurochkina-2026-12-22/<area>.json and
data/processed/evidence/kurochkina-2026-12-22/<area>.json, applied by
scripts/generators/five_streets.py (layer list LAYERS).

It compares the findings with the world before this layer: commit 816c910 for the
old district plus data/processed/historical/kurochkina-baseline-2026-12-22.json
for the extension itself, so repeated runs give the same result. Then rebuild:
  python3 scripts/collectors/kurochkina_2026_12_22.py . wedge-south wedge-north tekstilshchikov desna-road fences
Manual curation per area lives in MANUAL below.
"""
import copy
import json
import math
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(sys.argv[1])
sys.path.insert(0, str(REPO/'scripts/generators'))
from chronology import stage_at  # noqa: E402

LAYER = 'kurochkina-2026-12-22'
BASE_COMMIT = '816c910'
WORLD = json.loads(subprocess.check_output(['git', '-C', str(REPO), 'show', f'{BASE_COMMIT}:public/data/world.json']))
BASELINE = json.loads((REPO/'data/processed/historical/kurochkina-baseline-2026-12-22.json').read_text())
BUILDINGS = {b['id']: b for b in WORLD['buildings']}
BUILDINGS.update({b['id']: b for b in BASELINE['buildings']})
STAGE = {b['id']: {int(y): s for y, s in b['stage'].items()} for b in BASELINE['buildings']}
ROUTES = {r['id']: r for r in WORLD['roads']+WORLD['environment']['paths']}
ROUTES.update({r['id']: r for r in BASELINE['routes']})
FENCES = {f['id']: f for f in WORLD['environment']['fences']}
YEARS = (1985, 2005, 2025)
STYLES = {'picket', 'mesh', 'chain-link', 'solid-metal', 'concrete', 'po2'}
STYLE_ALIAS = {'metal-sheet': 'solid-metal', 'profiled': 'solid-metal', 'wood': 'solid-metal', 'boards': 'solid-metal',
               'bars': 'picket', 'brick': 'concrete', 'panel': 'concrete'}
ITEMS = {'bench', 'play-complex', 'play-tower', 'play-swing', 'play-rocker', 'play-ring', 'play-arch', 'play-climber',
         'play-carousel', 'outdoor-gym'}
ITEM_ALIAS = {'play-slide': 'play-tower', 'swing': 'play-swing', 'carousel': 'play-carousel', 'slide': 'play-tower'}
OBJECTS = {'monument', 'bench', 'sign-board'}
LAND = {'wood': 'wood', 'forest': 'wood', 'grove': 'wood'}
NAMES = {'wedge-south': 'Между Курочкина и Большой Октябрьской (юг)',
         'wedge-north': 'Между Курочкина и Большой Октябрьской (север)',
         'tekstilshchikov': 'улица Текстильщиков',
         'desna-road': 'Большая Октябрьская — дорога к Десне',
         'fences': 'Ограды ТРИНИТИ, ИЗМИРАН, школы 5 и гаражи Юбилейной'}
TEMPLATE = 'osm-way-44104662'  # plain building; the copy drops every model-specific key


def _segd(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t)


EXISTING_ROWS = {}
for _y, _f in (('1985', 'greenery-1985.json'), ('2005', 'greenery-2005.json')):
    _plan = json.loads((REPO/'data/overrides'/_f).read_text())
    EXISTING_ROWS[_y] = [r for z in _plan['zones'] for r in z.get('rows', [])]


def _mapped_2025(pts, tol=4.0):
    """True when every sample of the line lies within tol of one route present in 2025."""
    samples = [[a[0]+(b[0]-a[0])*t/4, a[1]+(b[1]-a[1])*t/4] for a, b in zip(pts, pts[1:]) for t in range(5)]
    for r in ROUTES.values():
        if not any(p.get('year') == 2025 for p in r.get('periods') or []) and r.get('periods'):
            continue
        line = r['points']
        if all(min(_segd(q, a, b) for a, b in zip(line, line[1:])) <= tol+r.get('width', 2)/2 for q in samples):
            return True
    return False


def status(raw, evidence):
    s = str(raw or '').lower()
    if not evidence or s in ('', 'unknown', 'none'):
        return None
    if 'verified' in s and 'proxy' not in s and 'inferred' not in s and 'approx' not in s and '±' not in s and '+/-' not in s:
        return 'verified'
    return 'inferred'


def attr(value, evidence, note, confidence='inferred'):
    return dict(value=value, confidence=confidence, evidence=list(evidence), note=note)


def game_stage(b, year):
    return STAGE[b['id']][year] if b['id'] in STAGE else stage_at(b, year)


def new_building(id, address, footprint, floors, height, facade, kind, evidence, note, eras, extra=None):
    t = copy.deepcopy(BUILDINGS[TEMPLATE])
    for k in ('lowPanelAsset', 'eraModel', 'modelAsset', 'entranceDesign', 'facadeWindows', 'wallFinishes', 'panelDetail',
              'towerDetail', 'verticalProfile', 'appearance', 'architecture', 'stairwells', 'presentationPeriods', 'finishPeriods',
              'siteModel', 'civic', 'lowRise', 'pitchedRoof', 'garageRow', 'entrances'):
        t.pop(k, None)
    t.update(id=id, osmId=None, address=address, name=None, footprint=footprint, background=False, kind=kind,
             floors=attr(floors, evidence, note), height=attr(height, evidence, note+' Высота оценена по этажности.'),
             facade=attr(facade, evidence, note), presence=attr(note, evidence, ''),
             completed=attr(None, [], '', 'unknown'), started=attr(None, [], '', 'unknown'),
             demolished=attr(None, [], '', 'unknown'), series=attr(None, [], '', 'unknown'), states=[],
             tags={'note': 'historic reconstruction'}, observedPeriods=[y for y, _ in eras],
             presencePeriods=[dict(year=y, confidence=c, evidence=evidence, note=note) for y, c in eras])
    t.update(extra or {})
    return t


FACADE = {'brick': 'brick', 'panel': 'panel', 'concrete': 'panel', 'render': 'paint', 'paint': 'paint', 'stucco': 'paint',
          'plaster': 'paint', 'wood': 'paint', 'siding': 'paint', 'metal': 'paint', 'glass': 'paint'}


def _facade(material):
    material = (material or '').lower()
    return next((v for k, v in FACADE.items() if k in material), 'panel')


MANUAL = {
    # Rough bounding rectangles from the 1984 aerial, not building outlines: an enclosure and a plant compound.
    # Path ends drawn ±10 m stopped inside the buildings they lead to: end them at the wall.
    'desna-road': dict(skipBuildings=['new-dr-1984-camp-5', 'new-dr-waterworks'],
                       pathPoints={3: [[524, 2484], [505, 2470], [480, 2456], [470, 2452]], 4: [[612, 2452], [601, 2445]],
                                   # The 1987–88 bank path continues the footpath east of the road (34 m gap on the sketch).
                                   9: [[352, 2930], [335, 2960], [338, 3007], [336, 3050], [336, 3081]]}),
    # В41 site fence (January 1985): the ±10 m outline cut the kindergarten-side path (osm-way-287982685) that the
    # 1984 aerial shows open; start the west side at x 790 so the path passes the corner.
    # 2: «a network of trodden paths» over the field has no single line; 5: the footbridge stub over the ravine
    # (ruined by 1994–95) is not connected to any mapped 1985 route. Both stay in the report only.
    'wedge-south': dict(pathPoints={4: [[924, 2127], [962, 2116]]},  # past the corner of Б. Октябрьская 31, not through it
                        skipPaths=[2, 5],
                        fenceStyle={0: dict(points=[[790, 2066], [858, 2066], [858, 2100], [790, 2100], [790, 2066]])}),
    'fences': dict(
        # 12: ЦКИТ 1985 = the existing owner-stated PO-2 line, kept for 1985 only (fenceEdits below).
        # 14/15: School 5 — restyle the existing 1985 and 2005 lines instead of doubling them.
        skipFences=[12, 14, 15],
        # Double vehicle gate of ЦКИТ at (435, 644), ~54 m along the street side.
        fenceStyle={10: dict(gaps=[dict(segment=0, start=52.0, end=57.0)]), 11: dict(gaps=[dict(segment=0, start=52.0, end=57.0)])},
        fenceEdits=[
            dict(id='po2-fence-138973018', eras=[2005, 2025],
                 why='В 2005 (панорама 2010 года) и 2025 годах вдоль улицы — сварные прутковые секции; остальные стороны — отдельная линия.'),
            # Owner (2026-12-22): the School 5 fence was the same in 1985 and 2005. Welded vertical rods ~12–15 cm apart,
            # top and bottom rails, square posts every 2.5–3 m, ~1.7 m (PastVu 1079402, 2000; 2012 panorama).
            dict(id='school-fence-osm-relation-2611805-0', eras=[1985], set=dict(height=1.7, color='#9eab98', gaps=None),
                 evidence=['fz-pv-1079402'], why='Та же сварная ограда из круглых прутков, что и в 2005 году (по словам владельца); цвет по снимку 2000 года.'),
            dict(id='school5-rod-fence-2005', eras=[2005], set=dict(height=1.7, color='#9eab98'),
                 evidence=['fz-pv-1079402'], why='В 2000 году секции светло-серо-зелёные (местами тёмно-коричневые); к 2012 году перекрашены почти в чёрный.'),
        ]),
}


def _eras(raw):
    return sorted({int(y) for y in raw or [] if int(y) in YEARS})


def convert(area):
    d = json.loads((REPO/'data/raw/research'/LAYER/f'{area}.json').read_text())
    man = MANUAL.get(area, {})
    ev_ids = {e['id'] for e in d.get('evidence', [])}
    spec = dict(id='kz-'+area, street=NAMES[area],
                note='Разбор 22 декабря 2026 года; положения ±5–15 м, по аэрофото ±15–20 м.',
                buildings=[], newBuildings=[], paths=[], parking=[], fences=[], playgrounds=[], greenery={}, greeneryRefs={},
                openCrossings=True, land=[], fenceEdits=copy.deepcopy(man.get('fenceEdits', [])), clearings=copy.deepcopy(man.get('clearings', [])))

    def ev(lst):
        return [e for e in (lst or []) if e in ev_ids]
    # Buildings
    for k, row in enumerate(d.get('buildings', [])):
        if row['id'] in man.get('skipBuildings', []):
            continue
        if row['id'] not in BUILDINGS:
            if not row['id'].startswith('new-'):
                continue  # mapped in OSM but outside the requested coverage
            new = _new_from_row(row, ev, man)
            if new:
                spec['newBuildings'].append(new[0])
                spec['buildings'].append(new[1])
            continue
        b = BUILDINGS[row['id']]
        out = dict(id=row['id'], eras={})
        for y in ('1985', '2005', '2025'):
            e = (row.get('eras') or {}).get(y) or {}
            st = status(e.get('status'), ev(e.get('evidence')))
            if not st or e.get('stage') not in ('complete', 'construction', 'absent'):
                continue
            look = dict(e.get('look') or {})
            if not str(look.get('wall') or '').startswith('#') or len(str(look.get('wall'))) != 7:
                look.pop('wall', None)
            game = game_stage(b, int(y))
            era = dict(stage=e['stage'], status=st, evidence=ev(e.get('evidence')), look=look)
            if e.get('note'):
                era['note'] = e['note']
            if e['stage'] == 'absent':
                if game == 'absent' or st != 'verified' and row['id'] not in man.get('removeInferred', []):
                    continue
                era['remove'] = True
            if e['stage'] == 'construction':
                if game == 'absent':
                    continue  # construction stages need a reviewed frame; not automated
                era['presence'] = False
                look.pop('wall', None)
            out['eras'][y] = era
        # Gone by 2025 although OSM still maps it (e.g. the water tower): keep only the photographed eras.
        if (out['eras'].get('2025') or {}).get('remove'):
            out['eras'].pop('2025')
            kept = [int(y) for y, e in out['eras'].items() if e['stage'] != 'absent'] or [y for y in (1985, 2005) if game_stage(b, y) != 'absent']
            out.setdefault('patch', {})['observedPeriods'] = sorted(kept)
        # Present in 1985 and in 2025 but not photographed around 2005: the same building stood in between.
        e85, e25 = out['eras'].get('1985'), out['eras'].get('2025') or (dict(stage='complete') if game_stage(b, 2025) == 'complete' else None)
        if (e85 and e85['stage'] == 'complete' and e25 and e25['stage'] == 'complete' and '2005' not in out['eras']
                and game_stage(b, 2005) == 'absent' and not str(((row.get('eras') or {}).get('2005') or {}).get('stage')) in ('absent', 'construction')):
            out['eras']['2005'] = dict(stage='complete', status='inferred', evidence=list(e85['evidence']), look={},
                                       note='Стоял в 1985 и 2025 годах; около 2005 года не снят — присутствие выведено.')
        if out['eras']:
            spec['buildings'].append(out)
    # OSM roads: date them by era
    for row in d.get('roads', []):
        rid = row.get('osm') or row.get('id')
        if rid in man.get('skipRoads', []) or rid not in ROUTES:
            continue
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        have = {q['year'] for q in ROUTES[rid].get('periods', [])}
        eras = [y for y in _eras(row.get('eras')) if y not in have]
        if st and eras:
            p = dict(road=rid, eras=eras, status=st, evidence=evs, note=row.get('note', ''))
            if row.get('surface') in ('ground', 'dirt', 'unpaved', 'gravel', 'compacted'):
                p['surface'] = 'ground'
            spec['paths'].append(p)
    # Paths not in OSM
    for i, row in enumerate(d.get('paths', [])):
        if i in man.get('skipPaths', []):
            continue
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        pts = man.get('pathPoints', {}).get(i, row.get('points') or [])
        if not st or len(pts) < 2 or not _eras(row.get('eras')):
            continue
        # A path the researcher identified with an OSM way: date that way instead of doubling it.
        same = [m for m in ('osm-way-'+x for x in re.findall(r'(?:OSM|osm-way-)\s*(\d{6,})', row.get('note', ''))) if m in ROUTES]
        if same and i not in man.get('keepPaths', []):
            have = {q['year'] for q in ROUTES[same[0]].get('periods', [])}
            eras = [y for y in _eras(row['eras']) if y not in have]
            if eras:
                spec['paths'].append(dict(road=same[0], eras=eras, status=st, evidence=evs, note=row.get('note', '')))
            continue
        eras = _eras(row['eras'])
        if 2025 in eras and _mapped_2025(pts):
            eras.remove(2025)  # already drawn from OSM 2025
            if not eras:
                continue
        row = {**row, 'eras': eras}
        kind = row.get('kind') if row.get('kind') in ('footway', 'path', 'service', 'track', 'residential') else 'footway'
        surface = row.get('surface') or 'asphalt'
        if surface in ('dirt', 'unpaved', 'earth'):
            surface = 'ground'
        spec['paths'].append(dict(eras=_eras(row['eras']), kind=kind, surface=surface,
                                  width=row.get('width') or (1.5 if surface == 'ground' else 2),
                                  points=pts, status=st, evidence=evs, note=row.get('note', '')))
    # Parking (1985 cars stood on aprons and kerbs: no marked lots)
    for row in d.get('parking', []):
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        eras = [y for y in _eras(row.get('eras')) if y != 1985]
        if st and eras and len(row.get('points', [])) >= 3:
            spec['parking'].append(dict(eras=eras, points=row['points'], spaces=row.get('spaces') or 4,
                                        status=st, evidence=evs, note=row.get('note', '')))
    # Fences
    for i, row in enumerate(d.get('fences', [])):
        if i in man.get('skipFences', []):
            continue
        row = {**row, **man.get('fenceStyle', {}).get(i, {})}
        style = STYLE_ALIAS.get(row.get('style'), row.get('style'))
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        if st and _eras(row.get('eras')) and style in STYLES and len(row.get('points', [])) >= 2:
            f = dict(eras=_eras(row['eras']), style=style, height=row.get('height') or 2.0,
                     color=row.get('color') or '#9a9a92', points=row['points'], status=st, evidence=evs, note=row.get('note', ''))
            if row.get('gaps'):
                f['gaps'] = row['gaps']
            spec['fences'].append(f)
    # Playgrounds
    for i, row in enumerate(d.get('playgrounds', [])):
        if i in man.get('skipPlaygrounds', []):
            continue
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        if not st or not row.get('center') or not _eras(row.get('eras')):
            continue
        items = []
        for it in row.get('items', []):
            k = ITEM_ALIAS.get(it.get('kind'), it.get('kind'))
            if k in ITEMS and it.get('position'):
                items.append(dict(kind=k, position=it['position']))
        surface = row.get('surface') if row.get('surface') in ('sand', 'asphalt', 'rubber', 'slabs') else None
        spec['playgrounds'].append(dict(eras=_eras(row['eras']), center=row['center'], size=row.get('size') or [16, 12],
                                        surface=surface, items=items, status=st, evidence=evs, note=row.get('note', '')))
    # Objects with a runtime model (others are reported only)
    spec['objects'] = []
    for row in d.get('objects', []):
        evs = ev(row.get('evidence'))
        if row.get('kind') in OBJECTS and evs and row.get('position') and _eras(row.get('eras')):
            o = dict(eras=_eras(row['eras']), kind=row['kind'], position=row['position'], yaw=row.get('yaw', 0),
                     status=status(row.get('status') or 'inferred', evs), evidence=evs, note=row.get('note', ''))
            if row.get('plaza'):
                o['plaza'] = row['plaza']
            spec['objects'].append(o)
    # Woodland by era (other land kinds have no runtime look yet)
    for i, row in enumerate(d.get('land', [])):
        kind = LAND.get(str(row.get('kind')).lower())
        evs = ev(row.get('evidence'))
        st = status(row.get('status'), evs)
        if i in man.get('skipLand', []) or not kind or not st or len(row.get('points', [])) < 3 or not _eras(row.get('eras')):
            continue
        spec['land'].append(dict(eras=_eras(row['eras']), kind=kind, points=row['points'], status=st, evidence=evs,
                                 note=row.get('note', '')))
    # Greenery
    for y, z in (d.get('greenery') or {}).items():
        if y not in ('1985', '2005', '2025') or not isinstance(z, dict):
            continue
        refs = ev(z.get('refs') or z.get('evidence')) or [e['id'] for e in d.get('evidence', []) if str(e.get('date', ''))[:4] == y][:6]
        if not refs and y == '2005':
            refs = [e['id'] for e in d.get('evidence', []) if str(e.get('date', '')).startswith(('1998', '1999', '200', '2010', '2011', '2012'))][:6]
        if not refs and y == '1985':
            refs = [e['id'] for e in d.get('evidence', []) if str(e.get('date', '')).startswith(('197', '198'))][:6]
        if not refs:
            continue
        g = {k: [r for r in z.get(k, []) if isinstance(r, list)] for k in ('groves', 'rows', 'shrubs')}
        g['rows'] = [r for r in g['rows'] if len(r) >= 8 and
                     not any(_segd(((r[0]+r[2])/2, (r[1]+r[3])/2), q[:2], q[2:4]) < 15 for q in EXISTING_ROWS.get(y, []))]
        g['groves'] = [r for r in g['groves'] if len(r) >= 7]
        g['shrubs'] = [r for r in g['shrubs'] if len(r) >= 7]
        g['singles'] = [s for s in z.get('singles', []) if isinstance(s, dict) and s.get('position')]
        g['note'] = z.get('note', '')
        spec['greenery'][y] = g
        spec['greeneryRefs'][y] = refs
    if area in EXTRA:
        EXTRA[area](spec, d, ev)
    evidence = []
    for e in d.get('evidence', []):
        src = str(e.get('source', ''))
        kind = 'photograph' if src in ('PastVu', 'Commons') else 'panorama' if 'Yandex' in src or 'Google' in src else 'reference'
        evidence.append(dict(id=e['id'], title='%s · %s · %s' % (src, e.get('date', ''), str(e.get('shows', ''))[:90]),
                             url=e.get('url', ''), kind=kind,
                             license=e.get('license') or 'Reference only; no pixels redistributed',
                             status='reviewed' if e.get('viewed') else 'catalogued',
                             notes=str(e.get('shows', ''))+' Только визуальная сверка; изображения в проект не копируются.'))
    (REPO/'data/overrides'/LAYER).mkdir(parents=True, exist_ok=True)
    (REPO/'data/processed/evidence'/LAYER).mkdir(parents=True, exist_ok=True)
    (REPO/'data/overrides'/LAYER/(area+'.json')).write_text(json.dumps(spec, ensure_ascii=False, indent=1)+'\n')
    (REPO/'data/processed/evidence'/LAYER/(area+'.json')).write_text(json.dumps(evidence, ensure_ascii=False, indent=1)+'\n')
    print(area, {k: len(v) for k, v in spec.items() if isinstance(v, (list, dict))})


def _new_from_row(row, ev, man):
    """A building the photographs show that is not in the 2025 OSM data (e.g. demolished)."""
    fp = row.get('footprint') or []
    if len(fp) < 3:
        return None
    eras, looks, evs = [], {}, []
    for y in YEARS:
        e = (row.get('eras') or {}).get(str(y)) or {}
        es = ev(e.get('evidence'))
        st = status(e.get('status'), es)
        if st and e.get('stage') == 'complete':
            eras.append((y, st))
            looks[y] = dict(e.get('look') or {})
            evs += es
    if not eras:
        return None
    evs = list(dict.fromkeys(evs))
    look = looks[eras[0][0]]
    floors = int(look.get('floors') or row.get('floors') or 1)
    kind = row.get('kind') or ('garages' if 'гараж' in str(row.get('address', '')).lower() else 'house' if floors <= 2 else 'apartments')
    note = row.get('note') or 'Дом по фотографиям и снимкам; контур оценочный.'
    height = row.get('height') or (2.7 if kind == 'garages' else floors*3.0+1.0)
    b = new_building(row['id'], row.get('address') or 'Здание (по снимкам)', fp, floors, height,
                     _facade(look.get('wallMaterial')), kind, evs, note, eras)
    if look.get('roof') in ('hipped', 'gable') and floors <= 3:
        b['pitchedRoof'] = attr({'from': 1900, 'rise': 2.2 if look['roof'] == 'gable' else 1.8, 'overhang': 0.4,
                                 'color': look.get('roofColor') or '#6e6f70'}, evs, note)
    eras_row = dict(id=row['id'], eras={})
    for y, st in eras:
        lk = looks[y]
        if str(lk.get('wall') or '').startswith('#') and len(lk['wall']) == 7:
            eras_row['eras'][str(y)] = dict(stage='complete', status=st, evidence=ev(((row.get('eras') or {}).get(str(y)) or {}).get('evidence')),
                                            look=dict(wall=lk['wall'], wallMaterial=lk.get('wallMaterial')))
    return b, eras_row


def _row(spec, id):
    row = next((r for r in spec['buildings'] if r['id'] == id), None)
    if not row:
        row = dict(id=id, eras={})
        spec['buildings'].append(row)
    return row


def _new(spec, id):
    return next(b for b in spec['newBuildings'] if b['id'] == id)


def _rect(x0, z0, x1, z1):
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]


def _stalled(spec, id, evidence, note, floors=None):
    """A building site frozen in 2005: bare frame/shell behind a fence, finished later."""
    patch = _row(spec, id).setdefault('patch', {})
    b = BUILDINGS[id]
    patch.update(observedPeriods=sorted(set(b.get('observedPeriods', [2025]) + [2005])),
                 states=[dict(**{'from': 2005, 'to': 2005}, stage='construction', confidence='inferred', evidence=evidence, note=note)],
                 constructionFrame=attr({'from': 2005, 'to': 2005, 'slabThickness': 0.22, 'columnWidth': 0.42, 'baySpacing': 3.6},
                                        evidence, note))
    _row(spec, id)['eras'].pop('2005', None)


def tekstilshchikov_extra(spec, d, ev):
    # War memorial (1975): faces the street to the south across a slab plaza.
    for o in spec['objects']:
        if o['kind'] == 'monument':
            o.update(yaw=round(math.pi, 4), plaza=[14, 12])
    # ЖК «Троицк Е-39» / «Фаворит»: sales from 2003, developer bankrupt 2005; 12 May 2010 panoramas show
    # к2 as a red-brick shell and к1 as a ~15-storey concrete frame. Finished 2021–2023.
    note = ('Долгострой ЖК «Троицк Е-39»/«Фаворит»: продажи с 2003 года, застройщик обанкротился в 2005 году; на панорамах '
            '12 мая 2010 года (замена 2005 года) — голый каркас за бетонным забором. Высота каркаса в 2005 году неизвестна, '
            'показана полная.')
    _stalled(spec, 'osm-way-502705887', ev(['tx-ya10-p5', 'tx-ya10-p6']) or ev(['tx-ya10-p4']), note)
    _stalled(spec, 'osm-way-1286338227', ev(['tx-ya10-p4', 'tx-ya10-p5']), note)
    # Two rows of sheds (сараи) instead of one 37 × 60 m block.
    sheds = _new(spec, 'new-tx-sheds')
    sheds.update(footprint=_rect(1180, 2442, 1188, 2498), floors=attr(1, sheds['floors']['evidence'], sheds['floors']['note']),
                 height=attr(2.6, sheds['height']['evidence'], 'Высота сараев оценена.'), kind='garages')
    second = copy.deepcopy(sheds)
    second.update(id='new-tx-sheds-2', footprint=_rect(1206, 2442, 1214, 2498))
    spec['newBuildings'].append(second)
    spec['buildings'].append(dict(copy.deepcopy(_row(spec, 'new-tx-sheds')), id='new-tx-sheds-2'))
    # Wooden houses: the aerial shows a second, dark-roofed house west of the first; and two more
    # houses north of Городская.
    for src, new_id, fp in (('new-tx-tekst4-houses', 'new-tx-tekst4-houses-2', _rect(900, 2486, 916, 2496)),
                            ('new-tx-gorodskaya-houses', 'new-tx-gorodskaya-houses-2', _rect(1299, 2593, 1308, 2602))):
        if any(b['id'] == src for b in spec['newBuildings']):
            h = copy.deepcopy(_new(spec, src))
            h.update(id=new_id, footprint=fp)
            spec['newBuildings'].append(h)
            spec['buildings'].append(dict(copy.deepcopy(_row(spec, src)), id=new_id))


def wedge_north_extra(spec, d, ev):
    # Фабричная площадь had no roundabout before 2018–2021: a plain asphalt Y/X junction about 40 × 25 m
    # (1984 aerial, 2010–2018 panoramas). Join the approach roads across it for 1985 and 2005.
    evs = ev(['kn-usgs-1984', 'kn-yp-kur-669-2384', 'kn-yp-textil-738-2418']) or [e['id'] for e in d['evidence']][:2]
    note = 'Перекрёсток без кольца (аэрофото 1984 года, панорамы 2010–2018 годов); кольцо построено в 2018–2021 годах. Линии соединения оценочные.'
    centre = [706, 2412]
    for a, b in (([689, 2399], [728, 2421]), ([722, 2399], [686, 2422]), ([716, 2431], centre)):
        spec['paths'].append(dict(eras=[1985, 2005], kind='residential', surface='asphalt', width=9, points=[a, centre, b] if b != centre else [a, b],
                                  status='verified', evidence=evs, note=note))
    # The small courtyard structure sat beside the round path, not on it (±10 m on the aerial).
    hut = next((b for b in spec['newBuildings'] if b['id'] == 'new-kn-hut-1984-courtyard'), None)
    if hut:
        hut['footprint'] = [[711, 2252], [723, 2252], [723, 2257], [711, 2257]]
    spec.setdefault('spaces', []).append(dict(eras=[1985, 2005], style='asphalt', status='verified', evidence=evs, note=note,
                                              points=[[687, 2405], [722, 2398], [730, 2423], [716, 2432], [686, 2424]]))


def _strips(quad, n, depth):
    """n parallel rows of the given depth across a quadrilateral A-B-C-D (rows parallel to A-B)."""
    a, b, c, dd = quad
    rows = []
    for k in range(n):
        t0 = (k+.5)/n
        lerp = lambda p, q, t: [p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t]  # noqa: E731
        left, right = lerp(a, dd, t0), lerp(b, c, t0)
        span = math.dist(a, dd)
        h = depth/2/span
        l0, l1 = lerp(a, dd, max(0, t0-h)), lerp(a, dd, min(1, t0+h))
        r0, r1 = lerp(b, c, max(0, t0-h)), lerp(b, c, min(1, t0+h))
        rows.append([[round(v, 1) for v in q] for q in (l0, r0, r1, l1)])
        del left, right
    return rows


def _split(spec, id, rows, kind, height, note):
    src = _new(spec, id)
    row = _row(spec, id)
    spec['newBuildings'].remove(src)
    spec['buildings'].remove(row)
    for k, fp in enumerate(rows):
        b = copy.deepcopy(src)
        b.update(id='%s-%d' % (id, k), footprint=fp, kind=kind,
                 height=attr(height, src['height']['evidence'], note), floors=attr(1, src['floors']['evidence'], note))
        spec['newBuildings'].append(b)
        spec['buildings'].append(dict(copy.deepcopy(row), id=b['id']))


def wedge_south_extra(spec, d, ev):
    # One outline per group in the findings; the 1984 aerial shows rows, so draw rows.
    note = 'Ряды гаражей ГСК на аэрофото 1984 года; снесены около 1987–1988 годов под В37/В38. Число рядов (4–6) и их ширина оценены.'
    _split(spec, 'new-kw-gsk-1984', _strips([[876, 1949], [987, 2010], [975, 2042], [871, 2003]], 5, 6.5), 'garages', 2.6, note)
    note = 'Рынок «СКИД»: ряды ларьков за низким синим забором (1998–2000 годы, ещё стоял в 2010 году); снесён под дом 45А. Ряды оценены.'
    _split(spec, 'new-kw-market-skid', _strips([[877, 1915], [922, 1941], [947, 1905], [895, 1876]], 3, 4.5), 'kiosk', 2.8, note)
    g = _new(spec, 'new-kw-garages-track')
    # Beside the dirt track (osm-way-39623057), not on it: a 6 m row 4 m off its south-west edge.
    g['footprint'] = [[549.2, 1827.1], [510.2, 1865.1], [506.0, 1860.8], [545.0, 1822.8]]
    g.update(kind='garages', height=attr(2.6, g['height']['evidence'], 'Гаражи вдоль грунтовой дороги (аэрофото 1984 года); высота оценена.'))
    # Private plots with apple orchards on the later В39 site: an orchard, not one building.
    plots = _new(spec, 'new-kw-plots-v39')
    spec['newBuildings'].remove(plots)
    spec['buildings'].remove(_row(spec, 'new-kw-plots-v39'))
    z = spec['greenery'].setdefault('1985', dict(groves=[], rows=[], shrubs=[], singles=[], note=''))
    z['groves'].append([900, 2060, 28, 16, 30, 'yard', 6])
    spec['greeneryRefs'].setdefault('1985', plots['presencePeriods'][0]['evidence'])


def fences_extra(spec, d, ev):
    # School 5: one fence line in 1985 and 2005 with the same openings as the 2005 survey.
    rod = FENCES['school5-rod-fence-2005']
    for e in spec['fenceEdits']:
        if e['id'] == 'school-fence-osm-relation-2611805-0':
            e['set'].update(gaps=copy.deepcopy(rod['gaps']), points=copy.deepcopy(rod['points']))
        e['evidence'] = [x for x in e.get('evidence', []) if x in {v['id'] for v in d['evidence']}]
    # ТРИНИТИ sides with no photographs: the owner asked for a concrete fence along the whole territory
    # (2026-12-22); drawn as the PO-2 panels seen on the west side, marked inferred.
    owner = 'kz-owner-triniti-2026-12-22'
    d['evidence'].append(dict(id=owner, source='Owner statement', date='2026-12-22', viewed=True, url='',
                              license='Project-authored',
                              shows='Владелец: вдоль территории ТРИНИТИ стоит бетонный забор. Для сторон без снимков взят тип ПО-2 с западной стороны.'))
    for row in d['fences']:
        if row['id'] in ('fz-triniti-ne', 'fz-triniti-e-1985', 'fz-triniti-notch'):
            spec['fences'].append(dict(eras=_eras(row['eras']), style=row['style'], height=row['height'], color=row['color'],
                                       points=row['points'], status='inferred', evidence=[owner],
                                       note=row.get('note', '')+' Тип по заявлению владельца и западной стороне; не проверен по снимкам.'))
    # The existing SE row keeps its height (its vertical profile is fixed; ~2.8 m on the 1988 photos vs 3.1 m).
    nw = _new(spec, 'new-fz-gsk3-nw-row')
    nw.update(kind='garages', height=attr(2.7, nw['height']['evidence'], 'Второй ряд ГСК-3 на снимке 1984 года; высота оценена.'),
              address='Капитальные гаражи (второй ряд) между Юбилейной, 5 и 7')


EXTRA = {'tekstilshchikov': tekstilshchikov_extra, 'wedge-north': wedge_north_extra, 'wedge-south': wedge_south_extra,
         'fences': fences_extra}

if __name__ == '__main__':
    for a in sys.argv[2:]:
        convert(a)
