"""Convert the reviewed findings for the forest between микрорайон «В» and the
older map into an override and an evidence index.

Input:  data/raw/research/gap-forest-2026-12-22/findings.json (research notes with URLs)
Output: data/overrides/gap-forest-2026-12-22.json
        data/processed/evidence/gap-forest-2026-12-22.json

Manual decisions are kept in MANUAL below, separate from the findings.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
YEARS = (1985, 2005, 2025)
BOX = [-410, 1640, 470, 2730]
GARAGES = [287938845, 287938846, 287938847, 287938848, 287938849, 287938850,
           287962500, 287962501, 287962502, 287962503, 287962504, 287962505]
MANUAL = dict(
    # A 26 m stub at the map edge that ends in the forest 22 m short of the road.
    skipTrails=[975058442], trailEdits={},
    # Replaced by the furniture row along the footway.
    skipObjects=['footway-benches-lamps'],
    # Lies west of the map edge (x < −410).
    skipNew=['field-track-west'],
    # 1985 and 2005: the row-planted strip south of the field (rows on the 1984 aerial).
    youngStrip=dict(points=[[-370, 2320], [80, 2320], [80, 2560], [-370, 2560]], eras=[1985, 2005], confidence='inferred',
                    evidence=['gf-usgs-1984', 'gf-etomesto-2007'],
                    note='Молодая рядовая посадка к югу от поля: ряды видны на аэрофото 1984 года; к 2005 году жердняк. Границы ±30 м.'),
    buildings=[dict(id='osm-way-%d' % i, eras=[2005, 2025], confidence='inferred', evidence=['gf-etomesto-2007', 'gf-esri-wb-2014-10-01'],
                    note='Ряды гаражей видны на снимках 2004–2007 и 2011 годов. В 1984 году на этом месте стояли другие длинные постройки (ангары), их контуры не восстановлены.')
               for i in GARAGES] + [
        dict(id='osm-way-515838962', eras=[2025], confidence='verified',
             evidence=['gf-ya-org-lesnaya-2024-01', 'gf-ya-org-lesnaya-2024-03', 'gf-ya-org-lesnaya-2025-11-a'],
             note='Новый павильон лыжной базы «Лесная»: используется с января 2024 года.',
             patch=dict(address='Лыжная база «Лесная» · павильон',
                        floors=dict(value=1, confidence='verified', evidence=['gf-ya-org-lesnaya-2024-01', 'gf-ya-org-lesnaya-2025-11-a'],
                                    note='Длинный низкий павильон: белая облицовка, тёмное дерево и стекло.'),
                        height=dict(value=4.6, confidence='inferred', evidence=['gf-ya-org-lesnaya-2024-01'], note='Высота оценена по фото.'),
                        facade=dict(value='paint', confidence='inferred', evidence=['gf-ya-org-lesnaya-2024-01'], note='Белая облицовка.'))),
        dict(id='osm-way-1281788603', eras=[2025], confidence='inferred', evidence=['gf-ya-org-lesnaya-card', 'gf-osm-overpass'],
             note='Хозяйственная постройка лыжной базы (вл. 13А по карточке организации); год постройки неизвестен.',
             patch=dict(address='Лыжная база «Лесная» · хозяйственная постройка (мкр В, 13А)',
                        floors=dict(value=1, confidence='inferred', evidence=['gf-ya-org-lesnaya-card'],
                                    note='Этажность в OSM не указана; одноэтажная, как остальные постройки базы. Не подтверждено фото.'),
                        height=dict(value=4.2, confidence='inferred', evidence=['gf-ya-org-lesnaya-card'], note='Оценка для одноэтажной постройки.')))],
    newBuildings=[dict(id='new-gf-old-ski-lodge', template='osm-way-515838962', address='Лыжная база «Лесная» · старый деревянный дом',
                       kind='house', floors=1, height=4.2, facade='paint', eras=[2005],
                       footprint=[[-8, 2318], [8, 2318], [8, 2327], [-8, 2327]],
                       roof={'from': 1900, 'rise': 1.8, 'overhang': 0.4, 'color': '#4f7a4a'},
                       evidence=['gf-ya-org-lesnaya-2017-07', 'gf-ya-org-lesnaya-2018-09'],
                       note='Одноэтажный деревянный дом лыжной базы с зелёной крышей, снят в 2017–2018 годах. В 2005 году предположительно; контур и размеры оценочные.')],
    furniture=[dict(key='footway-82303086', road='osm-way-82303086', step=35, first=8, **{'from': 2025, 'to': 2025},
                    items=[['bench', 2.2, 0], ['bin', 2.2, 1.6], ['lamp', -1.6, 0]],
                    evidence=['gf-ya-2025-footway-1', 'gf-ya-2021-footway-1'],
                    note='Скамейки с урнами и фонари примерно через 35 м вдоль асфальтовой дорожки; точные места оценочные.')],
)
OBJECT_KINDS = {'bench', 'sign-board', 'bin', 'lamp', 'trail-barrier', 'forest-swing', 'exercise', 'outdoor-gym', 'monument'}


def main():
    src = json.loads((ROOT/'data/raw/research/gap-forest-2026-12-22/findings.json').read_text())
    evidence = []
    for e in src['evidence']:
        evidence.append(dict(id=e['id'], title=e.get('title', e['id']), url=e.get('url', ''), kind=e.get('kind', 'reference'),
                             license=e.get('license') or 'reference observation only; not redistributed',
                             status='reviewed', date=e.get('date'), notes=e.get('notes', '')))
    evidence.append(dict(id='gf-yard-rule', title='Правило реконструкции: дворовые проезды мкр В к западу от Курочкина', url='',
                         kind='inference', license='project rule', status='inferred', date=None,
                         notes='Проезды и дорожки из карты OSM 2025 года показаны в 1985 и 2005 годах, только если ведут к дому, '
                               'стоявшему в этом году (по start_date OSM). Это не наблюдение: дворы по снимкам не сверялись.'))
    ids = {e['id'] for e in evidence}

    def refs(items):
        missing = [i for i in items if i not in ids]
        if missing:
            raise KeyError('Unknown evidence: %s' % missing)
        return list(items)

    woods = {}
    main_rows = [w for w in src['woods'] if w.get('key') == 'main'] or src['woods'][:1]
    w = main_rows[0]
    for year in YEARS:
        present = year in w['eras']
        conf = w.get('confidence', 'inferred')
        if isinstance(conf, dict):
            conf = conf.get(str(year), 'inferred')
        woods[str(year)] = dict(present=present, confidence=conf, evidence=refs(w['evidence']) if w['evidence'] else ['osm-versions-2025'],
                                note='Лес между микрорайоном «В» и Октябрьским проспектом по контуру OSM 2025 года. '
                                     + ('Наличие в этом году подтверждено снимками.' if conf == 'verified' else 'Кромка в этом году оценена.'))
    new_road = next((t['points'] for t in src.get('newTrails', []) if t['key'] == 'powerline-dirt-road'), None)
    extra = []
    for x in src['woods']:
        if x.get('key') == 'main':
            continue
        row = dict(key=x['key'], eras=x['eras'], confidence=x.get('confidence', 'inferred'), evidence=refs(x['evidence']),
                   note='Молодой лес или поросль: %s. Контур оценочный.' % x.get('stand', ''))
        if x.get('points'):
            row['points'] = x['points']
        elif str(x.get('osm', '')).startswith('way '):
            row['osmWay'] = int(x['osm'].split()[1])
        else:
            continue
        if x['key'] == 'north-field-regrowth' and new_road:
            # A ~40 m power-line corridor stays open.
            row.update(corridors=[dict(points=new_road)], corridorHalfWidth=20)
        extra.append(row)
    openings = [dict(key=o['key'], eras=o['eras'], points=o['points'], kind=o.get('kind', 'clearing'),
                     evidence=refs(o.get('evidence', [])), confidence=o.get('confidence', 'inferred'), note=o.get('note', ''))
                for o in src.get('openings', []) if o.get('points')]
    trails = []
    for t in src.get('trails', []):
        if t['osmId'] in MANUAL['skipTrails']:
            continue
        t = {**t, **MANUAL['trailEdits'].get(t['osmId'], {})}
        if not t.get('evidence'):
            # No dated source: never carried back before the 2025 map.
            t = {**t, 'eras': {**{str(y): 'absent' for y in (1985, 2005)}, '2025': t['eras'].get('2025', 'absent')}}
        if all(v == 'absent' for v in t['eras'].values()):
            continue
        conf = t.get('confidence') or {}
        if isinstance(conf, str):
            conf = {str(y): conf for y in YEARS}
        trails.append(dict(osmId=t['osmId'], eras=t['eras'], width=t.get('width') or 1.5, confidence=conf,
                           evidence=refs(t.get('evidence', [])),
                           note='Лесная тропа по оси OSM %d. %s' % (t['osmId'], t.get('note', ''))))
    new = []
    for t in src.get('newTrails', []):
        if t['key'] in MANUAL['skipNew']:
            continue
        conf = t.get('confidence') or {}
        if isinstance(conf, str):
            conf = {str(y): conf for y in YEARS}
        new.append(dict(key=t['key'], points=t['points'], eras=t['eras'], width=t.get('width') or 1.2, confidence=conf,
                        evidence=refs(t.get('evidence', [])), note='Тропа по снимкам, нет в OSM. '+t.get('note', '')))
    objects = [dict(key=o['key'], kind=o['kind'], position=o['position'], eras=o['eras'], yaw=o.get('yaw', 0),
                    evidence=refs(o.get('evidence', [])), confidence=o.get('confidence', 'inferred'), note=o.get('note', ''))
               for o in src.get('objects', []) if o['kind'] in OBJECT_KINDS and o['key'] not in MANUAL['skipObjects']]
    spec = dict(note='Лес между микрорайоном «В» и старой частью карты. Создано scripts/collectors/gap_forest_2026_12_22.py из data/raw/research/gap-forest-2026-12-22/findings.json.',
                box=BOX, standNote=w.get('stand', ''), stand='mature' if 'mature' in (w.get('stand') or '') else None,
                canopy=dict(spruce=.45, height=2.1), woods=woods, extraWoods=extra, openings=openings,
                trails=trails, newTrails=new, objects=objects, youngStrip=MANUAL['youngStrip'],
                buildings=MANUAL['buildings'], newBuildings=MANUAL['newBuildings'], furniture=MANUAL['furniture'],
                photoCounts=src.get('photoCounts'))
    (ROOT/'data/overrides/gap-forest-2026-12-22.json').write_text(json.dumps(spec, ensure_ascii=False, indent=1)+'\n')
    (ROOT/'data/processed/evidence/gap-forest-2026-12-22.json').write_text(json.dumps(evidence, ensure_ascii=False, indent=1)+'\n')
    print('woods', {y: v['present'] for y, v in woods.items()}, 'openings', len(openings), 'trails', len(trails), 'new', len(new), 'objects', len(objects))


if __name__ == '__main__':
    main()
