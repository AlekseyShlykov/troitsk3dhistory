# Source access and continuation

The first pass prioritized playable character/camera work. No authenticated source was used. The stored geography is an official OSM map extract retrieved 2026-11-27, not mislabeled as a 2025 observation. Historical Overpass API requests were attempted with a 2025-12-31 date and failed (HTTP 406/502/timeouts); request logs are retained. `python3 scripts/collectors/osm.py --historical` retries them. Ordinary `npm run data:collect` resumes the successful cached map extract.

The generic collector provides URL-keyed caching, serial rate limits, exponential retry, HTTP/error/attribution logs and resume. It does not bypass 401/403/404 responses. API reads use documented public endpoints. For adding web crawlers, `Collector.get(..., robots=True)` checks robots.txt and stops when disallowed. Do not use an API's robot exception for website scraping.

Research leads, not downloaded imagery:

| Source | Current coverage / next step |
|---|---|
| Etomesto Troitsk satellite map | Search index reports 1984-10-03 and USGS origin; direct page failed. Obtain original scene ID, exact date, coverage, resolution and license. Do not interpret small features yet. |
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
| Yandex / Google imagery | No scraping, bulk download, textures or reproduction performed. |
| Housing databases / municipal records | Known leads stored in sources.json. Index-only evidence is labeled inferred until the original record is inspected. |
| Free elevation datasets | No site-specific elevation raster processed. Gentle relief is explicitly procedural. |

Import specific photo metadata with `scripts/collectors/catalog.py`; it deduplicates records and supports downloads only for an explicit permitted-use flag plus an allowlisted reuse license. Original images are ignored by Git. Keep author, source and license information with every record. Geometry and historical facts use separate confidence fields.
