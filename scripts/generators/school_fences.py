"""Green metal bar fences around every school and kindergarten (owner request
2026-12-09; same look as the observed fence at the former School 1: vertical
bars, 1.8 m, #4e7057).

Fence line, in order of preference:
  1. the OSM amenity=school/kindergarten territory polygon around the building;
  2. OSM barrier=fence ways within 30 m of the building;
  3. an estimated yard outline 10 m around the building (marked as estimated).
Gates are left where mapped routes cross or end at the line, and the line is
broken where it would pass through a building. Places that already have
observed fences (School 1, the lyceum campus) are skipped. Each fence is shown
in the eras where its building stands. Writes data/overrides/school-fences.json.
"""
import json
import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'scripts/generators'))
from chronology import stage_at  # noqa: E402

O = (37.2921, 55.4686)
R = 6378137*math.pi/180
C = R*math.cos(math.radians(O[1]))
OSM = ['map.osm', 'expansion-current.osm', 'pushkovykh-current.osm', 'kaluzhskoe-current.osm']
SKIP = {'osm-way-44104678', 'osm-way-44104634',  # School 1 and lyceum: observed fences already modelled
        'osm-way-137447155'}  # Спортивная 11: no fence in 1998–2025 views; the nearby OSM fence 1328159688 is the 2024 renovation-site hoarding
EXTRA = {'osm-way-138114952'}  # Pionerskaya 4 children's art school


def inside(p, poly):
    r = False
    for i in range(len(poly)):
        a, c = poly[i], poly[i-1]
        if (a[1] > p[1]) != (c[1] > p[1]) and p[0] < (c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0]:
            r = not r
    return r


def seg_dist(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
    return math.hypot(p[0]-a[0]-dx*t, p[1]-a[1]-dz*t)


def hull(points):
    pts = sorted(set(points))
    def cross(o, a, b):
        return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1]+up[:-1]


