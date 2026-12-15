"""Apply generated walk extensions (data/overrides/path-connectors-2026-12-15.json).
Each extension appends one point to the year's route geometry and is recorded in
period['connector'] so that the generator can recompute from the original lines."""
import copy
import json


def apply_path_connectors(data, root):
    spec_path = root/'data/overrides/path-connectors-2026-12-15.json'
    if not spec_path.exists():
        return
    spec = json.loads(spec_path.read_text())
    routes = {r['id']: r for r in data['roads']+data['environment']['paths']}
    for e in spec['extensions']:
        route = routes.get(e['id'])
        period = next((p for p in (route or {}).get('periods', []) if p['year'] == e['year']), None)
        if period is None:
            # A later research edit removed this year; regenerate the connectors.
            print('stale path connector skipped: %s %s' % (e['id'], e['year']))
            continue
        pts = copy.deepcopy(period.get('points', route['points']))
        if e['end'] == 'start':
            pts.insert(0, e['point'])
        else:
            pts.append(e['point'])
        period['points'] = pts
        period.setdefault('connector', []).append({'end': e['end'], 'target': e['target']})
        period['evidence'] = list(dict.fromkeys(period['evidence']+[spec['evidence']]))
