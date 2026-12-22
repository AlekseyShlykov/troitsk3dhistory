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
MANUAL = dict(skipTrails=[], trailEdits={}, skipNew=[], skipObjects=[])
OBJECT_KINDS = {'bench', 'sign-board', 'bin', 'lamp', 'trail-barrier', 'forest-swing', 'exercise', 'outdoor-gym', 'monument'}


def main():
    src = json.loads((ROOT/'data/raw/research/gap-forest-2026-12-22/findings.json').read_text())
    evidence = []
    for e in src['evidence']:
        evidence.append(dict(id=e['id'], title=e.get('title', e['id']), url=e.get('url', ''), kind=e.get('kind', 'reference'),
                             license=e.get('license') or 'reference observation only; not redistributed',
                             status='reviewed', date=e.get('date'), notes=e.get('notes', '')))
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
    extra = [dict(key=x['key'], points=x['points']) for x in src['woods'] if x.get('points') and x.get('key') != 'main']
    openings = [dict(key=o['key'], eras=o['eras'], points=o['points'], kind=o.get('kind', 'clearing'),
                     evidence=refs(o.get('evidence', [])), confidence=o.get('confidence', 'inferred'), note=o.get('note', ''))
                for o in src.get('openings', []) if o.get('points')]
    trails = []
    for t in src.get('trails', []):
        if t['osmId'] in MANUAL['skipTrails']:
            continue
        t = {**t, **MANUAL['trailEdits'].get(t['osmId'], {})}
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
                box=BOX, standNote=w.get('stand', ''), stand='mature' if 'mature' in (w.get('stand') or '') else None, woods=woods, extraWoods=extra, openings=openings,
                trails=trails, newTrails=new, objects=objects)
    (ROOT/'data/overrides/gap-forest-2026-12-22.json').write_text(json.dumps(spec, ensure_ascii=False, indent=1)+'\n')
    (ROOT/'data/processed/evidence/gap-forest-2026-12-22.json').write_text(json.dumps(evidence, ensure_ascii=False, indent=1)+'\n')
    print('woods', {y: v['present'] for y, v in woods.items()}, 'openings', len(openings), 'trails', len(trails), 'new', len(new), 'objects', len(objects))


if __name__ == '__main__':
    main()
