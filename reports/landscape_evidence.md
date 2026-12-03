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


## Denser forests and shared building presentation — 2026-12-02

At the owner's request, forest sampling appends **75% more candidates** using a separate fixed random stream. The original seed stream/IDs remain intact; new candidates are filtered against the same period-specific woodland polygons and their holes: **5 / 5 / 9 masks** for1985/2005/2025, retaining aerial-1984 / Landsat1985 / Landsat2005 / OSM2025 evidence. No new woodland extent is asserted and no new satellite tracing was performed. Exact tree positions and stocking density remain procedural, not historic tree observations.

Procedural trunks keep2.4m outside dated road/path edges. Building solid volumes (including porches/annexes) exclude trunks with a1m margin; entrance markers keep a4m clearance. Court/track, public-space and stop exclusions remain. Photographic source coordinates are retained; points conflicting with a route, building or entrance are withheld, never relocated. Different vegetation settings preserve coordinates of retained trees.

| Selected year | Rendered forest trees | Photographic trees | Total at vegetation0.6 |
| --- | ---: | ---: | ---: |
|1985|5175|0|5175|
|2005|4465|0|4465|
|2025|7827|119|7946|

The full native scene includes building-solid exclusions; unit selection without generated colliders has a slightly higher2025 total (7961). Compared with the previous default totals2896/2484/4608, the rendered populations rise approximately79%/80%/72%. Forest tree geometry remains the same in every era; no assumption that an older forest must have smaller/younger trees was introduced.

Building appearance now deliberately reuses the2025 models in all eras where each building exists. Source observation dates and historical chronology are preserved; this is a visual convention requested by the owner, not evidence that modern cladding, glazing or accessibility ramps existed in1985/2005. Imported shells, tower/civic details, facade/roof materials and entrance geometry share one presentation year. Corresponding colliders and stair grounding use that same year. Dated world layers and construction stages remain separate; inventories remain33/45/152. Inspectors explain this convention and show asset authors/license links in historical modes too.

Validation/scope: [unchanged-data and policy record](forest-models-scope.json), [full regression](browser-results.json), [forest/model browser checks](forest-models-browser.json). Source geography and runtime world JSON remain byte-identical; model assets themselves are unchanged. Existing earlier notes about modern-only model activation are superseded by this checkpoint, without revising their dated research observations.

Final validation:131 unit +4 API tests, production build,45 full and30 focused browser checks passed. Native Chrome158/IrisPlus655 at1440×900/medium/shadows/.6 measured28.2–31.7 wall FPS in old-era forest views and21.9–24.4 in2025, with stable resources over repeated era changes; [environment and measurements](performance.md). Final screenshots of forests and matching facade pairs were visually inspected. These are game checks, not new all-side photographic surveys.


## Повторная проверка лесов и парков по годам — 2–3 декабря 2026

Прежнее увеличение плотности не проверяло полноту самих масок. Повторный геопривязанный осмотр обнаружил пропуски: **все пять современных парков не входили в густую посадку**, а старые маски ограничивались узкими ядрами и пропускали часть восточного массива и северного леса. Это исправлено отдельными добавочными масками; прежние источники и поляны сохранены. [Сравнение трёх датированных снимков](tree-cover-review.png), [адресные строки проверки](tree-cover-region-audit.csv), [метод и площади](../data/processed/evidence/tree-cover-recheck.json).

Для 1985 повторно проверен Landsat5 от **1 июня 1985**, для 2005 — от **23 мая 2005**, оба 30м и без локальных облаков по сохранённому QA. Для 2025 получен открытый Sentinel‑2 от **2 июня 2025**: RGB/NIR 10м, SCL 20м; локальная доля ясных пикселей 99.05%. Смещение BOA−1000 и масштаб10000 подтверждены в метаданных исходного продукта. Современные лесные и парковые полигоны OSM служат пространственными ориентирами; историческая растительность дополнительно требует положительного наблюдения на снимке своего года. Это **не перенос даты появления парка назад**.

| Проверенная современная зона |1985|2005|2025|
| --- | --- | --- | --- |
|P1, у Сиреневого17 / Октябрьского6|Древесное ядро читается, почти всё уже присутствовало в маске.|Небольшое дополнение ядра.|Добавлен читаемый полог внутри парка.|
|P2, у Центральной22 / Сиреневого6|Добавлено читаемое ядро.|Добавлено более широкое читаемое ядро.|Добавлен полог внутри парка.|
|P3, у Сиреневого10 /17|Северное ядро сохранено, дополнены края.|Ядро сохранено, дополнены края.|Добавлен полог внутри парка.|
|P4, у Сиреневого13 /15|Недостаточно положительного сигнала; новые деревья здесь не утверждаются.|Есть положительные пиксели, добавлена небольшая часть ядра.|Добавлен читаемый полог.|
|P5, между Солнечной и Сиреневым|Восстановлены пропущенные части древесного ядра.|Восстановлены северная и другие пропущенные части ядра.|Добавлен полог лесопарка; мощение, маршруты и площадки исключаются отдельно.|

Объём новых положительных ядер: **86.81га /89.42га /9.90га** по полному исследовательскому окну, включая фон вне доступной для ходьбы области. Это не доказанная площадь вырубки или прироста леса: добавления исправляют прежний неполный охват. Старые полигоны не заменялись. Число отображаемых лесных полигонов стало **15/20/14** (было5/5/9); исходные пять полигонов парков остаются отдельным современным слоем. Здания, дороги, даты строительства, ограждения и прежние источники не менялись: [проверка области изменений](tree-cover-scope.json).

Границы остаются **интерпретацией**:30м в старых слоях и10м в2025 не разрешают каждый просвет, газон, тропинку и отдельную крону. Высокий NDVI сам по себе не означает лес; используются отдельно просмотренные древесные области, спектральный фильтр и ограничивающие контуры. Восточная полоса за пределами старого кадра остаётся неизвестной. Отсутствие нового ядра не означает доказанного отсутствия деревьев. Процедурные стволы по-прежнему обходят датированные дороги, здания/входы, поляны, площадки и общественное мощение.

Новые элементы хранятся отдельно: `data/overrides/tree-cover-review.json` → `scripts/geospatial/tree_cover_review.py` → `data/processed/geography/tree-cover-review.json`; источник2025 и калибровка — `data/processed/evidence/sentinel-2025-crop.json`. Детерминированная повторная генерация проверена. Реестр источников и атрибуция обновлены; ограниченные панорамные/архивные изображения не добавлялись.

После сохранения координат все 30 добавочных полигонов валидны, находятся внутри просмотренных областей и не перекрывают существующие явные поляны. Контрольные точки попадают на ясные положительные пиксели своего года: [геометрическая проверка](tree-cover-geometry-validation.json). Миллиметровая сетка применяется с сохранением топологии до сериализации.
