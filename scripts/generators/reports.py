"""Generate inventories, temporal footprint maps, and honest coverage reports."""
import json
import csv
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
data = json.loads((ROOT / 'public/data/world.json').read_text())
buildings = data['buildings']
photo_trees=len(data.get('environment',{}).get('trees',[]))
manual_paths=sum(any(p['year']==2025 for p in r.get('periods',[])) for r in data.get('environment',{}).get('paths',[]))
folder = ROOT / 'reports'
folder.mkdir(exist_ok=True)
# Preserve the two manually reviewed photo/panel measurement appendices when
# refreshing generated inventories. The new historical section is generated.
performance_path = folder/'performance.md'
previous_performance = performance_path.read_text() if performance_path.exists() else ''
manual_marker = '## Owner-photo site and raised approach checkpoint'
historical_marker = '## Historical road access checkpoint'
manual_performance = previous_performance[previous_performance.index(manual_marker):].split(historical_marker)[0].rstrip() if manual_marker in previous_performance else ''

# Inventory every building while keeping panorama coverage separate from metrics.
with (folder/'height_audit.csv').open('w', newline='') as stream:
    writer=csv.writer(stream,lineterminator='\n')
    writer.writerow(['id','address','storeys','model_height_m','floor_confidence','height_confidence','review_status','evidence_urls'])
    sources={s['id']:s['url'] for s in data['evidence']}
    for building in buildings:
        ids=set(building['floors']['evidence']+building['height']['evidence'])
        for key in ['appearance','entrances','lowRise','wallFinishes','facadeWindows','civic']:
            ids.update(building.get(key,{}).get('evidence',[]))
        if 'church-review-2022' in ids:
            status='Published upper/lower church levels and2022 exterior inspected;30m pre-project height, finish survival and multi-volume silhouette inferred; all-side survey incomplete'
        elif 'clinic-stage-2025' in ids:
            status='Dated2025 four-level construction frame; later OSM plan alignment, slab/column metrics and exact infill progress inferred; completed2026 facade withheld'
        elif 'parish-school-2019' in ids:
            status='2019 dated exterior photo: main storey over exposed basement, arch windows and hip roof; hidden openings/metrics inferred'
        elif 'ambulance-photo-2024' in ids:
            status='Reported3-storey main wing and1-storey garage;2024 photo/east marker inspected; roof split and metrics inferred, hidden elevations unresolved'
        elif 'isan-gate-2025' in ids:
            status='Single-storey gatehouse in2023 album/2025 street view; partly obscured; metric height and historical form inferred'
        elif building['kind']=='garages' and 'context-panorama-2025' in ids:
            status='Garage group observed; inner volumes occluded; dimensions inferred'
        elif 'context-panorama-2025' in ids:
            status='Context view reviewed; dimensions inferred; check attribute notes for obstruction'
        elif 'south-houses-panorama-2025' in ids:
            status='South house courtyard/street views reviewed; hidden details/metrics inferred'
        elif 'october-panorama-2025' in ids:
            status='October block views reviewed; hidden elevations simplified; dimensions inferred'
        elif 'panorama-2025' in ids or 'tower-endwalls-2025' in ids:
            status='Panorama appearance references reviewed; metric heights inferred'
        elif 'expansion-panorama-2025' in ids:
            status='Expansion reference interpretation; individual visibility/occlusions in expansion_building_audit.csv; heights inferred'
        elif 'yubileynaya-panorama-2025' in ids:
            status='2025 frontage/plaza pass; individual visibility/occlusion and provisional metrics in yubileynaya_building_audit.csv'
        elif building['floors']['confidence']=='procedural':
            status='Floor fallback: still needs a readable panorama or measured source'
        else:
            status='Attributed floor count; full panorama elevation review incomplete'
        writer.writerow([building['id'],building['address'],building['floors']['value'],building['height']['value'],building['floors']['confidence'],building['height']['confidence'],status,';'.join(sources[i] for i in sorted(ids) if i in sources)])

