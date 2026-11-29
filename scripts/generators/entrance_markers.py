"""Align individually reviewed public entrance cards to separate OSM walls.

This performs no collection. Raw displayed coordinates stay immutable and the
alignment distance is retained: a snapped marker is not a surveyed door point.
Run explicitly after adding a manually reviewed card group, then data:build.
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def align(point, polygon, manual=None):
    candidates = []
    for i, a in enumerate(polygon):
        b = polygon[(i+1) % len(polygon)]
        dx, dz = b[0]-a[0], b[1]-a[1]
        length = math.hypot(dx, dz)
        if length < .1:
            continue
        t = max(0, min(1, ((point[0]-a[0])*dx+(point[1]-a[1])*dz)/length**2))
        p = [a[0]+t*dx, a[1]+t*dz]
        candidates.append((math.dist(point, p), i, t, p, [dz/length, -dx/length]))
    if manual:
        edge, fraction = manual['edge'], manual['fraction']
        if not 0 < fraction < 1:
            raise ValueError('Manual door fraction must lie inside its wall')
        a, b = polygon[edge], polygon[(edge+1) % len(polygon)]
        dx, dz = b[0]-a[0], b[1]-a[1]; length = math.hypot(dx, dz)
        p = [a[0]+fraction*dx, a[1]+fraction*dz]
        distance, normal = math.dist(point, p), [dz/length, -dx/length]
    else:
        distance, edge, fraction, p, normal = min(candidates)
    area = sum(a[0]*polygon[(i+1) % len(polygon)][1]-polygon[(i+1) % len(polygon)][0]*a[1] for i, a in enumerate(polygon))
    if area < 0:
        normal = [-v for v in normal]
    if distance > 12 or fraction < .01 or fraction > .99:
        raise ValueError(f'Marker needs manual wall/corner review: {distance=}, {edge=}, {fraction=}')
    return dict(position=[round(v, 3) for v in p], normal=[round(v, 6) for v in normal],
                edge=edge, fraction=round(fraction, 6), alignmentMetres=round(distance, 3))


def main():
    raw = json.loads((ROOT/'data/raw/entrance-markers-2026-11-29.json').read_text())
    manual_file = ROOT/'data/overrides/entrance-marker-alignment.json'
    manual = json.loads(manual_file.read_text()) if manual_file.exists() else {}
    world = json.loads((ROOT/'public/data/world.json').read_text())
    buildings = {b['id']: b for b in world['buildings']}
    origin = world['meta']['origin']; degree = 6378137*math.pi/180
    patches, reviews = {}, []
    for group in raw['buildings']:
        b = buildings[group['building']]
        entries, markers = [], []
        for card in group['markers']:
            lon, lat = card['point']
            point = [(lon-origin['lon'])*degree*math.cos(math.radians(origin['lat'])), (lat-origin['lat'])*degree]
            choice = manual.get(b['id'], {}).get(card['label'])
            aligned = align(point, b['footprint'], choice)
            if choice:
                aligned['manualAlignmentNote'] = choice['note']
            entry = dict(position=aligned['position'], normal=aligned['normal'], label=card['label'])
            if not card['label']:
                entry['noPlate'] = True
            entries.append(entry)
            markers.append(dict(label=card['label'], sourceUrl=card['url'], **aligned))
        patches[b['id']] = dict(entrances=dict(value=entries, confidence='inferred',
            evidence=['yandex-entrance-cards-2026', 'user-entrance-continuity-2026'],
            note='Public entrance cards read manually, including grouped and unnumbered markers; individual numbering/completeness limits in entrance-card-review.json. Positions aligned to separate OSM outline. Same coordinates in every present era by user testimony. Porch dimensions/finishes unverified.'),
            entranceDesign=dict(value=dict(kind='generic', observedFrom=2025, width=1.55, depth=.05,
                doorWidth=1.05, landingHeight=0, landingDepth=.65, steps=0, tread=.28),
                confidence='inferred', evidence=['yandex-entrance-cards-2026'],
                note='Neutral shallow door frame until porch photographs are matched. No invented stairs or accessibility ramp.'))
        reviews.append(dict(building=b['id'], address=b['address'], url=group['view'], markers=markers,
                            limits=group['limits']))
    (ROOT/'data/overrides/entrance-markers.json').write_text(json.dumps(dict(buildings=patches), ensure_ascii=False, indent=2)+'\n')
    (ROOT/'data/processed/evidence/entrance-card-review.json').write_text(json.dumps(dict(
        reviewed=raw['collected'], confidence='inferred', imageryRedistributed=False, buildings=reviews,
        unresolvedBuildings=raw.get('unresolvedBuildings', [])), ensure_ascii=False, indent=2)+'\n')
    print('Aligned', sum(len(r['markers']) for r in reviews), 'reviewed cards in', len(reviews), 'buildings')


if __name__ == '__main__':
    main()
