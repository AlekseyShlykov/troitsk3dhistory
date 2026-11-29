# Landscape evidence and limitations

All coordinates are local metres derived from the stored WGS84 origin. A hidden historical line is a coverage gap, not evidence of absence.

| Year | Roads / paths | Pedestrian lines | Woodland polygons | Positive evidence |
|---|---:|---:|---:|---|
| 1985 | 6 | 1 | 3 | 1984 aerial reference plus clear Landsat 1985-06-01 |
| 2005 | 1 | 0 | 3 | Municipal 2004 street drainage record plus clear Landsat 2005-05-23 |
| 2025 | 148 | 50 | 8 | Official OSM way/node versions selected at 2025-12-31, including woodland relation |

1985 road matches are interpretations of a publisher-dated 1984-10-03 aerial. Original USGS scene ID, independent georeferencing residuals and one-year changes remain unknown. Six interpreted lines are not a complete road inventory. Historical street width 6.5 m is an estimate consistent with a two-lane street; the 2017 newspaper describes a widening plan, not a completion date.

2005 footways remain unresolved. The municipal 2004 report confirms a lit forest connection from Sirenevy Boulevard to Solnechnaya but does not locate its polyline. The Google Earth 2005 mosaic was located and linked, but no geometry is digitised from it. Landsat cannot verify individual footpaths.

The 1985 and 2005 woodland vectors use conservative reviewed regions plus clear, high-NDVI 30 m pixels. Different season, canopy and sensor response mean their differences are not proof of forest loss. The 2025 OSM woodland includes inner clearings. Forest trees are procedural samples inside these polygons.

## Terrain comparison

FABDEM V1-2 bare-earth, EGM2008, ~30 m source, Copernicus 2011–2015 base. Same terrain in all periods; no historic earthworks inferred. The source 20 m sampled crop remains unchanged. Runtime 10 m interpolation uses 100 m Gaussian smoothing plus seven inferred building aprons; horizontal and vertical scales remain **1**. This is a modelling response to coarse DEM artifacts, not newly measured ground.

At house 6, the source corner-height range is 5.510 m; conditioned range is 1.241 m. At house 12 it changes from 2.139 m to 0.004 m. Along the main Solnechnaya polyline it changes from 10.546 m to 5.823 m. The source is retained for audit; street-level measurements are still needed. Building foundations now use the median corner base, and foundation textures no longer fabricate window rows.

## Photographic vegetation

38 explicit tree placements are inferred from 2025 panorama and pre-2013 licensed photo references. Coordinates, species, crowns and heights are approximate. They render only in 2025; modern trees are not automatically aged backwards. The 1976 courtyard photograph shows clearance and stumps at house 6, so present mature plantings cannot be assumed original. The 2000 eastward view from 12 confirms substantial canopy cover but does not survey individual 2005 trunks.

Sources, URLs and licenses: [source inventory](source_inventory.md), [access record](../docs/source-access.md).

## 2025 observed streetscape and Timelapse comparison

Twenty-one manually authored 2025 corridor lines supplement OSM: 15 door approaches across 6/8/10/12/14, frontage walks, the west approach to 12, a short northern exercise-area access and a broad utility forecourt. Geometry/widths are inferred from reference views, not surveyed. Road-period overrides retain raw OSM geometry; a local estimated 4 m westward cycle-corridor correction at 12/14 resolves overlapping interpreted widths. Asphalt drives, lighter paved pedestrian strips, red cycleway and ochre dirt paths have distinct materials/map symbols. Raised walks (.14–.15 m) and curbs (.17 m top, .18 m width) are estimated only in the 2025 observed cross-sections. Side faces, stone joints and shared grounding triangles make the height difference physical. Lowered crossings and kerb gaps remain incompletely surveyed.

Six observed 2025 objects and 46 individually placed photographic trees have inferred metric positions. The six objects comprise two benches, one green wheelie bin, exercise apparatus and two visible fence sections; these are not a complete courtyard inventory. Forest candidate count increased from 4,800 to 14,400 with the same deterministic sequence and the same dated woodland masks. Default vegetation gives 2,287 / 1,980 / 1,785 forest trees in 1985/2005/2025; all procedural trunks remain at least 2.4 m outside the selected road/footway edges and outside building footprints/woodland holes. Crown tessellation reduced to retain density within the graphics budget.

Timelapse 1985/2005 corroborates broad forest/settlement patterns. Its 30 m Web Mercator mosaic cannot establish individual 1–2 m paths or separate adjacent target buildings. No new construction dates were inferred from the mosaic. No verified 2005 footpath alignment was added. Esri's 2025 release uses local 2024-09-17 imagery; release and capture dates are recorded separately. See timelapse-review.json, wayback-2025-source.json and the source inventory.