def osm_features():
    areas, fences, seen = [], [], set()
    for name in OSM:
        f = ROOT/'data/raw/osm'/name
        if not f.exists():
            continue
        t = ET.parse(f).getroot()
        nodes = {n.attrib['id']: n for n in t.findall('node')}
        for w in t.findall('way'):
            if w.attrib['id'] in seen:
                continue
            tg = {x.attrib['k']: x.attrib['v'] for x in w.findall('tag')}
            pts = [((float(nodes[r].attrib['lon'])-O[0])*C, (float(nodes[r].attrib['lat'])-O[1])*R) for r in (n.attrib['ref'] for n in w.findall('nd')) if r in nodes]
            if len(pts) < 2:
                continue
            if tg.get('amenity') in ('school', 'kindergarten') and 'building' not in tg and len(pts) > 3:
                seen.add(w.attrib['id']); areas.append((w.attrib['id'], pts))
            elif tg.get('barrier') == 'fence' and 'landuse' not in tg:
                seen.add(w.attrib['id']); fences.append((w.attrib['id'], pts))
    return areas, fences


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    existing = [f for f in world['environment']['fences'] if f['style'] != 'po2' and not f['id'].startswith('school-fence-')]
    buildings = world['buildings']
    routes = []
    for r in world['roads']+world['environment']['paths']:
        for p in r.get('periods') or []:
            if p['confidence'] in ('verified', 'inferred') and p['evidence']:
                routes.append((r['width'], p.get('points') or r['points']))
    areas, osm_fences = osm_features()
    out, used = [], set()
    for b in buildings:
        fp0 = b['footprint']
        c0 = (sum(p[0] for p in fp0)/len(fp0), sum(p[1] for p in fp0)/len(fp0))
        in_area = any(inside(c0, pts) for _, pts in areas)
        if (b['kind'] not in ('school', 'kindergarten') and b['id'] not in EXTRA and not (in_area and b['kind'] not in ('apartments', 'garages', 'garage'))) or b['id'] in SKIP:
            continue
        # a second building inside an already fenced OSM territory needs no fence of its own
        if any(i in used and inside(c0, pts) for i, pts in areas):
            continue
        eras = [y for y in (1985, 2005, 2025) if stage_at(b, y) != 'absent']
        if not eras:
            continue
        fp = b['footprint']
        c = (sum(p[0] for p in fp)/len(fp), sum(p[1] for p in fp)/len(fp))
        if any(min(seg_dist(c, a, q) for a, q in zip(f['points'], f['points'][1:])) < 40 for f in existing):
            continue
        lines, source = [], ''
        area = next(((i, pts) for i, pts in areas if i not in used and (inside(c, pts) or min(seg_dist(c, pts[k-1], pts[k]) for k in range(len(pts))) < 25)), None)
        if area:
            used.add(area[0]); pts = area[1]
            lines = [pts if pts[0] == pts[-1] else pts+[pts[0]]]; source = f'OSM territory way {area[0]}'
        else:
            near = [(i, pts) for i, pts in osm_fences if i not in used and min(min(seg_dist(q, a, e) for a, e in zip(pts, pts[1:])) for q in fp) < 30]
            if near:
                for i, pts in near:
                    used.add(i); lines.append(pts)
                source = 'OSM barrier=fence ways ' + ', '.join(i for i, _ in near)
            else:
                ring = hull([(p[0]+dx, p[1]+dz) for p in fp for dx, dz in ((10, 0), (-10, 0), (0, 10), (0, -10), (7, 7), (7, -7), (-7, 7), (-7, -7))])
                lines = [ring+[ring[0]]]; source = 'estimated yard outline 10 m around the building'
        for k, line in enumerate(lines):
            gaps = []
            for i, (a, q) in enumerate(zip(line, line[1:])):
                L = math.dist(a, q)
                if L < .01:
                    continue
                ux, uz = (q[0]-a[0])/L, (q[1]-a[1])/L
                for width, pts in routes:
                    half = width/2+.8
                    for e in (pts[0], pts[-1]):
                        s = (e[0]-a[0])*ux+(e[1]-a[1])*uz
                        if 0 <= s <= L and abs((e[0]-a[0])*-uz+(e[1]-a[1])*ux) < 3:
                            gaps.append([i, s-half, s+half])
                    for p0, p1 in zip(pts, pts[1:]):
                        d = (q[0]-a[0])*(p1[1]-p0[1])-(q[1]-a[1])*(p1[0]-p0[0])
                        if abs(d) < 1e-9:
                            continue
                        t = ((p0[0]-a[0])*(p1[1]-p0[1])-(p0[1]-a[1])*(p1[0]-p0[0]))/d
                        u = ((p0[0]-a[0])*(q[1]-a[1])-(p0[1]-a[1])*(q[0]-a[0]))/d
                        if 0 <= t <= 1 and 0 <= u <= 1:
                            gaps.append([i, t*L-half, t*L+half])
                # no fence through buildings
                for s in [x*.5 for x in range(int(L/.5)+1)]:
                    p = (a[0]+ux*s, a[1]+uz*s)
                    if any(inside(p, o['footprint']) for o in buildings if abs(o['footprint'][0][0]-p[0]) < 120 and abs(o['footprint'][0][1]-p[1]) < 120):
                        gaps.append([i, s-.3, s+.3])
            merged = []
            for g in sorted(gaps):
                g = [g[0], max(0, g[1]), g[2]]
                if merged and merged[-1]['segment'] == g[0] and g[1] <= merged[-1]['end']:
                    merged[-1]['end'] = round(max(merged[-1]['end'], g[2]), 2)
                else:
                    merged.append({'segment': g[0], 'start': round(g[1], 2), 'end': round(g[2], 2)})
            estimated = source.startswith('estimated')
            out.append({'id': f"school-fence-{b['id']}-{k}", 'points': [[round(x, 3), round(z, 3)] for x, z in line], 'style': 'picket', 'height': 1.8, 'color': '#4e7057',
                        'from': eras[0], 'to': 2025, 'gaps': merged, 'confidence': 'inferred', 'evidence': ['owner-school-fences-2026']+([] if estimated else ['osm-versions-2025']),
                        'note': f"Green metal bar fence around {b['address']} (owner request; same look as the observed School 1 fence). Line: {source}. Gates and dates inferred."})
        print(b['address'][:45], '|', source, '|', eras)
    (ROOT/'data/overrides/school-fences.json').write_text(json.dumps({'note': 'Metal bar fences around schools and kindergartens (scripts/generators/school_fences.py).', 'fences': out}, ensure_ascii=False, indent=1)+'\n')
    print(len(out), 'fence lines')


if __name__ == '__main__':
    main()
