"""Construction years, series and pre-demolition houses from the house registry.

Input: data/processed/evidence/house-registry-2026.json (ГИС ЖКХ passports as
republished by openaddress.ru, read 2026-12-08) plus dated Pastvu photos and
the archived Talion house list found in the same review. Only explicit
corrections are written; registry values that agree with the map are left
alone, and known registry errors are not applied (see the notes below).
Writes data/overrides/registry-dates-2026-12-08.json; rebuild afterwards.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REG = 'house-registry-2026'
TAL = 'talion-house-list-archive'
PV = 'pastvu-troitsk-dated-photos-2026'
SPORT = 'sportivnaya-osm-history-2026'


def attr(value, confidence, evidence, note):
    return {'value': value, 'confidence': confidence, 'evidence': evidence, 'note': note}


# id: (completed, started or None, completed note)
DATES = {
    'osm-way-44104649': (1990, 1989, 'Registry 1990 (Talion list 1991); Pastvu 2342046 shows the house under construction in 1989-90.'),
    'osm-way-44104651': (1989, None, 'Registry and Talion list 1989; Pastvu 1078313 caption "сдан в 1989".'),
    'osm-relation-17704099': (1990, None, 'Registry and Talion list 1990 (one registry entry covers both blocks).'),
    'osm-way-44104655': (1990, None, 'Registry and Talion list 1990 (one registry entry covers both blocks).'),
    'osm-way-44104652': (1993, None, 'Registry 1993 (Talion list 1994); visible on Pastvu 1615481 (1998).'),
    'osm-way-138114946': (2000, None, 'Registry and Talion list 2000; nine storeys, individual panel project.'),
    'osm-way-44104684': (1969, 1967, 'Registry 1969 (Talion 1968; built 1968, commissioned 1969); Pastvu 1092722 shows it under construction about 1967.'),
    'osm-way-44104636': (1968, None, 'Registry 1968.'),
    'osm-way-137989347': (1975, None, 'Registry 1975 (individual brick project).'),
    'osm-way-144276424': (2007, 2006, 'Sports palace «Квант» opened 21 June 2007 (sportcom.ru); autobase on the site on Pastvu 1078313/1095716 (1988-2000).'),
}
FLOORS = {
    'osm-way-44104649': (16, 'Registry and Talion list: 16 storeys (OSM had 17).'),
    'osm-way-138114946': (9, 'Registry: 9 storeys, 91 flats (OSM had 5).'),
}
SERIES = {
    'osm-way-44104649': 'К-7/16 (registry «к7/16»)', 'osm-way-44104651': 'К-7/16 (registry «к7/16»)',
    'osm-relation-17704099': 'II-68 (panel)', 'osm-way-44104655': 'II-68 (panel)', 'osm-way-44104652': 'II-68 (panel)',
    'osm-way-138114946': 'individual project, panel', 'osm-way-44104685': 'II-29-41/37 (brick)', 'osm-way-44104684': 'II-29-41/37 (brick)',
    'osm-way-44104691': 'II-29-41/37 (brick)', 'osm-way-44104689': '1-р303-2/64 (panel)', 'osm-way-44104679': '1-р303-2/64 (panel)',
    'osm-way-44104635': '1-515-4/м-37 (panel)', 'osm-way-44104636': 'panel (series not given)', 'osm-way-44104690': '1-447с-53 (brick)',
    'osm-way-44104692': '1-447с-7/61 (brick)', 'osm-way-137989347': 'individual brick project',
}
# Present in 1986 (Pastvu 1657273: then a kindergarten), no build year found.
PRESENT_ALL = {'osm-way-144315524': 'Pastvu 1657273 (1986) shows the building as a kindergarten; now «Солнышко», Пушковых 5. Build year not found.'}


def old_sportivnaya():
    """1-515 panel houses Sportivnaya 3 and 5 that stood until the renovation."""
    reg = json.loads((ROOT/'data/processed/evidence/house-registry-2026.json').read_text())
    ways = reg['osmHistory']['ways']
    out = {}
    for way, number, year in (('44104681', '3', 1966), ('44104660', '5', 1967)):
        fp = ways[way]['local'][:-1]
        a, p = fp[3], fp[0]
        fractions = [0.0612054, 0.3198215, 0.5918574, 0.8440761]  # same series/plan as Sportivnaya 7
        out['history-sportivnaya-%s-1-515' % number] = {
            'id': 'history-sportivnaya-%s-1-515' % number, 'osmId': int(way), 'address': 'Спортивная улица, %s (пятиэтажка 1-515, снесена)' % number,
            'footprint': fp, 'kind': 'apartments',
            'floors': attr(5, 'verified', [REG, SPORT], 'Registry: five storeys; OSM way %s v5-v6 building:levels=5.' % way),
            'height': attr(15.35, 'inferred', [REG], 'Five storeys at the 1-515 pitch used for Sportivnaya 7/9.'),
            'completed': attr(year, 'verified', [REG], 'Registry construction year of the former five-storey house (series 1-515-4/м-37).'),
            'started': attr(None, 'unknown', [], ''),
            'demolished': attr({'earliest': 2022, 'latest': 2024}, 'inferred', [SPORT], 'OSM removed the building tag on 2024-10-25 (way %s v7) during the renovation; exact demolition date unknown.' % way),
            'series': attr('1-515-4/м-37 (panel)', 'verified', [REG], 'Registry series field.'),
            'facade': attr('panel', 'verified', [REG], 'Registry: panel walls.'),
            'presence': attr('Former house on the renovation site; outline from OSM way %s version 6 (2021-01-30).' % way, 'inferred', [SPORT], ''),
            'states': [], 'tags': {'building': 'apartments', 'building:levels': '5', 'addr:street': 'Спортивная улица', 'addr:housenumber': number},
            'background': False,
            'architecture': attr({'bayWidth': 3.1, 'floorHeight': 2.81, 'facadeColor': '#d8d2c0', 'balconyEvery': 3}, 'inferred', [SPORT], 'Shared with the surviving 1-515 houses Sportivnaya 7/9; colour assumed.'),
            'stairwells': attr(4, 'inferred', [SPORT], 'Same plan as Sportivnaya 7.'),
            'entrances': attr([{'position': [round(a[0]+(p[0]-a[0])*f, 3), round(a[1]+(p[1]-a[1])*f, 3)], 'normal': [-0.758404, 0.651785], 'label': str(k+1)} for k, f in enumerate(fractions)],
                              'inferred', [SPORT], 'Doors placed as on the identical neighbouring Sportivnaya 7; not observed.'),
            'lowPanelAsset': attr({'id': 'input-render-low-panel', 'from': 2025, 'sections': 4, 'corners': [3, 0, 1, 2], 'stairFractions': fractions, 'tint': '#e7d4a9'},
                                  'inferred', [SPORT, 'input-render-low-panel-asset'], 'Same adapted five-storey panel model as Sportivnaya 7/9 (shared 2025 model convention).'),
        }
    return out


def main():
    world = {b['id']: b for b in json.loads((ROOT/'public/data/world.json').read_text())['buildings']}
    out = {}
    for bid, (completed, started, note) in DATES.items():
        patch = out.setdefault(bid, {})
        patch['completed'] = attr(completed, 'verified', [REG, TAL, PV] if bid != 'osm-way-144276424' else ['kvant-opening-2007', PV], note)
        if started:
            patch['started'] = attr(started, 'inferred', [PV] if bid != 'osm-way-144276424' else ['kvant-opening-2007'], 'Construction start inferred from the dated view/opening history.')
        # A dated record replaces the collector's 2025-only coverage gate.
        patch['observedPeriods'] = [y for y in (1985, 2005, 2025) if y >= (started or completed)]
        patch['presencePeriods'] = []
    for bid, (floors, note) in FLOORS.items():
        patch = out.setdefault(bid, {})
        patch['floors'] = attr(floors, 'verified', [REG, TAL], note)
        patch['height'] = attr(round(floors*2.85+1.1, 2), 'inferred', [REG], 'Derived from the registry storey count.')
    # All listed houses are in the extension and had no earlier series record.
    for bid, series in SERIES.items():
        out.setdefault(bid, {})['series'] = attr(series, 'verified', [REG], 'Registry series/type field.')
    for bid, note in PRESENT_ALL.items():
        out.setdefault(bid, {}).update({'observedPeriods': [1985, 2005, 2025], 'presencePeriods': [
            {'year': y, 'confidence': 'inferred', 'evidence': [PV], 'note': note} for y in (1985, 2005)]})
    out.update(old_sportivnaya())
    (ROOT/'data/overrides/registry-dates-2026-12-08.json').write_text(json.dumps({
        'note': 'House-registry review 2026-12-08 (scripts/generators/registry_dates.py): construction years, storeys and series from ГИС ЖКХ passports, the archived Talion list, dated Pastvu photos; former Sportivnaya 3/5 five-storeys from OSM history. Registry errors kept out: Pionerskaya 1 (1988 vs 1965 photo), Pushkovykh 7 (1975 vs 1949 photo), Solnechnaya 8 (2015), storeys of the 2016 monolith houses (8 incl. underground vs 6-7 seen).',
        'buildings': out}, ensure_ascii=False, indent=1)+'\n')
    print(len(out), 'records')


if __name__ == '__main__':
    main()