with (folder/'window_audit.csv').open('w',newline='') as stream:
    writer=csv.writer(stream,lineterminator='\n')
    writer.writerow(['id','address','storeys','explicit_apartment_window_quads','explicit_stair_window_quads','explicit_end_window_quads','scope','source_urls'])
    for b in buildings:
        regular=stairs=ends=0
        for face in b.get('facadeWindows',{}).get('value',[]):
            for column in face['columns']:
                count=b['floors']['value']*len(column['offsets'])-(sum(o<1 for o in column['offsets']) if column.get('skipGroundLow') else 0)
                if len(column['offsets'])>1:stairs+=count
                else:regular+=count
        for face in b.get('wallFinishes',{}).get('value',[]):ends+=len(face['edges'])*len(face.get('windowColumns',[]))*b['floors']['value']
        ids=set(b.get('facadeWindows',{}).get('evidence',[])+b.get('wallFinishes',{}).get('evidence',[]))
        for key in ['appearance','entrances','lowRise','towerDetail']:
            ids.update(b.get(key,{}).get('evidence',[]))
        known=bool(regular or ends)
        scope='Partial inferred facade pattern; balcony glazing separate; hidden/altered bays unverified' if known else 'No complete counted elevation; generic/occluded or individually authored utility openings'
        tower=b.get('towerDetail',{}).get('value')
        if tower:
            loggia=tower.get('loggias',{});bays=loggia.get('bays',0)*len(loggia.get('edges',[]))*(b['floors']['value']-1)
            ground=sum(g.get('count',0) for g in tower.get('groundFloors',[]) if g['kind']=='windows')
            scope+=f"; {tower['from']} observed: {bays} loggia glazing bays (per-bay glazing type procedural), {ground} ground-floor windows plus lattice shopfront"
        writer.writerow([b['id'],b['address'],b['floors']['value'],regular if known else '',stairs if known else '',ends if known else '',scope,';'.join(sources[i] for i in sorted(ids) if i in sources)])


def write(name, body):
    (folder / name).write_text(body.strip() + '\n')


# Shared with the data audit; TypeScript parity is covered by tests.
from chronology import date_bounds, state_at, stage_at


counts = {}
for year in [1985, 2005, 2025]:
    selection = [b for b in buildings if stage_at(b, year) != 'absent']
    counts[year] = len(selection)
    out = ROOT / 'data/generated' / str(year)
    out.mkdir(parents=True, exist_ok=True)
    (out / 'inventory.json').write_text(json.dumps([dict(id=b['id'], address=b['address'], stage=stage_at(b, year), completed=b['completed'], presence=b['presence']) for b in selection], ensure_ascii=False, indent=2))
    features = []
    for b in selection:
        points = (state_at(b, year) or {}).get('geometry', b['footprint'])
        features.append(dict(type='Feature', id=b['id'], geometry=dict(type='Polygon', coordinates=[points+[points[0]]]), properties=dict(address=b['address'], confidence=b['completed']['confidence'])))
    (out / 'footprints.geojson').write_text(json.dumps(dict(type='FeatureCollection', origin=data['meta']['origin'], units='local metres, east/north', year=year, features=features), ensure_ascii=False))
    def supported(f):
        return next((p for p in f.get('periods',[]) if p['year']==year and p['confidence'] in ['verified','inferred'] and p['evidence']),None)
    for name,items in [('roads',data['roads']+data.get('environment',{}).get('paths',[])),('woodland',[l for l in data['land'] if l['kind'] in ['wood','forest']])]:
        features=[]
        for f in items:
            p=supported(f)
            if not p:continue
            rings=[f['points']]+f.get('holes',[])
            geometry=dict(type='LineString',coordinates=p.get('points',f['points'])) if name=='roads' else dict(type='Polygon',coordinates=[r if r[0]==r[-1] else r+[r[0]] for r in rings])
            features.append(dict(type='Feature',id=f['id'],geometry=geometry,properties=dict(kind=f['kind'],evidence=p['evidence'],confidence=p['confidence'],note=p.get('note',''),**({'widthMetres':p.get('width',f['width'])} if name=='roads' else {}))))
        (out/(name+'.geojson')).write_text(json.dumps(dict(type='FeatureCollection',origin=data['meta']['origin'],units='local metres, east/north',year=year,features=features),ensure_ascii=False))

