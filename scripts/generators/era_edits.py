"""Late research corrections that remove a record or one of its years.

Overrides may list `eraEdits`:
  {"collection": "roads"|"fences"|"landmarks"|"objects"|"trees"|"spaces"|..., "id": str,
   "action": "remove"|"dropYears"|"periodPoints"|"copyPeriod"|"set", "fields": {..}, "years": [..], "points": [..], "note": str, "evidence": [..]}
`roads` and `buildings` live at the top level; every other collection under `environment`.
Removing a building is reserved for records proven not to exist (e.g. a phantom OSM outline).
An edit whose target is missing fails the build, so stale corrections surface.
"""
import copy


def _items(data, collection):
    if collection in ('roads', 'buildings'):
        return data[collection]
    return data['environment'][collection]


def apply_era_edits(data, edits):
    for edit in edits:
        items = _items(data, edit['collection'])
        item = next((x for x in items if x['id'] == edit['id']), None)
        if item is None:
            raise ValueError('eraEdits target missing: %s %s' % (edit['collection'], edit['id']))
        action = edit['action']
        if action == 'remove':
            items.remove(item)
        elif action == 'dropYears':
            before = len(item.get('periods', []))
            item['periods'] = [p for p in item.get('periods', []) if p['year'] not in edit['years']]
            if len(item['periods']) == before:
                raise ValueError('eraEdits dropYears changed nothing: ' + edit['id'])
            if not item['periods'] and edit['collection'] == 'roads':
                items.remove(item)
        elif action == 'periodPoints':
            for p in item['periods']:
                if p['year'] in edit['years']:
                    p['points'] = [list(q) for q in edit['points']]
                    p['note'] = (p.get('note', '') + ' ' + edit.get('note', '')).strip()
                    p['evidence'] = sorted(set(p.get('evidence', [])) | set(edit.get('evidence', [])))
        elif action == 'copyPeriod':
            # Re-add a year that an earlier automatic pass withheld, cloned from a reviewed period (`from`).
            source = next(p for p in item['periods'] if p['year'] == edit['from'])
            for year in edit['years']:
                if any(p['year'] == year for p in item['periods']):
                    raise ValueError('eraEdits copyPeriod year exists: %s %s' % (edit['id'], year))
                clone = copy.deepcopy(source)
                clone.update(year=year, confidence='inferred', note=edit.get('note', ''),
                             evidence=sorted(set(source.get('evidence', [])) | set(edit.get('evidence', []))))
                item['periods'].append(clone)
        elif action == 'set':
            item.update(edit['fields'])
            if edit.get('note'):
                item['note'] = (item.get('note', '') + ' ' + edit['note']).strip()
            if edit.get('evidence') and 'evidence' in item:
                item['evidence'] = list(dict.fromkeys(item['evidence'] + edit['evidence']))
        else:
            raise ValueError('Unknown eraEdits action ' + action)
