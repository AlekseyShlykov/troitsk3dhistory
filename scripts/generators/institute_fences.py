"""Standard PO-2 concrete fences around the research-institute territories and
the boiler house (owner request 2026-12-09, reference photo of a PO-2 panel).

Fence lines follow the OSM territory outlines (amenity=research_institute /
landuse=industrial "Котельная"); a gate gap is left wherever a mapped road or
path crosses the outline. The fence type is the owner's statement; exact gate
positions/widths and the presence in each era are inferred.
Writes data/overrides/institute-fences.json; the build appends these fences.
"""
import json
import math
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
O = (37.2921, 55.4686)
R = 6378137*math.pi/180
C = R*math.cos(math.radians(O[1]))
TERRITORIES = {
    '138973018': 'ИЗМИРАН · Центр космических информационных технологий',
    '161888583': 'Институт спектроскопии РАН',
    '45862884': 'ИФВД РАН',
    '45855028': 'ИЗМИРАН',
    '47028373': 'Котельная',
}
SOURCES = ['map.osm', 'expansion-current.osm', 'pushkovykh-current.osm', 'kaluzhskoe-current.osm']


def outlines():
    found = {}
    for name in SOURCES:
        f = ROOT/'data/raw/osm'/name
        if not f.exists():
            continue
        t = ET.parse(f).getroot()
        nodes = {n.attrib['id']: n for n in t.findall('node')}
        for w in t.findall('way'):
            if w.attrib['id'] in TERRITORIES and w.attrib['id'] not in found:
                pts = [((float(nodes[r].attrib['lon'])-O[0])*C, (float(nodes[r].attrib['lat'])-O[1])*R) for r in (n.attrib['ref'] for n in w.findall('nd')) if r in nodes]
                if len(pts) > 3:
                    found[w.attrib['id']] = pts
    return found


def crossing(a, b, p, q):
    """Parameter t on a→b where segment p→q crosses it, or None."""
    d = (b[0]-a[0])*(q[1]-p[1])-(b[1]-a[1])*(q[0]-p[0])
    if abs(d) < 1e-9:
        return None
    t = ((p[0]-a[0])*(q[1]-p[1])-(p[1]-a[1])*(q[0]-p[0]))/d
    u = ((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/d
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    routes = []
    for r in world['roads']+world['environment']['paths']:
        for p in r.get('periods') or []:
            if p['confidence'] in ('verified', 'inferred') and p['evidence']:
                routes.append((r['width'], p.get('points') or r['points']))
    fences = []
    for wid, ring in outlines().items():
        if ring[0] != ring[-1]:
            ring = ring+[ring[0]]
        gaps = []
        for i, (a, b) in enumerate(zip(ring, ring[1:])):
            L = math.dist(a, b)
            if L < .01:
                continue
            ux, uz = (b[0]-a[0])/L, (b[1]-a[1])/L
            for width, pts in routes:
                # a route ending at the outline is a gate too
                for e in (pts[0], pts[-1]):
                    s = (e[0]-a[0])*ux+(e[1]-a[1])*uz
                    if 0 <= s <= L and abs((e[0]-a[0])*-uz+(e[1]-a[1])*ux) < 3:
                        half = width/2+1.2
                        gaps.append({'segment': i, 'start': round(max(0, s-half), 2), 'end': round(min(L, s+half), 2)})
                for p, q in zip(pts, pts[1:]):
                    t = crossing(a, b, p, q)
                    if t is None:
                        continue
                    half = width/2+1.2
                    gaps.append({'segment': i, 'start': round(max(0, t*L-half), 2), 'end': round(min(L, t*L+half), 2)})
        # merge overlapping gaps per segment
        merged = []
        for g in sorted(gaps, key=lambda g: (g['segment'], g['start'])):
            if merged and merged[-1]['segment'] == g['segment'] and g['start'] <= merged[-1]['end']:
                merged[-1]['end'] = max(merged[-1]['end'], g['end'])
            else:
                merged.append(dict(g))
        fences.append({'id': 'po2-fence-'+wid, 'points': [[round(x, 3), round(z, 3)] for x, z in ring], 'style': 'po2', 'height': 2.0, 'color': '#c9c8bf',
                       'from': 1985, 'to': 2025, 'gaps': merged, 'confidence': 'inferred', 'evidence': ['owner-po2-fences-2026', 'osm-versions-2025'],
                       'note': f'Standard PO-2 concrete fence around {TERRITORIES[wid]} (owner statement); follows the OSM territory outline, gates where mapped routes cross. Gate widths and presence in each era inferred.'})
        print(TERRITORIES[wid], len(ring)-1, 'edges', len(merged), 'gates', round(sum(math.dist(a, b) for a, b in zip(ring, ring[1:]))), 'm')
    (ROOT/'data/overrides/institute-fences.json').write_text(json.dumps({'note': 'PO-2 fences around institute territories and the boiler house (scripts/generators/institute_fences.py).', 'fences': fences}, ensure_ascii=False, indent=1)+'\n')


if __name__ == '__main__':
    main()