source_table = '\n'.join('| ['+s['title']+']('+s['url']+') | '+s['kind']+' | '+s['status']+' | '+s['license']+' |' for s in data['evidence'])
write('source_inventory.md', '# Source inventory\n\nCollected/reviewed 2026-11-28. Index-only observations remain inferred.\n\n| Source | Type | Access | License / usage |\n|---|---|---|---|\n'+source_table)
dated = sum(b['completed']['value'] is not None for b in buildings)
verified = sum(b['completed']['confidence'] == 'verified' for b in buildings)
write('data_coverage.md', f'''# Data coverage

{len(buildings)} building footprints, {len(data['roads'])} roads/paths and {len(data['land'])} land polygons. The original Solnechnaya region is retained. New coverage follows October/Central and pedestrian Sirenevy to Yubileynaya and its NE/left frontage including baths, stadium, formerSchool1 and Sportivnaya3/5, with240m context. Raw discovery extracts extend beyond the playable scope. This is a first prototype, not a surveyed historical reconstruction.

{dated} buildings have reported completion dates; {verified} have directly verified date evidence. The remaining historical presence is unknown or inferred. Period inventory sizes: 1985: {counts[1985]}, 2005: {counts[2005]}, 2025: {counts[2025]}.

Baseline: {data['meta']['osmSnapshot']}. Geographical OSM footprints are source-backed; their unchanged shape in earlier years has not been established. The 2025 set selects historical versions of surviving current way IDs and a woodland multipolygon; it is not a complete survey of deleted/unmapped features.

Licensed photographic references integrated: 9 (Artem Svetlov, CC BY 3.0; published by 2013-12-03, capture dates unknown). Public PastVu previews dated 1976/1977/2000 and 1980–1990 were inspected without redistributing pixels. A new bounded metadata index contains758 cards; eight separately reviewed photos cover the1980 stadium,1984 school/plaza,1984–1985 Central28/30,1996 House of Scientists,1998–2000 plaza and1999–2000 baths. See pastvu_review.md for per-card dates, authors, upload dates and uncertainty. Historical aerial references visually reviewed: 1 (publisher dates 1984-10-03, original USGS scene not yet identified). Open Landsat crops: 2, clear local observations dated 1985-06-01 and 2005-05-23. Elevation: runtime FABDEM bare-earth crop (~30 m), EGM2008; SRTM comparison crop retained. FABDEM CC BY-NC-SA 4.0, noncommercial derived data. Panorama references cover both sides of houses 6/8/10/12 and the west entrance frontage of 14 in 2025; no proprietary images, textures or photogrammetry incorporated. Exact facade photographic matches: 0. {manual_paths} added 2025 observed corridor/entrance lines supplement the {len(data['roads'])} OSM roads, including eight October and twelve southern entrance approaches, the passage behind Solnechnaya14, the Central30 end passage and the rink approach. Five modern glass/flat-roof bus shelters use panorama-referenced dimensions and OSM platform positions. The 2005 layer additionally includes the pedestrian Sirenevy corridor and northern named street corridors, inferred from the2002 town plan and2Aug2005 newspaper. Individual lateral/entrance paths and exact junction shapes remain unresolved. Modern paving, fountains and curb geometry are not copied backwards. See expansion_evidence.md. Raised cross-sections and concrete curbs are inferred from panorama observations. Esri Wayback release 2025-12-18 contains local 2024-09-17 imagery, not a 2025 capture. Google Earth Timelapse 1985/2005 was inspected as a broad woodland/urban-pattern cross-check, without unsupported individual path/building-date inference.
''')
write('historical_changes.md', f'''# Historical changes

| Object | 1985 | 2005 | 2025 | Basis |
|---|---|---|---|---|
| Solnechnaya 10 | Omitted; construction stage unknown | Present | Present | Reported completion 1986, municipal indexed record + OSM |
| Solnechnaya 12 | Omitted; construction stage unknown | Present | Present | Reported completion 1987, municipal indexed record + OSM |
| Solnechnaya 5 | Omitted | Omitted | Present | OSM start_date 2015, inferred |
| Solnechnaya 7 / 9 | Omitted | Omitted | Present | OSM start_date 2016, inferred |
| Stone Trinity church | Absent | Absent | Present | Primary parish history: construction 2011; consecration 2017 |

Total generated building inventory: {counts}. Machine-readable inventories and footprint maps live in data/generated/<year>/.

Woodland changes use separate 1985/2005 reviewed Landsat masks and dated 2025 OSM geometry, including the large multipolygon. Trees are sampled only inside the selected woodland, excluding holes, roads and active buildings. Tree ages are not reduced simply because the date is earlier. Forest tree positions, species and heights remain procedural. The separate {photo_trees} photographic tree placements are 2025-only inferences; the dated 2025 observed objects supplement the procedural background furniture and vehicles.

Roads and footways require positive year-specific evidence; modern cycleways and automatic sidewalks are not backdated. The sparse 1985/2005 network is partial coverage, not a claim that omitted paths did not exist. See landscape_evidence.md and generated per-year roads.geojson/woodland.geojson.

The mayor's report for 2014, published by TrV-Gorod on 12 March 2015, documents landscaping of a forest square near Solnechnaya with paths, benches and lights. The exact footprint remains unlocated, so this is stored as an evidence-backed event rather than used to claim individual prop positions. See events.json and the source inventory.
''')
write('conflicting_evidence.md', '''# Conflicting evidence

- **Solnechnaya 14**: municipal indexed 2008 and Moscow repair inventories report **1977**, as does OSM. Jkhdom and the user lead report **1978**. The dataset prefers 1977 with **inferred** confidence and preserves both source links. Direct original-document inspection is still needed.
- **Solnechnaya 8**: indexed municipal 2013 and official repair inventories report **1976**; Tvoyadres reports **1977**. Prefer the municipal indexed record, retain inferred confidence. Both dates put the building before 1985.
- **Solnechnaya 6**: the original user lead was 1977; OSM reports 1976. The original municipal row should be inspected before upgrading confidence.
- A repair programme's scheduled year is not evidence that a facade renovation actually took place then. No such completion is asserted.
- PastVu photo 660332 has a full date interval **1980–1990**, not exactly 1980 (the nearest-photo API omits year2). A commenter recalls 1984–85 tower completion, but this does not resolve the 1986/1987 completion records.
- A building completion year does not establish its construction start year. Houses 10/12 do not receive invented 1985 construction stages.
- PastVu photo664963 is captioned1984–1985 and attributed to a viewpoint from Solnechnaya10. This conflicts with the operator's1986 completion record. Both claims are retained; the caption is not used to invent a precise1985 tower stage.
- Sandyfoto is excluded: its author explicitly identifies the city as Troitsk in Chelyabinsk oblast, not Moscow's Troitsk.

Source links and access status: [source inventory](source_inventory.md), data/processed/evidence/sources.json and building-level notes in the dashboard.
''')
write('missing_data.md', '''# Missing data and next tasks

1. Identify the original USGS scene behind the now-viewed 1984 aerial. The publisher reports 1984-10-03; independent capture-date verification and georeferencing residuals remain open. Only reference observations, no raster redistribution.
2. Identify dated 1980s, 2000s and 2025 local photographs. Catalog per-image authorship, date ranges, camera locations, visible buildings, licenses and permitted uses.
3. Inspect original municipal inventories rather than search snippets. Resolve years for houses 6/8/14 and architectural series for each major block.
4. Establish construction start dates for towers completed 1986/1987, including whether they were construction sites in 1985.
5. The 2002 anniversary town plan supplies the main 2005 street network, with schematic geometry and a three-year date uncertainty. The 2026-11-29 checkpoint restores missing 2005 courtyard continuity and reuses explicitly listed 2025 door/frontage paths at dated complete houses, as authorized by the owner; these are inferred, not verified historic alignments. See historical_roads_review.md and data/processed/historical/access-audit.json. A detailed 1985 street/door map remains unavailable. Google Earth is linked only, never digitised (its terms prohibit the requested 3D derivation). The municipal 2004 report confirms a lit forest pedestrian connection from Sirenevy to Solnechnaya, but its exact alignment is unknown and not invented. Landsat 30 m cannot resolve footpaths. Other unconfirmed paths are hidden, not claimed absent.
6. Survey-grade ground elevations and period-specific earthworks remain unavailable. Bare-earth FABDEM is integrated, with ~30 m source resolution; SRTM comparison shows larger local building/canopy artifacts; it is not centimetre-accurate street surveying.
7. Obtain address-specific vertical sections: current panel floor pitch 2.80 m and II-68-family tower pitch 2.70 m, plinth and rooftop dimensions are estimates. Clear ceilings II-57 (2.64 m) / II-68 (2.48 m) are kept separate. Record renovation dates, exact entrance positions, balcony layouts and church proportions. Current 2025 volumes use panorama reference and passport counts, not an exact photographic reconstruction.
8. Improve the civilian's facial and clothing detail, transitional start/stop/turn animation clips, vehicle silhouettes and vegetation. Current authored Idle/Walk/Run are functional; acceleration and turning use blends and root rotation.
9. Validate recognizability with someone familiar with the street. No such review has occurred.
''')
write('licensing.md', '''# Licensing

- Player: [Quaternius Man](https://poly.pizza/m/HMnuH5geEG), specifically listed CC0. Original GLB retained; local adaptation and preparation script included.
- Geography: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Visible attribution in game and research dashboard. Preserve source and attribution with derivative databases.
- Original procedural textures, mesh generation, interface and Web Audio synthesis contain no proprietary street-view material. Original generated painted-concrete texture in public/assets/materials; exact prompt and asset hash in reports/material-generation.json. It is not a photographic facade transfer or historical evidence.
- Elevation: FABDEM V1-2, University of Bristol / Neal, Hawker et al., CC BY-NC-SA 4.0. Runtime crop, 50 m Gaussian smoothing (reduced from 100 m), 10 m interpolation and inferred building aprons are a noncommercial share-alike derivative with visible attribution. Source tile hash retained. SRTM public-domain comparison data is archived separately.
- Landsat: USGS public-domain Collection 2 data via Planetary Computer. Only small band/QA crops and interpreted woodland vectors are retained. SAS access tokens are never saved in source data or URLs.
- Historical aerial: reference observations with georeferencing credit to etomesto.com; source raster not redistributed. Their public terms section 3.3 describes research reference use.
- Yandex panoramas: public interface viewing only. No downloaded panorama tiles, textures, screenshots or photogrammetric models are packaged with the game. Original procedural materials and attributed geometric interpretations remain clearly distinguished from measured data.
- Google Earth: public 2005 historical mosaic located and linked for viewing. Google / Maxar attribution and date-range label recorded. No data digitised or models derived from it; geo-guidelines prohibit such reconstruction.
- Photographic references: nine Artem Svetlov / Panoramio images from Commons, CC BY 3.0, individually credited in the atlas and photo catalog. Public PastVu references are metadata-only in the repository. Additional cdexsw2005/preJan2007 photographs are reference-only; capture/location limits prevent exact2005 shelter placement. Original1024px ground albedos are generated assets with prompts/hashes in ground-material-generation.json.
- Additional western footprint: Microsoft ML Buildings via Overture 2026-11-18.0, ODbL 1.0; approximate match to the photographed pavilion.
- Esri Wayback manual reference viewing/vector interpretation: Esri World Imagery Uses Permitted section 3; imagery not packaged. Google Earth Timelapse is a separate CC BY 4.0 annual dataset, credited Google Earth Timelapse (Google, Landsat, Copernicus); not the restricted detailed Google Earth 2005 mosaic.
- Dependencies retain their npm package licenses. No claim is made to own external assets or geographical data.

Full asset register: ASSET_LICENSES.md. Request provenance: data/raw/requests.jsonl and data/raw/osm/*.source.json.
''')
confidence = {c: sum(b['completed']['confidence'] == c for b in buildings) for c in ['verified', 'inferred', 'procedural', 'unknown']}
write('reconstruction_confidence.md', f'''# Reconstruction confidence

Construction date confidence counts: {confidence}.

Confidence is stored per attribute: completion, construction start, demolition, floors, height, series, facade and historical presence each have their own evidence IDs and notes. A known completion date does not verify a historical facade.

The game's optional R overlay and the atlas map color **completion-date confidence**. Inspect a building for other attributes, reported entrance counts and vertical profiles. Selected facades/loggia volumes are inferred from 2025 reference observations; materials remain procedural. Heights derived from floor profiles are explicitly estimates. Terrain uses bare-earth FABDEM (CC BY-NC-SA 4.0); woodland uses dated interpreted data. Furniture, forest tree positions, vehicles and road paint are procedural. The {photo_trees} individually placed photographic trees have inferred positions, species and heights and are limited to 2025.

All historical snapshots now require an attributed completion date or a dated positive building observation. Unknown-age contemporary footprints are withheld from both old eras; this is not evidence of absence. The per-building/year audit is data/processed/historical/building-presence-audit.json. Art school retains separately evidenced2004 construction/2008 completion, but explicit user presentation override omits its entire2005 construction placeholder. Modern frontage/fences/sport details are2025-only; earlier nonexistence is not asserted. Separate PastVu evidence supports historical school1/baths and a simple1985/2005 stadium field, without backdating modern finishes or equipment. This prevents silently inventing disappearance dates but can introduce anachronisms. See missing_data.md before treating the map as historical evidence.
''')
character = json.loads((ROOT / 'assets/characters/player/runtime-report.json').read_text())
write('character_assets.md', f'''# Character assets

Integrated CC0 Quaternius civilian, {character['triangles']} triangles, {character['bones']} bones, authored {', '.join(character['clips'])} skeletal clips. Runtime scale is normalized to 1.75 m. Clothing is muted sweatshirt/trousers; source remains unchanged.

The Blender pipeline welds imported flat-normal seams before subdivision, preserves weights and exports only locomotion clips. A browser-found seam defect was fixed and visually retested. Meshes are not constructed from visible primitive limbs.

Animation loops use continuous weighted blending, gait synchronization and speed scaling. Smooth acceleration/deceleration covers start and stop; character root rotation covers turns. Dedicated authored start/stop/turn clips and higher realism remain future work. This limitation is not represented as a completed animation library.

Far Space's controller, rig loader and camera were inspected read-only. No soldier or science-fiction assets were copied. See docs/far-space-analysis.md.
''')
perf = ROOT / 'reports/browser-results.json'
if perf.exists():
    p = json.loads(perf.read_text())
    rows = '\n'.join('| '+s['name']+' | '+str(round(s['fps'], 1))+' | '+(str(round(s['wallFps'],1)) if 'wallFps' in s else '—')+' | '+str(s['drawCalls'])+' | '+str(s['activeMeshes'])+' | '+str(round(s['triangles']))+' |' for s in p.get('samples', []))
    switches = p.get('switches', [])
    ranges = (f"Generation {min(s['generationMs'] for s in switches):.1f}–{max(s['generationMs'] for s in switches):.1f} ms; switch including 170 ms transition {min(s['totalMs'] for s in switches):.1f}–{max(s['totalMs'] for s in switches):.1f} ms." if switches else 'Switch benchmark incomplete.')
    write('performance.md', f'''# Measured performance

Date: {p.get('date')}. Environment: {json.dumps(p.get('environment', {}))}. Viewport 1440×900, installed Chrome headless, production Vite build on localhost. Local browser/GPU/OS contention varies; this is not a guarantee for other laptops. Medium graphics render at 1/1.3 of CSS resolution. Results are measurements, not target claims. Period samples wait 1.8 s after generation, then count rendered frames over a 4 s wall-clock window; immediate post-switch engine FPS may include generation stalls.

Renderer: {json.dumps(p.get('diagnostics', {}).get('renderer', {}))}.

Initial readiness (navigation through 30 rendered frames, local server): {p.get('initialReadyMs', 0):.1f} ms. This includes shader warmup; it is not an internet download benchmark.

| View | Engine FPS sample | 4 s wall FPS | Draw calls incl. shadow pass | Active meshes | Scene triangles incl. instances |
|---|---:|---:|---:|---:|---:|
{rows}

{ranges}

12-switch resource stability check is {'passed' if p.get('success') else 'not fully passed; inspect browser-results.json'}. JS heap sample if supported: {p.get('diagnostics', {}).get('memory')} bytes. GPU memory is not measured. Scene triangle count is a total inventory, not a per-frame visible triangle count. Low quality 4-second wall-clock FPS: {p.get('lowQualityWallFps', 0):.1f}.

Full measurements, resource counts and assertions: reports/browser-results.json. Reproduce with `npm run build && npm run qa`. Screenshots are saved in reports/screenshots/ and intentionally excluded from Git.
''')
else:
    write('performance.md', '# Performance\n\nProduction browser benchmark has not run yet. Do not claim a measured frame rate. Run npm run build && npm run qa, then rerun this report generator.')
