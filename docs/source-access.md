# Source access and continuation

The first pass prioritized playable character/camera work. No authenticated source was used. The raw contemporary extract is retained. Official OSM way/node version histories now reconstruct a surviving-feature baseline at 2025-12-31, plus the complete selected woodland multipolygon. This is positive mapping evidence, not a complete 2025 ground survey. Historical Overpass API requests were attempted with a 2025-12-31 date and failed (HTTP 406/502/timeouts); request logs are retained. `python3 scripts/collectors/osm.py --historical` retries them. Ordinary `npm run data:collect` resumes the successful cached map extract.

The generic collector provides URL-keyed caching, serial rate limits, exponential retry, HTTP/error/attribution logs and resume. It does not bypass 401/403/404 responses. API reads use documented public endpoints. For adding web crawlers, `Collector.get(..., robots=True)` checks robots.txt and stops when disallowed. Do not use an API's robot exception for website scraping.

Research leads, not downloaded imagery:

| Source | Current coverage / next step |
|---|---|
| Etomesto Troitsk satellite map | Public viewer opened successfully using coordinate parameters. Street/visible courtyard corridors and woodland cores were reviewed. Publisher dates 1984-10-03, USGS origin, georeferencing 2025. Original scene ID and independent alignment error remain unknown. Raster not redistributed; georeferencing credit and research-reference terms retained. |
| USGS EarthExplorer | Original scene identification and account-assisted archive download needed. No automated access or license claimed. |
| PastVu | Photo-specific geolocated search still needed; no image downloaded or reuse license assumed. |
| Wikimedia Commons | No specific Solnechnaya archival image verified yet. Use file-page licenses per image. |
| nzdr.ru/troitsk/topo | Local names page inspected; no exact dates or photo reuse licenses established. |
| TrV-Gorod | Mayor's 2014 report inspected: landscaped forest square near Solnechnaya; exact park boundary unknown. |
| Sandyfoto | Excluded: author identifies the subject as Troitsk, Chelyabinsk oblast. Do not use for this project. |
| Etoretro | Discovery lead; specific photo records still needed. |
| ohsome | Documentation inspected; extraction for 2025-07-01 returned HTTP 403. Optional retry script scripts/collectors/ohsome.py; never bypass restrictions. |
| Mapillary | Developer API requires an access token. No token supplied, no images fetched. |
| KartaView | Coverage/capture-date survey remains open. No images fetched, no license assumed. |
| Yandex / Google imagery | Six Yandex panorama viewpoints with year selector 2025 were reviewed. No scraping, bulk download, textures, packaged screenshots or photogrammetry. House finish and volumes are procedural interpretations with inferred confidence. |
| Housing databases / municipal records | Known leads stored in sources.json. Index-only evidence is labeled inferred until the original record is inspected. |
| Free elevation datasets | Real SRTM N55E037 cropped to 2.2 km; source one arc-second (~30 m), WGS84/EGM96, February 2000. Void checks pass. Same terrain is used across periods; no claim of historical earthworks or curb-scale accuracy. |

Import specific photo metadata with `scripts/collectors/catalog.py`; it deduplicates records and supports downloads only for an explicit permitted-use flag plus an allowlisted reuse license. Original images are ignored by Git. Keep author, source and license information with every record. Geometry and historical facts use separate confidence fields.

Open Landsat crops are now retained for 1985-06-01 and 2005-05-23. Summer 2005 scenes were locally cloudy even when whole-scene cloud percentages looked low; QA bits rejected them. A clear May scene was selected explicitly. A temporary SAS signing rate limit was respected; the collector uses the documented public container token endpoint once per run. No tokens are saved in data. The 30 m crops support woodland interpretation, not pedestrian-route tracing.

The new independent atlas lists dated road evidence, terrain limits and omitted-feature semantics. Generated roads.geojson and woodland.geojson are local-metre period layers. Exact historical footpath coverage remains an open research requirement.

SRTM comparison exposed urban height artifacts. Runtime now uses FABDEM V1-2 bare-earth data from the University of Bristol (CC BY-NC-SA 4.0, noncommercial). Its source removes building/tree biases; the source crop is not claimed survey accurate. The collector uses ordinary HTTP byte ranges for the ZIP directory and a single tile, and refuses a server response that ignores ranges. It does not download the whole 1.9 GB regional package. The source crop is retained at 20 m sampling. Runtime 10 m interpolation after 100 m smoothing and inferred building aprons does not improve ~30 m source precision or establish surveyed heights.

## Latest photographic comparison

Public Yandex panoramas were reviewed on both sides of 6, 8, 10 and 12. The additional house 14 panorama session timed out / returned a limited page; no access bypass was attempted. House 14 was compared with licensed Svetlov images showing both longitudinal views and blank gables. Nine Commons photos (CC BY 3.0, publication by December 2013, capture unknown) are integrated with attribution. No exact 1985/2005 facade photograph set has been established.

PastVu official public API `photo.giveNearestPhotos` / `photo.giveForPage` supplied dated leads and full metadata. The nearest-photo response omits the ending year: photo 660332 is **1980–1990**, not exactly 1980. Its recollection comment is not sufficient to overrule completion records. Public displayed previews of 660332, 662508, 2264519 and 1079608 were inspected; original downloads requiring login or prohibited by contributors were not requested. No images are redistributed. Photo 2264519 shows stumps/clearance in the future courtyard of 6 in 1976; modern mature courtyard plantings must not be backdated. Photo 1079608 shows the east-side tree cover in 2000 but cannot locate individual 2005 footpaths.

Overture: older 2025 STAC release returned 410 Gone; no broad fallback. The 2026-11-18 release supplied six bbox buildings from one source file using predicate pushdown. One Microsoft footprint matches the west-side pavilion approximately. Data is ODbL, but its observation date/height is unknown. The green ventilation enclosure is photo-inferred; the user explicitly rejected identifying this enclosure as the second requested low building; the actual requested pair was subsequently clarified as OSM 1139282793/1139282794 north/northeast of house 12, now separately modelled.
