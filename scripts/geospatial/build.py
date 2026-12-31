"""Rebuild static runtime JSON and GeoJSON from original OSM + durable overrides."""
import copy
import csv
import json
import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from scope import inside, clip_line

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts/generators'))
from panel_houses import apply_panel_houses
from historical_access import apply_historical_access
from era_2005_paths import apply_era_2005_paths
from street_ground import apply_street_ground
from solnechnaya_yards import apply_solnechnaya_yards
from network_backfill import apply_extension_kerbs, apply_era_1985_paths, apply_forest_2005, apply_forest_1985_sites
from path_continuity import apply_path_alignment, audit_path_continuity
from path_connectors import apply_path_connectors
from era_edits import apply_era_edits
from sun_courts import apply_sun_courts
from central_courts import apply_central_courts, apply_central_presence
from sites_21 import apply_sites, plant_sites
from district_22 import apply_facades, apply_district_sites
from forest_edge import apply_edge_buildings, apply_forest_edge
from greenery_1985 import apply_1985, apply_2005, apply_2025
from district_review import apply_district_buildings, apply_district_routes
from chronology import apply_building_chronology
from five_streets import apply_street_buildings, apply_street_routes, apply_street_environment, apply_street_clearings
from walkable_area import apply_walkable_area, apply_gates
from gap_forest import apply_gap_forest, apply_gap_buildings, apply_gap_routes
from quarter_buildings import apply_quarter_buildings
from town_houses import apply_town_houses
from river import apply_river, shape_terrain
from power_lines import apply_power_lines
from traffic_signals import apply_traffic_signals
from era_parts import face_signs
from kerbs import apply_kerbs
from institute_woods import apply_institute_woods
from quarter_site import apply_quarter_routes, apply_quarter_environment, apply_quarter_woods, apply_quarter_paint, replaced_fences
from oktyabrsky_review import apply_oktyabrsky_buildings, apply_oktyabrsky_avenue, apply_oktyabrsky_network2005, apply_oktyabrsky_environment
CONFIG = json.loads((ROOT / 'data/project.json').read_text())
ORIGIN = CONFIG['origin']


def local(lon, lat):
    r = 6378137 * math.pi / 180
    return [round((lon-ORIGIN['lon'])*r*math.cos(ORIGIN['lat']*math.pi/180), 3), round((lat-ORIGIN['lat'])*r, 3)]


def attr(value, confidence='unknown', evidence=None, note=None):
    a = dict(value=value, confidence=confidence, evidence=evidence or [])
    if note:
        a['note'] = note
    return a


def merge(base, patch):
    result = copy.deepcopy(base) if isinstance(base,dict) else {}
    for key, value in patch.items():
        result[key] = merge(result.get(key, {}), value) if isinstance(value, dict) else copy.deepcopy(value)
    return result


def segment_distance(p, a, b):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz or 1)))
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dz)


def clip_ring(points, bounds):
    """Sutherland–Hodgman clipping to the local background rectangle."""
    for axis, bound, greater in [(0,bounds[0],True),(0,bounds[2],False),(1,bounds[1],True),(1,bounds[3],False)]:
        output=[]
        if not points:break
        for a,b in zip(points,points[1:]+points[:1]):
            ia=a[axis]>=bound if greater else a[axis]<=bound
            ib=b[axis]>=bound if greater else b[axis]<=bound
            if ia:output.append(a)
            if ia!=ib:
                t=(bound-a[axis])/(b[axis]-a[axis])
                output.append([round(a[i]+t*(b[i]-a[i]),3) for i in [0,1]])
        points=output
    return points


def read_osm():
    snapshot = ROOT / 'data/raw/osm/2025.json'
    if snapshot.exists():
        content = json.loads(snapshot.read_text())
        return content['elements'], content.get('osmSnapshotDate', '2025-12-31')
    raw = ROOT / 'data/raw/osm/map.osm'
    tree = ET.parse(raw).getroot()
    nodes = {n.attrib['id']: n for n in tree.findall('node')}
    elements = []
    for w in tree.findall('way'):
        points = [nodes[n.attrib['ref']] for n in w.findall('nd') if n.attrib['ref'] in nodes]
        elements.append(dict(type='way', id=int(w.attrib['id']), tags={t.attrib['k']: t.attrib['v'] for t in w.findall('tag')}, geometry=[dict(lat=float(p.attrib['lat']), lon=float(p.attrib['lon'])) for p in points]))
    return elements, 'current extract 2026-11-27 (2025 geometry inferred)'


