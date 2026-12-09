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
    'osm-way-137960414': (2, 'two-storey beige-sided house with gable roof (2010 view)'),
    'osm-way-517920523': (1, 'single-storey garage row behind the fence'),
    'osm-way-517920524': (1, 'single-storey garage row behind the fence'),
    'osm-way-1266064041': (1, 'single-storey service building (far view only)'),
    'osm-way-693746228': (1, 'parking-lot booth/sheds'),
    # Kaluzhskoe strip (2026-12-09 review)
    'osm-way-44104600': (6, 'very tall IFVD press hall, about six storeys high'),
    'osm-way-47450230': (2, 'two-storey yellow IFVD hall behind trees'),
    'osm-way-47463163': (1, 'single-storey fast-food restaurant'),
    'osm-way-47463165': (1, 'single-storey service building behind a PO-2 fence'),
    'osm-way-144331945': (1, 'single-storey filling-station shop'),
    'osm-way-145210738': (2, 'two-storey yellow IFVD hall'),
    'osm-way-214639050': (1, 'low building behind the IZMIRAN fence'),
    'osm-way-214639053': (1, 'single-storey IZMIRAN gatehouse with green roof'),
    'osm-way-214639056': (1, 'single-storey IZMIRAN gatehouse'),
    'osm-way-214639060': (3, 'three-storey brick IZMIRAN building behind trees (2010)'),
    'osm-way-214639064': (1, 'low buildings behind a PO-2 fence (2010)'),
    'osm-way-269193517': (3, 'three-storey yellow brick IFVD block'),
    'osm-way-400677176': (1, 'filling-station canopy'),
    'osm-way-503252563': (3, 'two storeys plus attic, townhouse with green roof (2012)'),
    'osm-way-602891299': (2, 'grey IFVD industrial hall'),
    'osm-way-602891302': (2, 'grey IFVD industrial hall'),
    'osm-way-602891303': (2, 'grey IFVD industrial hall'),
    'osm-way-602891305': (2, 'grey IFVD industrial hall (2010)'),
    'osm-way-1282735600': (1, 'single-storey gate pavilion'),
    'osm-way-1283128890': (1, 'single-storey IZMIRAN gatehouse'),
    'osm-way-138114946': (9, 'nine window rows above a brick base (OSM levels=5 contradicted by 2012/2024 views)'),
}
# Visible in the 2010/2012 panoramas (owner rule: 2010 stands for 2005).
SEEN_OLD = {
    'osm-way-44104636', 'osm-way-47450229', 'osm-way-137447155', 'osm-way-137447157', 'osm-way-137960410', 'osm-way-138003857',
    'osm-way-138205282', 'osm-way-138205283', 'osm-way-144276675', 'osm-way-144276894', 'osm-way-416332089', 'osm-way-416332090',
    'osm-way-416332091', 'osm-way-416332092', 'osm-way-444002026', 'osm-way-520614845', 'osm-way-520614846', 'osm-way-520811701',
    'osm-way-517920523', 'osm-way-517920524', 'osm-way-138114946',
    'osm-way-44104600', 'osm-way-47450230', 'osm-way-47463163', 'osm-way-47463165', 'osm-way-144331945', 'osm-way-145210738',
    'osm-way-214639060', 'osm-way-214639064', 'osm-way-269193517', 'osm-way-400677176', 'osm-way-503252563', 'osm-way-602891305', 'osm-way-1282735600',
}
# Not carried back: the glazed sports palace is not low-rise and its opening
# date is unresolved here.
NOT_2005 = {'osm-way-144276424', 'osm-way-1067985353'}  # sports palace; Pushkovykh 2A (open lot behind a PO-2 fence in 2012)
# Five-storey panel blocks (2025 views): tint per the photographed render.
LOW_PANEL = {'osm-way-44104635': '#e4d08e', 'osm-way-44104636': '#e4d08e', 'osm-way-44104679': '#e4d08e', 'osm-way-44104689': '#e3dccb'}
# Grey panel towers of 1989-93 (2010/2024 views): October4 loggia generator.
TOWERS = {'osm-way-44104649', 'osm-way-44104651', 'osm-way-44104652', 'osm-relation-17704099', 'osm-way-44104655'}


