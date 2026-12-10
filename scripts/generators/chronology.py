"""Positive building chronology shared by data audits and generated reports.

An undated contemporary footprint is not evidence of historical existence.
Runtime semantics are mirrored in src/timeline/snapshot.ts and checked against
the generated per-building audit for all three years.
"""
import copy
import csv
import json


def date_bounds(value):
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return value, value
    approximate = value.get('approximate')
    return (value.get('earliest', approximate-1 if approximate is not None else -float('inf')),
            value.get('latest', approximate+1 if approximate is not None else float('inf')))


def supported(value):
    return value and value.get('confidence') in ('verified', 'inferred') and bool(value.get('evidence'))


def state_at(building, year):
    return next((s for s in building['states'] if s['from'] <= year and (s.get('to') is None or year <= s['to'])), None)


def stage_at(building, year):
    if year not in building.get('observedPeriods', [1985, 2005, 2025]):
        return 'absent'
    demolished = date_bounds(building['demolished']['value'])
    if demolished and year >= demolished[1]:
        return 'absent'
    state = state_at(building, year)
    if state and (year >= 2025 or supported(state)) and state.get('stage') in ('construction', 'complete', 'demolished'):
        return 'absent' if state['stage'] == 'demolished' else state['stage']
    end = date_bounds(building['completed']['value'])
    observation = next((p for p in building.get('presencePeriods', []) if p['year'] == year and supported(p)), None)
    if year < 2025 and not (end and supported(building['completed'])) and not observation:
        return 'absent'
    if end and year < end[1]:
        start = date_bounds(building['started']['value'])
        return 'construction' if start and year >= start[0] and (year >= 2025 or supported(building['started'])) else 'absent'
    return 'complete'


def export_building_snapshots(data, root):
    """Keep inventories and footprint exports in step with the runtime build."""
    for year in (1985, 2005, 2025):
        selected = [b for b in data['buildings'] if stage_at(b, year) != 'absent']
        out = root/'data/generated'/str(year)
        out.mkdir(parents=True, exist_ok=True)
        (out/'inventory.json').write_text(json.dumps([dict(id=b['id'], address=b['address'], stage=stage_at(b, year), completed=b['completed'], presence=b['presence']) for b in selected], ensure_ascii=False, indent=2))
        features = []
        for b in selected:
            points = (state_at(b, year) or {}).get('geometry', b['footprint'])
            features.append(dict(type='Feature', id=b['id'], geometry=dict(type='Polygon', coordinates=[points+[points[0]]]), properties=dict(address=b['address'], confidence=b['completed']['confidence'])))
        (out/'footprints.geojson').write_text(json.dumps(dict(type='FeatureCollection', origin=data['meta']['origin'], units='local metres, east/north', year=year, features=features), ensure_ascii=False))


def apply_building_chronology(data, root):
    overrides = json.loads((root/'data/overrides/building-chronology.json').read_text())
    by_id = {b['id']: b for b in data['buildings']}
    for id, patch in overrides['buildings'].items():
        by_id[id].update(copy.deepcopy(patch))
    rows = []
    for b in data['buildings']:
        if b['presence']['value'].startswith('Historic presence inferred from completion date'):
            b['presence'] = dict(value='Historical display requires an attributed completion date or a dated positive observation. '
                                      'Unresolved historical existence is withheld, not asserted absent.',
                                 confidence='inferred' if supported(b['completed']) else 'unknown',
                                 evidence=b['completed']['evidence'] if supported(b['completed']) else [])
        for year in (1985, 2005, 2025):
            state = state_at(b, year)
            period = next((p for p in b.get('presencePeriods', []) if p['year'] == year and supported(p)), None)
            stage = stage_at(b, year)
            if year not in b.get('observedPeriods', [1985, 2005, 2025]):
                reason, evidence = 'outside-observed-periods', b['presence']['evidence']
            elif stage == 'absent' and date_bounds(b['completed']['value']) and year < date_bounds(b['completed']['value'])[1]:
                reason, evidence = 'not-completed-by-year', b['completed']['evidence']
            elif state and state.get('stage') and (year >= 2025 or supported(state)):
                reason, evidence = 'dated-state', state['evidence']
            elif period:
                reason, evidence = 'dated-observation', period['evidence']
            elif stage != 'absent' and supported(b['completed']):
                reason, evidence = 'attributed-completion', b['completed']['evidence']
            elif year == 2025:
                reason, evidence = 'contemporary-baseline', ['osm-versions-2025']
            else:
                reason, evidence = 'historical-presence-unconfirmed', []
            rows.append(dict(id=b['id'], address=b['address'], year=year, stage=stage, reason=reason,
                             evidence=evidence, completed=b['completed']['value']))
    (root/'data/processed/historical/building-presence-audit.json').write_text(json.dumps(dict(
        policy='No automatic historical presence for unknown-age contemporary footprints. '
               'Withheld unknowns are not proof of absence; dated observations do not invent construction years.',
        rows=rows), ensure_ascii=False, indent=2)+'\n')
    sources = {s['id']: s['url'] for s in data['evidence']}
    with (root/'reports/building_chronology_audit.csv').open('w', newline='') as stream:
        writer = csv.writer(stream, lineterminator='\n')
        writer.writerow(['id', 'address', 'completed', '1985', '2005', '2025', '1985_reason', '2005_reason', 'source_urls'])
        for b in data['buildings']:
            selected = [r for r in rows if r['id'] == b['id']]
            ids = sorted({id for r in selected for id in r['evidence']})
            writer.writerow([b['id'], b['address'], json.dumps(b['completed']['value']),
                             *[r['stage'] for r in selected], *[r['reason'] for r in selected[:2]],
                             ';'.join(sources[id] for id in ids if id in sources)])
    export_building_snapshots(data, root)
