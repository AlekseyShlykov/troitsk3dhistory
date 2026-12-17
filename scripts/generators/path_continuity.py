"""Apply separate manual route alignment, then audit year-selected path geometry.
Owner continuity is inferred; source OSM, dated periods and building dates stay
separate. No automatic creation of modern paths from older-only line IDs.
"""
import copy
import json
import math
from collections import Counter
from network_backfill import PEDESTRIAN_KINDS, _period, _samples, _seg_dist, _Grid

EV='owner-path-continuity-2026-12-11'

def apply_path_alignment(data,root):
    spec=json.loads((root/'data/overrides/path-continuity-2026-12-11.json').read_text())
    routes={r['id']:r for r in data['roads']+data['environment']['paths']}
    for c in spec['routeCorrections']:
        route=routes[c['id']]
        for year in c['years']:
            p=_period(route,year)
            if not p:raise ValueError('Missing corrected route period: '+c['id'])
            p.update(points=copy.deepcopy(c['points']),confidence='inferred',evidence=list(dict.fromkeys(p['evidence']+spec['evidence']+c['evidence'])),note=p.get('note','')+' '+c['note'])
    for c in spec.get('landmarkCorrections',[]):
        target=next(l for l in data['environment']['landmarks'] if l['id']==c['id'])
        target.update(points=copy.deepcopy(c['points']),confidence='inferred',evidence=list(dict.fromkeys(target['evidence']+spec['evidence']+['osm-versions-2025'])),note=target.get('note','')+' '+c['note'])

def audit_path_continuity(data,root):
    baseline=json.loads((root/'data/processed/evidence/path-continuity-2026-12-11.json').read_text())
    routes=data['roads']+data['environment']['paths'];removed=set(data['environment']['removed_ids'])
    selected={y:[r for r in routes if r['id'] not in removed and _period(r,y)] for y in (1985,2005,2025)}
    paths={y:[r for r in rs if r['kind'] in PEDESTRIAN_KINDS] for y,rs in selected.items()}
    def line(r,y):return _period(r,y).get('points',r['points'])
    def length(r,y):return sum(math.dist(a,b) for a,b in zip(line(r,y),line(r,y)[1:]))
    summary={str(y):dict(routes=len(selected[y]),walkingRoutes=len(paths[y]),walkingMetres=round(sum(length(r,y) for r in paths[y]),2),kinds=dict(Counter(r['kind'] for r in selected[y]))) for y in selected}
    oldids={r['id'] for r in paths[1985]};baseids=set(baseline['baselineWalkingIds']['1985']);spec=json.loads((root/'data/overrides/era-1985-paths.json').read_text());exclusions={r['id']:r['reason'] for r in spec['exclude']}
    grids={y:_Grid([(r['id'],line(r,y)) for r in paths[y]+([r for r in selected[y] if r['kind']=='cycleway'] if y==2025 else [])]) for y in (1985,2025)}
    review=root/'data/overrides/walks-1985.json'
    if review.exists():
        exclusions.update(json.loads(review.read_text())['withhold'])
    coverage=[]
    for r in paths[2005]:
        samples=_samples(line(r,2005),2);targets={}
        for year,grid in grids.items():
            ds=[min((_seg_dist(p,a,b) for _,pts in grid.near(p,6.1) for a,b in zip(pts,pts[1:])),default=1e9) for p in samples]
            targets[str(year)]=dict(within1m=round(sum(d<=1 for d in ds)/len(ds),4),within3m=round(sum(d<=3 for d in ds)/len(ds),4),within6m=round(sum(d<=6 for d in ds)/len(ds),4))
        coverage.append(dict(id=r['id'],kind=r['kind'],metres=round(length(r,2005),3),present1985=r['id'] in oldids,reason1985=exclusions.get(r['id'],'present' if r['id'] in oldids else 'separate historic corridor / physical conflict; see era_1985_paths.csv'),coverage=targets))
    result=dict(basis=baseline['basis'],summary=summary,added1985=sorted(oldids-baseids),withheld1985=[r for r in coverage if not r['present1985']],comparison=coverage,modernReview=baseline['modernReview'],note='Different line IDs are compared geometrically. Vehicle roads/cycleways are not transferred by the new pedestrian rule; exact historic widths/surfaces remain inferred.')
    (root/'reports/path-continuity-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    write_network_map(data,root,set(result['added1985']))
    print('Path continuity:',summary,'new1985 paths',len(result['added1985']))


def write_network_map(data,root,added):
    panels=[]
    removed=set(data['environment']['removed_ids'])
    routes=[r for r in data['roads']+data['environment']['paths'] if r['id'] not in removed]
    points=[q for r in routes for year in (1985,2005,2025) if (p:=_period(r,year)) for q in p.get('points',r['points'])]
    x0,x1=min(p[0] for p in points),max(p[0] for p in points)
    z0,z1=min(p[1] for p in points),max(p[1] for p in points)
    scale=min(750/(x1-x0),680/(z1-z0))
    def xy(p):return [round(20+(750-(x1-x0)*scale)/2+(p[0]-x0)*scale,2),round(65+(680-(z1-z0)*scale)/2+(z1-p[1])*scale,2)]
    for i,year in enumerate((1985,2005,2025)):
        panels.append(f'<g transform="translate({i*800},0)"><rect width="790" height="790" fill="#f5f4ed"/><text x="20" y="32" font-size="25">{year}</text>')
        for r in routes:
            p=_period(r,year)
            if not p:continue
            walk=r['kind'] in PEDESTRIAN_KINDS
            colour=('#cc632a' if year==1985 and r['id'] in added else '#28737a') if walk else '#b3b6b1'
            points=' '.join(','.join(map(str,xy(q))) for q in p.get('points',r['points']))
            panels.append(f'<polyline fill="none" stroke="{colour}" stroke-width="{1.6 if walk else 2.5}" points="{points}"/>')
        panels.append('</g>')
    svg='<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="830" viewBox="0 0 2400 830"><style>text{font-family:Arial,sans-serif;fill:#223b3b}</style>'+''.join(panels)+f'<text x="20" y="815" font-size="19">Orange: {len(added)} restored 1985 pedestrian routes. Teal: walking network. Gray: other routes. Historic continuity is inferred from owner testimony.</text></svg>'
    (root/'reports/path-continuity-map.svg').write_text(svg)