## 2002 plan and rink checkpoint

The public catalogue contains the printed **«Троицку — 25! 1977–2002»** town plan, rather than an undated modern screenshot. Its schematic street network supports the Cherenkova loop, Oktyabrsky, Fizicheskaya and a southern Solnechnaya connection. Five additional surviving OSM corridor lines plus one manual southern connection now supplement the existing Solnechnaya line in **2005: seven lines total, still no separately located footways**. Three-year continuity is inferred. Modern centre lines approximate the old corridors; exact widening, junction geometry and street edge positions are unresolved. The modern southern roundabout is not copied into 2005. Source: [town plan catalogue](https://xn----ftbnafed0afniox8a.xn--p1ai/wiki/436/), reference/hash in town-plan-2002-review.json. Source raster is not packaged.

The rink near **Solnechnaya 4**, also listed near 2 in later event notices, has an OSM footprint approximately **59 × 29 m**, centred at approximately **37.29419 E, 55.46735 N**. The 2024 local newspaper explicitly calls it «Хоккейная коробка (Солнечная, 4)»; the 2025 Yandex panorama shows white boards and a blue enclosure behind the low utilities. Rendered in 2025 only: summer asphalt, white boards, blue posts/net, two estimated goal frames and an open 2 m gate. Board/fence heights, rounded corners, goal placement and the 6 m approach slope are modelling estimates. Physics shares the same flat surface and ramp triangles. There is no evidence here for a 1985 or 2005 rink, so it is not backdated.

Four mature birches interpreted from the kindergarten frontage bring photographic placements to **50**; metric positions and species remain inferred. The additional rink approach raises the 2025 road/path inventory to **170 lines, including 71 pedestrian/cycle lines**. All previous 1985 evidence limitations remain unchanged.


## October block / house14 rear passage (2026-11-27)

The added longitudinal paved passage east of Solnechnaya14 joins the already mapped cross-paths at local `[-12.475,208.535]` and `[6.481,142.545]`. It was manually interpreted in public Wayback release2025-12-18 (actual capture2024-09-17), with canopy occlusion, roof parallax and stated5m imagery accuracy retained as limitations. Width2.7m is estimated; motor access was not established, so it is classified as a paved pedestrian corridor. No historical continuity to1985/2005 is asserted.

Eight observed October entrance approaches plus this passage raise2025 coverage to179 lines,80 pedestrian/cycle.1985 remains6 and2005 remains7 lines. Dated woodland masks and road exclusions are retained. The northern playable extension needed for the school changes the deterministic sampling rectangle: current default forest populations2240/1931/1827 in1985/2005/2025. All procedural trunks remain at least2.4m outside selected road/footway edges.


## Latest southern access, stops and2005 check

Current network195 lines/96 pedestrian-cycle, with81 explicit photo trees/24 objects. Twelve southern door approaches, three frontage walks and the Central30 end passage were compared with2025 panoramas and local2024-09-17 Wayback capture. Widths/covered portions remain inferred. Five visible glass/flat-roof shelters use OSM platform nodes, authored geometry, raised platforms and working open fronts; exact dimensions/kerb gaps are not surveyed.

2005 now has9 lines: two added narrower frontage drives at October4 and8/10 use municipal2004/2007 repair/widening descriptions. The latter is explicitly a two-year continuity inference, not proof of a2005 survey. Modern eastern extension, parking bays and curbs are excluded.2004 documents a new1500m² October sidewalk but does not locate it; no arbitrary line was placed. Detailed forest footpaths and2005 shelter forms remain unresolved.

TrV №692/27Dec2005 page1 mentions preparation of the Solnechnaya court. User testimony supplies low wooden boards; eleven winter2005 issues were inspected without finding an identified photo of that box.2005 model uses0.8m timber boards, no modern high net. Board finish/outline/gate/goals and summer compacted surface are inferred. A6m grass grading apron blends the flat rink into coarse DEM terrain, avoiding a false concrete retaining plinth; it is modelling, not historical earthwork evidence.

## Historical access continuation — 2026-11-29

See [historical_roads_review.md](historical_roads_review.md) for the repeated2002 plan review, current1984 viewer access limits, address-based2004 report evidence and explicitly owner-authorized reuse of contemporary door approaches. The earlier historical-only route counts are superseded by72/87 lines for1985/2005 (49/55 pedestrian), including40/44 door approaches. These additions are inferred layouts at dated houses; the full modern road/cycle/landscape network is not backdated. Exact old road and curb geometry remains incomplete. Runtime2025 routes are unchanged. The19-check Chrome run and measured environment are in historical-access-results.json and performance.md.