def building_relations(elements):
    """Join split outer ways; never silently fill unsupported inner courtyards."""
    ways={e['id']:e for e in elements if e['type']=='way'}
    result=[]
    for relation in elements:
        if relation['type']!='relation' or 'building' not in relation.get('tags',{}):continue
        members=relation.get('members',[])
        if any(m.get('role')=='inner' for m in members):raise ValueError('Building relation holes require explicit support')
        remaining=[copy.deepcopy(ways[int(m['ref'])]['geometry']) for m in members if m['type']=='way' and m.get('role')=='outer']
        if not remaining:continue
        outer=[int(m['ref']) for m in members if m['type']=='way' and m.get('role')=='outer']
        if len(remaining)>1 and all(r[0]==r[-1] for r in remaining):
            # Several closed outer rings = separate blocks of one address
            # (e.g. Oktyabrsky 15). Keep the relation id for the first block and
            # emit the others under their member way ids with the relation tags.
            result.append({**relation,'geometry':remaining[0]})
            result += [{'type':'way','id':ref,'tags':relation.get('tags',{}),'geometry':ring,'timestamp':relation.get('timestamp'),'evidence':relation.get('evidence')} for ref,ring in zip(outer[1:],remaining[1:])]
            continue
        ring=remaining.pop(0)
        while remaining:
            for i,part in enumerate(remaining):
                if ring[-1]==part[0]:ring.extend(part[1:]);break
                if ring[-1]==part[-1]:ring.extend(part[-2::-1]);break
                if ring[0]==part[-1]:ring=part[:-1]+ring;break
                if ring[0]==part[0]:ring=part[:0:-1]+ring;break
            else:raise ValueError('Disconnected building relation '+str(relation['id']))
            remaining.pop(i)
        if ring[0]!=ring[-1]:raise ValueError('Unclosed building relation '+str(relation['id']))
        result.append({**relation,'geometry':ring})
    return result


