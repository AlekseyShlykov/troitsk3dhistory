"""Pushkovykh extension: storeys, 2005 presence and reuse of existing models.

Inputs: a first build of public/data/world.json and the extension extract.
Decisions come from a 2026-12-08 review of 2025 and 2010/2012 Yandex
panoramas (reference viewing only; nothing redistributed) and the owner's
rules (2010 stands for 2005; low buildings of 2025 also stood in 2005).
Existing models are reused before anything new is authored:
  * five-storey panel blocks -> adapted low-panel asset (input-render-low-panel)
  * 12-17-storey panel towers -> shared October4 tower generator
Footprints are never edited; corner indices pick the rectangle that the OSM
outline approximates. Entrance doors are inferred on the face seen with doors
in the 2025 panorama and spaced evenly (not surveyed).
Writes data/overrides/pushkovykh-models.json; rebuild afterwards.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AUDIT = 'pushkovykh-panorama-audit-2026'
REUSE = 'pushkovykh-model-reuse-2026'
OWNER = 'owner-2005-low-rise-2026'
O = (37.2921, 55.4686)
R = 6378137*math.pi/180
C = R*math.cos(math.radians(O[1]))

# Storeys read from 2025 panoramas for outlines without building:levels
# (the build default of five is procedural) plus one OSM correction.
FLOORS = {
    'osm-way-137447155': (1, 'single-storey pink rendered building with gable porch'),
    'osm-way-137447157': (2, 'two-storey brick office with glazed ground floor'),
    'osm-way-137960410': (1, 'single-storey shop pavilion with brown fascia'),
    'osm-way-138003857': (2, 'two storeys plus attic gable, rendered'),
    'osm-way-138205282': (2, 'two-storey office with orange cladding (2024); gabled block in 2012'),
    'osm-way-138205283': (2, 'two-storey white rendered office'),
    'osm-way-138205284': (2, 'two storeys, brick and beige cladding'),
    'osm-way-144276424': (3, 'large sports hall, about three storeys high, glazed'),
    'osm-way-144276675': (2, 'two-storey kindergarten, white with yellow panels (2024); brick in 2012'),
    'osm-way-144276894': (2, 'brick office, blue roof; two-storey glazed corner in 2025'),
    'osm-way-144315524': (2, 'low orange school building behind the gate'),
    'osm-way-144319254': (1, 'single-storey red brick shop/pharmacy'),
    'osm-way-144319267': (1, 'small single-storey kiosk'),
    'osm-way-416332089': (1, 'single-storey shop pavilion with red roof'),
    'osm-way-416332090': (1, 'single-storey shop pavilion with red roof'),
    'osm-way-416332091': (2, 'tall windowless brick box, about two storeys'),
    'osm-way-416332092': (2, 'tall windowless brick box, about two storeys'),
    'osm-way-444002026': (2, 'two storeys with gabled attic, yellow brick'),
    'osm-way-515854325': (1, 'single-storey white/blue pavilion'),
    'osm-way-520614845': (3, 'three-storey glazed office block'),
    'osm-way-520614846': (1, 'single-storey brick building, blue roof'),
    'osm-way-520811701': (1, 'single-storey white kiosk'),
    'osm-way-138114946': (9, 'nine window rows above a brick base (OSM levels=5 contradicted by 2012/2024 views)'),
}
# Visible in the 2010/2012 panoramas (owner rule: 2010 stands for 2005).
SEEN_OLD = {
    'osm-way-44104636', 'osm-way-47450229', 'osm-way-137447155', 'osm-way-137447157', 'osm-way-137960410', 'osm-way-138003857',
    'osm-way-138205282', 'osm-way-138205283', 'osm-way-144276675', 'osm-way-144276894', 'osm-way-416332089', 'osm-way-416332090',
    'osm-way-416332091', 'osm-way-416332092', 'osm-way-444002026', 'osm-way-520614845', 'osm-way-520614846', 'osm-way-520811701',
    'osm-way-517920523', 'osm-way-517920524', 'osm-way-138114946',
}
# Not carried back: the glazed sports palace is not low-rise and its opening
# date is unresolved here.
NOT_2005 = {'osm-way-144276424'}
# Five-storey panel blocks (2025 views): tint per the photographed render.
LOW_PANEL = {'osm-way-44104635': '#e4d08e', 'osm-way-44104636': '#e4d08e', 'osm-way-44104679': '#e4d08e', 'osm-way-44104689': '#e3dccb'}
# Grey panel towers of 1989-93 (2010/2024 views): October4 loggia generator.
TOWERS = {'osm-way-44104649', 'osm-way-44104651', 'osm-way-44104652', 'osm-relation-17704099', 'osm-way-44104655'}


def local(lon, lat):
    return ((lon-O[0])*C, (lat-O[1])*R)


def signed_area(fp):
    return sum(fp[i][0]*fp[(i+1) % len(fp)][1]-fp[(i+1) % len(fp)][0]*fp[i][1] for i in range(len(fp)))/2


def rectangle_corners(fp):
    """Indices of the four outline vertices nearest the minimum-area bounding rectangle."""
    best = None
    for i in range(len(fp)):
        a, c = fp[i], fp[(i+1) % len(fp)]
        L = math.hypot(c[0]-a[0], c[1]-a[1])
        if L < 1:
            continue
        ux, uz = (c[0]-a[0])/L, (c[1]-a[1])/L
        s = [p[0]*ux+p[1]*uz for p in fp]
        d = [-p[0]*uz+p[1]*ux for p in fp]
        area = (max(s)-min(s))*(max(d)-min(d))
        if best is None or area < best[0]:
            best = (area, ux, uz, min(s), max(s), min(d), max(d))
    _, ux, uz, s0, s1, d0, d1 = best
    rect = [(s*ux-d*uz, s*uz+d*ux) for s, d in [(s0, d0), (s1, d0), (s1, d1), (s0, d1)]]
    picks = [min(range(len(fp)), key=lambda i: math.hypot(fp[i][0]-q[0], fp[i][1]-q[1])) for q in rect]
    error = max(math.hypot(fp[i][0]-q[0], fp[i][1]-q[1]) for i, q in zip(picks, rect))
    return sorted(picks), error


def main():
    world = json.loads((ROOT/'public/data/world.json').read_text())
    index = {x['id']: x for x in json.loads((ROOT.parent/'audit/push_index.json').read_text())} if (ROOT.parent/'audit/push_index.json').exists() else {}
    cameras = json.loads((ROOT/'data/processed/evidence/pushkovykh-cameras.json').read_text()) if (ROOT/'data/processed/evidence/pushkovykh-cameras.json').exists() else {}
    for k, v in index.items():
        if v.get('2025') and 'point' in v['2025']:
            cameras[k] = v['2025']['point']
    raw = json.loads((ROOT/'data/raw/osm/pushkovykh-2025.json').read_text())
    new_ids = {'osm-%s-%d' % (e['type'], e['id']) for e in raw['elements']} | {'osm-way-44104655'}
    out, log = {}, []
    for b in world['buildings']:
        if b['id'] not in new_ids or b['id'] == 'osm-relation-9604729':
            continue
        patch = {}
        fp = b['footprint']
        floors = b['floors']['value']
        if b['id'] in FLOORS:
            floors, note = FLOORS[b['id']]
            pitch, extra = (2.85, 1.1) if b['kind'] in ('apartments', 'residential') else (3.4, .6)
            patch['floors'] = {'value': floors, 'confidence': 'inferred', 'evidence': [AUDIT], 'note': '2026-12-08 panorama audit: '+note}
            patch['height'] = {'value': round(floors*pitch+extra, 2), 'confidence': 'inferred', 'evidence': [AUDIT], 'note': 'Derived from the audited storey count; metric height estimated.'}
        completed = b['completed']['value']
        dated = completed is not None and b['completed']['confidence'] in ('verified', 'inferred') and b['completed']['evidence']
        if not dated and b['id'] not in NOT_2005:
            if b['id'] in SEEN_OLD:
                reason, ev = 'Visible in the 2010/2012 Yandex panorama (owner rule: 2010 stands for 2005).', AUDIT
            elif floors <= 3:
                reason, ev = "Owner rule: low buildings of the 2025 map also stood in 2005; no 2010/2012 view contradicts it.", OWNER
            else:
                reason = None
            if reason:
                patch['presencePeriods'] = [{'year': 2005, 'confidence': 'inferred', 'evidence': [ev], 'note': reason}]
                patch['observedPeriods'] = [2005, 2025]
        if b['id'] in LOW_PANEL and floors == 5:
            corners, error = rectangle_corners(fp)
            assert error < 1.5, (b['id'], error)
            n = len(fp)
            ccw = signed_area(fp) > 0
            cam = local(*cameras[b['id']])
            # Long sides of the fitted quad in cyclic order: (c0,c1) / (c2,c3) or (c1,c2) / (c3,c0).
            L = lambda i, j: math.hypot(fp[j][0]-fp[i][0], fp[j][1]-fp[i][1])
            q = corners
            long_pairs = [(0, 1), (2, 3)] if L(q[0], q[1]) >= L(q[1], q[2]) else [(1, 2), (3, 0)]
            def facing(pair):
                a, c = fp[q[pair[0]]], fp[q[pair[1]]]
                m = ((a[0]+c[0])/2, (a[1]+c[1])/2)
                return math.hypot(cam[0]-m[0], cam[1]-m[1])
            front = min(long_pairs, key=facing)
            order = [q[(front[0]+k) % 4] for k in range(4)]
            a, p = fp[order[0]], fp[order[1]]
            length = math.hypot(p[0]-a[0], p[1]-a[1])
            sections = max(2, int(round(length/18/2))*2)
            fr = [(k+.5)/sections for k in range(sections)]
            dx, dz = (p[0]-a[0])/length, (p[1]-a[1])/length
            nx, nz = (dz, -dx) if ccw else (-dz, dx)
            patch['lowPanelAsset'] = {'value': {'id': 'input-render-low-panel', 'from': 2025, 'sections': sections, 'corners': order,
                                                'stairFractions': [round(f, 6) for f in fr], 'tint': LOW_PANEL[b['id']]},
                                      'confidence': 'inferred', 'evidence': [AUDIT, REUSE],
                                      'note': 'Reused adapted five-storey panel model; rectangle fitted to the OSM outline (max corner offset %.2f m).' % error}
            patch['entrances'] = {'value': [{'position': [round(a[0]+dx*length*f, 3), round(a[1]+dz*length*f, 3)], 'normal': [round(nx, 6), round(nz, 6)], 'label': str(k+1)} for k, f in enumerate(fr)],
                                  'confidence': 'inferred', 'evidence': [AUDIT, REUSE],
                                  'note': 'Doors on the face seen with entrances in the 2025 panorama, evenly spaced; positions not surveyed.'}
            log.append((b['address'], floors, 'low-panel', sections, round(length, 1)))
        elif b['id'] in TOWERS:
            lengths = [math.hypot(fp[(i+1) % len(fp)][0]-fp[i][0], fp[(i+1) % len(fp)][1]-fp[i][1]) for i in range(len(fp))]
            edges = [i for i, l in enumerate(lengths) if l >= .45*max(lengths) and l >= 12]
            patch['towerDetail'] = {'value': {'from': 2025, 'basis': 'october4', 'loggias': {'edges': edges, 'bays': 5, 'openShare': .15, 'woodShare': .2}},
                                    'confidence': 'inferred', 'evidence': [AUDIT, REUSE],
                                    'note': 'Shared October4 tower generator reused for a grey panel tower of 1989-93; loggia faces = long outline edges, bays inferred.'}
            log.append((b['address'], floors, 'tower', edges))
        if patch:
            out[b['id']] = patch
    (ROOT/'data/overrides/pushkovykh-models.json').write_text(json.dumps({
        'note': 'Pushkovykh extension (generated by scripts/generators/pushkovykh_models.py): storeys and 2005 presence from the 2026-12-08 panorama review, and reuse of existing models. Inferred fits, not replicas or surveys. Details: reports/pushkovykh_expansion.md.',
        'buildings': out}, ensure_ascii=False, indent=1)+'\n')
    (ROOT/'data/processed/evidence/pushkovykh-cameras.json').write_text(json.dumps({k: cameras[k] for k in sorted(cameras) if k in LOW_PANEL}, indent=1)+'\n')
    for row in log:
        print(*row)
    print(len(out), 'patched;', sum('presencePeriods' in v for v in out.values()), 'carried to 2005;', sum('floors' in v for v in out.values()), 'storey fixes')


if __name__ == '__main__':
    main()