# Facade material and colour read from the 2025 view; 2005 colour only where
# the 2010 (else 2012) view shows a different finish. (id: facade, 2025, 2005, note)
APPEARANCE = {
    'osm-way-44104649': ('panel', '#cfd1cc', None, 'grey-white panel tower; red-brick ground-floor annex'),
    'osm-way-44104651': ('panel', '#d9dbd7', None, 'white-grey panel tower; red-brick shop annex'),
    'osm-relation-17704099': ('panel', '#d8d3c3', None, 'light beige panel with rounded bay loggias'),
    'osm-way-44104655': ('panel', '#d8d3c3', None, 'light beige panel with rounded bay loggias'),
    'osm-way-44104652': ('panel', '#cbd0d1', None, 'light blue-grey panel'),
    'osm-way-87083042': ('panel', '#dfe0da', None, 'white panel point tower'),
    'osm-way-44104685': ('brick', '#d8c8a0', None, 'sand-lime (yellow-beige) brick'),
    'osm-way-44104684': ('brick', '#d8c8a0', None, 'sand-lime (yellow-beige) brick'),
    'osm-way-44104691': ('brick', '#d8c8a0', None, 'sand-lime (yellow-beige) brick'),
    'osm-way-44104690': ('brick', '#d6c399', None, 'yellow-beige brick, grey plinth'),
    'osm-way-44104689': ('panel', '#ddd4bd', None, 'beige panel with orange loggia inserts'),
    'osm-way-44104636': ('panel', '#e6d47c', '#dedcd4', 'yellow render over panels in 2025; white-grey in 2012'),
    'osm-way-44104679': ('panel', '#e6d47c', '#dedcd4', 'yellow render over panels in 2025; white-grey in 2012'),
    'osm-way-44104635': ('panel', '#dcdcd5', None, 'white-grey panels, yellow balcony fronts'),
    'osm-way-137989347': ('brick', '#c9b493', None, 'beige brick, red plinth'),
    'osm-way-44104692': ('brick', '#d4c4a6', None, 'beige brick'),
    'osm-way-44104686': ('brick', '#d4c4a6', None, 'beige brick'),
    'osm-way-44104688': ('brick', '#d4c4a6', None, 'beige brick'),
    'osm-way-83914103': ('brick', '#d3c29d', None, 'beige brick'),
    'osm-way-83914108': ('brick', '#d3c29d', '#b9ab95', 'beige brick; greyer in 2010'),
    'osm-way-83914104': ('brick', '#d3c29d', '#b9ab95', 'beige brick; greyer in 2010'),
    'osm-way-83914109': ('brick', '#d9cba9', '#b9ab95', 'cream brick; greyer in 2010'),
    'osm-way-111620743': ('brick', '#bfb19a', None, 'grey-beige brick'),
    'osm-way-83914110': ('brick', '#c6b597', None, 'beige brick'),
    'osm-way-83914102': ('brick', '#d3c29d', None, 'beige brick'),
    'osm-way-138114951': ('paint', '#e4b4a2', None, 'salmon-pink render, white plinth, hipped roof'),
    'osm-way-83914105': ('paint', '#d8bf6e', None, 'ochre render, hipped roof'),
    'osm-way-138003855': ('paint', '#ecebe6', None, 'white render, brown hipped roof'),
    'osm-way-138003856': ('paint', '#ecebe6', None, 'white render, decorative gable'),
    'osm-way-137989346': ('paint', '#d9c26a', None, 'ochre render, decorative gable'),
    'osm-way-47450229': ('panel', '#d6d1c4', None, 'light concrete ribbon windows, brick stair towers'),
    'osm-way-144319254': ('brick', '#b8463a', None, 'red-painted brick pavilion'),
    'osm-way-416332091': ('brick', '#b4573c', None, 'red brick over grey sand-lime base'),
    'osm-way-416332092': ('brick', '#b4573c', None, 'red brick over grey sand-lime base'),
    'osm-way-515854325': ('paint', '#e9eef0', None, 'white pavilion with blue trim'),
    'osm-way-520614845': ('paint', '#9fb4c4', None, 'blue glass curtain wall'),
    'osm-way-520614846': ('brick', '#a8806a', None, 'brown brick, blue metal roof'),
    'osm-way-520811701': ('paint', '#ecebe5', None, 'white kiosk'),
    'osm-way-144276675': ('paint', '#eef0ee', '#8a4a3a', 'white render with yellow panels in 2025; dark red brick in 2012'),
    'osm-way-138205282': ('paint', '#c8692c', None, 'orange and grey cladding'),
    'osm-way-144276894': ('brick', '#d9b47c', None, 'buff brick and beige tiles, blue roof'),
    'osm-way-138205284': ('brick', '#d9b47c', None, 'brick with beige tile cladding'),
    'osm-way-138205283': ('paint', '#eceee9', None, 'white render'),
    'osm-way-416332090': ('brick', '#b9654a', None, 'red brick pavilion, red roof'),
    'osm-way-416332089': ('paint', '#efefec', None, 'white pavilion with red band'),
    'osm-way-144276424': ('paint', '#c9d0d4', None, 'glazed and silver-clad sports hall'),
    'osm-way-444002026': ('brick', '#dcc48f', None, 'yellow brick with gabled attic'),
    'osm-way-137447155': ('paint', '#ead9dc', None, 'pale pink render, hipped roof'),
    'osm-way-137447157': ('brick', '#8f5d4c', None, 'brown brick, glazed ground floor'),
    'osm-way-137960410': ('brick', '#6b4a3a', None, 'dark brick shop with brown fascia'),
    'osm-way-137960414': ('paint', '#ddd1a3', None, 'beige siding, gable roof (2010)'),
    'osm-way-138003857': ('paint', '#e8ddd0', None, 'cream render, brown roof'),
    'osm-way-144315524': ('paint', '#d86a3c', None, 'orange-render school wing'),
    'osm-way-44104657': ('paint', '#e9ecea', None, 'white shop pavilion with glazing'),
    'osm-way-138114948': ('paint', '#a9c79f', None, 'green-painted render, hipped roof'),
    'osm-way-138114952': ('brick', '#a65b45', None, 'red brick'),
    'osm-way-138114953': ('paint', '#e5d49a', None, 'yellow render'),
    'osm-way-92370796': ('paint', '#ddcfa0', None, 'beige siding, hipped roof'),
    'osm-way-137960417': ('brick', '#c4ab88', None, 'beige brick, hipped roof'),
    'osm-way-144276425': ('paint', '#eef1f2', None, 'white render with blue trim'),
    'osm-way-520811711': ('brick', '#d8c27a', None, 'yellow sand-lime brick garage'),
    'osm-way-144287601': ('brick', '#d9d0b8', None, 'sand-lime brick garage row'),
    'osm-way-83914106': ('brick', '#b8563c', None, 'red brick store with green fascia'),
}


