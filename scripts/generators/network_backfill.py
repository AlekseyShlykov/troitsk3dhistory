"""Owner-stated 1985 path network and kerbed profiles for the Pushkovykh extension.

Owner statement 2026-12-08: footpaths and paths have not changed in principle
since 1985. Vehicle routes get an inferred1985 period (2025 geometry reused)
when, along its length,
  * at most `maxNewShare` of the samples are nearer to a building built after
    1985 than to any 1985 building (within `newRadius`),
  * no sample lies inside a building standing in 1985,
  * it is not already represented by a historical 1985 corridor
    (`dupShare` of samples within `dupDistance` of an existing 1985 route),
  * it is not a cycleway, nor excluded from 2005 (no 2005 period).
2026-12-11 owner clarification: pedestrian routes follow the2005 network;
proximity to a future house is not an exclusion. Vehicle roads retain the
older proximity rule. Only actual solid building parts and near-identical
pedestrian corridors exclude automatic walking transfers. Dated1985 geometry
and explicit exclusions still win.
Manual include/exclude lists in data/overrides/era-1985-paths.json win.
This is a presentation convention, not dated evidence for individual paths.

The extension routes also receive the same kerbed/raised-verge profile used on
the rest of the 2025 map (2025 panoramas show kerbs on all paved streets there).
"""
import copy
import json
import math

from chronology import stage_at, state_at

PAVED_SKIP = {'dirt', 'earth', 'ground', 'unpaved', 'mud', 'gravel', 'fine_gravel', 'sand', 'grass'}
PEDESTRIAN_KINDS = {'footway', 'path', 'pedestrian', 'steps', 'track', 'bridleway'}
DEFAULT_PEDESTRIAN = dict(lift=.15, kerbSides=['left', 'right'], kerbWidth=.18, kerbLift=.17, vergeWidth=1.4, vergeLift=.15, vergeBlend=2)
DEFAULT_ROAD = dict(lift=.035, kerbSides=['left', 'right'], kerbWidth=.18, kerbLift=.17, vergeWidth=2.2, vergeLift=.15, vergeBlend=2)


def _samples(points, step=4.0):
    out = []
    for a, b in zip(points, points[1:]):
        n = max(1, int(math.dist(a, b)/step))
        out += [(a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n) for k in range(n)]
    return out+[tuple(points[-1])]


def _seg_dist(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t)


def _inside(p, poly):
    r = False
    for i in range(len(poly)):
        a, c = poly[i], poly[i-1]
        if (a[1] > p[1]) != (c[1] > p[1]) and p[0] < (c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0]:
            r = not r
    return r


