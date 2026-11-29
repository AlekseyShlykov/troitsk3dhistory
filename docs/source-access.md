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

## Streetscape / Timelapse checkpoint, 2026-11-27

Public Yandex interface access now succeeds for the west frontage of 14 (37.290927,55.470335, bearing 85°, year selector 2025). It corroborates the user's correction: entrances face WEST, toward Solnechnaya. The north courtyard of 12 (37.292552,55.469586, bearing 0°/55°, year 2025) reveals the northern service facades, shallow pitched roofs, green wheelie bin, curbs and blue exercise/fence detail. Positions/dimensions of individual props and hidden sides remain inferred. No panorama pixels are packaged. Modern entrance approaches are separately dated in environment.json and do not appear in 1985/2005.

Esri Wayback metadata was checked independently of its release label: selected 2025-12-18 release uses **2024-09-17** local imagery (WV02 / Vantor, .5 m, 5 m accuracy). Official Uses Permitted section 3 allows manual vector feature tracing; no raster is copied into this project. The public app was viewed at 37.2921,55.4696, zoom 18. Ground detail and roof parallax were checked; no claim of an exact 2025 satellite exposure or centimetre street levels is made.

User-suggested Earth Timelapse was viewed at 55.469,37.292 with playback paused at **1985 and 2005**. Broad woodland cores and changes in the built corridor are visible. Individual target buildings and narrow paths could not be identified confidently enough to change passport dates or digitise their exact routes. Official documentation: 1984–2014 mosaics have 30 m Web Mercator pixels and pre-1999 gaps may be temporally interpolated. Source facts, observations and limits are recorded separately in timelapse-review.json. The annual mosaic dataset is CC BY 4.0; it must not be confused with high-resolution Google Earth imagery.

KartaView's documented api.kartaview.org v2 public nearby query returned an empty result for a 350 m radius around 55.4689,37.2923. Terms list CC BY-SA 4.0, but no local images were obtained. The legacy openstreetcam endpoint had a certificate-name error and was not used with disabled TLS verification.


## Yubileynaya expansion review,2026-11-28

Separate OSM discovery/history collection supports the expanded corridors; request and raw-version files remain separate from manual building/road/terrain interpretations.23 primary management-passport records retain full addresses, construction/completion years, reported storeys and staircase counts.22 panorama viewpoints/groups retain displayed2024/2025 years and occlusion notes in `data/processed/evidence/expansion-review.json`. Primary journal/bookshop and architect/newspaper sources establish the ensemble chronology, with specific historical gaps retained. No archival/panorama pixels were copied into the game. The1988 DetskiyMir caption needs exact-sheet visual verification; the1986–87 date range remains conservative.

An unknown or post2025 mapping timestamp is never evidence of physical absence: October5A's obstructed2025 construction skeleton still needs a separate stage/footprint reconstruction. Exact hidden elevations and measured floor/terrain heights remain open; the per-building audit exposes these gaps. Engineering topographic points are not available. FABDEM smoothing/12 level foundation aprons and plaza steps are separate inferred modelling layers, with source crop unchanged and scales1:1.

## Yubileynaya and second plaza pass · 2026-11-28

Official OSM API used for an additional south discovery extract (`plaza-borders-current.osm`) plus version reconstruction for119 surviving frontage/sports/barrier elements. Existing north discovery supplied one separately retained east-frontage way; both its way and node versions predate2025-12-31. Primary bath operator facade and developer Sportivnaya11-floor project record were inspected. Eighteen public Yandex viewpoints display2025; coordinates, directions, occlusion and conflicts are retained in `yubileynaya-review.json`. No restricted source photography/panorama tiles were packaged. Historic frontage dates, exact hidden fences, window counts, new clinic stage and accurate detailed terrain remain unresolved.

## Operator chronology and retained entrance nodes · 2026-11-28

Seven further operator passports were read with ordinary HTTPS, robots.txt and certificate verification. Only selected facts, original URL, access time and HTML hash are retained for distribution. The collector now uses the system CA store for robots.txt as well as pages; no TLS/robots bypass is used. Primary completion dates1966–1968 support older presence of seven NE blocks. Central10 has conflicting7/8 staircase counts in different sections, retained unresolved.

Thirteen OSM staircase nodes were selected from retained official extracts: each has a pre2025 version and is a member of its source building way, and its coordinate matches the selected2025 footprint. Five buildings' counts independently match operator passports. No entrance numbers are present. Per-node URLs, versions and timestamps are retained separately; timestamps are not construction dates. The additional all-era entrance continuity claim is separately attributed to the user.

In the preceding passport/OSM-entrance checkpoint, new Yandex viewing did not succeed: the connected browser failed to attach a tab and ordinary Chrome received a page containing `limited`. That checkpoint does not claim a panorama review. Missing three Shkolnaya approaches, neutral fallback porches and the other24 residential buildings remain open. See reports/entrance_source_review.md. The separate service-building pass below did regain public browser access.

## Service-building continuation,2026-11-28

The ambulance substation uses the full contemporaneous Moscow24 report and official ambulance chronology, a separately viewed Yandex photograph published August2024, the public east entrance marker and a manually viewed roof layout with unknown satellite capture date. The Interfax project description is index-only: its direct2247-byte response is a challenge page, not article text. No challenge was bypassed. The2020 NEWS.ru brick-door context was not safely geolocated and was rejected as a facade reference.

The ISAN gatehouse is separately visible in the2025 public street panorama and institutional15June2023 grounds album. The main campus front photograph/2018 slide do not safely identify every OSM wing; their storey counts remain unresolved. Public history-page links reveal six institutional anniversary booklets; only selected2003 pages and the2023 grounds album have been viewed. These are now labelled archive leads in the atlas, without source imagery.

The new parish school is matched south of the church using the dated2019 Ministry photograph syndicated by Foma. The full report records October2018 construction and September2019 opening; the independently indexed parish original agrees but currently redirects to its homepage. Dates/outline correspondence retain inferred confidence. The earlier2011 wooden school is a separate phase. See reports/service_buildings_review.md and data/processed/evidence/context-service-review.json for observation limits and source URLs.

## 2026-11-29 continuation access notes

Full municipal PDF text, seven Akademservice passports, the1988 journal caption,2025 clinic-stage reports and primary2026 operation/permit pages supplied new selected facts. Restricted pixels remain outside Git. Fresh Yandex church panorama access returned `limited`; no new panorama review is claimed. Troitsky2 owner's clients.site response was a captcha, not business content; stopped without solving/bypassing it. Indexed owner image links returned410Gone; the other primary site timed out. Do not infer a floor count from the address-only indexed text. Recorded URLs/results: data/raw/context-access-2026-11-29.json. These are observed access states, not a claim that the sources are permanently unavailable.