# Hipped roofs seen on 2025/2010 views (colour, rise in metres).
ROOFS = {
    'osm-way-138114951': ('#8a8d88', 2.6), 'osm-way-83914105': ('#8a8d88', 2.6), 'osm-way-138003855': ('#6f4c3e', 2.6),
    'osm-way-138003856': ('#8a8d88', 2.4), 'osm-way-137989346': ('#8a8d88', 2.6), 'osm-way-138114948': ('#a7aaa6', 2.4),
    'osm-way-92370796': ('#8a8d88', 2.2), 'osm-way-137960417': ('#6f4c3e', 2.4), 'osm-way-137447155': ('#7d6f72', 2.0),
    'osm-way-137960414': ('#7f8784', 2.2), 'osm-way-138003857': ('#6f4c3e', 2.4), 'osm-way-144276894': ('#2f4f9a', 2.0),
    'osm-way-520614846': ('#2f4f9a', 1.8), 'osm-way-444002026': ('#7a5a48', 2.4),
}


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
    new_ids = {'osm-way-44104655'}
    for name in ('pushkovykh-2025.json', 'kaluzhskoe-2025.json'):
        f = ROOT/'data/raw/osm'/name
        if f.exists():
            new_ids |= {'osm-%s-%d' % (e['type'], e['id']) for e in json.loads(f.read_text())['elements']}
    out, log = {}, []
    for b in world['buildings']:
        if b['id'] not in new_ids or b['id'] == 'osm-relation-9604729':
            continue
        patch = {}
        fp = b['footprint']
        floors = b['floors']['value']
        if b['id'] not in FLOORS and 'building:levels' not in b['tags'] and b['kind'] not in ('apartments', 'residential'):
            area = abs(signed_area(fp))
            FLOORS[b['id']] = (1 if area < 300 else 2, 'facade hidden by trees in every view; storeys estimated from the %d m2 outline' % area)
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
        if b['id'] in APPEARANCE:
            facade, modern, old, note = APPEARANCE[b['id']]
            patch['facade'] = {'value': facade, 'confidence': 'inferred', 'evidence': [AUDIT], 'note': '2025 panorama: '+note}
            patch['architecture'] = {'value': {**(b.get('architecture') or {}).get('value', {}), 'facadeColor': modern}, 'confidence': 'inferred', 'evidence': [AUDIT], 'note': 'Wall colour sampled by eye from the 2025 panorama; shared by eras without their own observation.'}
            if old and (patch.get('presencePeriods') or b['completed']['value'] is not None):
                patch['finishPeriods'] = [{'year': 2005, 'observedYear': 2010, 'wallColor': old, 'confidence': 'inferred', 'evidence': [AUDIT], 'note': 'Finish seen in the 2010/2012 panorama (owner rule: 2010 stands for 2005); repainting date unknown.'}]
        if b['id'] in ROOFS:
            colour, rise = ROOFS[b['id']]
            roof = {'from': 1985, 'rise': rise, 'overhang': .45, 'color': colour}
            if len(fp) != 4:
                corners, error = rectangle_corners(fp)
                roof['corners'] = corners if error < 2.5 else None
            if roof.get('corners', 1) is not None:
                patch['pitchedRoof'] = {'value': {k: v for k, v in roof.items() if v is not None}, 'confidence': 'inferred', 'evidence': [AUDIT],
                                        'note': 'Hipped roof seen in the 2025/2010 panorama; rise and overhang estimated, decorative gables omitted.'}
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
