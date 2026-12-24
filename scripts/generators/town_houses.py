"""Дома микрорайона В, Нагорной, Текстильщиков, Камвольной фабрики и Калужского шоссе по эпохам.

Owner request 2026-12-23. The rows are data/overrides/mkr-v-fabrika-houses-2026-12-23/<part>.json
(format: docs/facade-spec.md): `houses` are drawn by facade_spec.py, `cottages`
name one of five small-house models of src/buildings/cottage.ts, `garageRows`
are long sheds with a gate per bay, `drop` leaves out mapped sheds that nobody
sees from a street. Everything is `inferred`; photographs and
panoramas were viewed for comparison only.
"""
import json
import math

from era_parts import attr, reference_building
from facade_spec import apply_facades

FOLDERS = ('mkr-v-fabrika-houses-2026-12-23', 'institutes-houses-2026-12-24', 'gorodskaya-houses-2026-12-24')
YEARS = (1985, 2005, 2025)
COTTAGES = {'A': (1, 4.6), 'B': (1, 4.7), 'C': (2, 6.0), 'D': (2, 7.6), 'E': (1, 2.8)}
COTTAGE_NOTE = 'Одна из пяти типовых моделей по контуру дома на карте; материал, цвет и размеры оценочные.'
GARAGE_NOTE = 'Ряд по снимкам; число и цвет ворот оценочные.'


def _parts(root):
    for folder in FOLDERS:
        for p in sorted((root/'data/overrides'/folder).glob('*.json')):
            yield p.stem, json.loads(p.read_text())


def _refs(groups, row, part):
    out = []
    for ref in row.get('refs') or []:
        out += groups.get(ref, [ref])
    assert out, 'No evidence for %s in %s' % (row.get('id') or row.get('key'), part)
    return list(dict.fromkeys(out))


def _street(data, footprint):
    """Direction from the house to the nearest carriageway or lane."""
    x, z = (sum(p[i] for p in footprint)/len(footprint) for i in (0, 1))
    best = (math.inf, (0, -1))
    for r in data['roads']+data['environment']['paths']:
        if r['kind'] in ('footway', 'steps', 'path', 'cycleway', 'pedestrian'):
            continue
        for a, b in zip(r['points'], r['points'][1:]):
            dx, dz = b[0]-a[0], b[1]-a[1]
            t = max(0, min(1, ((x-a[0])*dx+(z-a[1])*dz)/((dx*dx+dz*dz) or 1)))
            q = (a[0]+dx*t-x, a[1]+dz*t-z)
            d = math.hypot(*q)
            if .5 < d < best[0]:
                best = (d, (round(q[0]/d, 3), round(q[1]/d, 3)))
    return list(best[1])


def _dated(b, eras, refs, note):
    b['background'] = False
    b['observedPeriods'] = sorted(eras)
    b['presence'] = attr(note, refs)
    b['presencePeriods'] = [{'year': y, 'confidence': 'inferred', 'evidence': refs, 'note': note} for y in sorted(eras) if y < 2025]


def _look(row, year):
    def of(value):
        if isinstance(value, dict):
            keys = sorted(int(k) for k in value)
            return value[str(next((k for k in keys if k >= year), keys[-1]))]
        return value
    return {'wall': of(row['wall']), 'roof': of(row['roof']), 'trim': of(row.get('trim', '#e6e3da'))}


def _cottage(data, by, row, refs):
    eras = row.get('eras', [2025])
    note = (row.get('note', '')+' '+COTTAGE_NOTE).strip()
    floors, height = COTTAGES[row['model']]
    if row['id'] not in by:
        b = reference_building(row['id'], row.get('address', 'Частный дом'), row['footprint'], 'house', floors, height, eras, note, refs, {})
        data['buildings'].append(b)
        by[b['id']] = b
    b = by[row['id']]
    if row.get('footprint'):
        b['footprint'] = row['footprint']
    if row.get('address'):
        b['address'] = row['address']
    _dated(b, eras, refs, note)
    b['floors'], b['height'] = attr(floors, refs, note), attr(height, refs, note)
    looks, last = {}, None
    for y in sorted(eras, reverse=True):
        look = _look(row, y)
        if look != last:
            looks[str(y)] = last = look
    b['cottage'] = attr({'model': row['model'], 'looks': dict(sorted(looks.items())), 'street': _street(data, b['footprint'])}, refs, note)
    for key in ('eraModel', 'lowRise', 'appearance', 'architecture', 'pitchedRoof', 'finishPeriods', 'entrances', 'entranceDesign'):
        b.pop(key, None)