def main():
    references=ROOT/'data/processed/evidence/photo-archives.json'
    if references.exists():(ROOT/'public/data/photo-archives.json').write_text(references.read_text())
    elements, stamp = read_osm()
    supplement=ROOT/'data/raw/osm/okt-school-relation.json'
    if supplement.exists():elements+=building_relations(json.loads(supplement.read_text())['elements'])
    expansion=CONFIG.get('expansion')
    scope=[local(*p) for p in expansion['polygonWgs84']] if expansion else []
    for name in ['expansion-2025.json','yubileynaya-2025.json','yubileynaya-east-2025.json','pushkovykh-2025.json','kaluzhskoe-2025.json','oktyabrsky-ne-2025.json','kurochkina-2025.json','mkr-v-west-2025.json','mkr-v-fabrika-2025.json','institutes-2025.json','gorodskaya-2025.json']:
        extension=ROOT/'data/raw/osm'/name
        if expansion and extension.exists():
            extra=json.loads(extension.read_text())['elements']
            if name=='yubileynaya-2025.json':
                # Southern extract supplies fences/paths; new buildings in this
                # request are limited to the north frontage, not the institute.
                extra=[e for e in extra if 'building' not in e.get('tags',{}) or not e.get('geometry') or sum(p['lat'] for p in e['geometry'])/len(e['geometry'])>=55.4715]
            if name in ('pushkovykh-2025.json','kaluzhskoe-2025.json','oktyabrsky-ne-2025.json','kurochkina-2025.json','mkr-v-west-2025.json','mkr-v-fabrika-2025.json','institutes-2025.json','gorodskaya-2025.json'):
                # The bbox extract also catches the large eastern forest and the
                # industrial zone; keep landuse/natural areas whose centre lies in scope.
                def inside(q,poly):
                    r=False
                    for i in range(len(poly)):
                        a,c=poly[i],poly[i-1]
                        if (a[1]>q[1])!=(c[1]>q[1]) and q[0]<(c[0]-a[0])*(q[1]-a[1])/(c[1]-a[1])+a[0]:r=not r
                    return r
                def centre(e):
                    pts=[local(p['lon'],p['lat']) for p in e['geometry']];return (sum(x for x,_ in pts)/len(pts),sum(z for _,z in pts)/len(pts))
                area_tags=('landuse','natural','leisure')
                extra=[e for e in extra if 'building' in e.get('tags',{}) or not any(k in e.get('tags',{}) for k in area_tags) or not e.get('geometry') or inside(centre(e),scope)]
            existing={(e['type'],e['id']) for e in elements}
            elements += [e for e in extra if e['type']=='way' and (e['type'],e['id']) not in existing]
            elements += [e for e in building_relations(extra) if (e['type'],e['id']) not in existing]
    ways = [e for e in elements if e['type'] in ['way','relation'] and len(e.get('geometry', [])) > 1]
    street = [e for e in ways if e.get('tags', {}).get('name') == CONFIG['streetName']]
    if not street:
        raise SystemExit('No Solnechnaya Street in actual source data')
    lines = [[local(p['lon'], p['lat']) for p in e['geometry']] for e in street]
    all_points = [p for line in lines for p in line]
    buffer = CONFIG['bufferMetres']
    bounds = [min(p[0] for p in all_points)-buffer, min(p[1] for p in all_points)-buffer,
              max(p[0] for p in all_points)+buffer, max(p[1] for p in all_points)+buffer]
    bounds[3]=max(bounds[3],CONFIG.get('northPlayableLimit',bounds[3]))
    original_bounds=bounds[:]
    if scope:
        bounds=[min(bounds[0],min(p[0] for p in scope)),min(bounds[1],min(p[1] for p in scope)),max(bounds[2],max(p[0] for p in scope)),max(bounds[3],max(p[1] for p in scope))]
    corridors=[[local(p['lon'],p['lat']) for p in e['geometry']] for e in ways if expansion and e.get('tags',{}).get('name') in expansion['streetNames']]
    baseline=json.loads((ROOT/'data/processed/evidence/expansion-baseline.json').read_text()) if scope else {'buildingIds':[],'roadIds':[]}
    def corridor_distance(p):
        return min((segment_distance(p,a,b) for line in corridors for a,b in zip(line,line[1:])),default=float('inf'))
    def distance(p):
        return min(segment_distance(p, line[i], line[i+1]) for line in lines for i in range(len(line)-1))
    buildings, roads, land = [], [], []
    overrides = json.loads((ROOT / 'data/overrides/buildings.json').read_text())['buildings']
    extension_overrides=ROOT/'data/overrides/expansion.json'
    district=json.loads(extension_overrides.read_text()) if extension_overrides.exists() else {}
    for override_name in ['yubileynaya','entrances','pastvu','passports','context','entrance-markers','solnechnaya-series','solnechnaya-models','tower-adaptations','low-panel-models','tower-panorama-seven','era-building-finishes','sirenevy15-site','detskiy-mir','era-2005-buildings','owner-presence-2026-12-08','boulevard-objects-2026-12-08','pushkovykh-models','registry-dates-2026-12-08','central-square','sirenevy10-site','extension-facade-review-2026-12-09','pushkovykh-facades','sportivnaya-facades','three-streets-eras','path-passages-2026-12-11','central28','owner-review-2026-12-15','bathhouse','market16','school1','gymnasium5','school3','polyclinic5','kidclinic5','whitehouse3','sirenevy8','boiler8','pool17','kindergarten9','sirenevy11','kindergarten1','kindergarten4','sirenevy1-complex','central5','izmiran7']:
      frontage_file=ROOT/('data/overrides/'+override_name+'.json')
      if not frontage_file.exists():continue
      frontage=json.loads(frontage_file.read_text())
      for key,value in frontage.items():
            district[key]=district.get(key,[])+value if isinstance(value,list) else merge(district.get(key,{}),value) if isinstance(value,dict) else value

    overrides=merge(overrides,district.get('buildings',{}))
    for e in ways:
        t = e.get('tags', {})
        points = [local(p['lon'], p['lat']) for p in e['geometry']]
        c = [sum(p[i] for p in points)/len(points) for i in (0, 1)]
        id = 'osm-' + e['type'] + '-' + str(e['id'])
        original=distance(c)<=CONFIG['backgroundBufferMetres']
        expanded=bool(scope) and inside(c,scope) and (corridor_distance(c)<=expansion['corridorMetres'] or e['id'] in expansion.get('includeIds',()))
        clipped=clip_line(points,scope) if scope and 'highway' in t and not id in baseline['roadIds'] else []
        if not original and not expanded and not clipped and not ('natural' in t or 'landuse' in t):
            continue
        if 'building' in t and len(points) > 3:
            if scope and id not in baseline['buildingIds'] and not expanded:continue
            if points[0] == points[-1]:
                points = points[:-1]
            try:
                floors = int(float(t.get('building:levels', '1' if t['building'] in ['garages', 'garage', 'service', 'kiosk', 'hut', 'shed', 'roof', 'transformer_tower'] else '5')))
            except ValueError:
                floors = 5
            year = t.get('start_date', '')
            completed = int(year[:4]) if len(year) >= 4 and year[:4].isdigit() else None
            address = ', '.join(filter(None, [t.get('addr:street') or (t.get('addr:place') if t.get('addr:housenumber') else None), t.get('addr:housenumber')])) or t.get('name', 'Unidentified building')
            building = dict(id=id, osmId=e['id'], address=address, name=t.get('name'), footprint=points,
                kind=t['building'], floors=attr(floors, 'inferred' if 'building:levels' in t else 'procedural', ['osm'] if 'building:levels' in t else []),
                height=attr(float(t.get('height', str(floors*2.85+1.1)).replace(' m', '')), 'inferred' if 'height' in t else 'procedural', ['osm'] if 'height' in t else []),
                completed=attr(completed, 'inferred' if completed else 'unknown', ['osm'] if completed else []),
                started=attr(None), demolished=attr(None), series=attr(None),
                facade=attr('brick' if t.get('building:material') == 'brick' or completed and completed >= 2010 else 'panel', 'procedural'),
                presence=attr('Historic presence inferred from completion date where known; unknown chronology requires a separate dated observation.', 'inferred' if completed else 'unknown', ['osm'] if completed else []),
                states=[], tags=t, background=min(distance(c),corridor_distance(c))>190)
            if scope and id not in baseline['buildingIds'] and completed is None:
                building['observedPeriods']=[2025]
                building['presence']=attr('Only current mapped presence evidenced; older absence is unknown. Not carried into 1985/2005 without dated evidence.','unknown',['osm-versions-2025'])
            buildings.append(merge(building, overrides.get(id, {})))
        if 'highway' in t and t['highway'] not in ['steps', 'proposed', 'construction']:
            kind = t['highway']
            widths = {'secondary': 13, 'tertiary': 9, 'residential': 6, 'service': 4, 'footway': 1.8, 'path': 1.2, 'cycleway': 2, 'pedestrian': 5}
            try:
                width = float(t.get('width', str(widths.get(kind, 4))))
            except ValueError:
                width = widths.get(kind, 4)
            periods = [dict(year=2025,confidence='inferred',evidence=['osm-versions-2025'],note='Mapped in the selected 2025 OSM version; mapping is not a ground survey.')] if e.get('evidence')=='osm-versions-2025' else []
            if scope and id not in baseline['roadIds']:
                if not clipped:continue
                for i,run in enumerate(clipped):roads.append(dict(id=id if i==0 else id+'-scope-'+str(i),name=t.get('name',''),kind=kind,width=width,points=[[round(v,3) for v in p] for p in run],surface=t.get('surface'),sidewalk=t.get('sidewalk'),periods=copy.deepcopy(periods),geometryNote='Clipped to the requested coverage boundary at Yubileynaya; not a physical road end.'))
            else:roads.append(dict(id=id, name=t.get('name', ''), kind=kind, width=width, points=points, surface=t.get('surface'),sidewalk=t.get('sidewalk'),periods=periods))
        if 'landuse' in t or 'natural' in t or 'leisure' in t:
            periods = [dict(year=2025,confidence='inferred',evidence=['osm-versions-2025'])] if e.get('evidence')=='osm-versions-2025' else []
            land.append(dict(id=id, kind=t.get('landuse', t.get('natural', t.get('leisure'))), points=points,periods=periods))
    buildings.extend(copy.deepcopy(b) for id,b in overrides.items() if not id.startswith(('osm-way-','osm-relation-')))
    apply_panel_houses(buildings)
    for building in buildings:
        if 'verticalProfile' in building:
            profile=building['verticalProfile']['value']
            if len(profile['floorHeights']) != building['floors']['value'] or any(h<=0 for h in profile['floorHeights']):
                raise ValueError('Invalid floor profile: '+building['id'])
            building['height']['value']=round(sum(profile['floorHeights'])+profile['plinth']+profile['roofSlab']+profile['technicalHeight'],4)
    historical = json.loads((ROOT/'data/overrides/landscape.json').read_text())
    historical['roads']=merge(historical['roads'],district.get('roads',{}))
    for road in roads:
        if road['id'] in historical['roads']:
            patch=historical['roads'][road['id']]
            # A manual period patch augments that year's evidence, never a
            # parallel duplicate whose first entry would silently win at runtime.
            for period in patch['periods']:
                existing=next((p for p in road['periods'] if p['year']==period['year']),None)
                if existing is None:road['periods'].append(copy.deepcopy(period))
                else:existing.update(copy.deepcopy(period))
            road['geometryNote']=patch.get('geometryNote','')
    woodland = ROOT/'data/processed/geography/woodland.json'
    if woodland.exists():
        land.extend(json.loads(woodland.read_text())['polygons'])
    reviewed_canopy=ROOT/'data/processed/geography/tree-cover-review.json'
    if reviewed_canopy.exists():
        land.extend(json.loads(reviewed_canopy.read_text())['polygons'])
    large_wood=ROOT/'data/raw/osm/woodland-2025.json'
    if large_wood.exists():
        rings=json.loads(large_wood.read_text())['rings']
        clip=[-900,-1000,900,1000]
        holes=[p for r in rings['inner'] if len(p:=clip_ring(r,clip))>=3]
        for i,ring in enumerate(rings['outer']):
            points=clip_ring(ring,clip)
            if len(points)<3:continue
            land.append(dict(id='osm-relation-1639716-'+str(i),kind='wood',points=points,holes=holes,
                periods=[dict(year=2025,confidence='inferred',evidence=['osm-versions-2025'],note='Historical multipolygon including inner clearings, clipped to the local background. OSM mapped woodland, not a tree survey.')]))
    # Real street midpoint on the eastern sidewalk, facing along the street to the north.
    line = max(lines, key=len)
    middle = min(line, key=lambda p: abs(p[1]+40))
    spawn = [middle[0]+19, middle[1]]
    data = dict(meta=dict(name=CONFIG['name'], streetName=CONFIG['streetName'], origin=ORIGIN, bounds=bounds,
        spawn=spawn, heading=CONFIG['heading'], osmSnapshot=stamp, seed=CONFIG['seed'], limitations=[
            'Historical road/woodland coverage is partial. Unobserved paths are hidden, not claimed absent. See period-specific evidence.',
            'Real bare-earth FABDEM terrain (~30 m source, EGM2008), based on Copernicus 2011–2015, shared by all periods; historic earthworks and curb-scale heights unresolved. CC BY-NC-SA 4.0.',
            'Woodland boundaries are dated; forest tree positions are procedural. Manually placed photographic trees have inferred coordinates/species/heights and explicit period limits, not surveyed positions.',
            'Panoramas were viewed as references, no proprietary pixels/textures/photogrammetry are integrated. Entrances have reported counts and inferred positions; older facade finishes remain uncertain.',
            'Historical road alignments use modern OSM centre lines where visually matched to the 1984 image; widths are estimates unless tagged.',
            'Unknown-age contemporary buildings are withheld from historical snapshots unless a dated positive observation supports the selected year. Withholding does not prove absence; surviving historic outlines remain approximate.',
            'Construction stages in 1985 for houses 10 and 12 are unknown; they are omitted rather than invented.',
            '2025 geometry reconstructs historical versions of surviving current OSM way IDs; already deleted ways and unmapped features are not recovered.'
        ]), buildings=buildings, roads=roads, land=land,
        environment=json.loads((ROOT / 'data/overrides/environment.json').read_text()),
        evidence=json.loads((ROOT / 'data/processed/evidence/sources.json').read_text()))
    if scope:
        a,b,c,d=original_bounds
        data['meta']['playableAreas']=[[[a,b],[c,b],[c,d],[a,d]],scope]
        # Small authored access envelopes do not expand source collection into
        # an entire institute/campus. They keep newly separated houses reachable.
        data['meta']['playableAreas'].extend(copy.deepcopy(district.get('playableAreas',[])))
        data['meta']['coverageExpansion']=expansion
        data['meta']['vegetationBounds']=original_bounds
        data['environment']['spaces']=copy.deepcopy(district.get('spaces',[]))
        data['environment']['landmarks']=copy.deepcopy(district.get('landmarks',[]))
        # One survey frame for the paving footprint, street furniture and
        # walkable terraces. Supersede the old isolated blocks after all imports.
        plaza=json.loads((ROOT/'data/overrides/bookshop-square.json').read_text())
        data['evidence'].extend(json.loads((ROOT/'data/processed/evidence/bookshop-square.json').read_text()))
        env=data['environment']
        env['landmarks']=[l for l in env['landmarks'] if l['id'] not in plaza['replace']]
        x,z=plaza['origin']
        c,s=math.cos(plaza['yaw']),math.sin(plaza['yaw'])
        for space in env['spaces']:
            if not space['id'].startswith('bookshop-plaza-'):continue
            era=plaza['eras'][str(space['from'])]
            space.update({k:era[k] for k in ('note','confidence','evidence')})
            space['points']=[[round(x+c*u+s*v,5),round(z-s*u+c*v,5)] for u,v in plaza['outline']]
        # Edge 1 faces the road. Edge 0 is the long shop window facing the court.
        shop=next(b for b in buildings if b['id']==plaza['bookshop'])
        shop['civic']['value']['glazedEdges']=[0,1]
        shop['civic']['evidence'].extend(['bookshop-architecture-1985','plaza-day-2005','plaza-promenade'])
        data['environment']['fences']=copy.deepcopy(district.get('fences',[]))
        po2=ROOT/'data/overrides/institute-fences.json'
        if po2.exists():data['environment']['fences']+=json.loads(po2.read_text())['fences']
        schools=ROOT/'data/overrides/school-fences.json'
        if schools.exists():data['environment']['fences']+=json.loads(schools.read_text())['fences']
        # Where another fence runs along a PO-2 line (shared boundary), the solid PO-2 wins: gap the other one.
        po2_lines=[f['points'] for f in data['environment']['fences'] if f['style']=='po2']
        def near_po2(q):
            for line in po2_lines:
                for a,b in zip(line,line[1:]):
                    dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)))
                    if math.hypot(q[0]-a[0]-dx*t,q[1]-a[1]-dz*t)<1.5:return True
            return False
        for f in data['environment']['fences']:
            if f['style']=='po2':continue
            gaps=list(f.get('gaps',[]))
            for i,(a,b) in enumerate(zip(f['points'],f['points'][1:])):
                L=math.dist(a,b);run=None
                for k in range(int(L/.5)+2):
                    s_=min(L,k*.5);q=(a[0]+(b[0]-a[0])*s_/(L or 1),a[1]+(b[1]-a[1])*s_/(L or 1))
                    if near_po2(q):run=[s_,s_] if run is None else [run[0],s_]
                    elif run is not None:gaps.append({'segment':i,'start':round(max(0,run[0]-.3),2),'end':round(run[1]+.3,2)});run=None
                if run is not None:gaps.append({'segment':i,'start':round(max(0,run[0]-.3),2),'end':round(L,2)})
            if len(gaps)!=len(f.get('gaps',[])):f['gaps']=gaps
        data['environment']['sports']=copy.deepcopy(district.get('sports',[]))
        for key in ['paths','objects','trees']:
            data['environment'][key].extend(copy.deepcopy(district.get(key,[])))
        data['land'].extend(copy.deepcopy(district.get('land',[])))
    # Owner-uploaded reference photos are private; only hand-authored, dated
    # observations enter the generated world. Keep the original paths intact.
    photo_site = ROOT / 'data/overrides/local-photo-site.json'
    if photo_site.exists():
        authored = json.loads(photo_site.read_text())
        by_id = {path['id']: path for path in data['environment']['paths']}
        for patch in authored.get('pathPatches', []):
            if patch['id'] not in by_id:
                raise ValueError(f"Unknown local-photo path: {patch['id']}")
            path = by_id[patch['id']]
            periods = [period for period in path.get('periods', []) if period['year'] == 2025]
            if len(periods) != 1:
                raise ValueError(f"Expected one 2025 period: {patch['id']}")
            periods[0].update(copy.deepcopy(patch['period']))
            for key in ('width', 'points'):
                if key in patch:
                    path[key] = copy.deepcopy(patch[key])
        for key in ('paths', 'objects', 'trees'):
            data['environment'][key].extend(copy.deepcopy(authored.get(key, [])))
    # Building corrections first, so the presence audit and inventories never list a removed phantom.
    apply_era_edits(data, [e for e in district.get('eraEdits',[]) if e['collection']=='buildings'])
    if scope:apply_district_buildings(data, ROOT)
    if scope:central = apply_central_presence(data, ROOT)
    if scope:apply_oktyabrsky_buildings(data, ROOT)
    if scope:apply_street_buildings(data, ROOT)
    if scope:apply_gap_buildings(data, ROOT)
    if scope:edge = apply_edge_buildings(data, ROOT, local)
    if scope:district22 = apply_facades(data, ROOT)
    if scope:quarter = apply_quarter_buildings(data, ROOT)
    if scope:quarter[1]['aprons'] += apply_town_houses(data, ROOT)
    apply_building_chronology(data, ROOT)
    apply_historical_access(data, ROOT)
    reviewed_surfaces=ROOT/'data/overrides/era-surface-review.json'
    if reviewed_surfaces.exists():
        reviewed=json.loads(reviewed_surfaces.read_text())
        data['environment']['paths'].extend(copy.deepcopy(reviewed['paths']))
        data['environment']['trees'].extend(copy.deepcopy(reviewed.get('trees',[])))
        data['land'].extend(copy.deepcopy(reviewed['lawns']))
        for correction in reviewed.get('periodCorrections',[]):
            path=next(r for r in data['environment']['paths'] if r['id']==correction['id'])
            period=next(p for p in path['periods'] if p['year']==correction['year'])
            period.update(copy.deepcopy(correction['period']))
        for correction in reviewed.get('treeCorrections',[]):
            tree=next(t for t in data['environment']['trees'] if t['id']==correction['id'])
            tree['sourcePosition']=tree['position']
            tree.update(copy.deepcopy({k:v for k,v in correction.items() if k!='id'}))
    # Owner-stated 2005 network: applied last, after every dated/historical patch.
    apply_era_2005_paths(data, ROOT)
    apply_path_alignment(data, ROOT)
    if scope:apply_oktyabrsky_avenue(data, ROOT)
    apply_extension_kerbs(data, ROOT)
    print('1985 network backfill:', apply_era_1985_paths(data, ROOT))
    if scope:apply_oktyabrsky_network2005(data, ROOT)
    if scope:apply_street_routes(data, ROOT)
    if scope:apply_gap_routes(data, ROOT)
    reviewed = apply_quarter_routes(data, ROOT) if scope else set()
    print('2005 woodland carried back:', apply_forest_2005(data, ROOT))
    print('1985 forest on later Октябрьский sites:', apply_forest_1985_sites(data, ROOT))
    apply_street_ground(data, ROOT, reviewed)
    if scope:
        boulevard=json.loads((ROOT/'data/overrides/sirenevy-boulevard.json').read_text())
        data['evidence'].extend(json.loads((ROOT/'data/processed/evidence/sirenevy-boulevard.json').read_text()))
        for road in data['roads']+data['environment']['paths']:
            if road['id'] not in (boulevard['main'],boulevard['side'],boulevard['extension'],boulevard['round']):continue
            for period in road['periods']:
                year=str(period['year'])
                era=boulevard['eras'][year]
                if road['id']==boulevard['main']:
                    if year=='1985':
                        period['points']=copy.deepcopy(next(p for p in road['periods'] if p['year']==2005).get('points',road['points']))
                    if year=='2025':
                        period['crossSection']=copy.deepcopy(next(p for p in road['periods'] if p['year']==2005)['crossSection'])
                if road['id']==boulevard['round']:
                    if year=='2025':continue
                    period['points']=copy.deepcopy(boulevard['earlyJunction'])
                if road['id']==boulevard['side'] and year!='2025':
                    period['points']=period['points'][:-2]+copy.deepcopy(boulevard['earlyApproach'])
                narrow=road['id'] in (boulevard['side'],boulevard['round'])
                period.update(width=boulevard['widths'][year][int(narrow)],
                              surface='paving_stones' if year=='2025' else 'concrete',confidence='inferred',note=era['note'])
                period['evidence']=list(dict.fromkeys(period['evidence']+era['evidence']))
        for group in boulevard['trees']:
            for i,(x,z,h) in enumerate(group['points']):
                data['environment']['trees'].append(dict(
                    id=f"sirenevy-{group['ref']}-{i}",position=[x,z],height=h,species='birch',
                    **{'from':group['from'],'to':group['to']},confidence='inferred',evidence=[group['ref']],
                    note='Группа по снимку. Порода, высота и положение отдельных стволов оценочные.'))
        for item in data['environment']['landmarks']:
            change=boulevard['landmarks'].get(item['id'])
            if change:
                item.update({k:v for k,v in change.items() if k!='refs'})
                item['evidence'].extend(change['refs'])
    # Roadside hedges: OSM barrier=hedge (current extracts) plus the 2025 panorama review.
    hedges=[]
    seen=set()
    for name in ['expansion-current.osm','pushkovykh-current.osm','kaluzhskoe-current.osm','map.osm']:
        f=ROOT/'data/raw/osm'/name
        if not f.exists():continue
        tree=ET.parse(f).getroot();nodes={n.attrib['id']:n for n in tree.findall('node')}
        for w in tree.findall('way'):
            t={x.attrib['k']:x.attrib['v'] for x in w.findall('tag')}
            if t.get('barrier')!='hedge' or w.attrib['id'] in seen:continue
            seen.add(w.attrib['id'])
            pts=[local(float(nodes[n.attrib['ref']].attrib['lon']),float(nodes[n.attrib['ref']].attrib['lat'])) for n in w.findall('nd') if n.attrib['ref'] in nodes]
            if len(pts)<2 or scope and not inside(pts[len(pts)//2],scope):continue
            hedges.append(dict(id='osm-hedge-'+w.attrib['id'],points=[[round(x,3),round(z,3)] for x,z in pts],kind='hedge',width=1.0,height=float(t.get('height','1.1').split()[0]) if t.get('height','1.1').split()[0].replace('.','',1).isdigit() else 1.1,from_=2025))
    for h in hedges:
        h['from']=h.pop('from_');h.update(to=2025,confidence='inferred',evidence=['osm-versions-2025'],note='OSM barrier=hedge (current mapping); presence before 2025 not established.')
    review=ROOT/'data/overrides/roadside-hedges.json'
    if review.exists():hedges+=json.loads(review.read_text())['hedges']
    hedges.extend(copy.deepcopy(district.get('hedges',[])))
    data['environment']['hedges']=hedges
    data['environment']['parkingAreas'].extend(copy.deepcopy(district.get('parkingAreas',[])))
    data['environment'].setdefault('busStops',[]).extend(copy.deepcopy(district.get('busStops',[])))
    apply_era_edits(data, [e for e in district.get('eraEdits',[]) if e['collection']!='buildings'])
    if scope:apply_solnechnaya_yards(data, ROOT)
    apply_path_connectors(data, ROOT)
    if scope:apply_district_routes(data, ROOT)
    grading = apply_sun_courts(data, ROOT) if scope else {}
    if scope:apply_central_courts(data, central, grading, CONFIG["terrainProcessing"])
    if scope:apply_oktyabrsky_environment(data, ROOT)
    if scope:apply_street_environment(data, ROOT)
    if scope:apply_sites(data, ROOT)
    if scope:apply_forest_edge(data, *edge)
    if scope:apply_district_sites(data,district22)
    if scope:apply_quarter_environment(data, ROOT, quarter)
    if scope:apply_1985(data, ROOT);apply_2005(data, ROOT);apply_2025(data, ROOT)
    if scope:plant_sites(data, ROOT)
    if scope:apply_street_clearings(data, ROOT)
    if scope:apply_quarter_woods(data, ROOT)
    if scope:apply_gap_forest(data, ROOT);print('Woods of the institutes, ha:', apply_institute_woods(data, ROOT))
    audit_path_continuity(data, ROOT)
    if scope:apply_gates(data, ROOT, replaced_fences(ROOT));apply_walkable_area(data)
    paint=ROOT/'data/overrides/road-markings.json'
    if paint.exists():
        spec=json.loads(paint.read_text());data['environment']['roadMarkings']=spec['markings'];data['environment']['crossings']=spec['crossings']
    if scope:apply_quarter_paint(data, ROOT);apply_river(data, ROOT);apply_power_lines(data, ROOT);apply_traffic_signals(data, ROOT)
    if scope:print('Kerbs by the rule of hard surfaces:', apply_kerbs(data, reviewed))
    print('Mirrored signs turned:', face_signs(data))
    geo = {'type': 'FeatureCollection', 'name': 'solnechnaya-local-metres', 'origin': ORIGIN, 'features': []}
    for b in buildings:
        geo['features'].append(dict(type='Feature', id=b['id'], properties=dict(address=b['address'], floors=b['floors']['value'], completed=b['completed']['value']), geometry=dict(type='Polygon', coordinates=[b['footprint']+[b['footprint'][0]]])))
    for r in roads+data['environment']['paths']:
        geo['features'].append(dict(type='Feature', id=r['id'], properties=dict(name=r['name'], highway=r['kind'],width=r['width'],surface=r.get('surface'),periods=r.get('periods',[])), geometry=dict(type='LineString', coordinates=r['points'])))
    for folder in ['public/data', 'data/processed/geography', 'data/processed/historical']:
        (ROOT / folder).mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (ROOT / 'public/data/world.json').write_text(text)
    photos=ROOT/'data/processed/evidence/photographs.json'
    (ROOT/'public/data/photographs.json').write_text(photos.read_text())
    terrain = ROOT/'data/processed/geography'/('elevation-fabdem.json' if CONFIG.get('elevationSource')=='fabdem' else 'elevation.json')
    from terrain import condition
    processed=condition(json.loads(terrain.read_text()),buildings,{**CONFIG['terrainProcessing'], **grading})
    if scope:shape_terrain(processed, ROOT)
    (ROOT/'public/data/elevation.json').write_text(json.dumps(processed,separators=(',',':')))
    (ROOT / 'data/processed/geography/local.geojson').write_text(json.dumps(geo, ensure_ascii=False))
    with (ROOT / 'reports/building_inventory.csv').open('w') as f:
        writer = csv.writer(f,lineterminator='\n')
        writer.writerow(['id', 'address', 'floors', 'completed', 'confidence', 'background', 'evidence', 'modelHeightMetres', 'floorToFloorMetres', 'heightConfidence'])
        for b in buildings:
            writer.writerow([b['id'], b['address'], b['floors']['value'], b['completed']['value'], b['completed']['confidence'], b['background'], ';'.join(b['completed']['evidence']),b['height']['value'],';'.join(str(h) for h in b.get('verticalProfile',{}).get('value',{}).get('floorHeights',[])),b['height']['confidence']])
    print('Generated', len(buildings), 'buildings,', len(roads), 'roads/paths,', len(land), 'land polygons. Spawn:', spawn)
    for b in buildings:
        if b['address'].startswith('Солнечная'):
            print(b['id'], b['address'], b['floors']['value'], b['completed']['value'])


if __name__ == '__main__':
    main()