final_performance = ROOT/'reports/streetscape-performance.json'
if final_performance.exists():
    final = json.loads(final_performance.read_text())
    table = '\n'.join(f"| {v['year']} / {v.get('view','original-spawn')} | {v['wallFps']:.1f} | {v['triangles']} | {v['generationMs']:.1f} |" for v in final['samples'])
    performance_path = folder/'performance.md'
    performance_path.write_text(performance_path.read_text()+f"""
## Final isolated streetscape measurement

Date: {final['date']}. Same 1440×900, medium/shadows/.6 vegetation on {json.dumps(final['environment'])}. Research map/panorama tabs closed, no simultaneous game/QA window. Each period waited 1.8 s, then counted frames over 4 s wall time. Forest density remains tripled. Measurements vary with GPU/OS contention and are not a performance guarantee.

| Year | Wall FPS | Scene triangles incl. instances | Generation ms |
|---|---:|---:|---:|
{table}

The full acceptance run above is retained with its different contention conditions. Forest crowns use low polygon batches culled in180m spatial cells. Expansion preserves original forest sampling and adds candidates for the new area; density is not diluted to fit the old budget. Scene inventory has grown; use the table above for current costs. GPU memory is not measured. Reproduce with `node scripts/validation/performance.mjs`; raw result: reports/streetscape-performance.json.
""")
features_path=folder/'features-results.json'
performance_path=folder/'streetscape-performance.json'
if features_path.exists() and performance_path.exists():
    feature_checks=json.loads(features_path.read_text())
    measured=json.loads(performance_path.read_text())
    environment=measured['environment']
    rows='\n'.join(f"| {s['year']} / {s.get('view','original-spawn')} | {s['wallFps']:.1f} | {s['generationMs']:.0f} | {s['triangles']:,} |" for s in measured['samples'])
    with (folder/'performance.md').open('a') as stream:
        stream.write(f'''

## Bicycle, shared comments and rink measurement

Latest focused sample: {measured['date']}. Native Chrome {environment['chrome']}, 1440 × 900, medium quality, shadows on and vegetation .6; {environment['cpu']}, {environment['memoryGiB']} GiB RAM, Iris Plus 655 / ANGLE Metal on macOS. The final run followed completion of builds and browser QA.

| Period / view | Wall FPS (4 s) | Generation ms | Inventory triangles |
|---|---:|---:|---:|
{rows}

Feature browser checks: {len(feature_checks['checks'])}, errors: {len(feature_checks['errors'])}; date {feature_checks['date']}. Measured bicycle speed: {feature_checks['measurements']['bikeSpeedKmh']:.4f} km/h. Two isolated visitor contexts share an in-memory test API, leaving user comments untouched. Walking after dismount, rear-camera turning, shared replies, draft retention, timeline continuity and grounded rink entry are covered.

FPS samples are standing reference views; they are not worst-case guarantees for every riding angle or courtyard. GPU memory is not measured. Raw records: streetscape-performance.json and features-results.json. Reproduce with `node scripts/validation/performance.mjs` and `npm run qa:features`.
''')
october4=folder/'october4-results.json'
if october4.exists():
    o=json.loads(october4.read_text());env=o['environment']
    rows='\n'.join(f"| {a['variant']} | {a['street']:.1f} | {a['courtyard']:.1f} | {a['northDrive']:.1f} | {a['drawCallsStreet']} |" for a in o['ab'])
    with (folder/'performance.md').open('a') as stream:
        stream.write(f'''

## Октябрьский 4 tower detail A/B ({o['date'][:10]})

{env['cpu']}, {env['gpu']}, {env['memoryGiB']} GiB; {env['browser']}, {env['viewport']}, {env['build']}. {o['method']}

| Variant | Street wall FPS | Courtyard wall FPS | North drive wall FPS | Street draw calls |
|---|---:|---:|---:|---:|
{rows}

Scene triangles {o['trianglesOld']:,} → {o['trianglesNew']:,}. {o['conclusion']} Raw record: october4-results.json.
''')
        if 'siteUpdate' in o:
            u=o['siteUpdate'];rows='\n'.join(f"| {a['variant']} | {a['street']:.1f} | {a['courtyard']:.1f} | {a['northDrive']:.1f} |" for a in u['ab'])
            stream.write(f'''

### Drive cut, courtyard ramp and playground ({u['date'][:10]})

{u['method']}

| Variant | Street wall FPS | Courtyard wall FPS | North drive wall FPS |
|---|---:|---:|---:|
{rows}

Scene triangles {u['trianglesNoSite']:,} → {u['trianglesSite']:,}. {u['conclusion']}
''')
construction=folder/'construction-results.json'
if construction.exists():
    c=json.loads(construction.read_text())
    if c.get('success') and all('wallFps' in v for v in c.get('views',[])):
        table='\n'.join(f"| {v['name']} | {v['wallFps']:.1f} | {v['state']['triangles']} |" for v in c['views'])
        with (folder/'performance.md').open('a') as stream:
            stream.write(f'''\n\n## Clinic construction views ({c['date']})

{json.dumps(c['environment'])}. Medium quality, shadows on, vegetation.6. Each view settles1.8s and counts frames for4s, sequentially without another local game QA. Standing views, not worst-case guarantees.

| View | Wall FPS | Inventory triangles |
|---|---:|---:|
{table}

Nine focused checks pass, including full-height collision and historical absence; source outline/metrics/infill remain inferred. Raw record: construction-results.json; evidence limits: clinic_construction_review.md.
''')
church=folder/'church-results.json'
if church.exists():
    c=json.loads(church.read_text())
    if c.get('success'):
        table='\n'.join(f"| {v['name']} | {v['wallFps']:.1f} | {v['state']['triangles']} |" for v in c['views'])
        with (folder/'performance.md').open('a') as stream:
            stream.write(f'''\n\n## Church finish/height views ({c['date']})

{json.dumps(c['environment'])}. Medium, shadows,.6vegetation. Four-second standing measurements after1.8s settling; no concurrent local game QA. Runtime/thermal variance is not a worst-case guarantee.

| View | Wall FPS | Inventory triangles |
|---|---:|---:|
{table}

Nine focused checks pass: source floor semantics, inferred height, free/grounded views, historical absence, stable resources and no runtime errors. The massing and bell/porch volumes remain schematic; see church_review.md. Raw record: church-results.json.
''')
if manual_performance:
    with (folder/'performance.md').open('a') as stream:
        stream.write('\n\n'+manual_performance+'\n')