def _garages(part, row):
    """A garage row as a house row of facade_spec: one long shed with evenly spaced gates."""
    (x, z), (x1, z1), depth = row['from'], row['to'], row.get('depth', 6)
    L = math.dist((x, z), (x1, z1))
    ux, uz = (x1-x)/L, (z1-z)/L
    ring = [[x, z], [x1, z1], [round(x1-uz*depth, 2), round(z1+ux*depth, 2)], [round(x-uz*depth, 2), round(z+ux*depth, 2)]]
    H, bay = row.get('height', 2.5), row.get('bay', 3.4)
    n = max(1, round(L/bay))
    paint = lambda c: c if isinstance(c, (list, dict)) else ['paint', c]
    door, wall = row['door'], row['wall']
    doors = door if isinstance(door, list) and isinstance(door[0], str) and door[0].startswith('#') else [door]
    gates = []
    for k, colour in enumerate(doors):  # several colours take turns along the row
        at = [round(L*(i+.5)/n, 2) for i in range(k, n, len(doors))]
        if at:
            gates.append({'at': at, 'w': round(min(2.7, L/n-.45), 2), 'h': round(min(2.15, H-.3), 2), 'color': paint(colour)})
    return {'id': 'mv-%s-garages-%s' % (part, row['key']), 'address': row.get('address', 'Гаражи'), 'footprint': ring, 'kind': 'garage',
            'floors': 1, 'height': H, 'eras': row['eras'], 'wall': wall if isinstance(wall, (list, dict)) else ['paint', wall],
            'base': ['concrete', '#8b8a84'], 'baseHeight': .15, 'parapet': {'h': .12, 'd': .16, 'color': paint(row.get('roof', '#6f6a62'))},
            'edges': {'0': {'doors': gates}}, 'note': (row.get('note', '')+' '+GARAGE_NOTE).strip()}


def _records(b):
    """Municipal records of a house. A facade read from photographs must not replace them."""
    doors = b.get('entrances')
    cards = doors if doors and doors['value'] and 'yandex-entrance-cards-2026' in doors['evidence'] else None
    return {'cards': cards, **{k: b.get(k) for k in ('floors', 'completed', 'stairwells')}}


def _restore(b, old):
    for key in ('floors', 'completed', 'stairwells'):
        kept, now = old[key], b.get(key)
        if kept and kept['confidence'] == 'verified' and (not now or now['value'] == kept['value']):
            b[key] = kept
    if old['cards']:
        # The doors themselves are details of the facade; the numbers and points stay on record.
        b['entranceCards'] = old['cards']


def apply_town_houses(data, root):
    """After the houses of the academic quarter. Returns porch aprons for quarter_site.py."""
    by = {b['id']: b for b in data['buildings']}
    aprons, seen, count = [], {}, dict(houses=0, cottages=0, garages=0)
    for part, spec in _parts(root):
        groups = spec.get('refs', {})
        rows = list(spec.get('houses', []))
        refs = {id(r): _refs(groups, r, part) for r in rows}
        for g in spec.get('garageRows', []):
            row = _garages(part, g)
            refs[id(row)] = _refs(groups, g, part)
            rows.append(row)
            count['garages'] += 1
        for r in rows+spec.get('cottages', []):
            assert r['id'] not in seen, '%s is described in %s and %s' % (r['id'], seen[r['id']], part)
            seen[r['id']] = part
        records = {r['id']: _records(by[r['id']]) for r in rows if r['id'] in by}
        aprons += apply_facades(data, rows, lambda r: refs[id(r)])
        by.update((b['id'], b) for b in data['buildings'])
        for i, old in records.items():
            _restore(by[i], old)
        for row in spec.get('cottages', []):
            _cottage(data, by, row, _refs(groups, row, part))
        count['houses'] += len(spec.get('houses', []))
        count['cottages'] += len(spec.get('cottages', []))
        gone = set(spec.get('drop', []))
        assert gone <= set(by) and not gone & set(seen), '%s drops unknown or described houses' % part
        if gone:
            data['buildings'][:] = [b for b in data['buildings'] if b['id'] not in gone]
            for i in gone:
                del by[i]
            count['dropped'] = count.get('dropped', 0)+len(gone)
    print('Town houses:', count)
    return aprons