class _Grid:
    """Coarse spatial hash of polygons/segments for distance queries."""
    def __init__(self, items, cell=40):
        self.cell, self.map = cell, {}
        for item in items:
            xs, zs = [p[0] for p in item[1]], [p[1] for p in item[1]]
            for i in range(int(min(xs)//cell), int(max(xs)//cell)+1):
                for j in range(int(min(zs)//cell), int(max(zs)//cell)+1):
                    self.map.setdefault((i, j), []).append(item)

    def near(self, p, radius):
        seen, out = set(), []
        c = self.cell
        for i in range(int((p[0]-radius)//c), int((p[0]+radius)//c)+1):
            for j in range(int((p[1]-radius)//c), int((p[1]+radius)//c)+1):
                for item in self.map.get((i, j), []):
                    if id(item) not in seen:
                        seen.add(id(item)); out.append(item)
        return out


def _poly_dist(p, poly):
    if _inside(p, poly):
        return 0.0
    return min(_seg_dist(p, poly[i-1], poly[i]) for i in range(len(poly)))


def _period(route, year):
    return next((p for p in route.get('periods', []) if p['year'] == year and p['confidence'] in ('verified', 'inferred') and p['evidence']), None)


def _ground_solids(building,year):
    """Use the same open passage strip as runtime passageColliders, not a
    filled outline that would incorrectly block a walk through the arch."""
    fp=(state_at(building,year) or {}).get('geometry',building['footprint'])
    passage=building.get('passage',{}).get('value')
    if not passage:return [fp]
    a,b=passage['from'],passage['to'];dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz)
    def clip(sign):
        side=lambda p:sign*((p[0]-a[0])*(-dz/L)+(p[1]-a[1])*(dx/L))-passage['width']/2
        out=[]
        for p,q in zip(fp,fp[1:]+fp[:1]):
            u,v=side(p),side(q)
            if u>=0:out.append(p)
            if (u>=0)!=(v>=0):
                t=u/(u-v);out.append([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
        return out
    return [p for p in (clip(-1),clip(1)) if len(p)>=3]


def apply_extension_kerbs(data, root):
    ext = {}
    for name, source in (('pushkovykh-2025.json', 'pushkovykh-panorama-audit-2026'), ('kaluzhskoe-2025.json', 'pushkovykh-panorama-audit-2026'),
                         ('oktyabrsky-ne-2025.json', 'okt-ne-2025')):
        f = root/'data/raw/osm'/name
        if f.exists():
            ext.update({'osm-way-%d' % e['id']: source for e in json.loads(f.read_text())['elements'] if e['type'] == 'way'})
    count = 0
    for r in data['roads']+data['environment']['paths']:
        if r['id'].split('-scope-')[0] not in ext or r['kind'] in ('path', 'steps', 'cycleway', 'track', 'bridleway'):
            continue
        modern = _period(r, 2025)
        if not modern or modern.get('crossSection') or r.get('crossSection'):
            continue
        if modern.get('surface', r.get('surface')) in PAVED_SKIP:
            continue
        pedestrian = r['kind'] in ('footway', 'pedestrian')
        modern['crossSection'] = copy.deepcopy(DEFAULT_PEDESTRIAN if pedestrian else DEFAULT_ROAD)
        modern['evidence'] = list(dict.fromkeys(modern['evidence']+[ext[r['id'].split('-scope-')[0]]]))
        modern['note'] = (modern.get('note', '')+' Kerbed/raised-verge profile as on the rest of the map; 2025 panoramas show kerbs on the paved streets of the extension. Dimensions are the shared convention, not a survey.').strip()
        count += 1
    return count


def apply_era_1985_paths(data, root):
    spec = json.loads((root/'data/overrides/era-1985-paths.json').read_text())
    prm = spec['parameters']
    old, new = [], []
    for b in data['buildings']:
        s85, s25 = stage_at(b, 1985), stage_at(b, 2025)
        if s85 != 'absent':
            old.extend((b['id'],fp) for fp in _ground_solids(b,1985))
        elif s25 != 'absent':
            new.append((b['id'], b['footprint']))
    old_grid, new_grid = _Grid(old), _Grid(new)
    routes = data['roads']+data['environment']['paths']
    hist = [(r['id'], _period(r, 1985).get('points') or r['points']) for r in routes if _period(r, 1985)]
    hist_grid = _Grid(hist)
    walking_grid = _Grid([(r['id'], _period(r,1985).get('points') or r['points']) for r in routes if r['kind'] in PEDESTRIAN_KINDS and _period(r,1985)])
    exclude = {e['id'] for e in spec['exclude']}
    report = []
    for r in routes:
        pedestrian = r['kind'] in PEDESTRIAN_KINDS
        if _period(r, 1985) or not (_period(r, 2025) or pedestrian and _period(r,2005)):
            continue
        reason = None
        modern, p2005 = _period(r, 2025), _period(r, 2005)
        source = p2005 if pedestrian and p2005 else modern
        pts = source.get('points') or r['points']
        if r['id'] in exclude:
            reason = 'manual exclusion'
        elif r['kind'] == 'cycleway':
            reason = 'modern cycleway'
        elif not p2005 and r['id'] not in spec['include']:
            reason = 'not present in 2005'
        else:
            samples = _samples(pts)
            new_hits = 0
            for p in samples:
                dn = min((_poly_dist(p, poly) for _, poly in new_grid.near(p, prm['newRadius'])), default=1e9)
                if dn >= prm['newRadius']:
                    continue
                do = min((_poly_dist(p, poly) for _, poly in old_grid.near(p, dn+1)), default=1e9)
                if dn < do:
                    new_hits += 1
            # Door approaches end at a wall; only a run through a house counts.
            interior = _samples(pts,2)[1:-1] if pedestrian else samples[2:-2]
            blocked = sum(1 for p in interior if any(_poly_dist(p, poly) == 0 for _, poly in old_grid.near(p, 1))) >= 2
            duplicate_distance = prm['pedestrianDupDistance'] if pedestrian else prm['dupDistance']
            duplicate_share = prm['pedestrianDupShare'] if pedestrian else prm['dupShare']
            grid = walking_grid if pedestrian else hist_grid
            dup = sum(1 for p in samples if any(min(_seg_dist(p, a, b) for a, b in zip(line, line[1:])) < duplicate_distance for _, line in grid.near(p, duplicate_distance+1)))
            if r['id'] in spec['include']:
                reason = None
            elif blocked:
                reason = 'crosses a building standing in 1985'
            elif not pedestrian and new_hits/len(samples) > prm['maxNewShare']:
                reason = 'serves post-1985 development (%.0f%%)' % (100*new_hits/len(samples))
            elif dup/len(samples) >= duplicate_share:
                reason = 'already represented by a historical 1985 route'
        report.append((r['id'], r['kind'], reason or 'carried to 1985'))
        if reason:
            continue
        surface = source.get('surface', r.get('surface'))
        period = dict(year=1985, confidence='inferred', evidence=list(dict.fromkeys(spec['evidence']+(spec['pedestrianEvidence']+source['evidence'] if pedestrian else []))),
                      note=('Owner clarification2026-12-11:1985 pedestrian network almost matches2005. Geometry/width/surface reused from the2005 interpretation; later nearby houses do not date a path. Exact1985 details unverified.' if pedestrian else 'Owner statement: paths essentially unchanged since 1985. Geometry reused from 2025; exact 1985 alignment, width and surface unverified.'),
                      points=copy.deepcopy(pts), width=source.get('width', r['width']),
                      surface='concrete' if surface in ('paving_stones', 'sett', 'paved') else surface)
        if source.get('crossSection') or r.get('crossSection'):
            period['crossSection'] = {**copy.deepcopy(source.get('crossSection', r.get('crossSection'))), 'kerbSides': []}
        r['periods'].append(period)
    (root/'reports/era_1985_paths.csv').write_text('id,kind,decision\n'+''.join('%s,%s,%s\n' % row for row in report))
    return sum(1 for row in report if row[2] == 'carried to 1985'), len(report)


def apply_forest_2005(data, root):
    """Owner statement: woodland was larger in 2005. Every OSM-mapped 2025
    woodland without its own 2005 period gets a separate 2005 copy (forest is
    cleared, not grown, in this district over 2005-2025). Satellite-reviewed
    modern park canopy is not backdated, and the dated 2005 clearings (holes of
    the Landsat 2005 masks) stay open. 2005 buildings/routes still exclude trees."""
    clearings = [h for l in data['land'] if l['id'].startswith('woodland-2005-') for h in l.get('holes', [])]
    def box(pts):
        return (min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts))
    added = []
    for l in data['land']:
        if l['kind'] not in ('wood', 'forest') or not l['id'].startswith('osm-'):
            continue
        modern = next((p for p in l.get('periods') or [] if p['year'] == 2025), None)
        if not modern or any(p['year'] == 2005 for p in l['periods']):
            continue
        b = box(l['points'])
        holes = copy.deepcopy(l.get('holes', []))+[copy.deepcopy(h) for h in clearings if (lambda c: c[0] <= b[2] and c[2] >= b[0] and c[1] <= b[3] and c[3] >= b[1])(box(h))]
        added.append(dict(id=l['id']+'-2005', kind=l['kind'], points=copy.deepcopy(l['points']), holes=holes,
                          periods=[dict(year=2005, confidence='inferred', evidence=['owner-2005-forest-2026', 'osm-versions-2025'],
                                        note='Owner statement: more woodland in 2005 than now; the 2025 OSM woodland outline is carried back, keeping dated 2005 clearings. Exact 2005 edges unverified.')]))
    data['land'] += added
    return len(added)


def apply_forest_1985_sites(data, root, cell=8.0, buffer=30.0, near_road=70.0):
    """Owner statement 2026-12-09: in 1985 the sites of later houses along
    Октябрьский проспект were still forest. Every building on the avenue (by
    address, or within `near_road` m of its centre line) that is absent in 1985
    but stands later gets 1985 woodland over its site and yard (`buffer` m),
    except where something already stood or ran in 1985: 1985 buildings (12 m),
    1985 roads (half width + 5 m) and paths (2.5 m). Existing 1985 woodland is
    not duplicated. Cells are merged into row strips; edges are approximate."""
    import math
    from chronology import stage_at
    def seg(p, a, b):
        dx, dz = b[0]-a[0], b[1]-a[1]; t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
        return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t)
    def inside(p, poly):
        r = False
        for i in range(len(poly)):
            a, c = poly[i], poly[i-1]
            if (a[1] > p[1]) != (c[1] > p[1]) and p[0] < (c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0]:
                r = not r
        return r
    def dist_poly(p, poly):
        return 0 if inside(p, poly) else min(seg(p, poly[i-1], poly[i]) for i in range(len(poly)))
    avenue = [r['points'] for r in data['roads'] if r.get('name') == 'Октябрьский проспект']
    on_avenue = lambda c: any(seg(c, a, b) < near_road for line in avenue for a, b in zip(line, line[1:]))
    sites, old = [], []
    for b in data['buildings']:
        fp = b['footprint']; c = (sum(p[0] for p in fp)/len(fp), sum(p[1] for p in fp)/len(fp))
        if stage_at(b, 1985) != 'absent':
            old.append(fp); continue
        if b['id'].startswith('reference-') or all(stage_at(b, y) == 'absent' for y in (2005, 2025)):
            continue
        if 'Октябрьский проспект' in b.get('address', '') or on_avenue(c):
            sites.append(fp)
    if not sites:
        return 0
    # Октябрьский review 2026-12-18: NE stretch forest set back from the axis;
    # east side of the market/autobase stretch was open ground in 1984.
    review = json.loads((root/'data/overrides/oktyabrsky-2026-12-18.json').read_text())['forest1985']
    routes = []
    for r in data['roads']+data['environment']['paths']:
        for p in r.get('periods') or []:
            if p['year'] == 1985:
                width = p.get('width', r['width'])
                routes.append((max(width/2+(5 if r in data['roads'] else 2.5), review['axisClear'].get(r['id'], 0)), p.get('points') or r['points']))
    wood85 = [l for l in data['land'] if l['kind'] in ('wood', 'forest') and any(p['year'] == 1985 for p in l.get('periods') or [])]
    xs = [p[0] for fp in sites for p in fp]; zs = [p[1] for fp in sites for p in fp]
    x0, x1, z0, z1 = min(xs)-buffer, max(xs)+buffer, min(zs)-buffer, max(zs)+buffer
    def bbox(fp):
        return (min(p[0] for p in fp), min(p[1] for p in fp), max(p[0] for p in fp), max(p[1] for p in fp))
    site_boxes = [(bbox(fp), fp) for fp in sites]; old_boxes = [(bbox(fp), fp) for fp in old]
    near = lambda boxes, p, r: [fp for (a, b2, c, d), fp in boxes if a-r <= p[0] <= c+r and b2-r <= p[1] <= d+r]
    strips = []
    for k in range(int((z1-z0)/cell)+1):
        z = z0+(k+.5)*cell; run = None
        for j in range(int((x1-x0)/cell)+2):
            x = x0+(j+.5)*cell; p = (x, z)
            ok = (any(dist_poly(p, fp) < buffer for fp in near(site_boxes, p, buffer))
                  and not any(dist_poly(p, fp) < 12 for fp in near(old_boxes, p, 12))
                  and not any(seg(p, a, b) < w for w, line in routes for a, b in zip(line, line[1:]) if abs(a[0]-x) < 400 and abs(a[1]-z) < 400)
                  and not any(inside(p, l['points']) and not any(inside(p, h) for h in l.get('holes') or []) for l in wood85)
                  and not any(inside(p, poly) for poly in review['open']))
            if ok and run is None:
                run = x-cell/2
            if not ok and run is not None:
                strips.append((run, x-cell/2, z-cell/2, z+cell/2)); run = None
        if run is not None:
            strips.append((run, x1+cell, z-cell/2, z+cell/2))
    for i, (a, b, c, d) in enumerate(strips):
        data['land'].append(dict(id=f'forest-1985-oktyabrsky-{i}', kind='wood', points=[[round(a, 1), round(c, 1)], [round(b, 1), round(c, 1)], [round(b, 1), round(d, 1)], [round(a, 1), round(d, 1)]],
                                 periods=[dict(year=1985, confidence='inferred', evidence=['owner-forest-1985-oktyabrsky'],
                                               note='Owner statement: the site of a later house on Октябрьский проспект was still forest in 1985. Extent = 30 m around the later footprints minus 1985 buildings and routes; edges approximate.')]))
    return len(strips)