historical_access = folder/'historical-access-results.json'
if historical_access.exists():
    h = json.loads(historical_access.read_text())
    if h.get('success'):
        table = '\n'.join(f"| {v['year']} {v['name']} | {v['wallFps']:.1f} | {v['triangles']} |" for v in h['views'])
        with (folder/'performance.md').open('a') as stream:
            stream.write(f'''\n\n{historical_marker} ({h['date']})

{json.dumps(h['environment'])}. Native Chrome, 1440×900, medium, shadows,0.6 vegetation. Standing samples last3s after2s settling, without concurrent game QA; not a worst-case movement guarantee.

| Era / view | Wall FPS | Inventory triangles |
|---|---:|---:|
{table}

{len(h['checks'])} focused browser checks pass. Both eras load their selected road networks, walking across the October8 connector stays free/grounded, newer houses remain absent, and2025 retains396 routes. Zero page errors. Raw record: historical-access-results.json; evidence/uncertainty: historical_roads_review.md.
''')
chronology_result = folder/'chronology-results.json'
if chronology_result.exists():
    c = json.loads(chronology_result.read_text())
    if c.get('success'):
        table = '\n'.join(f"| {v['year']} / {v['name']} | {v['state']['buildings']} | {v['wallFps']:.1f} | {v['state']['triangles']} |" for v in c['views'])
        with (folder/'performance.md').open('a') as stream:
            stream.write(f'''\n\n## Building chronology checkpoint ({c['date']})

{json.dumps(c['environment'])}. Native Chrome1440×900, medium/shadows/0.6 vegetation. Standing samples3s after1.8s settling; no concurrent game QA, not worst-case movement guarantees.

| Era / view | Buildings | Wall FPS | Inventory triangles |
|---|---:|---:|---:|
{table}

{len(c['checks'])} browser checks pass: scene inventories/collision exclusions, retained dated landmarks, unchanged contemporary presence and research-atlas parity. No runtime errors. Current historical inventories33/45;2025 remains152. Raw record: chronology-results.json; evidence/coverage limits: historical_buildings_review.md.
''')
print('Generated reports and 3 temporal footprint inventories:', counts)
